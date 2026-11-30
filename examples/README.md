# 参考实现索引

查结构与工程实践，不照抄单品皮肤。引用源码快照不等于所有新条款均已真机验收；各仓当前待对齐项见 [反向符合度报告](../CONFORMANCE.md)。

| 游戏仓库 | 单品名片 | Token 源与镜像 | 根目录 DESIGN | 当前最值得参考的实现 |
| --- | --- | --- | --- | --- |
| [胡闹运动会](https://github.com/qiuh23/magical-athlete-online)（`e83b2f5`） | 纸面嘉年华：暖纸、明黄/赛旗红、硬阴影、正交 3D 赛场 | `src/client/ui-theme.css` + `.impeccable/design.json` | [DESIGN.md](https://github.com/qiuh23/magical-athlete-online/blob/e83b2f5/DESIGN.md) | 统一「一起玩」大厅发布配置（`lobby/config.json`）、候场可点击复制房间码、可折叠 `ChoiceDock` 与 `ResizeObserver` HUD 几何测量。 |
| [巫师牌](https://github.com/qiuh23/wizard-friends)（`e6d93a2`） | 烛光牌桌：深青毡、黄铜金、本地 `Noto Serif SC`、3D 烛光桌 | `src/ui/theme.css` + `.impeccable/design.json` | [DESIGN.md](https://github.com/qiuh23/wizard-friends/blob/e6d93a2/DESIGN.md) | 最接近目标的一屏四层首页骨架（左上唯一归航、三格动作坞、独立进房弹窗、底行恢复与默认折叠目录）、本地自托管显示字体子集、选牌预览→确认两段式防误触。 |
| [卡坦岛](https://github.com/qiuh23/catan-friends)（`68694c2`） | 海岸实体桌：海面青、暖纸、墨青与陶橙、五资源地形色 | `src/tokens.css` + `.impeccable/design.json` | [DESIGN.md](https://github.com/qiuh23/catan-friends/blob/68694c2/DESIGN.md) | 活体 3D 首页舞台契约（本地循环建造、交互打断、隐藏暂停、仅留 2D/3D）、双频道 `NoticeQueue`（去重/排队/合并/弹窗暂停）、避让数字与 HUD 的地图气泡、强制任务可收起重开。 |
