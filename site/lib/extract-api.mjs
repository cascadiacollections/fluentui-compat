/**
 * Zero-dependency build-time API & TSDoc extractor for all three packages:
 *   1. @cascadiacollections/fluentui-compat
 *   2. @cascadiacollections/fluentui-compat-webpack-plugin
 *   3. @cascadiacollections/eslint-plugin-fluentui-compat
 *
 * Parses packages/<pkg>/src/** directly so the docs site always stays in sync
 * with source exports, overloads, TSDoc comments, webpack mappings, and ESLint rules.
 */

import fs from 'node:fs';
import path from 'node:path';

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

function readJson(filePath) {
  return JSON.parse(readText(filePath));
}

/**
 * Clean TSDoc inline tags like {@link Foo | bar} and escaped braces \{Async\}.
 */
function cleanInlineDoc(text) {
  return String(text ?? '')
    .replace(/\\([{}])/g, '$1')
    .replace(/\{@link\s+([^|}\s]+)\s*\|\s*([^}]+)\}/g, '[$2]($1)')
    .replace(/\{@link\s+([^}]+)\}/g, (_m, target) => {
      const t = target.trim();
      return /^https?:\/\//i.test(t) ? `[${t}](${t})` : `\`${t}\``;
    })
    .trim();
}

/**
 * Parse a /** ... *\/ JSDoc / TSDoc block into structured fields.
 */
function parseJsDoc(rawComment) {
  if (!rawComment) {
    return {
      summary: '',
      description: '',
      params: [],
      returns: '',
      examples: [],
      remarks: '',
      deprecated: '',
      internal: false,
    };
  }

  const body = rawComment
    .replace(/^\/\*\*/, '')
    .replace(/\*\/$/, '')
    .split('\n')
    .map((line) => line.replace(/^\s*\*\s?/, ''));

  const sections = [];
  let current = { tag: 'description', lines: [] };
  let inCodeFence = false;

  for (const line of body) {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      current.lines.push(line);
      continue;
    }
    if (!inCodeFence) {
      const tagMatch = line.match(/^@([a-zA-Z]+)(?:\s+(.*))?$/);
      if (tagMatch) {
        sections.push(current);
        current = { tag: tagMatch[1], lines: [tagMatch[2] ?? ''] };
        continue;
      }
    }
    current.lines.push(line);
  }
  sections.push(current);

  let description = '';
  let remarks = '';
  let returns = '';
  let deprecated = '';
  let internal = false;
  const params = [];
  const examples = [];

  for (const sec of sections) {
    const joined = sec.lines.join('\n').trim();
    switch (sec.tag) {
      case 'description':
        description = cleanInlineDoc(joined);
        break;
      case 'remarks':
        remarks = cleanInlineDoc(joined);
        break;
      case 'param': {
        const pm = joined.match(/^(?:\{[^}]+\}\s+)?([a-zA-Z0-9_$]+)\s*(?:-\s*)?([\s\S]*)$/);
        if (pm) {
          params.push({
            name: pm[1],
            description: cleanInlineDoc(pm[2].replace(/\n\s*/g, ' ')),
          });
        }
        break;
      }
      case 'returns':
      case 'return': {
        const cleaned = cleanInlineDoc(joined).replace(/^\{[^}]+\}\s*/, '');
        returns = cleaned.replace(/\n\s*/g, ' ');
        break;
      }
      case 'example': {
        const fenceMatch = joined.match(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/);
        if (fenceMatch) {
          examples.push({
            lang: fenceMatch[1] || 'tsx',
            code: fenceMatch[2].replace(/\n$/, ''),
          });
        } else if (joined) {
          examples.push({ lang: 'tsx', code: joined });
        }
        break;
      }
      case 'deprecated':
        deprecated = cleanInlineDoc(joined) || 'Deprecated.';
        break;
      case 'internal':
        internal = true;
        break;
      default:
        break;
    }
  }

  // First paragraph as concise summary
  const summary = description.split(/\n\s*\n/)[0]?.replace(/\n/g, ' ').trim() || '';

  return {
    summary,
    description,
    params,
    returns,
    examples,
    remarks,
    deprecated,
    internal,
  };
}

/**
 * Find the JSDoc block immediately preceding an index in source text,
 * allowing intermediate single-line comments or eslint-disable directives.
 */
function findLeadingJsDoc(source, declIndex) {
  let end = declIndex;

  // Walk backwards over whitespace, single-line comments, and non-JSDoc /* ... */ comments
  while (end > 0) {
    // 1. Skip trailing whitespace
    while (end > 0 && /\s/.test(source[end - 1])) end--;
    if (end === 0) return '';

    // 2. Check if the current line is a // single-line comment
    const lineStart = source.lastIndexOf('\n', end - 1) + 1;
    const linePrefix = source.slice(lineStart, end).trimStart();
    if (linePrefix.startsWith('//')) {
      end = lineStart;
      continue;
    }

    // 3. Check if ending at a block comment */
    if (end >= 2 && source[end - 2] === '*' && source[end - 1] === '/') {
      const openIdx = source.lastIndexOf('/*', end - 2);
      if (openIdx === -1) return '';
      // JSDoc comment starts with /** (and is not /**/)
      if (source[openIdx + 2] === '*' && openIdx + 3 < end - 2) {
        return source.slice(openIdx, end);
      }
      // Non-JSDoc block comment (e.g. /* eslint-disable ... */): skip it and keep walking back
      end = openIdx;
      continue;
    }

    // Hit real code — no leading JSDoc
    return '';
  }
  return '';
}

/**
 * Extract balanced header or body starting at a character index.
 */
function extractBalanced(source, startIdx, openChar, closeChar) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = startIdx; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inSingle) {
      if (ch === '\\') { i++; continue; }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') { i++; continue; }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inTemplate) {
      if (ch === '\\') { i++; continue; }
      if (ch === '`') inTemplate = false;
      continue;
    }

    if (ch === '/' && next === '/') { inLineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
    if (ch === "'") { inSingle = true; continue; }
    if (ch === '"') { inDouble = true; continue; }
    if (ch === '`') { inTemplate = true; continue; }

    if (ch === openChar) depth++;
    else if (ch === closeChar && !(openChar === '<' && source[i - 1] === '=')) {
      depth--;
      if (depth === 0) return { text: source.slice(startIdx, i + 1), end: i + 1 };
    }
  }
  return { text: source.slice(startIdx), end: source.length };
}

/**
 * Clean a TypeScript signature for display.
 */
function normalizeSignature(sig) {
  return sig
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/<\s+/g, '<')
    .replace(/\s+>/g, '>')
    .replace(/\s+,/g, ',')
    .trim();
}

/**
 * Find the first top-level `;` at or after `startIdx`, ignoring strings, comments,
 * and nested delimiters.
 */
function findTopLevelSemicolon(source, startIdx) {
  let depthParen = 0;
  let depthBrace = 0;
  let depthBracket = 0;
  let depthAngle = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = startIdx; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        i++;
      }
      continue;
    }
    if (inSingle) {
      if (ch === '\\') { i++; continue; }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') { i++; continue; }
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inTemplate) {
      if (ch === '\\') { i++; continue; }
      if (ch === '`') inTemplate = false;
      continue;
    }

    if (ch === '/' && next === '/') { inLineComment = true; i++; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; i++; continue; }
    if (ch === "'") { inSingle = true; continue; }
    if (ch === '"') { inDouble = true; continue; }
    if (ch === '`') { inTemplate = true; continue; }

    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '{') depthBrace++;
    else if (ch === '}') depthBrace = Math.max(0, depthBrace - 1);
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
    else if (ch === '<') depthAngle++;
    else if (ch === '>' && source[i - 1] !== '=') depthAngle = Math.max(0, depthAngle - 1);
    else if (
      ch === ';' &&
      depthParen === 0 &&
      depthBrace === 0 &&
      depthBracket === 0 &&
      depthAngle === 0
    ) {
      return i;
    }
  }
  return -1;
}

/**
 * Extract an optional `: ReturnType` annotation immediately following `)` up to the
 * top-level body `{` or declaration `;`.
 */
function extractReturnType(rest) {
  const colonMatch = rest.match(/^\s*:\s*/);
  if (!colonMatch) {
    const trimmed = rest.trimStart();
    return {
      text: '',
      terminator: trimmed[0] || '',
    };
  }

  let rIdx = colonMatch[0].length;
  let depthParen = 0;
  let depthAngle = 0;
  let depthBrace = 0;
  let depthBracket = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let inLineComment = false;
  let inBlockComment = false;

  while (rIdx < rest.length) {
    const ch = rest[rIdx];
    const next = rest[rIdx + 1];

    if (inLineComment) {
      if (ch === '\n') inLineComment = false;
      rIdx++;
      continue;
    }
    if (inBlockComment) {
      if (ch === '*' && next === '/') {
        inBlockComment = false;
        rIdx += 2;
        continue;
      }
      rIdx++;
      continue;
    }
    if (inSingle) {
      if (ch === '\\') { rIdx += 2; continue; }
      if (ch === "'") inSingle = false;
      rIdx++;
      continue;
    }
    if (inDouble) {
      if (ch === '\\') { rIdx += 2; continue; }
      if (ch === '"') inDouble = false;
      rIdx++;
      continue;
    }
    if (inTemplate) {
      if (ch === '\\') { rIdx += 2; continue; }
      if (ch === '`') inTemplate = false;
      rIdx++;
      continue;
    }

    if (ch === '/' && next === '/') { inLineComment = true; rIdx += 2; continue; }
    if (ch === '/' && next === '*') { inBlockComment = true; rIdx += 2; continue; }
    if (ch === "'") { inSingle = true; rIdx++; continue; }
    if (ch === '"') { inDouble = true; rIdx++; continue; }
    if (ch === '`') { inTemplate = true; rIdx++; continue; }

    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
    else if (ch === '<') depthAngle++;
    else if (ch === '>' && rest[rIdx - 1] !== '=') depthAngle = Math.max(0, depthAngle - 1);
    else if (ch === '{') {
      if (depthParen === 0 && depthAngle === 0 && depthBrace === 0 && depthBracket === 0) {
        const before = rest.slice(colonMatch[0].length, rIdx).trimEnd();
        const startsObjectType =
          before === '' ||
          before.endsWith('|') ||
          before.endsWith('&') ||
          before.endsWith('=>');
        if (!startsObjectType) break;
      }
      depthBrace++;
    } else if (ch === '}') {
      depthBrace = Math.max(0, depthBrace - 1);
    } else if (
      ch === ';' &&
      depthParen === 0 &&
      depthAngle === 0 &&
      depthBrace === 0 &&
      depthBracket === 0
    ) {
      break;
    }
    rIdx++;
  }

  return {
    text: rest.slice(colonMatch[0].length, rIdx).trim(),
    terminator: rest[rIdx] || '',
  };
}

/**
 * Extract public methods from a class body.
 */
function extractClassMethods(classBody) {
  const methods = [];
  const inner = classBody.slice(1, -1);
  // Match public class methods (skip private/protected/_internal)
  const methodRe = /(?:^|\n)[ \t]*(?:public\s+)?([a-zA-Z][a-zA-Z0-9_]*)\s*(?=[<(])/g;
  const skip = new Set(['if', 'for', 'while', 'switch', 'catch', 'return', 'new', 'typeof', 'super']);

  for (const m of inner.matchAll(methodRe)) {
    const name = m[1];
    if (skip.has(name) || name.startsWith('_')) continue;
    // Check line prefix for private/protected
    const lineStart = inner.lastIndexOf('\n', m.index) + 1;
    const prefix = inner.slice(lineStart, m.index + m[0].length);
    if (/\b(?:private|protected)\b/.test(prefix)) continue;

    // Only capture methods indented at class member level (2 spaces)
    const indent = prefix.match(/^[ \t]*/)?.[0]?.length ?? 0;
    if (indent > 4) continue;

    let idx = m.index + m[0].length;
    let generics = '';
    if (inner[idx] === '<') {
      const g = extractBalanced(inner, idx, '<', '>');
      generics = g.text;
      idx = g.end;
      while (idx < inner.length && /\s/.test(inner[idx])) idx++;
    }
    if (inner[idx] !== '(') continue;

    const params = extractBalanced(inner, idx, '(', ')');
    const ret = extractReturnType(inner.slice(params.end));
    if (ret.terminator !== '{' && ret.terminator !== ';') continue;

    const retType = ret.text;
    const sig = normalizeSignature(
      `${name}${generics}${params.text}${retType ? `: ${retType}` : ''}`
    );

    const doc = parseJsDoc(findLeadingJsDoc(inner, m.index));
    if (doc.internal) continue;

    // Avoid duplicate overload entries with identical names by merging or keeping first doc
    const existing = methods.find((item) => item.name === name);
    if (existing) {
      if (!existing.signatures.includes(sig)) existing.signatures.push(sig);
      if (!existing.summary && doc.summary) existing.summary = doc.summary;
    } else {
      methods.push({
        name,
        signatures: [sig],
        summary: doc.summary,
      });
    }
  }
  return methods;
}

/**
 * Parse a single TypeScript/TSX source file to extract exported symbol metadata.
 */
function extractSymbolFromFile(filePath, exportName, isTypeExport) {
  const source = readText(filePath);
  const relFile = path.basename(filePath);

  // 1. Overloaded or single exported functions: export function NAME...
  const fnRe = new RegExp(`export\\s+function\\s+${exportName}\\b`, 'g');
  const fnMatches = [...source.matchAll(fnRe)];
  if (fnMatches.length > 0) {
    const signatures = [];
    let bestDoc = null;

    for (const m of fnMatches) {
      const doc = parseJsDoc(findLeadingJsDoc(source, m.index));
      if (!bestDoc || (!bestDoc.description && doc.description)) {
        bestDoc = doc;
      }

      // Parse signature from m.index up to `;` or `{` at paren depth 0
      let idx = m.index + m[0].length;
      while (idx < source.length && /\s/.test(source[idx])) idx++;
      let generics = '';
      if (source[idx] === '<') {
        const g = extractBalanced(source, idx, '<', '>');
        generics = g.text;
        idx = g.end;
      }
      while (idx < source.length && /\s/.test(source[idx])) idx++;
      let paramsText = '()';
      if (source[idx] === '(') {
        const p = extractBalanced(source, idx, '(', ')');
        paramsText = p.text;
        idx = p.end;
      }
      // Return type up to `;` or `{`
      const ret = extractReturnType(source.slice(idx));
      const retText = ret.text ? `: ${ret.text}` : '';
      const isOverloadDecl = ret.terminator === ';';

      const sig = normalizeSignature(`function ${exportName}${generics}${paramsText}${retText}`);
      // If there are multiple overloads, skip the final implementation signature
      if (fnMatches.length === 1 || isOverloadDecl) {
        signatures.push(sig);
      }
    }

    if (signatures.length === 0) {
      signatures.push(`function ${exportName}(...)`);
    }

    return {
      name: exportName,
      kind: 'function',
      file: relFile,
      signatures,
      ...bestDoc,
    };
  }

  // 2. Exported class: export class NAME
  const classRe = new RegExp(`export\\s+class\\s+${exportName}\\b`);
  const classMatch = source.match(classRe);
  if (classMatch) {
    const doc = parseJsDoc(findLeadingJsDoc(source, classMatch.index));
    const braceIdx = source.indexOf('{', classMatch.index);
    const body = braceIdx !== -1 ? extractBalanced(source, braceIdx, '{', '}').text : '{}';
    const methods = extractClassMethods(body);
    return {
      name: exportName,
      kind: 'class',
      file: relFile,
      signatures: [`class ${exportName}`],
      methods,
      ...doc,
    };
  }

  // 3. Exported interface: export interface NAME
  const ifaceRe = new RegExp(`export\\s+interface\\s+${exportName}\\b`);
  const ifaceMatch = source.match(ifaceRe);
  if (ifaceMatch) {
    const doc = parseJsDoc(findLeadingJsDoc(source, ifaceMatch.index));
    const braceIdx = source.indexOf('{', ifaceMatch.index);
    const header = source.slice(ifaceMatch.index, braceIdx).replace(/^export\s+/, '').trim();
    const body = braceIdx !== -1 ? extractBalanced(source, braceIdx, '{', '}').text : '{}';
    const sig = `${header} ${body}`;
    return {
      name: exportName,
      kind: 'interface',
      file: relFile,
      signatures: [sig],
      ...doc,
    };
  }

  // 4. Exported type alias: export type NAME
  const typeRe = new RegExp(`export\\s+type\\s+${exportName}\\b`);
  const typeMatch = source.match(typeRe);
  if (typeMatch) {
    const doc = parseJsDoc(findLeadingJsDoc(source, typeMatch.index));
    const semiIdx = findTopLevelSemicolon(source, typeMatch.index);
    const sig = source
      .slice(typeMatch.index, semiIdx !== -1 ? semiIdx : typeMatch.index + 200)
      .replace(/^export\s+/, '')
      .trim();
    return {
      name: exportName,
      kind: 'type',
      file: relFile,
      signatures: [sig],
      ...doc,
    };
  }

  // 5. Exported const (e.g. bundleIcon, SmartFluentProvider, FluentThemeConsumer)
  const constRe = new RegExp(`export\\s+const\\s+${exportName}\\b`);
  const constMatch = source.match(constRe);
  if (constMatch) {
    const doc = parseJsDoc(findLeadingJsDoc(source, constMatch.index));
    const tail = source.slice(constMatch.index);
    let sig = `const ${exportName}`;
    const eqIdx = tail.indexOf('=');
    const annotation = tail.slice(constMatch[0].length, eqIdx).trim();
    if (/^:\s*typeof\s+[\w$]+(?:\.[\w$]+)*$/.test(annotation)) {
      sig = normalizeSignature(`const ${exportName}${annotation}`);
    } else if (eqIdx !== -1) {
      const rhs = tail.slice(eqIdx + 1).trimStart();
      if (rhs.startsWith('React.forwardRef<')) {
        const g = extractBalanced(rhs, 'React.forwardRef'.length, '<', '>');
        sig = `const ${exportName}: React.ForwardRefExoticComponent<${g.text.slice(1, -1)}>`;
      } else if (rhs.startsWith('React.memo<')) {
        const g = extractBalanced(rhs, 'React.memo'.length, '<', '>');
        sig = `const ${exportName}: React.MemoExoticComponent<React.FC<${g.text.slice(1, -1)}>>`;
      } else if (rhs.startsWith('(') || rhs.startsWith('<')) {
        const arrowIdx = rhs.indexOf('=>');
        if (arrowIdx !== -1) {
          sig = normalizeSignature(`const ${exportName} = ${rhs.slice(0, arrowIdx).trim()} => ...`);
        }
      }
    }
    return {
      name: exportName,
      kind: 'const',
      file: relFile,
      signatures: [sig],
      ...doc,
    };
  }

  // 6. Re-export inside file: export { Original as NAME }
  const reExportRe = new RegExp(`export\\s*\\{[^}]*\\bas\\s+${exportName}\\b[^}]*\\}`);
  const reExportMatch = source.match(reExportRe);
  if (reExportMatch) {
    const doc = parseJsDoc(findLeadingJsDoc(source, reExportMatch.index));
    return {
      name: exportName,
      kind: isTypeExport ? 'type' : 'component',
      file: relFile,
      signatures: [reExportMatch[0]],
      ...doc,
    };
  }

  return {
    name: exportName,
    kind: isTypeExport ? 'type' : 'utility',
    file: relFile,
    signatures: [exportName],
    summary: '',
    description: '',
    params: [],
    returns: '',
    examples: [],
    remarks: '',
    deprecated: '',
    internal: false,
  };
}

function classifyCoreSymbol(symbol, isTypeExport) {
  if (isTypeExport || symbol.kind === 'interface' || symbol.kind === 'type') {
    return 'Types';
  }
  if (/^use[A-Z]/.test(symbol.name)) {
    return 'Hooks';
  }
  if (
    symbol.name === 'bundleIcon' ||
    symbol.name === 'SmartFluentProvider' ||
    symbol.name === 'FluentProvider' ||
    symbol.name === 'FluentThemeConsumer'
  ) {
    return 'Components';
  }
  return 'Utilities';
}

/**
 * Fallback descriptions for re-exported or lightly documented symbols
 * so no card ever renders empty.
 */
const FALLBACK_SUMMARIES = {
  FluentProvider:
    'Re-export of the standard @fluentui/react-components FluentProvider for cases where forced provider nesting is explicitly required.',
  BundledIconProps:
    'Props accepted by components created with bundleIcon, extending standard SVGProps<SVGSVGElement> with filled and primaryFill.',
  SmartFluentProviderProps:
    'Props accepted by SmartFluentProvider, extending FluentProviderProps with forceRender.',
  FluentThemeConsumerProps:
    'Props accepted by FluentThemeConsumer for lightweight theme token overrides without full provider overhead.',
};

/**
 * Extract all exports from packages/fluentui-compat/src/index.ts.
 */
function extractCorePackage(repoRoot) {
  const pkgDir = path.join(repoRoot, 'packages', 'fluentui-compat');
  const pkgJson = readJson(path.join(pkgDir, 'package.json'));
  const indexPath = path.join(pkgDir, 'src', 'index.ts');
  const indexSrc = readText(indexPath);

  const items = [];
  const exportRe = /export\s+(type\s+)?\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g;

  for (const m of indexSrc.matchAll(exportRe)) {
    const isType = Boolean(m[1]);
    const names = m[2]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const modSpec = m[3];
    const baseFile = path.join(pkgDir, 'src', modSpec);
    const resolvedFile = [
      `${baseFile}.ts`,
      `${baseFile}.tsx`,
      path.join(baseFile, 'index.ts'),
      path.join(baseFile, 'index.tsx'),
    ].find((candidate) => fs.existsSync(candidate));

    for (const rawName of names) {
      const aliasMatch = rawName.match(/^([a-zA-Z0-9_$]+)\s+as\s+([a-zA-Z0-9_$]+)$/);
      const sourceName = aliasMatch ? aliasMatch[1] : rawName;
      const publicName = aliasMatch ? aliasMatch[2] : rawName;

      const extracted = resolvedFile
        ? extractSymbolFromFile(resolvedFile, sourceName, isType)
        : {
            name: publicName,
            kind: isType ? 'type' : 'utility',
            file: `${modSpec}.ts`,
            signatures: [publicName],
            summary: '',
            description: '',
            params: [],
            returns: '',
            examples: [],
            remarks: '',
            deprecated: '',
            internal: false,
          };

      if (extracted.internal) continue;

      const category = classifyCoreSymbol(
        { ...extracted, name: publicName },
        isType
      );
      const summary =
        extracted.summary || FALLBACK_SUMMARIES[publicName] || `Exported from ${pkgJson.name}.`;

      items.push({
        ...extracted,
        name: publicName,
        packageName: pkgJson.name,
        category,
        summary,
        importStatement: isType
          ? `import type { ${publicName} } from '${pkgJson.name}';`
          : `import { ${publicName} } from '${pkgJson.name}';`,
      });
    }
  }

  return {
    name: pkgJson.name,
    version: pkgJson.version,
    description: pkgJson.description,
    peerDependencies: pkgJson.peerDependencies || {},
    items,
  };
}

/**
 * Extract Webpack plugin API and DEFAULT_MAPPINGS dynamically from source.
 */
function extractWebpackPlugin(repoRoot) {
  const pkgDir = path.join(repoRoot, 'packages', 'fluentui-compat-webpack-plugin');
  const pkgJson = readJson(path.join(pkgDir, 'package.json'));
  const srcDir = path.join(pkgDir, 'src');
  const srcFiles = fs
    .readdirSync(srcDir)
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => path.join(srcDir, f));

  // Locate DEFAULT_MAPPINGS across any file in src/ (works even if extracted to a shared module)
  const mappings = [];
  for (const file of srcFiles) {
    const src = readText(file);
    const dmMatch = src.match(/DEFAULT_MAPPINGS\s*(?::[^=]+)?=\s*\[/);
    if (!dmMatch) continue;
    const arrayStart = dmMatch.index + dmMatch[0].length - 1;
    const arrayLiteral = extractBalanced(src, arrayStart, '[', ']').text;
    // Parse each { from: '...', to: '...', exports: { ... } } object block safely
    let pos = 1;
    while (pos < arrayLiteral.length) {
      const braceStart = arrayLiteral.indexOf('{', pos);
      if (braceStart === -1) break;
      const obj = extractBalanced(arrayLiteral, braceStart, '{', '}');
      pos = obj.end;
      const fromMatch = obj.text.match(/from\s*:\s*['"]([^'"]+)['"]/);
      const toMatch = obj.text.match(/to\s*:\s*['"]([^'"]+)['"]/);
      const exportsIdx = obj.text.indexOf('exports');
      const exportMap = {};
      if (exportsIdx !== -1) {
        const expBrace = obj.text.indexOf('{', exportsIdx);
        if (expBrace !== -1) {
          const expBlock = extractBalanced(obj.text, expBrace, '{', '}').text;
          for (const em of expBlock.matchAll(/['"]?([A-Za-z0-9_$]+)['"]?\s*:\s*['"]([^'"]+)['"]/g)) {
            exportMap[em[1]] = em[2];
          }
        }
      }
      if (fromMatch && toMatch) {
        mappings.push({
          from: fromMatch[1],
          to: toMatch[1],
          exports: exportMap,
        });
      }
    }
    if (mappings.length > 0) break;
  }

  const indexPath = path.join(srcDir, 'index.ts');
  const mappingsFile = path.join(srcDir, 'defaultMappings.ts');
  const mappingSourcePath = fs.existsSync(mappingsFile) ? mappingsFile : indexPath;

  const pluginSymbol = extractSymbolFromFile(indexPath, 'FluentUICompatPlugin', false);
  const optionsSymbol = extractSymbolFromFile(indexPath, 'PluginOptions', true);
  const mappingSymbol = extractSymbolFromFile(mappingSourcePath, 'ImportMapping', true);

  const items = [
    {
      ...pluginSymbol,
      packageName: pkgJson.name,
      category: 'Webpack Plugin',
      summary:
        pluginSymbol.summary ||
        'Webpack 4 & 5 plugin that rewrites Fluent UI imports to @cascadiacollections/fluentui-compat at build time.',
      importStatement: `import FluentUICompatPlugin from '${pkgJson.name}';`,
      mappings,
    },
    {
      ...optionsSymbol,
      packageName: pkgJson.name,
      category: 'Webpack Plugin',
      summary: optionsSymbol.summary || 'Configuration options for FluentUICompatPlugin.',
      importStatement: `import type { PluginOptions } from '${pkgJson.name}';`,
    },
    {
      ...mappingSymbol,
      packageName: pkgJson.name,
      category: 'Webpack Plugin',
      summary: mappingSymbol.summary || 'Per-package import rewrite rule configuration.',
      importStatement: `import type { ImportMapping } from '${pkgJson.name}';`,
    },
  ];

  return {
    name: pkgJson.name,
    version: pkgJson.version,
    description: pkgJson.description,
    mappings,
    items,
  };
}

/**
 * Extract ESLint plugin rules & configs dynamically from source.
 */
function extractEslintPlugin(repoRoot) {
  const pkgDir = path.join(repoRoot, 'packages', 'eslint-plugin-fluentui-compat');
  const pkgJson = readJson(path.join(pkgDir, 'package.json'));
  const rulesDir = path.join(pkgDir, 'src', 'rules');
  const indexPath = path.join(pkgDir, 'src', 'index.ts');
  let ruleFiles;
  if (fs.existsSync(indexPath)) {
    const indexSrc = readText(indexPath);
    const imported = new Set();
    for (const m of indexSrc.matchAll(/from\s+['"]\.\/rules\/([^'"]+)['"]/g)) {
      const candidate = m[1].endsWith('.ts') ? m[1] : `${m[1]}.ts`;
      if (fs.existsSync(path.join(rulesDir, candidate))) {
        imported.add(candidate);
      }
    }
    ruleFiles = [...imported].sort();
  } else {
    ruleFiles = fs
      .readdirSync(rulesDir)
      .filter((f) => f.endsWith('.ts'))
      .sort();
  }

  const rules = [];
  for (const file of ruleFiles) {
    const src = readText(path.join(rulesDir, file));
    const nameMatch = src.match(/name\s*:\s*['"]([^'"]+)['"]/);
    const descMatch = src.match(/description\s*:\s*['"]([^'"]+)['"]/);
    const typeMatch = src.match(/type\s*:\s*['"]([^'"]+)['"]/);
    const fixableMatch = src.match(/fixable\s*:\s*['"]([^'"]+)['"]/);
    const ruleName = nameMatch ? nameMatch[1] : file.replace(/\.ts$/, '');

    // Extract any referenced hook/utility arrays for helpful docs
    const symbols = [];
    for (const sm of src.matchAll(/'(use[A-Z][A-Za-z0-9]*|Async|EventGroup|bundleIcon|memoizeFunction|createMemoizer|resetMemoizations)'/g)) {
      if (!symbols.includes(sm[1])) symbols.push(sm[1]);
    }

    rules.push({
      name: ruleName,
      kind: 'rule',
      file,
      packageName: pkgJson.name,
      category: 'ESLint Plugin',
      ruleType: typeMatch ? typeMatch[1] : 'suggestion',
      fixable: Boolean(fixableMatch),
      coveredSymbols: symbols,
      signatures: [`"@cascadiacollections/fluentui-compat/${ruleName}": "warn" | "error"`],
      summary: descMatch ? descMatch[1] : `ESLint rule ${ruleName}.`,
      description: descMatch ? descMatch[1] : '',
      params: [],
      returns: '',
      examples: [
        {
          lang: 'json',
          code: JSON.stringify(
            {
              plugins: ['@cascadiacollections/fluentui-compat'],
              rules: {
                [`@cascadiacollections/fluentui-compat/${ruleName}`]: 'error',
              },
            },
            null,
            2
          ),
        },
      ],
      importStatement: `// eslint config: "@cascadiacollections/fluentui-compat/${ruleName}": "error"`,
    });
  }

  return {
    name: pkgJson.name,
    version: pkgJson.version,
    description: pkgJson.description,
    configs: ['recommended', 'strict'],
    items: rules,
  };
}

/**
 * Extract full workspace API model across all three packages.
 */
export function extractWorkspaceApi(repoRoot) {
  const core = extractCorePackage(repoRoot);
  const webpack = extractWebpackPlugin(repoRoot);
  const eslint = extractEslintPlugin(repoRoot);

  const allItems = [...core.items, ...webpack.items, ...eslint.items];

  const counts = {
    total: allItems.length,
    components: core.items.filter((i) => i.category === 'Components').length,
    hooks: core.items.filter((i) => i.category === 'Hooks').length,
    utilities: core.items.filter((i) => i.category === 'Utilities').length,
    types: core.items.filter((i) => i.category === 'Types').length,
    webpackMappings: webpack.mappings.reduce(
      (sum, m) => sum + Object.keys(m.exports || {}).length,
      0
    ),
    eslintRules: eslint.items.length,
  };

  return {
    generatedAt: new Date().toISOString(),
    core,
    webpack,
    eslint,
    allItems,
    counts,
  };
}
