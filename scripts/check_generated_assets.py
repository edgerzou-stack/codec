#!/usr/bin/env python3
"""Regenerate representative assets in isolation and detect source/output drift."""

from __future__ import annotations

from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


ROOT = Path(__file__).resolve().parents[1]
MODULE = Path("modules/inter_pred")
EXACT_OUTPUTS = (
    Path("assets/cu64_inter_inference_strategy.svg"),
    Path("html/inter_rdo_timing_gantt.html"),
)
GRAPHVIZ_OUTPUTS = (
    Path("assets/diagram_1_delay.svg"),
    Path("assets/diagram_3_buffer.svg"),
    Path("assets/diagram_4_decoupling.svg"),
)


def run(script: Path, cwd: Path) -> None:
    subprocess.run([sys.executable, str(script)], cwd=cwd, check=True)


def main() -> int:
    with tempfile.TemporaryDirectory(prefix="codec-generated-assets-") as tmp:
        temp_root = Path(tmp)
        source_module = ROOT / MODULE
        temp_module = temp_root / MODULE
        shutil.copytree(source_module, temp_module)

        scripts = temp_module / "scripts"
        run(scripts / "create_inter_svg.py", temp_root)
        run(scripts / "generate_timing_gantt.py", temp_root)
        run(scripts / "generate_rdo_diagrams.py", temp_root)

        errors: list[str] = []
        for relative in EXACT_OUTPUTS:
            expected = source_module / relative
            generated = temp_module / relative
            if expected.read_bytes() != generated.read_bytes():
                errors.append(f"generated asset is stale: {(MODULE / relative).as_posix()}")

        # Graphviz layout bytes vary with the system Graphviz/font stack. Smoke-test
        # those generators without treating environment-dependent coordinates as drift.
        for relative in GRAPHVIZ_OUTPUTS:
            generated = temp_module / relative
            if not generated.is_file() or generated.stat().st_size == 0:
                errors.append(f"Graphviz generator did not create: {(MODULE / relative).as_posix()}")

        if errors:
            for error in errors:
                print(f"- {error}", file=sys.stderr)
            return 1

    print("Generated asset checks passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
