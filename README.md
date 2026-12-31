# Codec Lab · 视频编码架构实验室

打开 [视频编码算法与实现](index.html) 浏览七个模块的 22 篇详解。全书 143 节，每节有独立讲解、原资料定位和带数据标注的模块路径。181 条路径各有具体问题、数值解法和专用动态图。点“定位此例”可以保存当前算例和时钟的位置。点击“等待 / 气泡”可查看哪个节点被阻塞，再用“查看输出”核算结果。局部时钟采用图中区间或注明的教学假设。支持全文检索、暂停、单步与进度拖动。点击时序条带可以跳到相应起点。

每个算例从场景和给定输入开始。切换输入会同时更新算式、动态图、计算结果、效果对比、硬件动作与流水线。点算法步骤跳到对应拍，点流水线拍号反查该拍的推导。章末架构参考与原资料注解保留文档中的固定参数。

- [同一块的四候选决选](index.html#p17-e0-t39)　切换明暗边界方向，跟踪同一个像素组的变换、重建与码长。
- [第五项的发射条件](index.html#p13-e1-t48-a)　从每拍八点切换到四点，核对何时能按序写回。
- [写端口冲突](index.html#p13-e1-t71)　从 T71 前进一步，核对首写从 T108 变为 T109 时的放行条件。
- [两路量化代价](index.html#p19-e4-t5)　把失真与码率相加，比较保留与清零的总成本。
- [蝶形变换](index.html#p20-e17-t2)　对称取首尾两对样本，沿和与差两条支路计算。
- [CCLM 两点拟合](index.html#p6-s3)　用两组亮色样本画直线，算出预测值和残差。
- [扫描与组结算](index.html#p19-s2)　跟踪 8×8 块的访问次序及各组判决。
- [转置缓冲](index.html#p20-s15)　看行写与列读如何使用同一批地址。
- [插值的四组乘加](index.html#p4-t9)　八个 100 如何经有符号系数得到四组部分和。
- [两个缓冲区并行工作](index.html#p15-t16)　观察 H0 量化、V0 累加和 H1 等待。
- [RDOQ 候选与反馈](index.html#p19)　沿模块观察数据如何更新。
- [流水线调度对比](index.html#p13-s2)　比较同工作量在两种次序下的输入停顿。
- [变换核心](index.html#p20-view)　回放四种尺寸的八路信号，用双游标测量间隔，切换六种转置布局。
- [上下文估价](index.html#p11-s3)　复核命中标志对应的表地址与旁路费用。
- [熵编码队列](index.html#p1-s1)　观察五类入口如何为语法状态机提供数据。
- [配套实验](experiments.html)　保留 14 个可调参数实验。

解压完整项目后直接打开首页。新版图解和时序播放器不依赖网络，旧版对照链接需要保留 modules 目录。部分原版图表与参考链接需要联网。图册中“教学轨迹”的每一步表示逻辑操作，“原始流水时序”使用历史模型的周期。分节播放器使用本例注明的模型假设，不能用于推断真实模块延迟。

课程内的周期和资源量是基于明示假设的推导。各章附有适用范围及参考依据。构建和回归见 [生成指南](GENERATING.md)。

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC_BY--NC_4.0-lightgrey.svg)](https://github.com/edgerzou-stack/codec/blob/main/LICENSE)




> **开源协议声明 (License & Copyright)**
> 本仓库包含的架构文档、设计思路及配套代码均采用 **CC BY-NC 4.0 (知识共享-署名-非商业性使用)** 协议发布。
> 允许个人学习、学术研究及开源技术交流。**严格禁止任何企业或个人将其直接或间接用于任何商业目的**（包括但不限于商业芯片研发、企业内部培训、闭源软件开发等）。如需商业使用，请与作者联系获取单独授权。

---

## 核心模块 (Module Directory)

You can directly access the documentation for each subsystem via the following links:

| Module | Subsystem | Target Audience |
|---|---|---|
| [**Rate Control**](./modules/rate_control/README.md) | Rate Control & Virtual Buffer | System Architects, Firmware |
| [**RDO**](./modules/rdo/README.md) | Transform Core & RDOQ Optimization | RDO Architects, RTL Designers |
| [**CABAC**](./modules/cabac/README.md) | HEVC/VVC Entropy Encoding | Algorithm Engineers, RTL |
| [**Inter Pred**](./modules/inter_pred/README.md) | Motion Estimation / Compensation | Core RTL, Verification |
| [**Intra Pred**](./modules/intra_pred/README.md) | Spatial Prediction & Filtering | Core RTL, Algorithm |
| [**Deblock**](./modules/deblock/README.md) | Deblocking Filter (DBF) | RTL Designers, Firmware |
| [**SAO**](./modules/sao/README.md) | Sample Adaptive Offset | RTL Designers |
| [**Doc Skills**](./doc_skills/README.md) | Interactive Doc Generation & Deployment | System Architects, RTL |

---

## 架构哲学 (Monorepo Philosophy)

This repository is designed to be **clean and purely web-facing**. We embrace the following principles across all modules:

- **Clean Structure**: A unified Monorepo structure categorizing the vast codec IP ecosystem.
- **Zero Horizontal Scrolling**: All diagrams and tables are designed using a strict 100% relative width or dynamic dimensional sizing rule to ensure 0-drag readability across any display.
- **Hardware UI/UX**: We bring modern Web UI principles (glassmorphism, dark mode, high-contrast alerts) into Hardware Specification viewing.
- **Strict Objective Truth**: We reject subjective metaphors in favor of mathematically and physically rigorous documentation (per `doc-skills` specifications).
- **Code Logic First (代码逻辑优先)**: Documentation must strictly and mathematically align with the actual algorithmic implementation (e.g., pandas DataFrame filtering masks, threshold values). We reject outdated narrative descriptions or approximations in favor of absolute fidelity to the source code.
- **Hierarchical Documentation**: A complex Monorepo is effectively an amalgamation of many smaller repositories. To prevent contextual collapse, every single sub-directory maintains its own highly targeted `README.md` (complete with dynamically generated file indexes). This architecture preserves the clarity of multi-repo management while maintaining the integration benefits of a Monorepo.
