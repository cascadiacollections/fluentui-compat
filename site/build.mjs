#!/usr/bin/env node
/**
 * Zero-dependency static site generator for @cascadiacollections/fluentui-compat.
 *
 * Usage:
 *   node site/build.mjs
 *
 * Environment variables:
 *   SITE_URL   Canonical base URL (default: https://fluentui-compat.cascadiacollections.com)
 *   BASE_PATH  Optional URL path prefix (default: pathname derived from SITE_URL, e.g. "/" or "/fluentui-compat/").
 *
 * Output:
 *   site/dist/
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractWorkspaceApi } from './lib/extract-api.mjs';
import { renderMarkdown } from './lib/markdown.mjs';
import { renderPage } from './lib/layout.mjs';
import {
  renderApiPage,
  renderBlogArticlePage,
  renderBlogIndexPage,
  renderGuidesPage,
  renderHomePage,
  renderNotFoundPage,
} from './lib/pages.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const SITE_DIR = __dirname;
const ASSETS_DIR = path.join(SITE_DIR, 'assets');
const DIST_DIR = path.join(SITE_DIR, 'dist');

function normalizeSiteConfig() {
  const rawSiteUrl = (process.env.SITE_URL || 'https://fluentui-compat.cascadiacollections.com').trim();
  let parsedUrl;
  try {
    parsedUrl = new URL(rawSiteUrl);
  } catch {
    parsedUrl = new URL('https://fluentui-compat.cascadiacollections.com');
  }

  // Strip trailing slash for clean concatenation
  const siteUrl = parsedUrl.href.replace(/\/+$/, '');

  let basePath = process.env.BASE_PATH ? process.env.BASE_PATH.trim() : parsedUrl.pathname || '/';
  if (!basePath.startsWith('/')) basePath = `/${basePath}`;
  if (!basePath.endsWith('/')) basePath = `${basePath}/`;

  return { siteUrl, basePath };
}

function writeOut(relPath, content) {
  const fullPath = path.join(DIST_DIR, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf8');
}

function copyAsset(srcName, destName = srcName) {
  const srcPath = path.join(ASSETS_DIR, srcName);
  if (!fs.existsSync(srcPath)) return false;
  const destPath = path.join(DIST_DIR, destName);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.copyFileSync(srcPath, destPath);
  return true;
}

/**
 * Load curated Markdown articles from blog/ and blog-posts/.
 */
function loadArticles() {
  const sources = [
    {
      dir: path.join(REPO_ROOT, 'blog'),
      prefix: 'blog',
      series: 'Engineering Series',
      slugPrefix: '',
    },
    {
      dir: path.join(REPO_ROOT, 'blog-posts'),
      prefix: 'blog-posts',
      series: 'API Deep Dive',
      slugPrefix: 'deep-dive-',
    },
  ];

  const articles = [];

  for (const src of sources) {
    if (!fs.existsSync(src.dir)) continue;
    const files = fs
      .readdirSync(src.dir)
      .filter((f) => /^\d{2}-.*\.md$/i.test(f))
      .sort();

    for (const file of files) {
      const fullPath = path.join(src.dir, file);
      const raw = fs.readFileSync(fullPath, 'utf8');
      const baseSlug = file
        .replace(/^\d{2}-/, '')
        .replace(/\.md$/i, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      const slug = `${src.slugPrefix}${baseSlug}`;

      const rendered = renderMarkdown(raw, {
        stripTitle: true,
        rewriteLink: (href) => {
          if (
            href === 'https://cascadiacollections.github.io/fluentui-compat/' ||
            href === 'https://cascadiacollections.github.io/fluentui-compat' ||
            href === 'https://fluentui-compat.cascadiacollections.com/' ||
            href === 'https://fluentui-compat.cascadiacollections.com'
          ) {
            return '../../api/';
          }
          if (/^\.?\/*README\.md$/i.test(href)) {
            return 'https://github.com/cascadiacollections/fluentui-compat#readme';
          }
          return href;
        },
      });

      articles.push({
        slug,
        series: src.series,
        sourcePath: `${src.prefix}/${file}`,
        title: rendered.title || baseSlug,
        excerpt: rendered.excerpt || `Read ${rendered.title || baseSlug}.`,
        headings: rendered.headings,
        readingMinutes: rendered.readingMinutes,
        wordCount: rendered.wordCount,
        html: rendered.html,
      });
    }
  }

  return articles;
}

function buildSitemap(siteUrl, routes) {
  const base = siteUrl.replace(/\/+$/, '');
  const today = new Date().toISOString().slice(0, 10);
  const urls = routes
    .map((route) => {
      const loc = route ? `${base}/${route}` : `${base}/`;
      const priority = route === '' ? '1.0' : route === 'api/' || route === 'guides/' ? '0.9' : '0.7';
      return `  <url>
    <loc>${loc}</loc>
    <lastmod>${today}</lastmod>
    <priority>${priority}</priority>
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

function buildRobots(siteUrl) {
  const base = siteUrl.replace(/\/+$/, '');
  return `User-agent: *
Allow: /

Sitemap: ${base}/sitemap.xml
`;
}

function buildCloudflareHeaders() {
  return `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()

/*.css
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800

/*.js
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800

/*.svg
  Cache-Control: public, max-age=604800, immutable

/*.png
  Cache-Control: public, max-age=604800, immutable

/api/index.json
  Cache-Control: public, max-age=3600
`;
}

function buildWebManifest() {
  return JSON.stringify(
    {
      name: 'fluentui-compat — Cascadia Collections',
      short_name: 'fluentui-compat',
      description: 'Drop-in Fluent UI v8 to v9 compatibility and render-performance layer for React 16-19.',
      start_url: './',
      display: 'browser',
      background_color: '#f4f1e8',
      theme_color: '#0a2620',
      icons: [
        {
          src: 'favicon.svg',
          sizes: 'any',
          type: 'image/svg+xml',
        },
      ],
    },
    null,
    2
  ) + '\n';
}

function main() {
  const startedAt = Date.now();
  const { siteUrl, basePath } = normalizeSiteConfig();

  // Clean dist
  fs.rmSync(DIST_DIR, { recursive: true, force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  // Copy static assets
  copyAsset('styles.css');
  copyAsset('app.js');
  copyAsset('favicon.svg');
  copyAsset('og-image.svg');
  const hasPngOg = copyAsset('og-image.png');

  // Extract live API surface and articles
  const api = extractWorkspaceApi(REPO_ROOT);
  const articles = loadArticles();

  const routes = [];

  // 1. Home page
  routes.push('');
  writeOut(
    'index.html',
    renderPage({
      title: 'fluentui-compat',
      description:
        'Drop-in Fluent UI v8 to v9 compatibility and render-performance layer for React 16–19, with companion Webpack and ESLint plugins from Cascadia Collections.',
      route: '',
      depth: 0,
      activeNav: 'home',
      siteUrl,
      basePath,
      hasPngOg,
      body: renderHomePage(api, articles),
    })
  );

  // 2. API Reference page + machine-readable index
  routes.push('api/');
  writeOut(
    'api/index.html',
    renderPage({
      title: 'API Reference',
      description: `Searchable API reference for @cascadiacollections/fluentui-compat (${api.counts.hooks} hooks, ${api.counts.components} components, ${api.counts.utilities} utilities), Webpack plugin, and ESLint plugin.`,
      route: 'api/',
      depth: 1,
      activeNav: 'api',
      siteUrl,
      basePath,
      hasPngOg,
      body: renderApiPage(api),
    })
  );
  writeOut('api/index.json', JSON.stringify(api, null, 2) + '\n');

  // 3. Migration Guide page
  routes.push('guides/');
  writeOut(
    'guides/index.html',
    renderPage({
      title: 'Migration Guide',
      description:
        'Practical Fluent UI v8 to v9 migration playbook: GitHub Packages setup, zero-code-change Webpack import rewriting, ESLint enforcement, and React 16–19 readiness.',
      route: 'guides/',
      depth: 1,
      activeNav: 'guides',
      siteUrl,
      basePath,
      hasPngOg,
      body: renderGuidesPage(api),
    })
  );

  // 4. Blog index + article pages
  routes.push('blog/');
  writeOut(
    'blog/index.html',
    renderPage({
      title: 'Articles',
      description:
        'Engineering essays and API deep dives on Fluent UI render performance, memory safety, Rush Stack, and automated migration.',
      route: 'blog/',
      depth: 1,
      activeNav: 'blog',
      siteUrl,
      basePath,
      hasPngOg,
      body: renderBlogIndexPage(articles),
    })
  );

  articles.forEach((article, idx) => {
    const route = `blog/${article.slug}/`;
    routes.push(route);
    const prev = idx > 0 ? articles[idx - 1] : null;
    const next = idx < articles.length - 1 ? articles[idx + 1] : null;

    writeOut(
      `blog/${article.slug}/index.html`,
      renderPage({
        title: article.title,
        description: article.excerpt,
        route,
        depth: 2,
        activeNav: 'blog',
        siteUrl,
        basePath,
        ogType: 'article',
        hasPngOg,
        body: renderBlogArticlePage(article, prev, next),
      })
    );
  });

  // 5. 404 page (uses basePath so nested 404 routes resolve CSS/links cleanly)
  writeOut(
    '404.html',
    renderPage({
      title: 'Page Not Found',
      description: 'The requested fluentui-compat documentation page could not be found.',
      route: '404.html',
      depth: 0,
      useBasePath: true,
      activeNav: '',
      siteUrl,
      basePath,
      hasPngOg,
      body: renderNotFoundPage(basePath),
    })
  );

  // 6. SEO, PWA, and Cloudflare Pages support files
  writeOut('robots.txt', buildRobots(siteUrl));
  writeOut('sitemap.xml', buildSitemap(siteUrl, routes));
  writeOut('site.webmanifest', buildWebManifest());
  writeOut('_headers', buildCloudflareHeaders());
  writeOut('.nojekyll', '');

  const elapsedMs = Date.now() - startedAt;
  console.log(
    `[site/build] Built ${routes.length + 1} HTML pages (${api.counts.total} API items, ${articles.length} articles) -> site/dist in ${elapsedMs}ms`
  );
  console.log(`[site/build] SITE_URL=${siteUrl} BASE_PATH=${basePath}`);
}

main();
