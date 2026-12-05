import { DESIGN_FRONTMATTER_REQUIRED_KEYS, DESIGN_REQUIRED_SECTIONS } from '../contracts/design-doc.ts';
import { FOCUS_RING, RADII } from '../contracts/tokens.ts';
import type { LintIssue } from './lint-css.ts';

const frontmatter = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m;

function readFrontmatter(text: string): RegExpExecArray | null {
  const match = frontmatter.exec(text);
  return match?.index === 0 ? match : null;
}

export function valueAtPath(record: Record<string, unknown>, path: string): unknown {
  let value: unknown = record;
  for (const key of path.split('.')) {
    if (value === null || typeof value !== 'object' || !Object.hasOwn(value, key)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

function scalar(source: string): unknown {
  const value = source.replace(/(?:[ \t]+#.*|^#.*)$/, '').trim();
  const doubleQuoted = /^("(?:[^"\\]|\\.)*")\s*(?:#.*)?$/.exec(source);
  if (doubleQuoted) {
    try {
      return JSON.parse(doubleQuoted[1]);
    } catch {
      return doubleQuoted[1].slice(1, -1);
    }
  }
  const singleQuoted = /^'((?:[^']|'')*)'\s*(?:#.*)?$/.exec(source);
  if (singleQuoted) return singleQuoted[1].replace(/''/g, "'");
  if (value === '' || /^(null|~)$/i.test(value)) return null;
  if (/^(true|false)$/i.test(value)) return value.toLowerCase() === 'true';
  if (/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) return Number(value);
  if (/^[\[{]/.test(value)) {
    try { return JSON.parse(value); } catch { /* A plain scalar such as a token reference. */ }
  }
  return value;
}

// DESIGN.md uses YAML block mappings with scalar leaves.
export function parseDesignFrontmatter(mdText: string): Record<string, unknown> {
  const parsed: Record<string, unknown> = {};
  const match = readFrontmatter(mdText);
  if (!match) return parsed;
  const lines = match[1].split(/\r?\n/);
  const stack = [{ indent: -1, record: parsed }];

  for (let index = 0; index < lines.length; index++) {
    const entry = /^( *)([\w.-]+)\s*:\s*(.*)$/.exec(lines[index]);
    if (!entry) continue;
    const [, spaces, key, source] = entry;
    const indent = spaces.length;
    while (stack.length > 1 && stack.at(-1)!.indent >= indent) stack.pop();
    const { record } = stack.at(-1)!;
    if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;

    if (source === '' || source.startsWith('#')) {
      const nested: Record<string, unknown> = {};
      record[key] = nested;
      stack.push({ indent, record: nested });
    } else if (/^[|>][-+]?\s*(?:#.*)?$/.test(source)) {
      const body: string[] = [];
      while (index + 1 < lines.length && (/^\s*$/.test(lines[index + 1]) || /^ */.exec(lines[index + 1])![0].length > indent)) {
        body.push(lines[++index].trim());
      }
      record[key] = body.join(source.startsWith('>') ? ' ' : '\n').trim();
    } else {
      record[key] = scalar(source);
    }
  }
  return parsed;
}

export function lintDesignDimensions(data: Record<string, unknown>, file: string): LintIssue[] {
  const expected = {
    'focus.width': `${FOCUS_RING.widthPx}px`,
    'focus.offset': `${FOCUS_RING.offsetPx}px`,
    'rounded.pill': `${RADII.pill}px`,
  };
  return Object.entries(expected).flatMap(([key, value]): LintIssue[] =>
    valueAtPath(data, key) === value ? [] : [{
      rule: 'design/dimension', severity: 'error', file, message: `Set ${key} to ${value}.`,
    }],
  );
}

export function lintDesignDoc(mdText: string, filePath = 'DESIGN.md'): LintIssue[] {
  const match = readFrontmatter(mdText);
  const issues: LintIssue[] = [];
  function report(rule: string, message: string): void {
    issues.push({ rule, severity: 'error', file: filePath, message });
  }

  if (match) {
    const data = parseDesignFrontmatter(mdText);
    for (const key of DESIGN_FRONTMATTER_REQUIRED_KEYS) {
      const value = valueAtPath(data, key);
      if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) {
        report('design/required-key', `Add a value for ${key} in YAML frontmatter.`);
      }
    }
    issues.push(...lintDesignDimensions(data, filePath));
  } else {
    report('design/frontmatter', 'Start DESIGN.md with a YAML frontmatter block between --- delimiters.');
  }

  const sections = new Set<string>();
  let fence = '';
  const body = mdText.slice(match?.[0].length ?? 0).replace(/<!--[\s\S]*?-->/g, '');
  for (const line of body.split(/\r?\n/)) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1].startsWith(fence) && !marker[2].trim()) fence = '';
      continue;
    }
    if (fence) continue;
    const heading = /^ {0,3}##[ \t]+(.+?)\s*$/.exec(line);
    if (heading) sections.add(heading[1].replace(/\s+#+$/, ''));
  }
  for (const section of DESIGN_REQUIRED_SECTIONS) {
    if (!sections.has(section)) report('design/required-section', `Add the section ## ${section}.`);
  }
  return issues;
}
