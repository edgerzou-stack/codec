# Codec Lab · 视频编码算法与实现

**[在线阅读新版教材](https://edgerzou-stack.github.io/codec/)** · [旧版原文目录](https://edgerzou-stack.github.io/codec/legacy.html) · [14 个配套实验](https://edgerzou-stack.github.io/codec/experiments.html) · [下载离线教材](https://github.com/edgerzou-stack/codec/releases/latest)

全书覆盖 7 个模块、22 章、143 节和 181 个交互算例。打开页面即可连续阅读，用左侧目录检索章节和正文。初次阅读可以从[帧内预测](https://edgerzou-stack.github.io/codec/#p6)开始，看看邻居像素如何帮助还原当前画面。

## 怎样读一个算例

1. 从给定输入出发，先手算一次。切换输入，比较推导、动态图和编码结果。
2. 点击算法步骤跳到对应拍，用单步和回退查看数据在哪里等待、何时恢复。点击“定位此例”可分享当前位置。
3. 章末架构图使用原资料的固定场景。选择一个运算单元或寄存器，查看端口和连线，再点波形中的采样沿回到对应拍。

## 直接试一试

- [同一块的四候选决选](https://edgerzou-stack.github.io/codec/#p17-e0-t39)　切换明暗边界方向，跟踪同一个像素组的变换、重建与码长。
- [第五项的发射条件](https://edgerzou-stack.github.io/codec/#p13-e1-t48-a)　从每拍八点切换到四点，核对何时能按序写回。
- [写端口冲突](https://edgerzou-stack.github.io/codec/#p13-e1-t71)　从 T71 前进一步，核对首写从 T108 变为 T109 时的放行条件。
- [两路量化代价](https://edgerzou-stack.github.io/codec/#p19-e4-t5)　把失真与码率相加，比较保留与清零的总成本。
- [蝶形变换](https://edgerzou-stack.github.io/codec/#p20-e17-t2)　对称取首尾两对样本，沿和与差两条支路计算。
- [CCLM 两点拟合](https://edgerzou-stack.github.io/codec/#p6-s3)　用两组亮色样本画直线，算出预测值和残差。
- [扫描与组结算](https://edgerzou-stack.github.io/codec/#p19-s2)　跟踪 8×8 块的访问次序及各组判决。
- [转置缓冲](https://edgerzou-stack.github.io/codec/#p20-s15)　看行写与列读如何使用同一批地址。
- [插值的四组乘加](https://edgerzou-stack.github.io/codec/#p4-t9)　八个 100 如何经有符号系数得到四组部分和。
- [两个缓冲区并行工作](https://edgerzou-stack.github.io/codec/#p15-t16)　观察 H0 量化、V0 累加和 H1 等待。
- [RDOQ 候选与反馈](https://edgerzou-stack.github.io/codec/#p19)　沿模块观察数据如何更新。
- [流水线调度对比](https://edgerzou-stack.github.io/codec/#p13-s2)　比较同工作量在两种次序下的输入停顿。
- [变换核心](https://edgerzou-stack.github.io/codec/#p20-view)　回放四种尺寸的八路信号，用双游标测量间隔，切换六种转置布局。
- [上下文估价](https://edgerzou-stack.github.io/codec/#p11-s3)　复核命中标志对应的表地址与旁路费用。
- [熵编码队列](https://edgerzou-stack.github.io/codec/#p1-s1)　观察五类入口如何为语法状态机提供数据。
- [配套实验](https://edgerzou-stack.github.io/codec/experiments.html)　保留 14 个可调参数实验。

## 离线阅读与原始资料

下载发行页中的 `index.html` 后可直接用浏览器打开。需要对照旧版时，请下载完整项目并打开 [旧版目录](legacy.html)。新版图解和时序播放器不依赖网络，旧版对照链接需要保留 modules 目录。部分原版图表与参考链接需要联网。图册中“教学轨迹”的每一步表示逻辑操作，“原始流水时序”使用历史模型的周期。分节播放器使用本例注明的模型假设，不能用于推断真实模块延迟。

课程内的周期和资源量是基于明示假设的推导。各章附有适用范围及参考依据。构建和回归见 [生成指南](GENERATING.md)。

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC_BY--NC_4.0-lightgrey.svg)](https://github.com/edgerzou-stack/codec/blob/main/LICENSE)




> **开源协议声明 (License & Copyright)**
> 本仓库包含的架构文档、设计思路及配套代码均采用 **CC BY-NC 4.0 (知识共享-署名-非商业性使用)** 协议发布。
> 允许个人学习、学术研究及开源技术交流。**严格禁止任何企业或个人将其直接或间接用于任何商业目的**（包括但不限于商业芯片研发、企业内部培训、闭源软件开发等）。如需商业使用，请与作者联系获取单独授权。

---

## 核心模块 (Module Directory)

下表链接到各模块的源文件说明。直接阅读原文请打开[旧版在线目录](https://edgerzou-stack.github.io/codec/legacy.html)。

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
