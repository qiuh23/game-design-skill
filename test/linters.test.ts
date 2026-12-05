import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { BANNED_SYNONYMS, renderDesignTemplate } from '../src/contracts/index.ts';
import { lintCopy } from '../src/linters/lint-copy.ts';
import { lintCss } from '../src/linters/lint-css.ts';
import { lintDesignDoc, parseDesignFrontmatter } from '../src/linters/lint-design-doc.ts';
import { contrastRatio, extractCssRootTokens, lintTokenSync, parseHexOrRgbColor, relativeLuminance } from '../src/linters/lint-tokens-sync.ts';

const fixture = (file: string) => readFileSync(new URL(`./fixtures/valid/${file}`, import.meta.url), 'utf8');

test('lintCss accepts ordered fallbacks, nested layers, self-hosted fonts and focus', () => {
  const css = fixture('tokens.css') + `
    @layer views {
      .stage { height: calc(100vh - 40px); height: calc(100dvh - 40px); }
      .foreground-3d-slot { height: auto; min-height: 48px; }
      .chip { border-radius: var(--radius-pill); font-size: 11px; backdrop-filter: blur(2px); }
      @font-face { font-family: Local; src: url("/fonts/display.woff2"); font-display: swap; }
    }
  `;
  assert.deepEqual(lintCss(css, 'tokens.css', { isTokenSource: true }), []);
  assert.deepEqual(lintCss(`
    :root { --duration-1: 120ms; }
    @media (prefers-reduced-motion: reduce) { *, *::after { animation-duration: 0s !important; transition: none; } }
  `), []);
  assert.deepEqual(lintCss('/* blur(9px) */ .stage{content:"a;{}";height:100vh;height:100dvh}'), []);
  assert.deepEqual(lintCss(`
    .stage { height: calc(100vh - var(--offset, 0px)); height: calc(100dvh - var(--offset,0px)); }
    .foreground-dice-slot { height: auto; min-height: clamp(48px, 10vh, 96px); }
    .chip { font-size: calc(12px + 1px); backdrop-filter: blur(2.00px); }
  `), []);
});

test('lintCss reports concrete rule and source line for invalid CSS', () => {
  const issues = lintCss(`
    @import url("https://fonts.googleapis.com/css?family=Local");
    @font-face { src: url(local.woff2) }
    @layer tokens { :root { --radius-pill: 999px; --duration-1: 120ms; } }
    .panel {
      backdrop-filter: blur(5px);
      -webkit-backdrop-filter: saturate(1) blur(2.5px);
      color: red;
      height: 100dvh;
      height: 100vh;
      border-radius: 8px 10px / 16px 999px;
      font-size: 10.9px;
    }
    :focus-visible { outline: 2px solid red; outline-offset: 3px; }
    .foreground-3d-slot { height: auto; min-height: 0px; }
    @media (prefers-reduced-motion: reduce) { :root { --duration-1: 0ms; } }
  `, 'views.css', { isTokenSource: true });
  const rules = issues.map(issue => issue.rule).sort();
  assert.equal(rules.filter(rule => rule === 'css/backdrop-blur').length, 2);
  for (const rule of ['remote-font', 'font-display', 'required-token', 'reduced-motion', 'dvh-fallback',
    'stray-radius', 'font-size', 'focus-ring', 'foreground-slot-height']) {
    assert.ok(rules.includes(`css/${rule}`), rule);
  }
  assert.equal(issues.find(issue => issue.rule === 'css/font-size')?.line, 12);
  assert.ok(issues.every(issue => issue.file === 'views.css'));
});

test('default CSS root tokens ignore conditional overrides and nested component tokens', () => {
  assert.deepEqual(extractCssRootTokens(`
    /* :root { --no-comment: 1 } */
    @layer tokens { :root { --radius-pill: 999px; --sample: "};a"; } }
    .card { --radius-pill: 10px; }
    @media (prefers-reduced-motion: reduce) { :root { --radius-pill: 0px; } }
    :root.dark { --radius-pill: 500px; }
  `), { '--radius-pill': '999px', '--sample': '"};a"' });
});

test('WCAG contrast parses sRGB colors and uses unrounded ratios', () => {
  assert.deepEqual(parseHexOrRgbColor('#aBc'), { r: 170, g: 187, b: 204, a: 1 });
  assert.deepEqual(parseHexOrRgbColor('rgba(255, 0, 128, .25)'), { r: 255, g: 0, b: 128, a: 0.25 });
  assert.deepEqual(parseHexOrRgbColor('rgb(100% 0% 50% / 25%)'), { r: 255, g: 0, b: 127.5, a: 0.25 });
  for (const invalid of ['#00', 'rgb(3, 2)', 'rgb(1 2 3 4)', 'rgba(1,2,3,.a)', 'rgb(1a 2 3)']) {
    assert.equal(parseHexOrRgbColor(invalid), null);
  }
  const black = parseHexOrRgbColor('#000')!;
  const white = parseHexOrRgbColor('#fff')!;
  assert.equal(relativeLuminance(black), 0);
  assert.equal(relativeLuminance(white), 1);
  assert.ok(Math.abs(relativeLuminance({ r: 10.2, g: 0, b: 0 }) - 0.2126 * (0.04 / 12.92)) < 1e-12);
  assert.equal(contrastRatio(black, white), 21);
  assert.equal(contrastRatio(white, black), 21);
  assert.equal(contrastRatio({ ...black, a: 0 }, white), 1);
  assert.ok(contrastRatio(parseHexOrRgbColor('#777')!, white) < 4.5);
  assert.ok(contrastRatio(parseHexOrRgbColor('#767676')!, white) > 4.5);
});

test('token sync supports mirror forms and catches drift, missing tokens and dimension mismatches', () => {
  const cssText = fixture('tokens.css');
  const designMdText = fixture('DESIGN.md');
  const designJsonText = fixture('.impeccable/design.json');
  assert.deepEqual(lintTokenSync({ cssText, designJsonText, designMdText }), []);
  assert.deepEqual(lintTokenSync({ cssText: ':root{--test:8px}', designJsonText: '{"test":"8px"}' }), []);
  assert.deepEqual(lintTokenSync({ cssText: ':root{--test:#fff}', designJsonText: '{"tokens":{"--test":"rgb(255, 255, 255)"}}' }), []);
  const faults = lintTokenSync({
    cssText: cssText.replace('--radius-sm: 8px', '--radius-sm: 9px').replace('--radius-lg: 14px;', ''),
    designJsonText,
    designMdText: designMdText.replace('offset: "3px"', 'offset: "1px"'),
    filePrefix: 'game',
  });
  assert.ok(faults.some(issue => issue.rule === 'tokens/drift' && issue.message.includes('--radius-sm')));
  assert.ok(faults.some(issue => issue.rule === 'tokens/missing-css' && issue.message.includes('--radius-lg')));
  assert.ok(faults.some(issue => issue.rule === 'design/dimension' && issue.file === 'game/DESIGN.md'));
  assert.equal(lintTokenSync({ cssText, designJsonText: 'invalid' })[0].rule, 'tokens/design-json');
  assert.ok(lintTokenSync({ cssText, designJsonText: '{"colors":{"text":"#111"}}' })
    .some(issue => issue.rule === 'tokens/drift' && issue.message.includes('--text')));
});

test('token sync validates readable body sizes and the title weight scale in frontmatter', () => {
  const designMdText = fixture('DESIGN.md');
  const lint = (bodySize: string, titleWeight: string) => lintTokenSync({
    cssText: fixture('tokens.css'), designJsonText: fixture('.impeccable/design.json'), filePrefix: 'game',
    designMdText: designMdText.replace('fontSize: "14px"', `fontSize: ${bodySize}`).replace('fontWeight: 700', `fontWeight: ${titleWeight}`),
  });
  assert.deepEqual(lint('11px', '800'), []);
  assert.deepEqual(lint('"11.5px"', '"400"'), []);
  for (const bodySize of ['10.9px', '14rem', '14', '14px extra', 'null']) {
    const issues = lint(bodySize, '700');
    assert.deepEqual(issues.map(({ rule, severity, file }) => ({ rule, severity, file })),
      [{ rule: 'design/font-size', severity: 'error', file: 'game/DESIGN.md' }], bodySize);
  }
  for (const titleWeight of ['550', 'bold', '700px', 'null']) {
    const issues = lint('14px', titleWeight);
    assert.deepEqual(issues.map(issue => issue.rule), ['design/font-weight'], titleWeight);
  }
});

test('CSS root spacing tokens must match the frontmatter even when the JSON mirror agrees with CSS', () => {
  const designMdText = fixture('DESIGN.md');
  const lint = (cssText: string, markdown?: string) => lintTokenSync({
    cssText, designJsonText: JSON.stringify({ tokens: extractCssRootTokens(cssText) }), designMdText: markdown,
  });
  const matching = ':root { --space-sm: 8px; --space-md: 16px; --space-lg: 24px; }';
  assert.deepEqual(lint(matching, designMdText), []);
  assert.deepEqual(lint('.panel { --space-sm: 0; } @media (min-width: 500px) { :root { --space-md: 0; } }', designMdText), []);

  const mismatched = ':root { --space-sm: 4px; --space-md: 12px; --space-lg: 32px; }';
  const issues = lint(mismatched, designMdText);
  assert.deepEqual(issues.map(issue => [issue.rule, issue.severity]), Array(3).fill(['tokens/spacing-drift', 'error']));
  for (const [index, size] of ['sm', 'md', 'lg'].entries()) {
    assert.ok(issues[index].message.includes(`spacing.${size}`));
    assert.ok(issues[index].message.includes(`--space-${size}`));
  }
  assert.equal(lint(matching, designMdText.replace('  md: "16px"\n', ''))[0].rule, 'tokens/spacing-drift');
  assert.deepEqual(lint(mismatched), []);
});

test('token sync audits every contrast pair and reports unresolvable colors', () => {
  const cssText = ':root{--paper:#fff;--ink:#777;--muted:#999;--primary:#aaa;--on-primary:#fff;--ui-focus:var(--focus);--focus:#ccc;--paper-night:#eee0c8}';
  const issues = lintTokenSync({ cssText, designJsonText: JSON.stringify({ tokens: extractCssRootTokens(cssText) }) });
  assert.equal(issues.filter(issue => issue.rule === 'tokens/contrast').length, 5);
  assert.ok(issues.some(issue => issue.message.includes('night parchment')));
  const cycle = ':root{--paper:#fff;--ink:var(--ink)}';
  assert.ok(lintTokenSync({ cssText: cycle, designJsonText: JSON.stringify(extractCssRootTokens(cycle)) })
    .some(issue => issue.rule === 'tokens/contrast-unresolved' && issue.severity === 'warn'));
});

test('copy lint flags every banned word and preserves canonical success and section text', () => {
  for (const { banned, canonical } of BANNED_SYNONYMS) {
    assert.ok(lintCopy(`<button>${banned}</button>`, 'index.html')
      .some(issue => issue.rule === 'copy/banned-synonym' && issue.message.includes(canonical)), banned);
  }
  assert.deepEqual(lintCopy('已复制邀请链接 / 玩法规则 / 高级规则', 'ui.ts'), []);
  assert.equal(lintCopy('const copy = "创建房间→";', 'ui.ts').filter(issue => issue.rule === 'copy/trailing-arrow').length, 1);
  assert.equal(lintCopy('<button><span>开始游戏 &rarr;</span></button>', 'ui.jsx')
    .filter(issue => issue.rule === 'copy/trailing-arrow').length, 1);
  assert.equal(lintCopy('<button aria-label="开始游戏→">▶</button>').filter(issue => issue.rule === 'copy/trailing-arrow').length, 1);
});

test('HTML copy lint checks the return link, topbar icons, join form and dock structure', () => {
  const valid = fixture('index.html');
  assert.deepEqual(lintCopy(valid, 'index.html'), []);
  assert.deepEqual(lintCopy(valid.replace('<svg aria-hidden="true"></svg>', '<span class="sr-only">玩法规则</span>'), 'index.html'), []);
  const broken = valid
    .replace('title="返回游戏大厅"', 'title="返回大厅"')
    .replace('<svg aria-hidden="true"></svg>', '<span>玩法规则</span>')
    .replace('<label>房间码<input name="roomCode"></label>', '').replace('<dialog id="join-dialog">', '<input name="roomCode"><dialog id="join-dialog">')
    .replace('<button>单人练习</button>', '<button>人机对战</button>');
  assert.deepEqual(lintCopy(broken, 'index.html').map(issue => issue.rule),
    ['copy/return-lobby-label', 'copy/topbar-icon-label', 'copy/inline-join-form', 'copy/home-dock-slots']);
  assert.ok(lintCopy(valid.replace('<button>单人练习</button>', '<button>单人练习</button><button>观战</button>'), 'index.html')
    .some(issue => issue.rule === 'copy/home-dock-slots'));
  const alternativeMarkers = valid.replace('id="home"', 'data-page="home"').replace('class="home-actions"', 'class="primary-dock"');
  assert.deepEqual(lintCopy(alternativeMarkers, 'index.html'), []);
  assert.ok(lintCopy(alternativeMarkers.replace('<button>单人练习</button>', ''), 'index.html')
    .some(issue => issue.rule === 'copy/home-dock-slots'));
});

test('HTML copy lint finds all visible room-only controls across a homepage document', () => {
  const valid = fixture('index.html');
  const controls = [
    ['邀请朋友', '<button><span>邀请</span><span>朋友</span></button>'],
    ['退出房间', '<a href="#exit">退出房间</a>'],
    ['解散房间', '<div role="button" aria-label="解散房间"><svg></svg></div>'],
    ['开始游戏', '<button> 开始游戏 &rarr; </button>'],
    ['准备', '<input type="button" value="准备">'],
    ['取消准备', '<button>取消准备</button>'],
    ['加电脑', '<button>加电脑</button>'],
    ['一键补齐电脑', '<button>一键补齐电脑</button>'],
  ];
  const roomOnlyIssues = (html: string, file = 'index.html') =>
    lintCopy(html, file).filter(issue => issue.rule === 'copy/home-room-only-action');
  const footer = `<footer>\n${controls.map(([, markup]) => markup).join('\n')}\n</footer>`;
  const html = valid.replace('</html>', `${footer}\n</html>`);
  const issues = roomOnlyIssues(html);
  const firstControlLine = html.slice(0, html.indexOf(controls[0][1])).split('\n').length;
  assert.deepEqual(issues.map(({ message, severity, line }) => [message, severity, line]),
    controls.map(([word], index) => [`Keep 「${word}」 in the room UI.`, 'error', firstControlLine + index]));

  const exempt = `
    <dialog><button>邀请朋友</button></dialog>
    <section role="dialog"><input type="button" value="准备"></section>
    <template><button>一键补齐电脑</button></template>
    <section hidden><button>解散房间</button></section>
    <button style="display: none">开始游戏</button>
    <button hidden>加电脑</button>
    <span>退出房间</span>
  `;
  assert.deepEqual(roomOnlyIssues(valid.replace('</html>', `${exempt}</html>`)), []);
  assert.deepEqual(roomOnlyIssues(footer), []);
  assert.deepEqual(roomOnlyIssues(html, 'app.tsx'), []);
});

test('design frontmatter handles nested and CRLF mappings and ignores fenced headings', () => {
  const template = renderDesignTemplate();
  const data = parseDesignFrontmatter(template.replaceAll('\n', '\r\n'));
  assert.deepEqual(data.focus, { width: '3px', offset: '3px' });
  assert.deepEqual(parseDesignFrontmatter('---\ncolors:\n  paper: "#fff" # white\nname: \'Qiu\'\'s table\'\n---\n'),
    { colors: { paper: '#fff' }, name: "Qiu's table" });
  assert.deepEqual(lintDesignDoc(template), []);
  const broken = template.replace('fontWeight: 700', 'fontWeight:').replace('pill: "999px"', 'pill: 16px')
    .replace('## Overview', '```md\n## Overview\n```');
  assert.ok(lintDesignDoc(broken).some(issue => issue.rule === 'design/required-key' && issue.message.includes('fontWeight')));
  assert.ok(lintDesignDoc(broken).some(issue => issue.rule === 'design/dimension' && issue.message.includes('rounded.pill')));
  assert.ok(lintDesignDoc(broken).some(issue => issue.rule === 'design/required-section' && issue.message.includes('Overview')));
  assert.ok(lintDesignDoc('# Prefix\n' + template).some(issue => issue.rule === 'design/frontmatter'));
});
