import { CONTRAST_MIN, FONT_WEIGHT_SCALE, MIN_READABLE_FONT_PX } from '../contracts/tokens.ts';
import { normalizeCssValue, parseCssRules, parsePixelLength, rootTokenDeclarations, withoutImportant } from './css-syntax.ts';
import type { LintIssue } from './lint-css.ts';
import { lintDesignDimensions, parseDesignFrontmatter, valueAtPath } from './lint-design-doc.ts';

type Rgb = { r: number; g: number; b: number };
type Rgba = Rgb & { a: number };

function colorChannel(value: string, max: number): number {
  if (!/^[+-]?(?:\d*\.\d+|\d+)(?:e[+-]?\d+)?%?$/i.test(value)) return NaN;
  const number = value.endsWith('%') ? Number(value.slice(0, -1)) * max / 100 : Number(value);
  return Math.max(0, Math.min(max, number));
}

export function parseHexOrRgbColor(value: string): Rgba | null {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(value.trim())?.[1];
  if (hex) {
    const expanded = hex.length === 3 ? [...hex].map(char => char.repeat(2)).join('') : hex;
    const number = Number.parseInt(expanded, 16);
    return { r: number >> 16, g: (number >> 8) & 255, b: number & 255, a: 1 };
  }

  const body = /^rgba?\(([\s\S]*)\)$/i.exec(value.trim())?.[1].trim();
  if (!body) return null;
  let channels: string[];
  let alpha: string | undefined;
  if (body.includes(',')) {
    channels = body.split(',').map(part => part.trim());
    if (channels.length === 4) alpha = channels.pop();
    if (channels.some(channel => channel.endsWith('%') !== channels[0].endsWith('%'))) return null;
  } else {
    const parts = body.split(/\s*\/\s*/);
    if (parts.length > 2) return null;
    channels = parts[0].split(/\s+/);
    alpha = parts[1];
  }
  if (channels.length !== 3) return null;
  const [r, g, b] = channels.map(channel => colorChannel(channel, 255));
  const a = alpha === undefined ? 1 : colorChannel(alpha, 1);
  return [r, g, b, a].every(Number.isFinite) ? { r, g, b, a } : null;
}

export function relativeLuminance({ r, g, b }: Rgb): number {
  // WCAG 2.1 relative luminance for sRGB, including the updated breakpoint.
  const linear = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function composite(foreground: Rgb & { a?: number }, background: Rgb): Rgb {
  const opacity = foreground.a ?? 1;
  return {
    r: foreground.r * opacity + background.r * (1 - opacity),
    g: foreground.g * opacity + background.g * (1 - opacity),
    b: foreground.b * opacity + background.b * (1 - opacity),
  };
}

export function contrastRatio(fg: Rgb & { a?: number }, bg: Rgb & { a?: number }): number {
  const background = composite(bg, { r: 255, g: 255, b: 255 });
  const first = relativeLuminance(composite(fg, background));
  const second = relativeLuminance(background);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

export function extractCssRootTokens(cssText: string): Record<string, string> {
  return Object.fromEntries(rootTokenDeclarations(parseCssRules(cssText))
    .map(({ property, value }) => [property, withoutImportant(value)]));
}

type TokenSyncOptions = { cssText: string; designJsonText: string; designMdText?: string; filePrefix?: string };

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function tokenValue(value: unknown): string | undefined {
  if (typeof value === 'string') return value.trim() || undefined;
  if (typeof value === 'number') return String(value);
  const wrapped = record(value);
  const inner = wrapped?.value ?? wrapped?.$value;
  return typeof inner === 'number' || typeof inner === 'string' ? tokenValue(inner) : undefined;
}

function tokenName(key: string): string {
  return key.startsWith('--') ? key : `--${key}`;
}

function equalTokens(left: string, right: string): boolean {
  const colorLeft = parseHexOrRgbColor(left);
  const colorRight = parseHexOrRgbColor(right);
  if (colorLeft && colorRight) {
    return (['r', 'g', 'b', 'a'] as const).every(channel => colorLeft[channel] === colorRight[channel]);
  }
  return normalizeCssValue(left) === normalizeCssValue(right);
}

const colorTokens = {
  text: ['--ui-text', '--text', '--ink', '--color-text'],
  muted: ['--muted', '--ui-muted', '--color-muted', '--text-muted'],
  paper: ['--paper', '--ui-paper', '--color-paper', '--surface'],
  primary: ['--ui-primary', '--primary', '--color-primary', '--accent'],
  focus: ['--ui-focus', '--focus', '--color-focus'],
  buttonText: ['--on-primary', '--primary-text', '--button-primary-text', '--ui-on-primary', '--on-accent'],
  nightPaper: ['--paper-night', '--night-paper', '--night-parchment', '--color-paper-night'],
  nightText: ['--text-night', '--ink-night', '--night-text'],
} as const;

export function lintTokenSync({ cssText, designJsonText, designMdText, filePrefix = '' }: TokenSyncOptions): LintIssue[] {
  const file = (name: string) => filePrefix ? `${filePrefix.replace(/[\\/]$/, '')}/${name}` : name;
  const jsonFile = file('.impeccable/design.json');
  const designFile = file('DESIGN.md');
  const css = extractCssRootTokens(cssText);
  const design = designMdText === undefined ? {} : parseDesignFrontmatter(designMdText);
  const issues: LintIssue[] = [];
  if (designMdText !== undefined) {
    issues.push(...lintDesignDimensions(design, designFile));
    const bodySize = parsePixelLength(tokenValue(valueAtPath(design, 'typography.body.fontSize')) ?? '');
    if (bodySize === undefined || !Number.isFinite(bodySize) || bodySize < MIN_READABLE_FONT_PX) {
      issues.push({
        rule: 'design/font-size', severity: 'error', file: designFile,
        message: `Set typography.body.fontSize to a pixel length of at least ${MIN_READABLE_FONT_PX}px.`,
      });
    }
    const titleWeight = tokenValue(valueAtPath(design, 'typography.title.fontWeight'));
    if (!FONT_WEIGHT_SCALE.some(weight => String(weight) === titleWeight)) {
      issues.push({
        rule: 'design/font-weight', severity: 'error', file: designFile,
        message: `Set typography.title.fontWeight to one of ${FONT_WEIGHT_SCALE.join(', ')}.`,
      });
    }
    for (const size of ['sm', 'md', 'lg']) {
      const name = `--space-${size}`;
      if (!Object.hasOwn(css, name)) continue;
      const key = `spacing.${size}`;
      const spacing = tokenValue(valueAtPath(design, key));
      if (spacing === undefined || normalizeCssValue(css[name]) !== normalizeCssValue(spacing)) {
        issues.push({
          rule: 'tokens/spacing-drift', severity: 'error', file: designFile,
          message: `Match ${key} to the CSS :root value of ${name} (${css[name]}).`,
        });
      }
    }
  }
  function report(rule: string, message: string, severity: LintIssue['severity'] = 'error'): void {
    issues.push({ rule, severity, file: jsonFile, message });
  }

  let json: Record<string, unknown> | undefined;
  try { json = record(JSON.parse(designJsonText)); } catch { /* Report invalid JSON below. */ }
  if (!json) {
    report('tokens/design-json', 'Design JSON must contain a valid JSON object.');
    return issues;
  }

  const explicitMirror = valueAtPath(json, 'extensions.tokens') ?? json.tokens;
  const mirror = explicitMirror === undefined ? json : record(explicitMirror);
  const mapped = new Map<string, string>();
  function checkMirroredValue(name: string, value: unknown): void {
    const serialized = tokenValue(value);
    if (serialized === undefined) {
      report('tokens/value', `${name} must have a string or numeric value.`);
      return;
    }
    mapped.set(name, serialized);
    if (!Object.hasOwn(css, name)) {
      report('tokens/missing-css', `${name} has no default CSS :root declaration.`);
    } else if (!equalTokens(css[name], serialized)) {
      report('tokens/drift', `${name} differs between CSS (${css[name]}) and the design mirror (${serialized}).`);
    }
  }

  if (!mirror) {
    report('tokens/design-json', 'The design token mirror must contain an object.');
  } else {
    for (const [key, value] of Object.entries(mirror)) {
      const name = tokenName(key);
      if (explicitMirror === undefined && !key.startsWith('--') && !Object.hasOwn(css, name)) continue;
      checkMirroredValue(name, value);
    }
    if (explicitMirror !== undefined) {
      for (const name of Object.keys(css)) {
        if (!mapped.has(name)) report('tokens/missing-mirror', `Mirror ${name} from CSS in the design token map.`);
      }
    } else {
      for (const [key, value] of Object.entries(record(json.colors) ?? {})) {
        const names = key === 'text' ? colorTokens.text : [tokenName(key), `--color-${key}`];
        const name = names.find(candidate => Object.hasOwn(css, candidate));
        if (name && !mapped.has(name)) checkMirroredValue(name, value);
      }
    }
  }

  const semantic = (path: string) => tokenValue(valueAtPath(design, path)) ?? tokenValue(valueAtPath(json, path));
  const cssColor = (names: readonly string[]) => {
    const name = names.find(candidate => Object.hasOwn(css, candidate));
    return name && `var(${name})`;
  };

  function resolveColor(value: string | undefined, visited = new Set<string>()): Rgba | null {
    if (!value || visited.has(value)) return null;
    visited.add(value);
    const variable = /^var\(\s*(--[\w-]+)(?:\s*,\s*([\s\S]+))?\)$/.exec(value);
    if (variable) return resolveColor(css[variable[1]] ?? mapped.get(variable[1]) ?? variable[2], visited);
    if (/^--[\w-]+$/.test(value)) return resolveColor(css[value] ?? mapped.get(value), visited);
    const reference = /^\{([\w.-]+)\}$/.exec(value);
    if (reference) return resolveColor(semantic(reference[1]), visited);
    if (/^white$/i.test(value)) return { r: 255, g: 255, b: 255, a: 1 };
    if (/^black$/i.test(value)) return { r: 0, g: 0, b: 0, a: 1 };
    return parseHexOrRgbColor(value);
  }

  function check(label: string, foreground: string | undefined, background: string | undefined, min: number, base?: string): void {
    if (foreground === undefined && background === undefined) return;
    const fg = resolveColor(foreground);
    let bg = resolveColor(background);
    if (bg && bg.a < 1) {
      const backdrop = resolveColor(base);
      bg = backdrop?.a === 1 ? { ...composite(bg, backdrop), a: 1 } : null;
    }
    if (!fg || !bg) {
      report('tokens/contrast-unresolved', `Could not resolve an sRGB pair with an opaque backdrop for ${label}.`, 'warn');
      return;
    }
    const ratio = contrastRatio(fg, bg);
    if (ratio < min) report('tokens/contrast', `${label} is ${ratio.toFixed(2)}:1. Required: at least ${min}:1.`);
  }

  const paper = cssColor(colorTokens.paper) ?? semantic('colors.paper');
  const text = cssColor(colorTokens.text) ?? semantic('colors.text');
  const muted = cssColor(colorTokens.muted) ?? semantic('colors.muted');
  const focus = cssColor(colorTokens.focus) ?? semantic('colors.focus');
  const primary = semantic('components.button-primary.backgroundColor') ?? cssColor(colorTokens.primary) ?? semantic('colors.primary');
  const buttonText = semantic('components.button-primary.textColor') ?? cssColor(colorTokens.buttonText);
  const nightPaper = cssColor(colorTokens.nightPaper) ?? semantic('colors.paper-night') ?? semantic('colors.nightParchment');

  check('Body text on paper', text, paper, CONTRAST_MIN.bodyText);
  check('Muted text on paper', muted, paper, CONTRAST_MIN.bodyText);
  check('Primary button text on its background', buttonText, primary, CONTRAST_MIN.bodyText, paper);
  check('Focus ring on paper', focus, paper, CONTRAST_MIN.largeOrControl);
  if (nightPaper !== undefined) {
    check('Body text on night parchment', cssColor(colorTokens.nightText) ?? text, nightPaper, CONTRAST_MIN.nightParchmentBody, paper);
  }
  return issues;
}
