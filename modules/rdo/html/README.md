# RDO Core Dashboards


[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC_BY--NC_4.0-lightgrey.svg)](https://github.com/edgerzou-stack/codec/blob/main/LICENSE)

Welcome to the **RDO Core Dashboards** directory. This directory hosts the comprehensive suite of HTML dashboards for the Transform Core and Rate-Distortion Optimization (RDO) pipelines. It includes visualizations for MPM trees, MVD flows, and pipeline comparison animations.

## Live Document Links

These dashboards are static HTML and require no local build step. Some pages load version-pinned Mermaid, MathJax, Highlight.js, Plotly, or Google Fonts assets from public CDNs, so a network connection is required for full rendering. Without network access, the HTML text and locally stored assets remain available, but diagrams, formulas, syntax highlighting, charts, or web fonts may be degraded.

The Rate Control dashboard has a single canonical source at [`../../rate_control/html/rate_control_dashboard.html`](../../rate_control/html/rate_control_dashboard.html).

## Content Index

| Item | Type | Description |
|---|---|---|
| `HMVP_RDO_Pipeline_Optimization.html` | **File** | Interactive web-based dashboard visualization. |
| `VVC_CTU_HMVP_List.html` | **File** | Interactive CTU map of HMVP FIFO snapshot / Restore / commit. |
| `dpb_arch.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `generate_diagrams.py` | **File** | Generates diagrams or HTML dashboard assets. |
| `generate_rc_diagrams.py` | **File** | Generates diagrams or HTML dashboard assets. |
| `index.html` | **File** | Interactive web-based dashboard visualization. |
| `inter_mode_tree.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `intra_flow.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `intra_inter_scabac_dashboard.html` | **File** | Interactive web-based dashboard visualization. |
| `mpm_tree.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `mvd_flow.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `pipeline_combined.html` | **File** | Interactive web-based dashboard visualization. |
| `pipeline_comparison_animation.html` | **File** | Interactive web-based dashboard visualization. |
| `pipeline_comparison_static.html` | **File** | Interactive web-based dashboard visualization. |
| `pipeline_final.html` | **File** | Interactive web-based dashboard visualization. |
| `pipeline_interactive.html` | **File** | Interactive web-based dashboard visualization. |
| `pipeline_interleaved.html` | **File** | Interactive web-based dashboard visualization. |
| `pipeline_optimized.html` | **File** | Interactive web-based dashboard visualization. |
| `rc_arch_flow.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `rc_arch_numeric_flow.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `rc_bit_allocation.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `rc_crf_flow.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `rc_linreg_update.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `rdoq_cabac_pipeline.png` | **File** | Static image asset. |
| `rdoq_candidate_selection.png` | **File** | Static image asset. |
| `rdoq_cnt_spatial_logic_py.png` | **File** | Static image asset. |
| `rdoq_ctx_derivation_flow_py.png` | **File** | Static image asset. |
| `rdoq_data_hazard_py.png` | **File** | Static image asset. |
| `rdoq_dcost.png` | **File** | Static image asset. |
| `rdoq_dct_distribution.png` | **File** | Static image asset. |
| `rdoq_decision_tree.png` | **File** | Static image asset. |
| `rdoq_entropy_lut.png` | **File** | Static image asset. |
| `rdoq_formula.png` | **File** | Static image asset. |
| `rdoq_hardware_dashboard.html` | **File** | Interactive web-based dashboard visualization. |
| `rdoq_macro_scan.png` | **File** | Static image asset. |
| `rdoq_nested_loops_py.png` | **File** | Static image asset. |
| `redesign_rdoq_bypass.png` | **File** | Static image asset. |
| `redesign_rdoq_pk_sandbox.png` | **File** | Static image asset. |
| `redesign_rdoq_stage.png` | **File** | Static image asset. |
| `replace_mermaid.py` | **File** | Core logic or execution script. |
| `soc_ddr_arch.svg` | **File** | Scalable Vector Graphics architectural diagram. |
| `vvc_rdo_transform_dashboard_interactive.html` | **File** | Interactive web-based dashboard visualization. |


---

## License & Copyright

> **开源协议声明 (License & Copyright)**
> 本仓库包含的架构文档、设计思路及配套代码均采用 **CC BY-NC 4.0 (知识共享-署名-非商业性使用)** 协议发布。
> 允许个人学习、学术研究及开源技术交流。**严格禁止任何企业或个人将其直接或间接用于任何商业目的**（包括但不限于商业芯片研发、企业内部培训、闭源软件开发等）。如需商业使用，请与作者联系获取单独授权。
