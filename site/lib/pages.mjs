/**
 * Page renderers for the fluentui-compat static documentation & marketing site:
 * - Home (/)
 * - API Reference (/api/)
 * - Migration Guide (/guides/)
 * - Articles Index (/blog/) & Article Detail (/blog/<slug>/)
 * - 404 (/404.html)
 */

import { escapeHtml, highlightCode, renderCodeBlock, renderInline, renderMarkdown, slugify } from './markdown.mjs';

const REPO_URL = 'https://github.com/cascadiacollections/fluentui-compat';

function renderInstallWidget(pkgName = '@cascadiacollections/fluentui-compat') {
  const npmCmd = `npm install ${pkgName}`;
  const pnpmCmd = `pnpm add ${pkgName}`;
  const yarnCmd = `yarn add ${pkgName}`;
  const npmrcSnippet = `@cascadiacollections:registry=https://npm.pkg.github.com`;

  return `<div class="install-card" data-pm-switcher>
  <div class="install-head">
    <div class="pm-tabs" role="tablist" aria-label="Package manager">
      <button type="button" class="pm-tab" role="tab" aria-selected="true" data-pm="npm" data-cmd="${escapeHtml(npmCmd)}">npm</button>
      <button type="button" class="pm-tab" role="tab" aria-selected="false" data-pm="pnpm" data-cmd="${escapeHtml(pnpmCmd)}">pnpm</button>
      <button type="button" class="pm-tab" role="tab" aria-selected="false" data-pm="yarn" data-cmd="${escapeHtml(yarnCmd)}">yarn</button>
    </div>
    <span class="install-scope-tag">GitHub Packages</span>
  </div>
  <div class="install-cmd-row">
    <code><span class="install-prompt" aria-hidden="true">$</span><span data-pm-cmd>${escapeHtml(npmCmd)}</span></code>
    <button type="button" class="copy-btn" data-pm-copy data-copy="${escapeHtml(npmCmd)}" aria-label="Copy install command">Copy</button>
  </div>
  <details class="install-npmrc">
    <summary>GitHub Packages setup (.npmrc required once)</summary>
    <p>Packages are published to GitHub Packages under the <code>@cascadiacollections</code> scope. Add this line to your project or user <code>.npmrc</code>:</p>
    ${renderCodeBlock(npmrcSnippet, 'ini', { label: '.npmrc' })}
  </details>
  <div class="install-companion">
    <span class="install-companion-label">Companion packages</span>
    <div class="install-companion-list">
      <code>@cascadiacollections/fluentui-compat-webpack-plugin</code>
      <code>@cascadiacollections/eslint-plugin-fluentui-compat</code>
    </div>
  </div>
</div>`;
}

function renderShowcaseSection(api) {
  const webpackMappingCount = api.counts.webpackMappings;
  const webpackSampleLines = api.webpack.mappings
    .slice(0, 2)
    .map((m) => {
      const syms = Object.keys(m.exports || {}).slice(0, 4).join(', ');
      return `import { ${syms} } from '${m.from}';`;
    })
    .join('\n');

  const cases = [
    {
      id: 'smart-provider',
      tab: 'SmartFluentProvider',
      summary:
        'Detects redundant nested Fluent UI v9 providers with shallow theme equality and skips mounting a duplicate DOM/CSS variable root while warning in development.',
      beforeLabel: 'Before · Nested FluentProvider',
      beforeCode: `import { FluentProvider, webLightTheme } from '@fluentui/react-components';

export function WidgetCard({ children }: { children: React.ReactNode }) {
  // Always creates a new DOM wrapper + CSS token scope,
  // even when an ancestor already provides webLightTheme.
  return (
    <FluentProvider theme={webLightTheme}>
      {children}
    </FluentProvider>
  );
}`,
      afterLabel: 'After · SmartFluentProvider',
      afterCode: `import { SmartFluentProvider } from '@cascadiacollections/fluentui-compat';
import { webLightTheme } from '@fluentui/react-components';

export function WidgetCard({ children }: { children: React.ReactNode }) {
  // Detects matching parent theme/dir/targetDocument,
  // warns in dev, and skips mounting a redundant provider.
  return (
    <SmartFluentProvider theme={webLightTheme}>
      {children}
    </SmartFluentProvider>
  );
}`,
    },
    {
      id: 'bundle-icon',
      tab: 'bundleIcon',
      summary:
        'Creates a memoized compound filled/regular icon component with minimal class merging and zero redundant re-renders in dense toolbars and lists.',
      beforeLabel: 'Before · Inline icon branching',
      beforeCode: `import { HeartFilled, HeartRegular } from '@fluentui/react-icons';

function FavoriteButton({ isLiked, onToggle }: Props) {
  return (
    <button onClick={onToggle}>
      {isLiked ? (
        <HeartFilled className="fui-Icon--filled heart-icon" />
      ) : (
        <HeartRegular className="fui-Icon--regular heart-icon" />
      )}
    </button>
  );
}`,
      afterLabel: 'After · Memoized bundleIcon',
      afterCode: `import { bundleIcon } from '@cascadiacollections/fluentui-compat';
import { HeartFilled, HeartRegular } from '@fluentui/react-icons';

const HeartIcon = bundleIcon(HeartFilled, HeartRegular);

function FavoriteButton({ isLiked, onToggle }: Props) {
  return (
    <button onClick={onToggle}>
      <HeartIcon filled={isLiked} className="heart-icon" />
    </button>
  );
}`,
    },
    {
      id: 'use-async',
      tab: 'useAsync',
      summary:
        'Replaces manual Async class lifecycles with a React StrictMode-safe hook that guarantees disposal of timeouts, intervals, debounces, and RAF frames on unmount.',
      beforeLabel: 'Before · Manual Async lifecycle',
      beforeCode: `import { Async } from '@fluentui/utilities';
import { useEffect, useRef } from 'react';

function SearchBox({ onSearch }: Props) {
  const asyncRef = useRef<Async | null>(null);

  useEffect(() => {
    asyncRef.current = new Async();
    return () => asyncRef.current?.dispose();
  }, []);

  return (
    <input onChange={(e) => asyncRef.current?.setTimeout(() => onSearch(e.target.value), 250)} />
  );
}`,
      afterLabel: 'After · StrictMode-safe useAsync',
      afterCode: `import { useAsync } from '@cascadiacollections/fluentui-compat';

function SearchBox({ onSearch }: Props) {
  const async = useAsync();

  // Stable identity across renders; auto-disposes on unmount
  // and recovers cleanly across React 18/19 StrictMode remounts.
  return (
    <input onChange={(e) => async.setTimeout(() => onSearch(e.target.value), 250)} />
  );
}`,
    },
    {
      id: 'use-on-event',
      tab: 'useOnEvent',
      summary:
        'Attaches typed DOM listeners to Window, Document, HTMLElement, or a React RefObject with stabilized options, SSR safety, and automatic cleanup—zero stale closures or listener churn.',
      beforeLabel: 'Before · Manual addEventListener',
      beforeCode: `import { useEffect, useRef } from 'react';

function ScrollPanel({ onScroll }: { onScroll: (y: number) => void }) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const listener = () => onScroll(el.scrollTop);
    el.addEventListener('scroll', listener, { passive: true });
    return () => el.removeEventListener('scroll', listener);
  }, [onScroll]); // Re-subscribes every time onScroll changes
}`,
      afterLabel: 'After · Declarative useOnEvent',
      afterCode: `import { useRef } from 'react';
import { useOnEvent } from '@cascadiacollections/fluentui-compat';

function ScrollPanel({ onScroll }: { onScroll: (y: number) => void }) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Accepts a RefObject directly; inline { passive: true } is stabilized
  // and the latest onScroll runs without tearing down the listener.
  useOnEvent(panelRef, 'scroll', () => {
    if (panelRef.current) onScroll(panelRef.current.scrollTop);
  }, { passive: true });
}`,
    },
    {
      id: 'webpack-rewrite',
      tab: 'Webpack Auto-Rewrite',
      summary: `Adopt fluentui-compat across large Fluent UI v8/v9 codebases with zero source-file edits: the Babel-backed loader selectively rewrites ${webpackMappingCount} mapped exports at build time.`,
      beforeLabel: 'Your existing app code (untouched)',
      beforeCode: `${webpackSampleLines || "import { Async, useConst } from '@fluentui/utilities';"}
import { PrimaryButton } from '@fluentui/react';

// Unmapped imports stay untouched; mapped exports are
// selectively split and rewritten at bundle time.`,
      afterLabel: 'webpack.config.js (1 plugin line)',
      afterCode: `const FluentUICompatPlugin = require(
  '@cascadiacollections/fluentui-compat-webpack-plugin'
);

module.exports = {
  plugins: [
    new FluentUICompatPlugin({
      // Uses built-in mappings for @fluentui/* packages,
      // or pass custom mappings[] for gradual rollout.
      verbose: process.env.NODE_ENV === 'development',
    }),
  ],
};`,
    },
  ];

  return `<section class="section" id="showcase" aria-labelledby="showcase-title">
  <div class="container">
    <div class="section-heading">
      <p class="eyebrow">Before &amp; After</p>
      <h2 id="showcase-title">Drop-in upgrades with measurable clarity</h2>
      <p class="lede">Keep idiomatic Fluent UI patterns while eliminating memory leaks, redundant provider trees, and listener churn.</p>
    </div>

    <div data-showcase>
      <div class="showcase-tabs" role="tablist" aria-label="Migration examples">
        ${cases
          .map(
            (c, idx) =>
              `<button type="button" class="showcase-tab" role="tab" aria-selected="${
                idx === 0 ? 'true' : 'false'
              }" data-showcase-tab="${escapeHtml(c.id)}">${escapeHtml(c.tab)}</button>`
          )
          .join('\n        ')}
      </div>

      ${cases
        .map(
          (c, idx) => `<div class="showcase-panel" role="tabpanel" data-showcase-panel="${escapeHtml(
            c.id
          )}"${idx === 0 ? '' : ' hidden'}>
        <div class="showcase-summary">
          <p>${escapeHtml(c.summary)}</p>
        </div>
        <div class="showcase-compare">
          <div class="compare-pane compare-pane-before">
            <div class="compare-label compare-label-before"><span>${escapeHtml(c.beforeLabel)}</span></div>
            ${renderCodeBlock(c.beforeCode, 'tsx', { label: 'TSX' })}
          </div>
          <div class="compare-pane compare-pane-after">
            <div class="compare-label compare-label-after"><span>${escapeHtml(c.afterLabel)}</span></div>
            ${renderCodeBlock(c.afterCode, 'tsx', { label: 'TSX' })}
          </div>
        </div>
      </div>`
        )
        .join('\n      ')}
    </div>
  </div>
</section>`;
}

export function renderHomePage(api, articles) {
  const { counts, core, webpack, eslint } = api;
  const featuredArticles = articles.slice(0, 6);

  return `
<section class="container hero" aria-labelledby="hero-title">
  <div>
    <p class="eyebrow">Cascadia Collections · React 16–19</p>
    <h1 id="hero-title">fluentui-compat</h1>
    <p class="hero-tagline">Drop-in Fluent UI v8 → v9 compatibility and render-performance layer.</p>
    <p class="hero-intro">
      Memory-safe hooks, memoized compound icons, smart theme providers, and automated Webpack &amp; ESLint migration tooling—engineered to run cleanly across React 16.14 through React 19.x.
    </p>
    <div class="hero-actions">
      <a class="button button-primary" href="./api/">Explore API Reference</a>
      <a class="button button-secondary" href="./guides/">Migration Playbook</a>
    </div>
    <div class="hero-meta">
      <span>MIT Licensed</span>
      <span>TypeScript Strict</span>
      <span>SSR &amp; StrictMode Ready</span>
      <span>v${escapeHtml(core.version)}</span>
    </div>
  </div>

  <div>
    ${renderInstallWidget('@cascadiacollections/fluentui-compat')}
  </div>
</section>

<section class="container facts" aria-label="Library at a glance">
  <ul class="fact-list">
    <li>
      <span class="fact-metric">${counts.hooks} Hooks · ${counts.components} Components</span>
      <strong>Full Fluent UI utility surface</strong>
      <span class="fact-desc">Stable-identity hooks, memoized icons, and provider optimization extracted straight from source.</span>
    </li>
    <li>
      <span class="fact-metric">React 16.14 → 19.x</span>
      <strong>Cross-version compatibility</strong>
      <span class="fact-desc">Upgrade React and Fluent UI independently without rewriting shared hooks or breaking StrictMode double-mounts.</span>
    </li>
    <li>
      <span class="fact-metric">Zero-Leak Lifecycles</span>
      <strong>Automatic resource disposal</strong>
      <span class="fact-desc"><code>useAsync</code>, <code>useSetTimeout</code>, <code>EventGroup</code>, and <code>useOnEvent</code> tear down pending work cleanly on unmount.</span>
    </li>
    <li>
      <span class="fact-metric">${counts.webpackMappings} Auto-Mapped Symbols</span>
      <strong>Zero-code-change Webpack migration</strong>
      <span class="fact-desc">AST-level import splitting rewrites only supported exports while leaving every other Fluent UI import intact.</span>
    </li>
    <li>
      <span class="fact-metric">${counts.eslintRules} Auto-Fixable Rules</span>
      <strong>ESLint guardrails in CI</strong>
      <span class="fact-desc">Enforce compat hooks, <code>bundleIcon</code>, and <code>useAsync</code> with <code>recommended</code> or <code>strict</code> presets.</span>
    </li>
    <li>
      <span class="fact-metric">SSR &amp; Tree-Shakeable</span>
      <strong>Lean production footprint</strong>
      <span class="fact-desc">Safe <code>getWindow()</code> and isomorphic layout effects avoid server hydration warnings and unnecessary peer bloat.</span>
    </li>
  </ul>
</section>

${renderShowcaseSection(api)}

<section class="section" id="packages" aria-labelledby="packages-title">
  <div class="container">
    <div class="section-heading">
      <p class="eyebrow">Three-Package Ecosystem</p>
      <h2 id="packages-title">Adopt at your own pace</h2>
      <p class="lede">Start with a single hook, rewrite imports automatically at bundle time, or lock in team standards with ESLint.</p>
    </div>

    <div class="pkg-grid">
      <article class="pkg-card">
        <div class="pkg-card-top">
          <span class="pill pill-accent">Core Runtime · v${escapeHtml(core.version)}</span>
          <h3 class="pkg-name">${escapeHtml(core.name)}</h3>
          <p>Drop-in performance hooks, components, and utilities spanning Fluent UI v8 and v9.</p>
          <ul class="pkg-bullets">
            <li>${counts.components} components (<code>bundleIcon</code>, <code>SmartFluentProvider</code>, <code>FluentThemeConsumer</code>)</li>
            <li>${counts.hooks} React hooks with stable identities &amp; SSR safety</li>
            <li>${counts.utilities} utilities (<code>Async</code>, <code>EventGroup</code>, <code>memoizeFunction</code>, <code>getWindow</code>)</li>
          </ul>
        </div>
        <div class="pkg-card-foot">
          <a class="pkg-link" href="./api/?category=Hooks">Browse Hooks →</a>
          <a class="pkg-link" href="./api/?category=Components">Components →</a>
        </div>
      </article>

      <article class="pkg-card">
        <div class="pkg-card-top">
          <span class="pill">Build Tooling · v${escapeHtml(webpack.version)}</span>
          <h3 class="pkg-name">${escapeHtml(webpack.name)}</h3>
          <p>Webpack 4 &amp; 5 plugin that selectively rewrites <code>@fluentui/*</code> imports using Babel AST transforms + resolution hooks.</p>
          <ul class="pkg-bullets">
            <li>Splits mixed named imports cleanly without breaking unmapped exports</li>
            <li>Rewrites deep subpath imports (e.g. <code>@fluentui/utilities/lib/Async</code>)</li>
            <li>Works with Webpack 4/5, CRACO, and Next.js custom configs</li>
          </ul>
        </div>
        <div class="pkg-card-foot">
          <a class="pkg-link" href="./api/?category=Webpack%20Plugin">Plugin API →</a>
          <a class="pkg-link" href="./guides/#webpack-plugin">Setup Guide →</a>
        </div>
      </article>

      <article class="pkg-card">
        <div class="pkg-card-top">
          <span class="pill">Linting · v${escapeHtml(eslint.version)}</span>
          <h3 class="pkg-name">${escapeHtml(eslint.name)}</h3>
          <p>Auto-fixable ESLint rules that nudge and enforce compat adoption across large frontend teams.</p>
          <ul class="pkg-bullets">
            <li>${counts.eslintRules} fixable rules covering hooks, icons, and utilities</li>
            <li>Ships with <code>recommended</code> (warn) and <code>strict</code> (error) configs</li>
            <li>Preserves aliases and keeps unmapped Fluent UI imports intact</li>
          </ul>
        </div>
        <div class="pkg-card-foot">
          <a class="pkg-link" href="./api/?category=ESLint%20Plugin">View Rules →</a>
          <a class="pkg-link" href="./guides/#eslint-enforcement">Config Guide →</a>
        </div>
      </article>
    </div>
  </div>
</section>

<section class="section" id="reliability" aria-labelledby="reliability-title">
  <div class="container">
    <div class="section-heading">
      <p class="eyebrow">Architecture &amp; Reliability</p>
      <h2 id="reliability-title">Built for production Fluent UI apps</h2>
      <p class="lede">Every primitive is audited for StrictMode semantics, server-side rendering, and memory-leak resistance.</p>
    </div>

    <ul class="fact-list">
      <li>
        <span class="fact-metric">React StrictMode</span>
        <strong>Safe under double-mount checks</strong>
        <span class="fact-desc">Hooks like <code>useAsync</code> recover cleanly if React 18/19 StrictMode mounts, cleans up, and immediately remounts an effect.</span>
      </li>
      <li>
        <span class="fact-metric">SSR &amp; Hydration</span>
        <strong>No browser-global assumptions</strong>
        <span class="fact-desc"><code>useIsomorphicLayoutEffect</code>, <code>useId</code>, and <code>getWindow</code> prevent <code>window is not defined</code> and layout-effect warnings.</span>
      </li>
      <li>
        <span class="fact-metric">Property-Based Tests</span>
        <strong>Verified edge-case invariants</strong>
        <span class="fact-desc">Unit and fuzz/property tests validate timer disposal, WeakMap memoization caps, and event-listener cleanup under load.</span>
      </li>
    </ul>
  </div>
</section>

<section class="section" id="articles" aria-labelledby="articles-title">
  <div class="container">
    <div class="section-heading">
      <p class="eyebrow">Engineering Notes &amp; Deep Dives</p>
      <h2 id="articles-title">Recent articles</h2>
      <p class="lede">Architecture write-ups and per-API guides rendered directly from the repository.</p>
    </div>

    <ul class="row-list">
      ${featuredArticles
        .map(
          (a) => `<li>
        <a href="./blog/${escapeHtml(a.slug)}/">
          <strong>${escapeHtml(a.title)}</strong>
          <span class="row-summary">${escapeHtml(a.excerpt)}</span>
          <span class="row-tag">${escapeHtml(a.series)} · ${a.readingMinutes} min</span>
        </a>
      </li>`
        )
        .join('\n      ')}
    </ul>

    <div class="hero-actions" style="margin-top: 1.5rem;">
      <a class="button button-secondary" href="./blog/">Read all ${articles.length} articles →</a>
    </div>
  </div>
</section>
`;
}

function renderApiCard(item) {
  const id = slugify(`${item.category}-${item.name}`);
  const searchCorpus = [
    item.name,
    item.category,
    item.packageName,
    item.summary,
    item.description,
    ...(item.signatures || []),
    ...(item.coveredSymbols || []),
  ]
    .filter(Boolean)
    .join(' ');

  const descParagraphs = String(item.description || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const remainingDesc =
    descParagraphs.length > 1 ? descParagraphs.slice(1).join('\n\n') : '';
  const extraDescHtml = remainingDesc
    ? renderMarkdown(remainingDesc, { stripTitle: false }).html
    : '';

  const signatureCode = (item.signatures || []).join('\n');

  const paramsHtml =
    item.params && item.params.length > 0
      ? `<h3 class="api-subhead">Parameters</h3>
      <dl class="api-params">
        ${item.params
          .map(
            (p) => `<div class="api-param-row">
          <dt>${escapeHtml(p.name)}</dt>
          <dd>${renderInline(p.description)}</dd>
        </div>`
          )
          .join('\n        ')}
      </dl>`
      : '';

  const returnsHtml = item.returns
    ? `<h3 class="api-subhead">Returns</h3><p class="api-card-desc">${renderInline(item.returns)}</p>`
    : '';

  const methodsHtml =
    item.methods && item.methods.length > 0
      ? `<h3 class="api-subhead">Public Methods</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Method</th><th>Description</th></tr></thead>
          <tbody>
            ${item.methods
              .map(
                (m) => `<tr>
              <td><code>${escapeHtml(m.signatures[0])}</code></td>
              <td>${renderInline(m.summary || '—')}</td>
            </tr>`
              )
              .join('\n            ')}
          </tbody>
        </table>
      </div>`
      : '';

  const mappingsHtml =
    item.mappings && item.mappings.length > 0
      ? `<h3 class="api-subhead">Default Import Mappings</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Source Package</th><th>Target Package</th><th>Mapped Exports</th></tr></thead>
          <tbody>
            ${item.mappings
              .map(
                (m) => `<tr>
              <td><code>${escapeHtml(m.from)}</code></td>
              <td><code>${escapeHtml(m.to)}</code></td>
              <td>${Object.entries(m.exports || {})
                .map(([k, v]) => (k === v ? `<code>${escapeHtml(k)}</code>` : `<code>${escapeHtml(k)} → ${escapeHtml(v)}</code>`))
                .join(', ')}</td>
            </tr>`
              )
              .join('\n            ')}
          </tbody>
        </table>
      </div>`
      : '';

  const coveredSymbolsHtml =
    item.coveredSymbols && item.coveredSymbols.length > 0
      ? `<h3 class="api-subhead">Covered Symbols</h3>
      <p class="api-card-desc">${item.coveredSymbols
        .map((s) => `<code>${escapeHtml(s)}</code>`)
        .join(' ')}</p>`
      : '';

  const examplesHtml =
    item.examples && item.examples.length > 0
      ? `<h3 class="api-subhead">Example</h3>
      ${renderCodeBlock(item.examples[0].code, item.examples[0].lang || 'tsx')}`
      : '';

  const deprecatedBanner = item.deprecated
    ? `<div class="callout"><strong>Deprecated</strong><p>${renderInline(item.deprecated)}</p></div>`
    : '';

  return `<article class="api-card" id="${escapeHtml(id)}" data-api-card data-category="${escapeHtml(
    item.category
  )}" data-search="${escapeHtml(searchCorpus)}">
  <div class="api-card-head">
    <div class="api-card-title">
      <h2>${escapeHtml(item.name)}</h2>
      <span class="pill">${escapeHtml(item.category)}</span>
      ${item.fixable ? '<span class="pill pill-accent">Auto-fixable</span>' : ''}
    </div>
    <span class="api-card-pkg">${escapeHtml(item.packageName)}</span>
  </div>

  ${deprecatedBanner}

  <p class="api-card-summary">${renderInline(item.summary)}</p>
  ${extraDescHtml ? `<div class="api-card-desc">${extraDescHtml}</div>` : ''}

  <h3 class="api-subhead">Import &amp; Signature</h3>
  ${renderCodeBlock(`${item.importStatement}\n\n${signatureCode}`, 'ts', {
    label: item.file || 'TS',
  })}

  ${paramsHtml}
  ${returnsHtml}
  ${methodsHtml}
  ${mappingsHtml}
  ${coveredSymbolsHtml}
  ${examplesHtml}
</article>`;
}

export function renderApiPage(api) {
  const categories = [
    'All',
    'Components',
    'Hooks',
    'Utilities',
    'Types',
    'Webpack Plugin',
    'ESLint Plugin',
  ];

  const categoryCounts = Object.fromEntries(
    categories.map((cat) => [
      cat,
      cat === 'All'
        ? api.allItems.length
        : api.allItems.filter((item) => item.category === cat).length,
    ])
  );

  const groupedForSidebar = categories
    .filter((c) => c !== 'All')
    .map((cat) => ({
      cat,
      items: api.allItems.filter((item) => item.category === cat),
    }))
    .filter((g) => g.items.length > 0);

  return `
<div class="page-hero">
  <div class="container">
    <p class="eyebrow">Extracted Directly From Source</p>
    <h1>API Reference</h1>
    <p class="lede">
      Every public component, hook, utility, type, Webpack plugin option, and ESLint rule across all three <code>@cascadiacollections/*</code> packages. Press <code>/</code> anywhere to search.
    </p>
  </div>
</div>

<div class="container" data-api-explorer>
  <div class="api-toolbar">
    <div class="api-search-wrap">
      <input
        type="search"
        class="api-search"
        data-api-search
        placeholder="Filter by symbol, hook, option, or keyword (e.g. useAsync, bundleIcon, WeakMap)…"
        aria-label="Search API reference"
        autocomplete="off"
      >
      <span class="api-search-kbd" aria-hidden="true">/</span>
    </div>

    <div class="filter-pills" role="group" aria-label="Filter by category">
      ${categories
        .map(
          (cat) => `<button type="button" class="filter-pill" data-api-filter="${escapeHtml(
            cat
          )}" aria-pressed="${cat === 'All' ? 'true' : 'false'}">${escapeHtml(cat)} (${
            categoryCounts[cat]
          })</button>`
        )
        .join('\n      ')}
    </div>

    <p class="api-status" data-api-status aria-live="polite">
      Showing all ${api.allItems.length} exported symbols, plugins &amp; rules
    </p>
  </div>

  <div class="api-layout">
    <aside class="api-sidebar" aria-label="API Index">
      <div class="api-sidebar-inner">
        ${groupedForSidebar
          .map(
            (group) => `<div class="api-sidebar-group">
          <p class="api-sidebar-title">${escapeHtml(group.cat)}</p>
          <ul>
            ${group.items
              .map((item) => {
                const id = slugify(`${item.category}-${item.name}`);
                return `<li data-api-nav data-category="${escapeHtml(
                  item.category
                )}" data-search="${escapeHtml(`${item.name} ${item.summary}`)}"><a href="#${escapeHtml(
                  id
                )}">${escapeHtml(item.name)}</a></li>`;
              })
              .join('\n            ')}
          </ul>
        </div>`
          )
          .join('\n        ')}
      </div>
    </aside>

    <div class="api-cards">
      ${api.allItems.map((item) => renderApiCard(item)).join('\n      ')}
      <div class="api-empty" data-api-empty hidden>
        No matching API symbols found. Try clearing the search filter or selecting <strong>All</strong>.
      </div>
    </div>
  </div>
</div>
`;
}

export function renderGuidesPage(api) {
  const toc = [
    { id: 'registry-install', label: '1. Registry & Installation' },
    { id: 'webpack-plugin', label: '2. Zero-Code-Change Webpack Plugin' },
    { id: 'eslint-enforcement', label: '3. ESLint Guardrails' },
    { id: 'manual-patterns', label: '4. Incremental Migration Patterns' },
    { id: 'react-19-checklist', label: '5. React 16 → 19 Upgrade Checklist' },
  ];

  const mappingRows = api.webpack.mappings
    .flatMap((m) =>
      Object.entries(m.exports || {}).map(
        ([fromExport, toExport]) =>
          `<tr><td><code>${escapeHtml(m.from)}</code></td><td><code>${escapeHtml(
            fromExport
          )}</code></td><td><code>${escapeHtml(m.to)}</code></td><td><code>${escapeHtml(
            toExport
          )}</code></td></tr>`
      )
    )
    .join('\n');

  const ruleRows = api.eslint.items
    .map(
      (r) =>
        `<tr><td><code>${escapeHtml(r.name)}</code></td><td>${escapeHtml(r.summary)}</td><td>${
          r.fixable ? 'Yes (`--fix`)' : 'No'
        }</td></tr>`
    )
    .join('\n');

  return `
<div class="page-hero">
  <div class="container">
    <p class="eyebrow">Fluent UI v8 → v9 Playbook</p>
    <h1>Migration Guide</h1>
    <p class="lede">
      Adopt <code>@cascadiacollections/fluentui-compat</code> incrementally—from a single hook to automated Webpack rewriting and CI lint enforcement.
    </p>
  </div>
</div>

<div class="container prose-layout">
  <article class="prose">
    <h2 id="registry-install">1. Registry &amp; Installation</h2>
    <p>
      All packages are published under the <code>@cascadiacollections</code> scope on GitHub Packages. Add the scope mapping to your project <code>.npmrc</code> first:
    </p>
    ${renderCodeBlock(`@cascadiacollections:registry=https://npm.pkg.github.com`, 'ini', {
      label: '.npmrc',
    })}
    <p>Install the core compatibility package alongside whichever migration helpers fit your stack:</p>
    ${renderCodeBlock(
      `# Core runtime (React 16.14 - 19.x)
npm install @cascadiacollections/fluentui-compat

# Optional: zero-code-change Webpack 4/5 import rewriter
npm install --save-dev @cascadiacollections/fluentui-compat-webpack-plugin

# Optional: auto-fixable ESLint rules
npm install --save-dev @cascadiacollections/eslint-plugin-fluentui-compat`,
      'bash',
      { label: 'BASH' }
    )}

    <div class="callout">
      <strong>Peer Dependencies</strong>
      <p><code>react</code> and <code>react-dom</code> (<code>&gt;=16.14.0 &lt;20.0.0</code>) are required. Fluent UI peer packages (<code>@fluentui/react-icons</code>, <code>@fluentui/react-shared-contexts</code>, <code>@fluentui/react-components</code>) are only needed for the components you actually import.</p>
    </div>

    <h2 id="webpack-plugin">2. Zero-Code-Change Webpack Plugin</h2>
    <p>
      When migrating a large codebase, rewriting hundreds of import statements by hand creates noisy diffs and merge conflicts. <code>@cascadiacollections/fluentui-compat-webpack-plugin</code> rewrites mapped exports at bundle time using Babel AST splitting plus Webpack module resolution hooks.
    </p>
    ${renderCodeBlock(
      `// webpack.config.js
const FluentUICompatPlugin = require('@cascadiacollections/fluentui-compat-webpack-plugin');

module.exports = {
  plugins: [
    new FluentUICompatPlugin({
      verbose: process.env.NODE_ENV === 'development',
    }),
  ],
};`,
      'js',
      { label: 'webpack.config.js' }
    )}

    <h3>Default Mappings (Extracted From Source)</h3>
    <p>
      Without any custom configuration, the plugin automatically rewrites the following exports while leaving unmapped imports untouched:
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>From Package</th><th>Original Symbol</th><th>To Package</th><th>Compat Symbol</th></tr>
        </thead>
        <tbody>
          ${mappingRows || '<tr><td colspan="4">See API Reference for custom mapping options.</td></tr>'}
        </tbody>
      </table>
    </div>

    <h2 id="eslint-enforcement">3. ESLint Guardrails</h2>
    <p>
      Once teams start adopting compat primitives directly in source files, <code>@cascadiacollections/eslint-plugin-fluentui-compat</code> prevents regressions and offers <code>eslint --fix</code> codemod behavior.
    </p>
    ${renderCodeBlock(
      `{
  "extends": [
    "plugin:@cascadiacollections/fluentui-compat/recommended"
  ]
}`,
      'json',
      { label: '.eslintrc.json' }
    )}
    <p>Switch <code>recommended</code> (warnings) to <code>strict</code> (errors) once your migration is complete.</p>

    <div class="table-wrap">
      <table>
        <thead>
          <tr><th>Rule</th><th>Purpose</th><th>Auto-Fix</th></tr>
        </thead>
        <tbody>
          ${ruleRows}
        </tbody>
      </table>
    </div>

    <h2 id="manual-patterns">4. Incremental Migration Patterns</h2>

    <h3>Replace manual Async &amp; setTimeout cleanup</h3>
    <p>
      Swap class-style <code>new Async()</code> refs or unguarded <code>window.setTimeout</code> calls for <code>useAsync()</code> or <code>useSetTimeout()</code> so every timer is disposed automatically on unmount.
    </p>
    ${renderCodeBlock(
      `import { useAsync } from '@cascadiacollections/fluentui-compat';

export function AutoSaveNotice({ onDismiss }: { onDismiss: () => void }) {
  const async = useAsync();
  const scheduleHide = () => async.setTimeout(onDismiss, 3000);
  return <button onClick={scheduleHide}>Save</button>;
}`,
      'tsx',
      { label: 'TSX' }
    )}

    <h3>Deduplicate Fluent UI v9 providers</h3>
    <p>
      Shared widgets that may render either standalone or inside a host Fluent UI v9 app can use <code>SmartFluentProvider</code>—or <code>FluentThemeConsumer</code> when only lightweight theme token overrides are needed.
    </p>
    ${renderCodeBlock(
      `import { SmartFluentProvider, FluentThemeConsumer } from '@cascadiacollections/fluentui-compat';
import { webLightTheme } from '@fluentui/react-components';

// Full provider that detects redundant nesting
<SmartFluentProvider theme={webLightTheme}>
  <Dashboard />
</SmartFluentProvider>

// Lightweight token override without full provider overhead
<FluentThemeConsumer themeOverrides={{ colorBrandBackground: '#0a2620' }}>
  <AccentBanner />
</FluentThemeConsumer>`,
      'tsx',
      { label: 'TSX' }
    )}

    <h3>Stabilize callbacks &amp; DOM event listeners</h3>
    <p>
      Pair <code>useEventCallback</code> with memoized children and use <code>useOnEvent</code> for <code>window</code>, <code>document</code>, or element listeners to eliminate stale closures and listener churn.
    </p>
    ${renderCodeBlock(
      `import { getWindow, useEventCallback, useOnEvent } from '@cascadiacollections/fluentui-compat';

function ResizeObserverDemo({ onBreakpoint }: { onBreakpoint: (narrow: boolean) => void }) {
  const handleResize = useEventCallback(() => {
    const win = getWindow();
    if (win) onBreakpoint(win.innerWidth < 768);
  });

  useOnEvent(getWindow(), 'resize', handleResize, { passive: true });
  return null;
}`,
      'tsx',
      { label: 'TSX' }
    )}

    <h2 id="react-19-checklist">5. React 16 → 19 Upgrade Checklist</h2>
    <ul>
      <li><strong>Audit timers &amp; subscriptions:</strong> Replace manual <code>Async</code> / <code>addEventListener</code> calls with <code>useAsync</code>, <code>useSetTimeout</code>, and <code>useOnEvent</code> so React 18/19 StrictMode double-invocations never leave disposed instances or duplicate listeners.</li>
      <li><strong>Eliminate SSR layout warnings:</strong> Swap raw <code>useLayoutEffect</code> for <code>useIsomorphicLayoutEffect</code> and direct <code>window</code> reads for <code>getWindow()</code>.</li>
      <li><strong>Stabilize boolean &amp; callback identities:</strong> Adopt <code>useBoolean</code>, <code>useConst</code>, and <code>useEventCallback</code> to avoid cascade re-renders in memoized Fluent UI trees.</li>
      <li><strong>Lock in with CI:</strong> Enable <code>plugin:@cascadiacollections/fluentui-compat/strict</code> and review the <a href="../api/">full API Reference</a> for every available utility.</li>
    </ul>
  </article>

  <aside class="toc-sidebar" aria-label="On this page">
    <div class="toc-box">
      <h2>On This Page</h2>
      <ul>
        ${toc
          .map((item) => `<li><a href="#${escapeHtml(item.id)}">${escapeHtml(item.label)}</a></li>`)
          .join('\n        ')}
      </ul>
    </div>
  </aside>
</div>
`;
}

export function renderBlogIndexPage(articles) {
  const seriesCounts = {
    All: articles.length,
    'Engineering Series': articles.filter((a) => a.series === 'Engineering Series').length,
    'API Deep Dive': articles.filter((a) => a.series === 'API Deep Dive').length,
  };

  return `
<div class="page-hero">
  <div class="container">
    <p class="eyebrow">Engineering Notes</p>
    <h1>Articles &amp; Deep Dives</h1>
    <p class="lede">
      Performance investigations, architecture essays, and per-API guides built directly from <code>blog/</code> and <code>blog-posts/</code>.
    </p>
  </div>
</div>

<section class="container" style="padding-top: 1.75rem; padding-bottom: 4.5rem;" data-blog-list>
  <div class="filter-pills" role="group" aria-label="Filter articles by series" style="margin-bottom: 1.5rem;">
    ${Object.entries(seriesCounts)
      .map(
        ([label, count]) =>
          `<button type="button" class="filter-pill" data-blog-filter="${escapeHtml(label)}" aria-pressed="${
            label === 'All' ? 'true' : 'false'
          }">${escapeHtml(label)} (${count})</button>`
      )
      .join('\n    ')}
  </div>

  <ul class="row-list">
    ${articles
      .map(
        (article) => `<li data-blog-item data-series="${escapeHtml(article.series)}">
      <a href="./${escapeHtml(article.slug)}/">
        <strong>${escapeHtml(article.title)}</strong>
        <span class="row-summary">${escapeHtml(article.excerpt)}</span>
        <span class="row-tag">${escapeHtml(article.series)} · ${article.readingMinutes} min</span>
      </a>
    </li>`
      )
      .join('\n    ')}
  </ul>
</section>
`;
}

export function renderBlogArticlePage(article, prevArticle, nextArticle) {
  const tocHtml =
    article.headings.length > 0
      ? `<aside class="toc-sidebar" aria-label="Table of contents">
    <div class="toc-box">
      <h2>Contents</h2>
      <ul>
        ${article.headings
          .map(
            (h) =>
              `<li class="toc-h${h.level}"><a href="#${escapeHtml(h.id)}">${escapeHtml(h.text)}</a></li>`
          )
          .join('\n        ')}
      </ul>
    </div>
  </aside>`
      : '';

  return `
<div class="page-hero">
  <div class="container">
    <p class="eyebrow"><a href="../" style="text-decoration: none;">← All Articles</a> · ${escapeHtml(article.series)}</p>
    <h1>${escapeHtml(article.title)}</h1>
    <div class="article-meta">
      <span>${article.readingMinutes} min read</span>
      <span>${article.wordCount.toLocaleString('en-US')} words</span>
      <span>Source: <code>${escapeHtml(article.sourcePath)}</code></span>
    </div>
  </div>
</div>

<div class="container prose-layout">
  <article class="prose">
    ${article.html}

    <nav class="article-nav" aria-label="Adjacent articles">
      ${
        prevArticle
          ? `<a href="../${escapeHtml(prevArticle.slug)}/">
        <span>← Previous</span>
        <strong>${escapeHtml(prevArticle.title)}</strong>
      </a>`
          : '<div></div>'
      }
      ${
        nextArticle
          ? `<a href="../${escapeHtml(nextArticle.slug)}/">
        <span>Next →</span>
        <strong>${escapeHtml(nextArticle.title)}</strong>
      </a>`
          : ''
      }
    </nav>
  </article>

  ${tocHtml}
</div>
`;
}

export function renderNotFoundPage(basePath) {
  const homeHref = basePath.endsWith('/') ? basePath : `${basePath}/`;
  return `
<section class="container not-found">
  <p class="eyebrow">HTTP 404</p>
  <h1>Page not found</h1>
  <p class="lede">The documentation page you requested doesn&rsquo;t exist or moved when we retired DocFX.</p>
  <div class="hero-actions">
    <a class="button button-primary" href="${escapeHtml(homeHref)}">Back to Overview</a>
    <a class="button button-secondary" href="${escapeHtml(homeHref)}api/">Search API Reference</a>
    <a class="button button-secondary" href="${REPO_URL}">GitHub Repository ↗</a>
  </div>
</section>
`;
}
