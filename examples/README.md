# 参考实现索引

查结构与工程实践，不照抄单品皮肤。下表已按 2026-11-30 阶段 4 跨三仓终审与多视口实机走查更新（实测视口：`1280×800`、`390×844`、`667×375`）；各仓详细核查记录与待 Qiu 真机签收项见 [反向符合度报告](../CONFORMANCE.md)。

| 游戏仓库 | 单品名片 | Token 源、镜像与自托管展示字体 | 根目录 DESIGN | 阶段 1–4 对齐后最值得参考的实现 |
| --- | --- | --- | --- | --- |
| [胡闹运动会](https://github.com/qiuh23/magical-athlete-online)（`488cc1a`, PR #90） | 纸面嘉年华：暖纸、墨青、明黄/赛旗红、实体硬阴影、正交 3D 赛场 | `src/client/ui-theme.css` + `.impeccable/design.json`（58 项零偏差）；自托管 `ZCOOL QingKe HuangYou`（`public/fonts/zcool-qingke-huangyou-display.woff2/.woff`） | [DESIGN.md](https://github.com/qiuh23/magical-athlete-online/blob/488cc1a/DESIGN.md) | 统一「一起玩」大厅双站单站投影构建（`lobby/config.json`、`scripts/build-lobby.mjs`、`scripts/prepare-lobby-https.mjs`）、四层一屏嘉年华角色起跑舞台、不与 `3px/3px` 焦点环争用的 `box-shadow` 回合脉冲、可暂收恢复的 `ChoiceDock` 与 `RoomContinuation`、双频道通知引擎与 `ResizeObserver` HUD 测量。 |
| [巫师牌](https://github.com/qiuh23/wizard-friends)（`a80fe23`, PR #62） | 烛光牌桌：深青毡、暗夜、黄铜金、象牙正文、3D 烛光桌 | `src/ui/theme.css` + `.impeccable/design.json`（140 项零偏差）；自托管 `Noto Serif SC` 600/800（`public/fonts/noto-serif-sc-display-600/800.woff`） | [DESIGN.md](https://github.com/qiuh23/wizard-friends/blob/a80fe23/DESIGN.md) | 全程固定坐落 `(14,10)` 的根级唯一归航芯片与零 `leave` 暂离持久化路径（`navigateToLobbySafely`）、票根感可点击复制房间码芯片、带弹窗暂停与离场清理的 3D 烛光首页舞台、含 `×` 关闭按钮的局内菜单、选牌预览→确认两段式防误触与多角色本地恢复列表。 |
| [卡坦岛](https://github.com/qiuh23/catan-friends)（`02a5eb9`, PR #41） | 海岸实体桌：海面青、暖纸、墨青与陶橙、五资源地形色 | `src/tokens.css` + `.impeccable/design.json`（70 项零偏差）；自托管 `Noto Serif SC` 600/700（`public/fonts/noto-serif-sc-display-600/700.woff`） | [DESIGN.md](https://github.com/qiuh23/catan-friends/blob/02a5eb9/DESIGN.md) | 活体 3D 海岸岛屿首页与昼夜解耦暖纸胶囊主标题（全昼夜对比度 ≥ 9.0:1）、家族标杆双频道 `NoticeQueue`（`--z-toast: 60` / `--z-banner: 30`、去重/合并/弹窗暂停/地图数字避让）、2D SVG 落点 `3px/3px` 键盘焦点环、强制任务「暂收看盘面」与短横屏零重叠 HUD 布局。 |
