# Codec Lab · 视频编码架构实验室

打开 [硬件架构图册](index.html) 浏览七个模块的 22 篇详解。每章从动态数据通路或时序图开始，随后给出算例、复核点和重排的原始资料。支持全文检索、暂停、单步与进度拖动。点击时序条带可以跳到相应起点。

- [RDOQ 候选与反馈](index.html#p19)　沿模块观察数据如何更新。
- [流水线调度对比](index.html#p13)　比较同工作量在两种次序下的输入停顿。
- [变换核心](index.html#p20)　查看变换、转置缓存与量化之间的约束。
- [配套实验](experiments.html)　保留 14 个可调参数实验。

解压完整项目后直接打开首页。新版图解和时序播放器不依赖网络，技术插图与原生交互需要保留 modules 目录。部分原版图表与参考链接需要联网。图册中“教学轨迹”的每一步表示逻辑操作，“原始流水时序”使用历史模型的周期。原文保留旧方案的表述，请结合各章复核说明阅读。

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
