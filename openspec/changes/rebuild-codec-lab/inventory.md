# 旧页证据与迁移表

原件均保留。第一列相对仓库的 `modules/`，第二列为旧页标题、章节或内嵌数据所表达的主张。第三列给出新版任务号及修订要求。旧页自述不作为标准、RTL 或综合证据。编号与同目录 tasks.md 对应。

| 来源 | 旧页依据与主张 | 迁移与勘误 |
|---|---|---|
| intra_pred/index.html | §2 讨论 MPM 依赖和未引入 CCLM 的选型 | 3.1 标记实现子集，补角度边界样本 |
| inter_pred/html/inter_prediction_architecture.html | §1 按 ME、MC、RDO 分层 | 3.2 分列搜索读量和插值读量，注明缓存复用 |
| inter_pred/html/inter_rdo_pipeline_optimization.html | §2 提出行交织与预测缓存隔离 | 3.2 补读写端口约束和同步释放 |
| inter_pred/html/inter_rdo_timing_gantt.html | 简化 CTU 双约束与理想并发对照 | 4.2 追溯 inter_pred/scripts/generate_timing_gantt.py，理想值仅作参照 |
| rdo/html/HMVP_RDO_Pipeline_Optimization.html | §4 建议滞后一拍更新历史 | 3.2 标记为探索方案，核对候选可见性后才可采用 |
| rdo/html/VVC_CTU_HMVP_List.html | 可见性表与决选后提交 | 3.2 独立记录分支快照、提交顺序和重置范围 |
| rdo/html/index.html | WF4、WF8 按亮色度区分通道 | 3.3 明示工作量和通道共享条件 |
| rdo/html/intra_inter_scabac_dashboard.html | §1 用状态和查表估价 | 3.4 分离分数比特与最终码流长度 |
| rdo/html/vvc_rdo_transform_dashboard_interactive.html | §2.1 以 FLOW8 展开 MTT | 3.3 补转置、位宽、舍入的算例 |
| rdo/html/rdoq_hardware_dashboard.html | §1.2–1.3 分解失真和码率 | 2.1、2.2 分开呈现标量代理和上下文相关决策 |
| rdo/html/pipeline_combined.html | 图题为 CU16 亮度 QT→BT→TT 连续初稿 | 3.3 保留为排序基线，重核依赖 |
| rdo/html/pipeline_final.html | 图题为 CU16 TT→BT→QT，计入停顿 | 3.3 区分尺寸切换与数据依赖，撤去未证实的真实延时表述 |
| rdo/html/pipeline_interactive.html | CU8 图题声称 37 拍等效延时 | 3.3 限定尺寸和模型，不能外推到 CU16 |
| rdo/html/pipeline_interleaved.html | WF16 亮度四候选交叠 | 3.3 独立实验，同候选数对照，补缓存成本 |
| rdo/html/pipeline_optimized.html | CU16 图题声称 FIFO 及子块约束下 293 拍 | 3.3 逐块重核，数字相同不证明调度相同 |
| rdo/html/pipeline_comparison_static.html | calculateSchedule 按输出占用回推输入停顿 | 3.3 作为同一实验的静态视图 |
| rdo/html/pipeline_comparison_animation.html | s1_data、s2_data 动画重放两种排序 | 3.3 共用静态页计算，分开显示动画时间和周期 |
| cabac/index.html | §1–2 FIFO 与树遍历，§3.6 解释 RDO 上下文 | 3.4 保留为熵编码主来源，区分队列组织与编码规则 |
| sao/cmodel_emc_dashboard.html | 同名 HEVC EMC 页也含树遍历与系数编码 | 3.4 归入 CABAC 对照，缺上页 §3.6，不能整页互换 |
| sao/cmodel_sao_dashboard.html | §2.3 连续四带滑窗选择 | 3.6 补边界带索引、裁剪与类别计数 |
| deblock/cmodel_deblock_dashboard.html | §3–4 由边界强度到亮度梯度检测 | 3.5 追踪跨块邻居可用性和滤波次序 |
| rate_control/html/rate_control_dashboard.html | §2 帧级预算、初始 QP 与空间 AQ | 3.7 明示缓冲符号、单位和溢出策略 |

## 流水线重叠复核

七份流水线页中，五份 Plotly 图依赖外部脚本，保留为有条件的旧资料。另两份比较页的两组序列、延时和起始公式一致，可合用计算模型。两种次序均有 4 个面积 64、6 个面积 128、1 个面积 256 的块，每拍 8 样本，纯输入合计 160 拍。

按比较页公式，输入时长 d = 面积 / 8，输出起点相对输入起点推迟 3d + 13 拍。输入起点取上一输入结束与上一输出结束减本次延时的较大值。由此每次从 128 切到 64 需等 24 拍。第一组一次，第二组两次，末块延时 109 拍。从零开始，以结束边界计，手算分别为 160 + 24 + 109 = 293 拍、160 + 48 + 109 = 317 拍。此处只约束输入串行与输出不重叠，缺少显式子块依赖图、存储冲突和外部背压。该推导不能验证其他图的实现，也不能作为硬件实测。
