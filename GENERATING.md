# Regenerating documentation assets

All commands below are intended to run from the repository root. The scripts
resolve inputs and outputs relative to their own files, so they do not depend on
the caller's current working directory or on an author's home directory.

## Prerequisites

1. Install Python 3.9 or later and the pinned Python dependencies:

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   python3 -m pip install --upgrade pip
   python3 -m pip install -r requirements.txt
   ```

2. Install the Graphviz `dot` executable for SVG generators.
3. Install Chromium or Google Chrome for `html_to_png.py`.

Verify the two external executables before generating assets:

```bash
dot -V
chromium --version  # or google-chrome --version
```

## Generation commands

| Command | Output |
|---|---|
| `python3 modules/inter_pred/scripts/create_inter_svg.py` | `modules/inter_pred/assets/cu64_inter_inference_strategy.svg` |
| `python3 modules/inter_pred/scripts/generate_rdo_diagrams.py` | `modules/inter_pred/assets/diagram_{1,3,4}_*.svg` |
| `python3 modules/inter_pred/scripts/generate_timing_gantt.py` | `modules/inter_pred/html/inter_rdo_timing_gantt.html` |
| `python3 modules/inter_pred/scripts/html_to_png.py` | `modules/inter_pred/assets/inter_rdo_timing_gantt.png` |
| `python3 draw_vvc_hazard.py` | `modules/rdo/html/rdoq_data_hazard_py.png` |
| `python3 modules/rdo/gen_flow.py` | `modules/rdo/html/rc_arch_flow.svg` |
| `python3 modules/rdo/html/generate_diagrams.py` | Six RDO SVG files beside the script |
| `python3 modules/rdo/html/generate_rc_diagrams.py` | Three rate-control SVG files beside the script |
| `python3 modules/sao/generate_cabac_arch_diagram.py` | `modules/sao/cabac_arch_diagram.svg` |
| `python3 modules/sao/generate_coeff_anim.py` | `modules/sao/cabac_coeff_anim.gif` |
| `python3 modules/sao/generate_range_anim.py` | `modules/sao/cabac_range_anim.gif` |

The remaining Python files in `modules/sao/` are one-time HTML migration tools.
They now locate `cmodel_emc_dashboard.html` beside the script, but should only be
run when deliberately replaying that migration because they edit the dashboard
in place.

After regenerating assets, review the diff before committing:

```bash
git status --short
git diff --check
git diff --stat
```
