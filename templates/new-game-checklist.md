# 新游戏从零到上线清单

| 步骤 | 自检事项 |
| --- | --- |
| 1. 单品名片与器物工艺 | 读 [哲学](../references/philosophy.md) 与 [器物工艺与品牌记忆](../references/craft-and-identity.md)：确定不可互换的配色/材质/自托管显示字体/主舞台；落实 1.7px 圆头图标、按压微反馈与品牌记忆点三件套（归航芯片、可复制房间码芯片、轮到你信号）。 |
| 2. DESIGN 与 Token 单源 | 填 [DESIGN 模板](DESIGN.template.md) 并对齐 [令牌标尺](../references/tokens.md)：唯一 CSS token 源与 `.impeccable/design.json` 逐项一致；具备 9 档 `--font-size-*`、5 档 `--font-weight-*`、`--radius-pill`、`3px/3px` 焦点环、`44×44px` 热区与 3 档宽度 + 600px 短横屏断点。 |
| 3. 一屏四层首页 | 对照 [首页范式](../references/homepage.md) 与 [文案词表](../references/copy-glossary.md)：左上归航芯片 + 站别小字 + 纯图标顶栏、占 60%–70% 的活体舞台、底部居中紧凑昵称 + 严格三格（创建/加入/单人练习）、独立加入弹窗（三关闭 + 焦点循环）、底行小字恢复与默认收起公开房。 |
| 4. 房间与候场外壳 | 对照 [房间外壳与导航矩阵](../references/room-chrome.md)：全局唯一左上归航芯片；房内点归航弹出确认且**绝不发退房/释位协议**；房间码芯片可点复制（Toast「已复制房间码」）；邀请朋友/退出房间/解散房间位置与词表逐字一致。 |
| 5. 局内文法与反馈 | 对照 [局内交互文法](../references/in-game-ux.md)：北-中-周-南空间分区、镜头手动优先与一键复位、HUD 与昼夜光照解耦、两段式防误触、强制决策窗可暂收恢复、双频道通知队列与避让数字/HUD 气泡。 |
| 6. 双站与大厅接入 | 对照 [平台与版本](../references/platforms.md)：接入 `SITE_EDITION=cn/global` 业务分流（昵称/聊天/A-C 前缀码），在「一起玩」统一大厅登记双站路由并验证双向不串站。 |
| 7. 组合测试与双站发布 | 对照 [工作流](../references/workflow.md)：跑齐单测、双站构建与多视口实测（竖屏零滚动、软键盘 `visualViewport`、短横屏、并发通知与重连去重）。 |
| 8. 真机验收与回写 | Qiu 真机确认线上双站效果后，回写 [参考实现索引](../examples/README.md) 与 [符合度报告](../CONFORMANCE.md)。 |
