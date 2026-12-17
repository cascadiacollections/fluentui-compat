import type { TSESLint, TSESTree } from '@typescript-eslint/utils';

const COMPAT_SOURCE = '@cascadiacollections/fluentui-compat';

/** The name a named import specifier imports. */
export function importedName(spec: TSESTree.ImportSpecifier): string {
  return spec.imported.name;
}

/**
 * Text for `spec` in the compat import, importing `name` there. An alias
 * (`Async as A`) is kept (`useAsync as A`), and so is a `type` modifier.
 */
export function compatSpecifierText(
  spec: TSESTree.ImportSpecifier,
  name: string = importedName(spec),
): string {
  const kind = spec.importKind === 'type' ? 'type ' : '';
  return spec.local.name === importedName(spec)
    ? `${kind}${name}`
    : `${kind}${name} as ${spec.local.name}`;
}

/**
 * Fixes that import `moved` from the compat package and leave the other
 * specifiers of `node` where they are. A default or namespace specifier stays
 * one: `import D, { a } from 'x'` keeps `import D from 'x'`, not
 * `import { D } from 'x'`. `import type` stays type-only.
 */
export function moveToCompat(
  fixer: TSESLint.RuleFixer,
  sourceCode: Readonly<TSESLint.SourceCode>,
  node: TSESTree.ImportDeclaration,
  moved: readonly TSESTree.ImportClause[],
  compatSpecifiers: readonly string[],
): TSESLint.RuleFix[] {
  const typeKeyword = node.importKind === 'type' ? 'type ' : '';
  const compatImport = `import ${typeKeyword}{ ${compatSpecifiers.join(', ')} } from '${COMPAT_SOURCE}';`;

  const remaining = node.specifiers.filter((spec) => !moved.includes(spec));
  if (remaining.length === 0) {
    return [fixer.replaceText(node, compatImport)];
  }

  const parts: string[] = [];
  const named: string[] = [];
  for (const spec of remaining) {
    if (spec.type === 'ImportSpecifier') {
      named.push(sourceCode.getText(spec));
    } else {
      // Default and namespace specifiers come first in an import.
      parts.push(sourceCode.getText(spec));
    }
  }
  if (named.length > 0) {
    parts.push(`{ ${named.join(', ')} }`);
  }
  const remainingImport = `import ${typeKeyword}${parts.join(', ')} from ${sourceCode.getText(node.source)};`;

  return [
    fixer.replaceText(node, remainingImport),
    fixer.insertTextAfter(node, `\n${compatImport}`),
  ];
}
