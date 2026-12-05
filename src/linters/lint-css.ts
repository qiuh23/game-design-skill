import { BANNED_STRAY_RADII_PX, FOCUS_RING, MIN_READABLE_FONT_PX, REQUIRED_CSS_TOKENS } from '../contracts/tokens.ts';
import { effectiveValue, isRootRule, normalizeCssValue, parseCssRules, parsePixelLength, rootTokenDeclarations, withoutImportant } from './css-syntax.ts';
import type { CssRule } from './css-syntax.ts';

export type LintIssue = {
  rule: string;
  severity: 'error' | 'warn';
  file: string;
  line?: number;
  message: string;
};

type CssLintOptions = { isTokenSource?: boolean; companionCssText?: string };

export const TOKEN_SOURCE_FILENAME = /(?:^|[-_.])tokens?(?:[-_.]|$)|(?:^|[-_.])ui-theme\.css$/i;

const durationTokens = ['--duration-1', '--duration-2', '--duration-3'];
const reducedMotionQuery = /^@media\b[^{}]*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i;
const foregroundSlot = /(?:foreground[\w-]*(?:slot|3d|dice|prop)|(?:slot|3d|dice|prop)[\w-]*foreground|dice[\w-]*-slot|3d[\w-]*-slot)/i;
const strayRadius = new RegExp(`(?<![\\w.-])(?:${BANNED_STRAY_RADII_PX.join('|')})(?:\\.0+)?px\\b`, 'i');
const remoteGoogleFont = /(?:\/\/|\b)fonts\.(?:googleapis|gstatic)\.com(?=[/:?#\s'")]|$)/i;

function hasFocusRing(rule: CssRule): boolean {
  const outline = effectiveValue(rule, 'outline')?.split(/\s+/) ?? [];
  const width = effectiveValue(rule, 'outline-width') ?? outline.find(part => /^\d/.test(part));
  const style = effectiveValue(rule, 'outline-style') ?? outline.find(part => part === FOCUS_RING.style);
  return width === `${FOCUS_RING.widthPx}px` && style === FOCUS_RING.style &&
    effectiveValue(rule, 'outline-offset') === `${FOCUS_RING.offsetPx}px`;
}

function zeroMotion(value: string): boolean {
  return /^(?:none|[+-]?0(?:\.0+)?(?:ms|s)?)(?:\s*,\s*(?:none|[+-]?0(?:\.0+)?(?:ms|s)?))*$/i.test(value);
}

function hasReducedMotion(rules: CssRule[]): boolean {
  const reduced = rules.filter(rule => rule.parents.some(parent => reducedMotionQuery.test(parent)));
  const zeroes = (rule: CssRule, property: string) => {
    const value = effectiveValue(rule, property);
    return value !== undefined && zeroMotion(value);
  };
  const reducedRoot = reduced.filter(isRootRule);
  if (durationTokens.every(token => {
    const finalRule = reducedRoot.findLast(rule => rule.declarations.some(({ property }) => property === token));
    return finalRule !== undefined && zeroes(finalRule, token);
  })) return true;

  // A global override of both CSS motion mechanisms also covers token consumers.
  const globalRules = reduced.filter(rule =>
    rule.selector.split(',').some(selector => ['*', ':root *', '*:not(:root)'].includes(selector.trim())),
  );
  return ['transition', 'animation'].every(property => globalRules.some(rule =>
    zeroes(rule, property) || zeroes(rule, `${property}-duration`),
  ));
}

function resolveLength(value: string, tokens: Map<string, string>): string {
  const visited = new Set<string>();
  const variablePattern = /^var\(\s*(--[\w-]+)\s*(?:,\s*([\s\S]*))?\)$/i;
  let resolved = withoutImportant(value);
  for (let variable = variablePattern.exec(resolved); variable; variable = variablePattern.exec(resolved)) {
    const [, name, fallback] = variable;
    if (visited.has(name)) return '';
    visited.add(name);
    resolved = (tokens.get(name) ?? fallback ?? '').trim();
  }
  return resolved;
}

function hasPositiveMinimum(value: string): boolean {
  const lowerBound = /^clamp\(\s*([^,]+),/i.exec(value)?.[1].trim() ?? value;
  const length = /^(\d*\.?\d+)(?:px|em|rem|%|[dsl]?vh|[dsl]?vw|ch|lh)$/i.exec(lowerBound);
  return length !== null && Number(length[1]) > 0;
}

export function lintCss(cssText: string, filePath = 'style.css', options: CssLintOptions = {}): LintIssue[] {
  const issues: LintIssue[] = [];
  const rules = parseCssRules(cssText);
  const root = new Map(rootTokenDeclarations(rules).map(({ property, value }) => [property, withoutImportant(value)]));
  function report(rule: string, message: string, line?: number): void {
    issues.push({ rule, severity: 'error', file: filePath, line, message });
  }

  if (options.isTokenSource ?? TOKEN_SOURCE_FILENAME.test(filePath.split(/[\\/]/).at(-1) ?? '')) {
    for (const token of REQUIRED_CSS_TOKENS) {
      if (!root.get(token)) report('css/required-token', `Declare ${token} in the default :root token source.`);
    }
  }

  if (rules.some(rule => rule.declarations.some(({ property }) => /^--duration-\d+$/.test(property)))) {
    const motionRules = options.companionCssText
      ? [...rules, ...parseCssRules(options.companionCssText)]
      : rules;
    if (!hasReducedMotion(motionRules)) {
      report('css/reduced-motion', 'Add a prefers-reduced-motion: reduce override that zeroes all three duration tokens or globally disables transitions and animations.');
    }
  }

  const google = remoteGoogleFont.exec(cssText.replace(/\/\*[\s\S]*?\*\//g, comment => comment.replace(/[^\n]/g, ' ')));
  if (google) {
    report('css/remote-font', 'Use self-hosted fonts instead of the Google Fonts CDN.',
      cssText.slice(0, google.index).split('\n').length);
  }

  for (const rule of rules) {
    const { selector, declarations, line } = rule;
    if (/^@font-face\b/i.test(selector) && effectiveValue(rule, 'font-display')?.toLowerCase() !== 'swap') {
      report('css/font-display', 'Declare font-display: swap in @font-face.', line);
    }
    const focusSelector = selector.replace(/:not\([^)]*\)/gi, '');
    const plainFocus = /:focus-visible\b/i.test(focusSelector.replace(/:(?:is|where|has)\([^()]*\)/gi, ''));
    const modifiesOutline = declarations.some(({ property }) => /^outline(?:-|$)/.test(property));
    if ((plainFocus || (/\:focus-visible\b/i.test(focusSelector) && modifiesOutline)) && !hasFocusRing(rule)) {
      report('css/focus-ring', 'Use a 3px solid focus outline and outline-offset: 3px.', line);
    }
    const height = effectiveValue(rule, 'height')?.toLowerCase();
    const minHeight = resolveLength(effectiveValue(rule, 'min-height') ?? '', root);
    if (foregroundSlot.test(selector) && height === 'auto' && !hasPositiveMinimum(minHeight)) {
      report('css/foreground-slot-height', 'Give the foreground 3D slot an explicit positive min-height.', line);
    }

    const vhFallbacks = new Map<string, boolean>();
    for (const { property, value, line: declarationLine } of declarations) {
      if (property === 'backdrop-filter' || property === '-webkit-backdrop-filter') {
        const blurs = [...value.matchAll(/\bblur\(\s*([^)]*)\)/gi)];
        if (blurs.some(([, size]) => {
          const radius = size.trim();
          const pixels = parsePixelLength(radius);
          return radius !== '0' && (pixels === undefined || pixels > 2);
        })) {
          report('css/backdrop-blur', 'Remove heavy backdrop blur from UI surfaces.', declarationLine);
        }
      }

      if (/(?<![\w.-])100dvh\b/i.test(value)) {
        const fallbackValue = withoutImportant(value.replace(/100dvh\b/gi, '100vh'));
        const fallback = vhFallbacks.get(`${property}:${normalizeCssValue(fallbackValue)}`);
        if (fallback === undefined || (fallback && !/!important$/i.test(value))) {
          report('css/dvh-fallback', `Place the equivalent ${property} declaration using 100vh before 100dvh in this block.`, declarationLine);
        }
      } else if (/(?<![\w.-])100vh\b/i.test(value)) {
        const key = `${property}:${normalizeCssValue(withoutImportant(value))}`;
        vhFallbacks.set(key, vhFallbacks.get(key) === true || /!important$/i.test(value));
      }

      if (/^border(?:-(?:top|bottom)-(?:left|right)|-(?:start|end)-(?:start|end))?-radius$/.test(property) && strayRadius.test(value)) {
        report('css/stray-radius', 'Use a radius token for component corner radii.', declarationLine);
      }
      if (property === 'font-size') {
        const pixels = parsePixelLength(resolveLength(value, root));
        if (pixels !== undefined && pixels < MIN_READABLE_FONT_PX) {
          report('css/font-size', `Use at least ${MIN_READABLE_FONT_PX}px for readable text.`, declarationLine);
        }
      }
    }
  }
  return issues;
}
