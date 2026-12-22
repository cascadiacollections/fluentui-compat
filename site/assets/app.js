/* Progressive enhancement for fluentui-compat static site */
(() => {
  'use strict';

  // 1. Theme switcher (system -> light -> dark)
  const STORAGE_KEY = 'fui-compat-theme';
  const root = document.documentElement;
  const themeBtn = document.querySelector('[data-theme-toggle]');

  function currentThemePref() {
    try {
      const q = new URLSearchParams(window.location.search).get('theme');
      if (q === 'light' || q === 'dark') return q;
      return localStorage.getItem(STORAGE_KEY) || 'system';
    } catch {
      return 'system';
    }
  }

  function applyTheme(pref) {
    if (pref === 'light' || pref === 'dark') {
      root.setAttribute('data-theme', pref);
    } else {
      root.removeAttribute('data-theme');
    }
    if (themeBtn) {
      const labels = { system: 'Theme: Auto', light: 'Theme: Light', dark: 'Theme: Dark' };
      themeBtn.textContent = labels[pref] || 'Theme: Auto';
      themeBtn.setAttribute('aria-label', `Switch color theme (current: ${pref})`);
    }
  }

  applyTheme(currentThemePref());

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const order = ['system', 'light', 'dark'];
      const cur = currentThemePref();
      const next = order[(order.indexOf(cur) + 1) % order.length];
      try {
        if (next === 'system') localStorage.removeItem(STORAGE_KEY);
        else localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      applyTheme(next);
    });
  }

  // 2. Copy to clipboard buttons
  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }

  document.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-copy]');
    if (!btn) return;
    const raw = btn.getAttribute('data-copy') || '';
    const original = btn.dataset.originalLabel || btn.textContent;
    btn.dataset.originalLabel = original;
    copyText(raw)
      .then(() => {
        btn.textContent = 'Copied';
        btn.classList.add('is-copied');
        window.setTimeout(() => {
          btn.textContent = original;
          btn.classList.remove('is-copied');
        }, 1600);
      })
      .catch(() => {
        btn.textContent = 'Error';
        window.setTimeout(() => {
          btn.textContent = original;
        }, 1600);
      });
  });

  // 3. Package manager install switcher (npm / pnpm / yarn)
  const pmContainers = document.querySelectorAll('[data-pm-switcher]');
  pmContainers.forEach((container) => {
    const tabs = container.querySelectorAll('[data-pm]');
    const cmdEl = container.querySelector('[data-pm-cmd]');
    const copyEl = container.querySelector('[data-pm-copy]');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const cmd = tab.getAttribute('data-cmd') || '';
        tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        if (cmdEl) cmdEl.textContent = cmd;
        if (copyEl) copyEl.setAttribute('data-copy', cmd);
      });
    });
  });

  // 4. Before / After migration showcase tabs
  const showcaseRoot = document.querySelector('[data-showcase]');
  if (showcaseRoot) {
    const tabs = showcaseRoot.querySelectorAll('[data-showcase-tab]');
    const panels = showcaseRoot.querySelectorAll('[data-showcase-panel]');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.getAttribute('data-showcase-tab');
        tabs.forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        panels.forEach((p) => {
          const match = p.getAttribute('data-showcase-panel') === target;
          p.hidden = !match;
        });
      });
    });
  }

  // 5. API Reference search & category filter
  const apiRoot = document.querySelector('[data-api-explorer]');
  if (apiRoot) {
    const searchInput = apiRoot.querySelector('[data-api-search]');
    const filterBtns = apiRoot.querySelectorAll('[data-api-filter]');
    const cards = Array.from(apiRoot.querySelectorAll('[data-api-card]'));
    const sidebarItems = Array.from(apiRoot.querySelectorAll('[data-api-nav]'));
    const statusEl = apiRoot.querySelector('[data-api-status]');
    const emptyEl = apiRoot.querySelector('[data-api-empty]');

    let activeCategory = 'All';

    const params = new URLSearchParams(window.location.search);
    if (params.get('category')) {
      activeCategory = params.get('category');
    }
    if (params.get('q') && searchInput) {
      searchInput.value = params.get('q');
    }

    function applyFilter() {
      const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
      let visible = 0;

      cards.forEach((card) => {
        const cat = card.getAttribute('data-category') || '';
        const haystack = (card.getAttribute('data-search') || '').toLowerCase();
        const catMatch = activeCategory === 'All' || cat === activeCategory;
        const textMatch = !q || haystack.includes(q);
        const show = catMatch && textMatch;
        card.hidden = !show;
        if (show) visible++;
      });

      sidebarItems.forEach((item) => {
        const cat = item.getAttribute('data-category') || '';
        const haystack = (item.getAttribute('data-search') || '').toLowerCase();
        const catMatch = activeCategory === 'All' || cat === activeCategory;
        const textMatch = !q || haystack.includes(q);
        item.hidden = !(catMatch && textMatch);
      });

      filterBtns.forEach((btn) => {
        btn.setAttribute(
          'aria-pressed',
          String(btn.getAttribute('data-api-filter') === activeCategory)
        );
      });

      if (statusEl) {
        const total = cards.length;
        statusEl.textContent =
          visible === total
            ? `Showing all ${total} exported symbols, plugins & rules`
            : `Showing ${visible} of ${total} items${activeCategory !== 'All' ? ` in ${activeCategory}` : ''}${q ? ` matching "${q}"` : ''}`;
      }
      if (emptyEl) {
        emptyEl.hidden = visible > 0;
      }
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-api-filter') || 'All';
        applyFilter();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', applyFilter);
      document.addEventListener('keydown', (e) => {
        if (
          e.key === '/' &&
          document.activeElement !== searchInput &&
          !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')
        ) {
          e.preventDefault();
          searchInput.focus();
        } else if (e.key === 'Escape' && document.activeElement === searchInput) {
          searchInput.value = '';
          applyFilter();
          searchInput.blur();
        }
      });
    }

    applyFilter();
  }

  // 6. Blog category filter
  const blogRoot = document.querySelector('[data-blog-list]');
  if (blogRoot) {
    const filterBtns = blogRoot.querySelectorAll('[data-blog-filter]');
    const rows = Array.from(blogRoot.querySelectorAll('[data-blog-item]'));
    let activeSeries = 'All';

    function updateBlogFilter() {
      rows.forEach((row) => {
        const series = row.getAttribute('data-series') || '';
        row.hidden = !(activeSeries === 'All' || series === activeSeries);
      });
      filterBtns.forEach((btn) => {
        btn.setAttribute(
          'aria-pressed',
          String(btn.getAttribute('data-blog-filter') === activeSeries)
        );
      });
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSeries = btn.getAttribute('data-blog-filter') || 'All';
        updateBlogFilter();
      });
    });
    updateBlogFilter();
  }
})();
