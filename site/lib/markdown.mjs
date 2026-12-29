/**
 * Zero-dependency Markdown renderer and lightweight syntax highlighter
 * for the fluentui-compat static documentation site.
 */

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripHtmlTags(input) {
  let out = '';
  let inTag = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '<') {
      inTag = true;
      continue;
    }
    if (ch === '>') {
      inTag = false;
      continue;
    }
    if (!inTag) {
      out += ch;
    }
  }
  return out;
}

export function slugify(text) {
  return stripHtmlTags(String(text ?? ''))
    .toLowerCase()
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';
}

const TS_KEYWORDS = new Set([
  'import', 'export', 'from', 'default', 'as', 'type', 'interface', 'class',
  'extends', 'implements', 'function', 'const', 'let', 'var', 'return',
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue',
  'try', 'catch', 'finally', 'throw', 'new', 'typeof', 'instanceof', 'in',
  'of', 'void', 'null', 'undefined', 'true', 'false', 'async', 'await',
  'readonly', 'private', 'public', 'protected', 'static', 'keyof', 'infer',
  'declare', 'module', 'require',
]);

const BASH_CMDS = new Set([
  'npm', 'pnpm', 'yarn', 'npx', 'node', 'git', 'rush', 'gh', 'echo', 'cd',
  'mkdir', 'cp', 'rm', 'export',
]);

/**
 * Lightweight, safe token-based syntax highlighter for TS/JS/JSX/TSX, bash, and JSON.
 * Produces spans with semantic `.tok-*` classes.
 */
export function highlightCode(code, lang = '') {
  const normalized = (lang || '').toLowerCase().trim();
  const src = String(code ?? '');

  if (normalized === 'bash' || normalized === 'sh' || normalized === 'shell' || normalized === 'zsh') {
    const tokenRe = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|--?[a-zA-Z0-9-]+|\b[a-zA-Z0-9_@/-]+\b)/g;
    return src
      .split('\n')
      .map((line) => {
        if (/^\s*#/.test(line)) {
          return `<span class="tok-comment">${escapeHtml(line)}</span>`;
        }
        let out = '';
        let last = 0;
        for (const m of line.matchAll(tokenRe)) {
          out += escapeHtml(line.slice(last, m.index));
          const tok = m[0];
          if (tok.startsWith('"') || tok.startsWith("'")) {
            out += `<span class="tok-string">${escapeHtml(tok)}</span>`;
          } else if (tok.startsWith('-')) {
            out += `<span class="tok-flag">${escapeHtml(tok)}</span>`;
          } else if (
            (m.index === 0 || /^\s+$/.test(line.slice(0, m.index))) &&
            BASH_CMDS.has(tok)
          ) {
            out += `<span class="tok-keyword">${escapeHtml(tok)}</span>`;
          } else {
            out += escapeHtml(tok);
          }
          last = m.index + tok.length;
        }
        return out + escapeHtml(line.slice(last));
      })
      .join('\n');
  }

  if (normalized === 'json' || normalized === 'jsonc') {
    const tokenRe = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\.)*"\s*:|"(?:[^"\\]|\\.)*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?\b)/g;
    let out = '';
    let last = 0;
    for (const m of src.matchAll(tokenRe)) {
      out += escapeHtml(src.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith('//') || tok.startsWith('/*')) {
        out += `<span class="tok-comment">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith('"') && tok.endsWith(':')) {
        const keyPart = tok.slice(0, -1);
        out += `<span class="tok-prop">${escapeHtml(keyPart)}</span>:`;
      } else if (tok.startsWith('"')) {
        out += `<span class="tok-string">${escapeHtml(tok)}</span>`;
      } else if (/^(true|false|null)$/.test(tok)) {
        out += `<span class="tok-keyword">${escapeHtml(tok)}</span>`;
      } else {
        out += `<span class="tok-number">${escapeHtml(tok)}</span>`;
      }
      last = m.index + tok.length;
    }
    return out + escapeHtml(src.slice(last));
  }

  if (
    normalized === 'ts' ||
    normalized === 'tsx' ||
    normalized === 'typescript' ||
    normalized === 'js' ||
    normalized === 'jsx' ||
    normalized === 'javascript' ||
    normalized === 'mjs' ||
    normalized === 'cjs'
  ) {
    const tokenRe =
      /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:[^`\\]|\\.)*`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b\d+(?:\.\d+)?\b|\b[A-Z][A-Za-z0-9_]*\b|\b[a-z_$][A-Za-z0-9_$]*\b)/g;
    let out = '';
    let last = 0;
    for (const m of src.matchAll(tokenRe)) {
      out += escapeHtml(src.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith('//') || tok.startsWith('/*')) {
        out += `<span class="tok-comment">${escapeHtml(tok)}</span>`;
      } else if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('`')) {
        out += `<span class="tok-string">${escapeHtml(tok)}</span>`;
      } else if (/^\d/.test(tok)) {
        out += `<span class="tok-number">${escapeHtml(tok)}</span>`;
      } else if (TS_KEYWORDS.has(tok)) {
        out += `<span class="tok-keyword">${escapeHtml(tok)}</span>`;
      } else if (/^[A-Z]/.test(tok)) {
        out += `<span class="tok-type">${escapeHtml(tok)}</span>`;
      } else {
        const nextChar = src[m.index + tok.length];
        if (nextChar === '(') {
          out += `<span class="tok-fn">${escapeHtml(tok)}</span>`;
        } else {
          out += escapeHtml(tok);
        }
      }
      last = m.index + tok.length;
    }
    return out + escapeHtml(src.slice(last));
  }

  return escapeHtml(src);
}

/**
 * Render a styled, copyable code block.
 */
export function renderCodeBlock(code, lang = '', options = {}) {
  const cleanCode = String(code ?? '').replace(/\n$/, '');
  const label = options.label || (lang ? lang.toUpperCase() : 'CODE');
  const highlighted = highlightCode(cleanCode, lang);
  const encodedRaw = escapeHtml(cleanCode);
  return `<div class="code-block">
  <div class="code-block-head">
    <span class="code-lang">${escapeHtml(label)}</span>
    <button type="button" class="copy-btn" data-copy="${encodedRaw}" aria-label="Copy code">Copy</button>
  </div>
  <pre><code class="language-${escapeHtml(lang || 'text')}">${highlighted}</code></pre>
</div>`;
}

function unescapeHtmlEntities(str) {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

function isSafeHref(href) {
  const normalized = String(href ?? '').replace(/[\u0000-\u0020]+/g, '');
  if (!normalized) return false;
  // Reject protocol-relative URLs including browser backslash variants (//, /\, \/, \\).
  if (/^[\\/]{2}/.test(normalized)) {
    return false;
  }
  if (
    normalized.startsWith('#') ||
    normalized.startsWith('/') ||
    normalized.startsWith('./') ||
    normalized.startsWith('../')
  ) {
    return true;
  }
  const schemeMatch = normalized.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (!schemeMatch) {
    // Relative path without a scheme
    return true;
  }
  const scheme = schemeMatch[1].toLowerCase();
  return scheme === 'http' || scheme === 'https' || scheme === 'mailto';
}

/**
 * Render inline markdown (code spans, links, strong, emphasis).
 */
export function renderInline(text, options = {}) {
  const codePlaceholders = [];
  const linkPlaceholders = [];
  let work = String(text ?? '');

  // Protect inline code spans first
  work = work.replace(/`([^`]+)`/g, (_m, inner) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(`<code>${escapeHtml(inner)}</code>`);
    return `\u0000CODE${idx}\u0000`;
  });

  // Escape raw HTML in remaining prose
  work = escapeHtml(work);

  // Markdown links: [label](href). Protect the opening <a ...> tag with a placeholder
  // so emphasis regexes below cannot corrupt underscores or asterisks inside URLs.
  work = work.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, (_m, label, rawHref) => {
    let href = unescapeHtmlEntities(rawHref);
    if (options.rewriteLink) {
      href = options.rewriteLink(href);
    }
    if (!isSafeHref(href)) {
      return label;
    }
    const isExternal = /^https?:\/\//i.test(href);
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
    const idx = linkPlaceholders.length;
    linkPlaceholders.push(`<a href="${escapeHtml(href)}"${attrs}>`);
    return `\u0000LINK${idx}\u0000${label}</a>`;
  });

  // Bold + italic
  work = work.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
  work = work.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  work = work.replace(/(^|[^\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
  work = work.replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');

  // Restore protected link opening tags and inline code spans
  work = work.replace(/\u0000LINK(\d+)\u0000/g, (_m, idx) => linkPlaceholders[Number(idx)] || '');
  work = work.replace(/\u0000CODE(\d+)\u0000/g, (_m, idx) => codePlaceholders[Number(idx)] || '');

  return work;
}

const FENCE_OPEN_RE = /^```([a-zA-Z0-9_-]*)\s*$/;
const HEADING_RE = /^(#{1,6})\s+(.+?)\s*#*$/;

/**
 * Render a Markdown document into HTML + extracted headings & metadata.
 */
export function renderMarkdown(markdown, options = {}) {
  const lines = String(markdown ?? '').replace(/\r\n/g, '\n').split('\n');
  const html = [];
  const headings = [];
  const seenIds = new Map();
  let title = '';
  let excerpt = '';
  let i = 0;

  const uniqueId = (base) => {
    const count = seenIds.get(base) || 0;
    seenIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  const skipFirstH1 = Boolean(options.stripTitle);

  while (i < lines.length) {
    const line = lines[i];

    // Blank line
    if (/^\s*$/.test(line)) {
      i++;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(FENCE_OPEN_RE);
    if (fenceMatch) {
      const lang = fenceMatch[1] || '';
      const buf = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      i++; // consume closing ```
      html.push(renderCodeBlock(buf.join('\n'), lang));
      continue;
    }

    // Horizontal rule
    if (/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      html.push('<hr>');
      i++;
      continue;
    }

    // Heading
    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const rawText = headingMatch[2].trim();
      if (level === 1 && !title) {
        title = rawText.replace(/`([^`]+)`/g, '$1');
        if (skipFirstH1) {
          i++;
          continue;
        }
      }
      const id = uniqueId(slugify(rawText));
      if (level >= 2 && level <= 3) {
        headings.push({ level, id, text: rawText.replace(/`([^`]+)`/g, '$1') });
      }
      html.push(`<h${level} id="${escapeHtml(id)}">${renderInline(rawText, options)}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      const inner = renderMarkdown(buf.join('\n'), { ...options, stripTitle: false });
      html.push(`<blockquote>${inner.html}</blockquote>`);
      continue;
    }

    // Pipe table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const parseRow = (row) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => cell.trim());

      const headers = parseRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && !/^\s*$/.test(lines[i])) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h, options)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c, options)}</td>`).join('')}</tr>`)
        .join('')}</tbody>`;
      html.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered or ordered list
    const listMatch = line.match(/^(\s*)([-*+]|\d+\.)\s+(.*)$/);
    if (listMatch) {
      const isOrdered = /^\d+\.$/.test(listMatch[2]);
      const tag = isOrdered ? 'ol' : 'ul';
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)([-*+]|\d+\.)\s+(.*)$/);
        if (!m) break;
        const itemOrdered = /^\d+\.$/.test(m[2]);
        if (itemOrdered !== isOrdered && m[1].length === 0) break;
        const itemLines = [m[3]];
        i++;
        while (
          i < lines.length &&
          !/^\s*$/.test(lines[i]) &&
          !/^(\s*)([-*+]|\d+\.)\s+/.test(lines[i]) &&
          !HEADING_RE.test(lines[i]) &&
          !FENCE_OPEN_RE.test(lines[i])
        ) {
          itemLines.push(lines[i].trim());
          i++;
        }
        items.push(`<li>${renderInline(itemLines.join(' '), options)}</li>`);
      }
      html.push(`<${tag}>${items.join('')}</${tag}>`);
      continue;
    }

    // Paragraph
    const paraLines = [];
    while (
      i < lines.length &&
      !/^\s*$/.test(lines[i]) &&
      !FENCE_OPEN_RE.test(lines[i]) &&
      !HEADING_RE.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i]) &&
      !/^(\s*)([-*+]|\d+\.)\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    const paraText = paraLines.join(' ');
    if (!excerpt && paraText.length > 30) {
      excerpt = paraText
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/^\*|\*$/g, '')
        .trim();
    }
    html.push(`<p>${renderInline(paraText, options)}</p>`);
  }

  const words = String(markdown ?? '').trim().split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(1, Math.round(words / 220));

  return {
    title,
    excerpt,
    headings,
    readingMinutes,
    wordCount: words,
    html: html.join('\n'),
  };
}
