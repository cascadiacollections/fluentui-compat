import { parse, type ParserPlugin } from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';
import * as t from '@babel/types';
import { DEFAULT_MAPPINGS, type ImportMapping } from './defaultMappings';

interface LoaderOptions {
  mappings?: ImportMapping[];
  verbose?: boolean;
}

function getCompatMappings(mappings: ImportMapping[], source: string) {
  return mappings.filter((m) => m.from === source);
}

/** Looks up an export mapping without reaching Object.prototype names such as `toString`. */
function mappedName(
  exportMap: Record<string, string>,
  importedName: string,
): string | undefined {
  return Object.prototype.hasOwnProperty.call(exportMap, importedName)
    ? exportMap[importedName]
    : undefined;
}

export default function importRewriteLoader(this: any, source: string) {
  const options: LoaderOptions = this.getOptions ? this.getOptions() : {};
  const mappings = options.mappings || DEFAULT_MAPPINGS;
  const verbose = options.verbose || false;

  // Most files import none of the mapped packages. Skip parsing them: it is
  // the expensive part, and the parser rejects some valid TypeScript, such as
  // `<any>value` assertions, because the JSX plugin is on.
  if (!mappings.some((m) => source.includes(m.from))) {
    return source;
  }

  // Disable JSX for plain TypeScript files (.ts/.mts/.cts) so generic arrow
  // functions (`<T>(x: T) => x`) and angle-bracket assertions (`<any>value`)
  // parse cleanly when the file imports a mapped package.
  const isNonJsxTypeScript =
    typeof this?.resourcePath === 'string' &&
    /\.[cm]?ts$/i.test(this.resourcePath);
  const plugins: ParserPlugin[] = isNonJsxTypeScript
    ? ['typescript']
    : ['jsx', 'typescript'];

  const ast = parse(source, {
    sourceType: 'module',
    plugins,
  });
  let changed = false;
  // Imports this loader added. They are visited too, and with `to` equal to
  // `from` would otherwise be split again forever.
  const added = new WeakSet<t.ImportDeclaration>();

  traverse(ast, {
    ImportDeclaration(path: any) {
      if (added.has(path.node)) return;
      const matchingMappings = getCompatMappings(
        mappings,
        path.node.source.value,
      );
      if (matchingMappings.length === 0) return;

      let remaining: (
        | t.ImportSpecifier
        | t.ImportDefaultSpecifier
        | t.ImportNamespaceSpecifier
      )[] = path.node.specifiers;
      let rewroteWholeImport = false;

      for (const mapping of matchingMappings) {
        const { from, to, exports: exportMap } = mapping;
        if (!exportMap) {
          // Replace remaining import with whole-package target
          path.node.specifiers = remaining;
          path.node.source.value = to;
          changed = true;
          rewroteWholeImport = true;
          if (verbose)
            console.log(
              `[import-rewrite-loader] Rewrote import: ${from} -> ${to}`,
            );
          break;
        }
        // A side-effect import (`import 'pkg'`) has nothing to move.
        if (remaining.length === 0) continue;

        // Split remaining specifiers into mapped and unmapped
        const mapped: t.ImportSpecifier[] = [];
        const unmapped: (
          | t.ImportSpecifier
          | t.ImportDefaultSpecifier
          | t.ImportNamespaceSpecifier
        )[] = [];
        for (const spec of remaining) {
          if (!t.isImportSpecifier(spec)) {
            // Default or namespace imports - keep them unmapped
            unmapped.push(spec);
            continue;
          }
          // Handle named imports
          const importedName = t.isIdentifier(spec.imported)
            ? spec.imported.name
            : spec.imported.value;
          if (mappedName(exportMap, importedName)) {
            mapped.push(spec);
          } else {
            unmapped.push(spec);
          }
        }
        if (mapped.length === 0) continue;

        // Create new import for compat
        const compatImport = t.importDeclaration(
          mapped.map((spec) => {
            const importedName = t.isIdentifier(spec.imported)
              ? spec.imported.name
              : spec.imported.value;
            const specifier = t.importSpecifier(
              spec.local,
              t.identifier(mappedName(exportMap, importedName)!),
            );
            // Keep `import { type X }` type-only.
            specifier.importKind = spec.importKind;
            return specifier;
          }),
          t.stringLiteral(to),
        );
        // Keep `import type { X }` type-only.
        compatImport.importKind = path.node.importKind;
        added.add(compatImport);
        path.insertBefore(compatImport);
        changed = true;
        if (verbose)
          console.log(`[import-rewrite-loader] Added compat import for: ${to}`);
        remaining = unmapped;
        if (remaining.length === 0) break;
      }

      if (!rewroteWholeImport && remaining !== path.node.specifiers) {
        if (remaining.length > 0) {
          // Keep original import for unmapped
          path.node.specifiers = remaining;
        } else {
          // Remove original import if all were mapped
          path.remove();
        }
      }
    },
  });

  if (changed) {
    const output = generate(ast, {}, source);
    return output.code;
  }
  return source;
}
