import { A11Y_LABELS, BANNED_SYNONYMS, CANONICAL_COPY, TRAILING_ARROW_PATTERN } from '../contracts/copy.ts';
import type { LintIssue } from './lint-css.ts';

type Element = {
  tag: string;
  attributes: Record<string, string>;
  parent?: Element;
  children: (Element | string)[];
  index: number;
};

const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const homeActions = [CANONICAL_COPY.createRoom, CANONICAL_COPY.joinRoom, CANONICAL_COPY.soloPractice];
const roomOnlyActions = new Set<string>([
  CANONICAL_COPY.inviteFriends, CANONICAL_COPY.leaveRoom, CANONICAL_COPY.disbandRoom, CANONICAL_COPY.startGame,
  CANONICAL_COPY.ready, CANONICAL_COPY.cancelReady, CANONICAL_COPY.addBot, CANONICAL_COPY.fillBots,
]);
const canonicalWords = new Set<string>(Object.values(CANONICAL_COPY));

function decoded(value: string): string {
  return value.replace(/&(?:#(x[\da-f]+|\d+);?|([a-z]+);)/gi, (entity, numeric, named) => {
    if (numeric) {
      const code = /^x/i.test(numeric) ? parseInt(numeric.slice(1), 16) : Number(numeric);
      return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
    }
    return ({ rarr: '→', nbsp: ' ', quot: '"', apos: "'", amp: '&', lt: '<', gt: '>' } as Record<string, string>)[named] ?? entity;
  });
}

function parseElements(text: string): Element[] {
  const elements: Element[] = [];
  const stack: Element[] = [];
  const tokens = /<!--[\s\S]*?(?:-->|$)|<\/?[a-z][\w:-]*(?:[^<>"']|"[^"]*"|'[^']*')*>|[^<]+|</gi;
  for (const match of text.matchAll(tokens)) {
    const value = match[0];
    if (value.startsWith('<!--')) continue;
    const parent = stack.at(-1);
    const opening = /^<(\/?)([\w:-]+)([\s\S]*)>$/.exec(value);
    if (!opening) {
      parent?.children.push(decoded(value));
      continue;
    }
    const [, closing, rawTag, rawAttributes] = opening;
    const tag = rawTag.toLowerCase();
    if (closing) {
      const start = stack.findLastIndex(element => element.tag === tag);
      if (start >= 0) stack.length = start;
      continue;
    }
    const attributes = Object.fromEntries(
      [...rawAttributes.matchAll(/([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)]
        .map(([, key, doubleQuoted, singleQuoted, bare]) => [
          key.toLowerCase(), decoded(doubleQuoted ?? singleQuoted ?? bare ?? ''),
        ]),
    );
    const element: Element = { tag, attributes, parent, children: [], index: match.index };
    parent?.children.push(element);
    elements.push(element);
    if (!voidTags.has(tag) && !rawAttributes.endsWith('/')) stack.push(element);
  }
  return elements;
}

function markers({ attributes }: Element): string {
  return [attributes.id, attributes.class, ...Object.keys(attributes).filter(key => key.startsWith('data-'))].join(' ');
}

function inside(element: Element | undefined, predicate: (candidate: Element) => boolean): boolean {
  for (let current = element; current; current = current.parent) {
    if (predicate(current)) return true;
  }
  return false;
}

function isModal(element: Element): boolean {
  return element.tag === 'dialog' || element.attributes.role === 'dialog' ||
    element.attributes.role === 'alertdialog' || element.attributes['aria-modal'] === 'true' ||
    !isAction(element) && /(?:^|[\s_-])(?:modal|dialog)(?=$|[\s_-])/.test(markers(element));
}

function isHome(element: Element): boolean {
  const { attributes } = element;
  return [attributes['data-page'], attributes['data-view'], attributes['data-screen']].some(value => value === 'home') ||
    /(?:^|\s)(?:data-)?(?:home(?:page)?(?:-(?:screen|page|view|main|dock|dock-actions|actions|action-dock|shell|welcome))?|landing(?:-page)?)(?=\s|$)/i.test(markers(element));
}

function isAction(element: Element): boolean {
  const { tag, attributes } = element;
  return ['button', 'a'].includes(tag) || attributes.role === 'button' ||
    (tag === 'input' && /^(?:submit|button|reset)$/i.test(attributes.type ?? ''));
}

function isHidden({ attributes }: Element): boolean {
  return Object.hasOwn(attributes, 'hidden') ||
    /(?:^|\s)(?:sr-only|visually-hidden|screen-reader-only)(?:$|\s)/.test(attributes.class ?? '') ||
    /(?:^|;)\s*(?:display\s*:\s*none|visibility\s*:\s*(?:hidden|collapse))\s*(?:!important\s*)?(?:;|$)/i
      .test(attributes.style ?? '');
}

function visibleText(element: Element): string {
  return element.children.map(child => {
    if (typeof child === 'string') return child;
    if (isHidden(child) || ['title', 'desc', 'svg', 'script', 'style', 'template'].includes(child.tag)) return '';
    return visibleText(child);
  }).join('').replace(/\s+/g, ' ').trim();
}

function label(element: Element): string {
  return visibleText(element) || element.attributes['aria-label'] || element.attributes.value || '';
}

export function lintCopy(text: string, filePath = 'ui.html'): LintIssue[] {
  const issues: LintIssue[] = [];
  const lines = text.split('\n');
  const lineOffsets = [0];
  for (const line of lines) lineOffsets.push(lineOffsets.at(-1)! + line.length + 1);
  function report(rule: string, message: string, index: number): void {
    let low = 0;
    let high = lines.length;
    while (low + 1 < high) {
      const middle = (low + high) >> 1;
      if (lineOffsets[middle] <= index) low = middle;
      else high = middle;
    }
    issues.push({ rule, severity: 'error', file: filePath, line: low + 1, message });
  }

  const mask = (fragment: string) => fragment.replace(/[^\n]/g, ' ');
  const withoutComments = text.replace(/<!--[\s\S]*?(?:-->|$)/g, mask);
  for (const { banned, canonical, context } of BANNED_SYNONYMS) {
    let pattern: RegExp;
    if (banned === '规则') pattern = /(?<=[>"'`「])\s*规则\s*(?=[<"'`」]|$)|^\s*规则\s*$/g;
    else if (banned === '开桌 / 加入') pattern = /开桌\s*[/／]\s*加入/g;
    else if (banned === '复制邀请链接') pattern = /(?<!已)复制邀请链接/g;
    else pattern = new RegExp(banned, 'g');
    for (const occurrence of withoutComments.matchAll(pattern)) {
      report('copy/banned-synonym', `Use 「${canonical}」 in place of 「${banned}」 (${context}).`, occurrence.index);
    }
  }

  const isHtml = /\.html?$/i.test(filePath);
  const markup = withoutComments.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, mask);
  const elements = parseElements(markup);
  const actions = elements.filter(isAction);
  const arrowIndexes = new Set<number>();

  for (const element of actions) {
    if ([visibleText(element), element.attributes['aria-label'], element.attributes.title, element.attributes.value]
      .some(value => value !== undefined && TRAILING_ARROW_PATTERN.test(value))) {
      report('copy/trailing-arrow', 'Remove the trailing → from the action label.', element.index);
      arrowIndexes.add(element.index);
    }
  }
  for (const match of markup.matchAll(/([>"'`])\s*(\p{Script=Han}+)\s*(?:→|&rarr;|&#(?:8594|x2192);)\s*(?=[<"'`]|$)/giu)) {
    if (!canonicalWords.has(match[2])) continue;
    const action = actions.findLast(element => element.index <= match.index &&
      (markup.indexOf(`</${element.tag}`, element.index) >= match.index ||
      markup.indexOf('>', element.index) >= match.index));
    if (!action || !arrowIndexes.has(action.index)) {
      report('copy/trailing-arrow', 'Remove the trailing → from the action label.', match.index);
    }
  }

  if (!isHtml) return issues;
  const home = elements.filter(isHome);

  for (const element of actions) {
    const { attributes, index } = element;
    const returnControl = /(?:return[-_]?lobby|lobby[-_]?return|back[-_]?to[-_]?lobby|back[-_]?lobby)/i.test(markers(element)) ||
      [attributes['aria-label'], attributes.title, visibleText(element)].some(value => value === A11Y_LABELS.returnLobby) ||
      /(?:^|\/)lobby(?:\/|#|\?|$)/i.test(attributes.href ?? '');
    if (returnControl && (attributes['aria-label'] !== A11Y_LABELS.returnLobby || attributes.title !== A11Y_LABELS.returnLobby)) {
      report('copy/return-lobby-label', `Set both aria-label and title to 「${A11Y_LABELS.returnLobby}」.`, index);
    }
    const topbar = inside(element, node =>
      /(?:^|[\s_-])(?:topbar|top-bar)(?=$|[\s_-])/i.test(markers(node)));
    const iconControl = /icon|tool|rules|lobby.return|return.lobby/i.test(markers(element)) ||
      element.children.some(child => typeof child !== 'string' && child.tag === 'svg') ||
      Object.values(A11Y_LABELS).some(value => value === label(element).replace(TRAILING_ARROW_PATTERN, '').trim());
    if (topbar && iconControl && /\p{Script=Han}/u.test(visibleText(element))) {
      report('copy/topbar-icon-label', 'Put Chinese labels for topbar icon controls in aria-label and title.', index);
    }
  }

  if (home.length === 0) return issues;
  const entryLabel = (element: Element) => label(element).replace(TRAILING_ARROW_PATTERN, '').trim();
  for (const element of actions) {
    if (inside(element, isModal) || inside(element, node => node.tag === 'template' || isHidden(node))) continue;
    const word = entryLabel(element);
    if (roomOnlyActions.has(word)) {
      report('copy/home-room-only-action', `Keep 「${word}」 in the room UI.`, element.index);
    }
  }
  for (const element of elements.filter(({ tag }) => tag === 'input')) {
    const { attributes } = element;
    const roomField = [attributes.name, attributes.id, attributes.placeholder, attributes['aria-label'], attributes['data-field']]
      .some(value => /room[-_\s]?code|join[-_\s]?code|房间码|房间号/i.test(value ?? ''));
    const homeInput = inside(element, isHome) || inside(element.parent, node => node.tag === 'main') || !element.parent;
    if (roomField && homeInput && !inside(element.parent, isModal) && attributes.type !== 'hidden') {
      report('copy/inline-join-form', 'Move the homepage room-code input into a dedicated join dialog.', element.index);
    }
  }

  const actionGroups = elements.filter(element =>
    /(?:^|\s)(?:data-)?(?:home-actions|home-action-dock|home-dock(?:-actions)?|primary-actions|primary-dock)(?:$|\s)/i.test(markers(element)) &&
    inside(element, isHome));
  const scanRoots = actionGroups.length ? actionGroups : home;
  const entries = actions.filter(element => !inside(element, isModal) && scanRoots.some(root => inside(element, node => node === root)));
  const wrongSlots = homeActions.some(word => entries.filter(element => entryLabel(element) === word).length !== 1);
  const explicitRow = actionGroups.find(element =>
    /(?:^|\s)(?:data-)?(?:home-actions|home-dock-actions|primary-actions|primary-dock)(?:$|\s)/i.test(markers(element)));
  const extraSlot = explicitRow && entries.filter(element => inside(element, node => node === explicitRow)).length !== homeActions.length;
  if (wrongSlots || extraSlot) {
    report('copy/home-dock-slots', `Use exactly one slot each for 「${homeActions.join('」「')}」.`, (actionGroups[0] ?? home[0]).index);
  }
  return issues;
}
