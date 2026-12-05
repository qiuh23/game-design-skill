export const DESIGN_FRONTMATTER_REQUIRED_KEYS = [
  'name', 'description', 'colors.primary', 'colors.text', 'colors.muted', 'colors.paper',
  'colors.line', 'colors.accent', 'colors.focus', 'typography.body.fontFamily',
  'typography.body.fontSize', 'typography.body.lineHeight', 'typography.title.fontFamily',
  'typography.title.fontSize', 'typography.title.fontWeight', 'rounded.control', 'rounded.panel',
  'rounded.pill', 'spacing.sm', 'spacing.md', 'spacing.lg', 'focus.width', 'focus.offset',
  'components.button-primary.backgroundColor', 'components.button-primary.textColor',
  'components.button-primary.rounded', 'components.button-primary.padding',
] as const;

export const DESIGN_REQUIRED_SECTIONS = [
  'Overview', 'Colors', 'Typography', 'Layout', 'Stage & Camera', 'Elevation & Depth',
  'Shapes & Icons', 'Tokens', 'Components & Craft', 'In-Game Feedback', "Do's and Don'ts",
] as const;

export function renderDesignTemplate(gameName?: string): string {
  const name = gameName?.trim().replace(/\s+/g, ' ') || '游戏名';
  const title = `${name} · 视觉名片`;
  const sections = DESIGN_REQUIRED_SECTIONS.map(section => `## ${section}\n\nTBD.`).join('\n\n');
  return [
    '---',
    `name: ${JSON.stringify(title)}`,
    'description: "一句话说明展现的桌游世界与玩家正在做什么"',
    'colors:',
    '  primary: "<主操作色 token>"',
    '  text: "<正文 token>"',
    '  muted: "<次级文字 token>"',
    '  paper: "<表面 token>"',
    '  line: "<边框 token>"',
    '  accent: "<强调 token>"',
    '  focus: "<焦点 token>"',
    'typography:',
    '  body:',
    '    fontFamily: "<正文字体栈>"',
    '    fontSize: "14px"',
    '    lineHeight: 1.5',
    '  title:',
    '    fontFamily: "<自托管显示字体栈>"',
    '    fontSize: "32px"',
    '    fontWeight: 700',
    'rounded:',
    '  control: "<8px | 12px | 14px>"',
    '  panel: "<12px | 14px>"',
    '  pill: "999px"',
    'spacing:',
    '  sm: "8px"',
    '  md: "16px"',
    '  lg: "24px"',
    'focus:',
    '  width: "3px"',
    '  offset: "3px"',
    'components:',
    '  button-primary:',
    '    backgroundColor: "{colors.primary}"',
    '    textColor: "<对应文字 token>"',
    '    rounded: "{rounded.control}"',
    '    padding: "12px 16px"',
    '---',
    '',
    `# ${title}`,
    '',
    sections,
    '',
  ].join('\n');
}
