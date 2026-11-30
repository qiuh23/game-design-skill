---
name: "游戏名 · 视觉名片"
description: "一句话说明展现的桌游世界与玩家正在做什么"
colors:
  primary: "<主操作色 token>"
  text: "<正文 token>"
  muted: "<次级文字 token>"
  paper: "<表面 token>"
  line: "<边框 token>"
  accent: "<强调 token>"
  focus: "<焦点 token>"
typography:
  body:
    fontFamily: "<正文字体栈>"
    fontSize: "14px"
    lineHeight: 1.5
  title:
    fontFamily: "<自托管显示字体栈>"
    fontSize: "32px"
    fontWeight: 700
rounded:
  control: "<8px | 12px | 14px>"
  panel: "<12px | 14px>"
  pill: "999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
focus:
  width: "3px"
  offset: "3px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "<对应文字 token>"
    rounded: "{rounded.control}"
    padding: "12px 16px"
---

# 游戏名 · 视觉名片

## Overview
定义牌桌／棋盘／赛道的视觉主次与触感，说明任意截图凭什么一眼认出本游戏，以及如何承接「一起玩」家族器物工艺。

## Colors
列出 UI 语义色（唯一 token、对比度验证）与美术/场景装饰色的明确边界；禁止挪用兄弟游戏的品牌色值。

## Typography
列正文栈、自托管展示字体子集路径与字重（含 `font-display: swap`）、专用牌面/数字字体、`tabular-nums` 以及 9 档 `--font-size-*`（11–32px）与 5 档 `--font-weight-*`。

## Layout
写首页四层（含手机竖屏零滚动构图）、房间外壳、局内「北-中-周-南」空间分配，以及目标 3 档宽度断点（`≤640 / 641–1024 / >1024`）、短横屏（`≤600px`）与 JS 视口测量阈值。

## Stage & Camera
写首页活体舞台演示循环、交互打断、隐藏暂停与静态回退；写局内 3D/2D 镜头（自动跟随、手动优先、复位）、昼夜/场景时钟与 HUD 对比度解耦规则，以及 WebGL 故障回退路径。

## Elevation & Depth
写三级软阴影（`--shadow-1/2/3`）的值与归属；单列本游戏招牌效果（如硬阴影、烛光与牌面效果，精简归类）。

## Shapes & Icons
列圆角标尺（`8/12/14/999px/50%`）、例外的场景几何，以及 4 档线性图标（`16/20/24/40px`，圆头 `stroke-width: 1.7`）。

## Tokens
写明唯一 CSS token 源路径与 `.impeccable/design.json` 镜像；列出完整语义 token 表及 `prefers-reduced-motion: reduce` 覆盖（`--duration-1/2/3: 0ms`）。

## Components & Craft
写「一起玩」左上归航芯片、可复制房间码芯片、「轮到你了」视觉与提示音信号、首页动作坞、独立进房窗、弹窗三关闭、触控 `≥44×44px` 与 `3px/3px` 焦点环。

## In-Game Feedback
写操作防误触（单步直达 vs 两段式预演）、强制决策窗暂收与恢复、双频道通知队列（Toast vs 行动播报）及锚定气泡避让策略。

## Do's and Don'ts
记录本游戏不可动摇的招牌品味、与家族基线的已知差异及最近一次真机验收范围。
