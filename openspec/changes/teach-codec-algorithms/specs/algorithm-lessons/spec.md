# Spec Delta
## Purpose
让读者在连续阅读视频编码教材时，通过每节的具体输入、数值推演和动态图独立理解算法，观察结果与代价，然后将决策对应到硬件。
## ADDED Requirements
### Requirement: 算法优先
图册 SHALL 在 22 篇的每节讲解场景、动机、计算、效果及实现。
#### Scenario: 阅读分节
- **WHEN** 读者进入任一节
- **THEN** 能逐步播放对应算法，看到数值及效果，随后查看硬件与时序
### Requirement: 连续复算
图册 SHALL 保留单页和 181 个同步算例。
#### Scenario: 切换输入
- **WHEN** 切换算例
- **THEN** 推导、动画与接口事件对应当前选择，保留锚点和实验入口
