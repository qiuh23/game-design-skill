export type CssDeclaration = { property: string; value: string; line: number };

export type CssRule = {
  selector: string;
  parents: string[];
  declarations: CssDeclaration[];
  line: number;
};

// Scan declaration boundaries while preserving strings, function arguments and line numbers.
export function parseCssRules(cssText: string): CssRule[] {
  const rules: CssRule[] = [];
  const stack: CssRule[] = [];
  let pending = '';
  let startLine = 1;
  let line = 1;
  let quote = '';
  let depth = 0;

  function append(char: string): void {
    if (!pending && !char.trim()) return;
    if (!pending) startLine = line;
    pending += char;
  }

  function addDeclaration(): void {
    const declaration = /^([-\w]+)\s*:\s*([\s\S]+)$/.exec(pending.trim());
    const rule = stack.at(-1);
    if (!declaration || !rule) return;
    const [, property, value] = declaration;
    rule.declarations.push({
      property: property.startsWith('--') ? property : property.toLowerCase(),
      value: value.trim(),
      line: startLine,
    });
  }

  for (let index = 0; index < cssText.length; index++) {
    const char = cssText[index];
    const next = cssText[index + 1];
    if (char === '\n') line++;
    if (char === '\\') {
      append(char);
      if (next !== undefined) {
        append(next);
        if (next === '\n') line++;
        index++;
      }
    } else if (quote) {
      append(char);
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
      append(char);
    } else if (char === '/' && next === '*') {
      const end = cssText.indexOf('*/', index + 2);
      if (end < 0) break;
      line += (cssText.slice(index, end).match(/\n/g) ?? []).length;
      append(' ');
      index = end + 1;
    } else if (char === '(' || char === '[' || char === ')' || char === ']') {
      depth += char === '(' || char === '[' ? 1 : -1;
      append(char);
    } else if (depth === 0 && char === '{') {
      const rule = {
        selector: pending.trim(),
        parents: stack.map(parent => parent.selector),
        declarations: [],
        line: startLine,
      };
      stack.push(rule);
      rules.push(rule);
      pending = '';
    } else if (depth === 0 && (char === '}' || char === ';')) {
      addDeclaration();
      pending = '';
      if (char === '}') stack.pop();
    } else {
      append(char);
    }
  }
  return rules;
}

export function isRootRule(rule: CssRule): boolean {
  return rule.selector.split(',').some(selector => selector.trim() === ':root') &&
    rule.parents.every(parent => parent.startsWith('@'));
}

export function rootTokenDeclarations(rules: CssRule[]): CssDeclaration[] {
  return rules
    .filter(rule => isRootRule(rule) && rule.parents.every(parent => /^@layer\b/i.test(parent)))
    .flatMap(rule => rule.declarations.filter(declaration => declaration.property.startsWith('--')));
}

export function withoutImportant(value: string): string {
  return value.replace(/\s*!important\s*$/i, '').trim();
}

export function parsePixelLength(value: string): number | undefined {
  const match = /^([+-]?\d*\.?\d+)px$/i.exec(value);
  return match ? Number(match[1]) : undefined;
}

export function normalizeCssValue(value: string): string {
  // Keep the contents of quoted literals intact.
  return (value.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[^"']+/g) ?? [])
    .map(part => /^['"]/.test(part) ? part : part.replace(/\s+/g, ' ').replace(/\s*([(),/])\s*/g, '$1'))
    .join('').trim();
}

export function effectiveValue(rule: CssRule, property: string): string | undefined {
  const matches = rule.declarations.filter(declaration => declaration.property === property);
  const last = matches.findLast(declaration => /!important\s*$/i.test(declaration.value)) ?? matches.at(-1);
  return last && withoutImportant(last.value);
}
