/**
 * Shared HTML shell, metadata, header, and footer for fluentui-compat site.
 * Harmonizes with https://cascadiacollections.com/ while supporting both
 * optional subpath prefixes and root-domain (Cloudflare Pages / custom subdomain) hosting.
 */

import { escapeHtml } from './markdown.mjs';

const REPO_URL = 'https://github.com/cascadiacollections/fluentui-compat';
const STUDIO_URL = 'https://cascadiacollections.com/';

/**
 * Compute asset/link prefix:
 * - For normal pages: relative prefix (`./`, `../`, `../../`) so site/dist works anywhere.
 * - For 404.html: absolute `basePath` (e.g. `/` or `/fluentui-compat/`) so nested 404 routes still resolve assets.
 */
export function resolvePrefix({ depth = 0, useBasePath = false, basePath = '/' }) {
  if (useBasePath) {
    return basePath.endsWith('/') ? basePath : `${basePath}/`;
  }
  if (depth === 0) return './';
  return '../'.repeat(depth);
}

/**
 * Render a full HTML5 document.
 */
export function renderPage({
  title,
  description,
  route = '',
  depth = 0,
  useBasePath = false,
  activeNav = '',
  siteUrl,
  basePath,
  ogType = 'website',
  hasPngOg = false,
  extraHead = '',
  body,
}) {
  const prefix = resolvePrefix({ depth, useBasePath, basePath });
  const normalizedSite = siteUrl.replace(/\/+$/, '');
  const cleanRoute = route.replace(/^\/+/, '');
  const canonicalUrl = cleanRoute ? `${normalizedSite}/${cleanRoute}` : `${normalizedSite}/`;
  const ogImageUrl = `${normalizedSite}/${hasPngOg ? 'og-image.png' : 'og-image.svg'}`;

  const fullTitle =
    title === 'fluentui-compat'
      ? 'fluentui-compat — Cascadia Collections'
      : `${title} · fluentui-compat`;

  const navItems = [
    { id: 'home', label: 'Overview', href: `${prefix}` },
    { id: 'api', label: 'API Reference', href: `${prefix}api/` },
    { id: 'guides', label: 'Migration Guide', href: `${prefix}guides/` },
    { id: 'blog', label: 'Articles', href: `${prefix}blog/` },
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareSourceCode',
        name: '@cascadiacollections/fluentui-compat',
        description:
          'Drop-in Fluent UI v8 to v9 compatibility and render-performance layer for React 16–19, with companion Webpack and ESLint plugins.',
        codeRepository: REPO_URL,
        programmingLanguage: 'TypeScript',
        license: 'https://opensource.org/licenses/MIT',
        url: `${normalizedSite}/`,
        author: {
          '@type': 'Organization',
          name: 'Cascadia Collections',
          url: STUDIO_URL,
        },
      },
      {
        '@type': 'WebSite',
        name: 'fluentui-compat',
        url: `${normalizedSite}/`,
        publisher: {
          '@type': 'Organization',
          name: 'Cascadia Collections',
          url: STUDIO_URL,
        },
      },
    ],
  };

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta property="og:site_name" content="Cascadia Collections · fluentui-compat">
  <meta property="og:title" content="${escapeHtml(fullTitle)}">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:image" content="${escapeHtml(ogImageUrl)}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="fluentui-compat by Cascadia Collections: React 16-19 Fluent UI compatibility and performance layer.">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImageUrl)}">
  <link rel="icon" href="${escapeHtml(prefix)}favicon.svg" type="image/svg+xml">
  <link rel="manifest" href="${escapeHtml(prefix)}site.webmanifest">
  <meta name="theme-color" content="#f4f1e8" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0c1a17" media="(prefers-color-scheme: dark)">
  <script>(function(){try{var p=new URLSearchParams(location.search).get('theme');var t=(p==='light'||p==='dark')?p:localStorage.getItem('fui-compat-theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();</script>
  <link rel="stylesheet" href="${escapeHtml(prefix)}styles.css">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  ${extraHead}
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>

  <div class="site-header-wrap">
    <header class="site-header">
      <div class="brand-group">
        <a class="brand" href="${STUDIO_URL}" aria-label="Cascadia Collections studio home">
          <span class="brand-mark" aria-hidden="true">CC</span>
          <span>Cascadia</span>
        </a>
        <span class="brand-sep" aria-hidden="true">/</span>
        <a class="brand-project" href="${escapeHtml(prefix)}">fluentui-compat</a>
      </div>

      <div class="header-right">
        <nav aria-label="Primary">
          <ul>
            ${navItems
              .map(
                (item) =>
                  `<li><a href="${escapeHtml(item.href)}"${
                    activeNav === item.id ? ' aria-current="page"' : ''
                  }>${escapeHtml(item.label)}</a></li>`
              )
              .join('\n            ')}
            <li><a href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a></li>
          </ul>
        </nav>
        <button type="button" class="theme-toggle" data-theme-toggle>Theme: Auto</button>
      </div>
    </header>
  </div>

  <main id="main">
    ${body}
  </main>

  <div class="site-footer-wrap">
    <footer class="site-footer">
      <div class="footer-about">
        <a class="brand" href="${STUDIO_URL}">
          <span class="brand-mark" aria-hidden="true">CC</span>
          <span>Cascadia Collections</span>
        </a>
        <p>Open-source Fluent UI React compatibility and performance packages from <a href="${STUDIO_URL}">Cascadia Collections</a>, an independent Pacific Northwest studio run by <a href="https://kevintcoughlin.com/">Kevin T. Coughlin</a>.</p>
      </div>
      <nav aria-label="Footer">
        <ul>
          <li><a href="${escapeHtml(prefix)}api/">API Reference</a></li>
          <li><a href="${escapeHtml(prefix)}guides/">Migration Guide</a></li>
          <li><a href="${escapeHtml(prefix)}blog/">Articles</a></li>
          <li><a href="${REPO_URL}">GitHub</a></li>
          <li><a href="${REPO_URL}/blob/main/LICENSE">MIT License</a></li>
          <li><a href="${STUDIO_URL}">cascadiacollections.com</a></li>
        </ul>
      </nav>
      <p class="copyright">&copy; 2026 Cascadia Collections · Published under MIT License</p>
    </footer>
  </div>

  <script defer src="${escapeHtml(prefix)}app.js"></script>
</body>
</html>
`;
}
