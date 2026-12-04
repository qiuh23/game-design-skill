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
定义牌桌／棋盘／赛道的视觉主次与实体器物触感（无重度毛玻璃），说明任意截图凭什么一眼认出本游戏，以及如何承接「一起玩」家族器物工艺与 90%+ 纯净主舞台文法。

## Colors
列出 UI 语义色（唯一 token、对比度验证；如有昼夜轻联动说明夜间正文 ≥ 7:1）与美术/场景装饰色的明确边界；禁止挪用兄弟游戏的品牌色值。

## Typography
列正文栈、自托管展示字体子集路径与字重（含 `font-display: swap`）、专用牌面/数字字体、`tabular-nums` 以及显式 `--font-size-*` 标尺（9 档 11–32px 或收拢核心 5 档）与 5 档 `--font-weight-*`。

## Layout
写首页四层（手机竖屏零滚动构图，主体占 60%–70%）、减负候场外壳（顶栏常驻房号、默认入座页签、高阶规则折叠）、局内 **90%+ 纯净主舞台 + 四角微芯片 + 单一顶中状态中枢 + 非己方回合零动作坞**（以及牌类 36px 自动半沉底或落子态隐藏底栏），以及目标 3 档宽度断点（`≤640 / 641–1024 / >1024`）、短横屏（`≤600px`）、单品重排阈值与 `ResizeObserver`/`visualViewport` 动态净空测量。

## Stage & Camera
写首页活体舞台演示循环、交互打断、隐藏暂停与静态回退；写局内 3D/2D 镜头（手动优先、单钮复位/总览切钮、自由镜头**拖镜自动淡隐至 `opacity: 0.12`** 与阈值/防抖、快捷键流）、昼夜时钟与 HUD 对比度解耦/轻联动规则、单共享 WebGL 上下文（前景 3D 槽正值 `min-height` 与局部重试）、Meshopt/LOD/PBR 资产分层以及 2D/可读回退路径。

## Elevation & Depth
写三级软阴影（`--shadow-1/2/3`）的值与归属；单列本游戏招牌效果（如硬阴影、纸板厚边、烛光与牌面效果）；写明 CSS `@layer` 或顺序分层文件归属。

## Shapes & Icons
列圆角标尺（`8/12/14/999px/50%`）、例外的场景几何，以及 4 档线性图标（`16/20/24/40px` 与局内紧凑微芯片尺寸，圆头 `stroke-width: 1.7`）。

## Tokens
写明唯一 CSS token 源路径与 `.impeccable/design.json` 镜像；列出完整语义 token 表及 `prefers-reduced-motion: reduce` 覆盖（`--duration-1/2/3: 0ms`）。

## Components & Craft
写「一起玩」左上归航芯片（局内紧缩视觉 + ≥44×44px 热区）、分阶段房间码芯片（候场顶栏 1 步复制 / 局内 `[☰]` 菜单首行 2 步复制）、「轮到你了」视觉与提示音信号、首页动作坞、独立进房窗、弹窗三关闭、`visualViewport` 软键盘适配、关闭浮层按 `pointerId` 防穿透、触控 `≥44×44px` 与 `3px/3px` 焦点环。

## In-Game Feedback
写操作防误触（单步直达 vs 默认安全两段式确认、零键盘 `+1/-1` 触控卡）、强制决策窗暂收与顶中恢复（及非房主暂停豁免）、系统 Toast 与顶中状态中枢/轻量行动记录的职责分工，及锚定气泡避让策略。

## Do's and Don'ts
记录本游戏不可动摇的招牌品味、与家族基线的已知差异及最近一次多视口实测（含 90%+ 纯净主舞台占比）与真机验收范围。
