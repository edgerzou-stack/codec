# Inter Prediction Scripts


[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC_BY--NC_4.0-lightgrey.svg)](https://github.com/edgerzou-stack/codec/blob/main/LICENSE)

Welcome to the **Inter Prediction Scripts** directory. This directory holds the Python utility scripts used to generate SVG diagrams, timing Gantt charts, and RDO data flow visualizations for the Inter Prediction documentation.

## Usage

Run the scripts from the repository root with Python 3.9 or later. Install the
pinned dependencies first:

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
```

Graphviz's `dot` executable is required by `generate_rdo_diagrams.py`, and
Chromium or Google Chrome is required by `html_to_png.py`. See
[`GENERATING.md`](../../../GENERATING.md) for the complete toolchain and output
map.

## Content Index

| Item | Type | Description |
|---|---|---|
| `create_inter_svg.py` | **File** | Generates `assets/cu64_inter_inference_strategy.svg`. |
| `generate_rdo_diagrams.py` | **File** | Generates three Graphviz SVG diagrams in `assets/`. |
| `generate_timing_gantt.py` | **File** | Generates `html/inter_rdo_timing_gantt.html`. |
| `html_to_png.py` | **File** | Renders the timing HTML to `assets/inter_rdo_timing_gantt.png`. |

```bash
python3 modules/inter_pred/scripts/create_inter_svg.py
python3 modules/inter_pred/scripts/generate_rdo_diagrams.py
python3 modules/inter_pred/scripts/generate_timing_gantt.py
python3 modules/inter_pred/scripts/html_to_png.py
```


---

## License & Copyright

> **开源协议声明 (License & Copyright)**
> 本仓库包含的架构文档、设计思路及配套代码均采用 **CC BY-NC 4.0 (知识共享-署名-非商业性使用)** 协议发布。
> 允许个人学习、学术研究及开源技术交流。**严格禁止任何企业或个人将其直接或间接用于任何商业目的**（包括但不限于商业芯片研发、企业内部培训、闭源软件开发等）。如需商业使用，请与作者联系获取单独授权。
