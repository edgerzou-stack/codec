from pathlib import Path

def generate_gantt_html():
    SCALE_X = 0.16 # 0.16 pixels per clk. 7680 clks = ~1228 pixels, perfectly filling a typical laptop screen.
    BLOCK_H = 22

    html = []
    html.append('''<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; padding: 20px; }
        .wf-bar {
            position: absolute;
            box-sizing: border-box;
            border: 1.5px solid #1e293b;
            box-shadow: inset 0 0 4px rgba(0,0,0,0.2);
            display: flex; align-items: center; justify-content: center;
        }
        .ctrl-marker { position: absolute; background: #0f172a; width: 4px; border-radius: 2px; box-shadow: 0 0 4px rgba(0,0,0,0.5); z-index: 10; }
        .axis-label { position: absolute; font-size: 10px; color: #64748b; border-left: 1px dashed #cbd5e1; padding-left: 3px; top: 0; }
        .row-container { position: relative; height: 45px; border-bottom: 1px solid #f1f5f9; display: flex; align-items: center; }
        .row-label { position: sticky; left: 0; width: 140px; background: rgba(255,255,255,0.95); font-weight: 600; font-size: 13px; z-index: 50; padding-left: 10px; border-right: 2px solid #cbd5e1; display: flex; align-items: center; height: 100%; box-shadow: 2px 0 5px rgba(0,0,0,0.02); backdrop-filter: blur(4px); }
    </style>
</head>
<body>''')
    html.append('''<div style="margin: 0 auto; max-width: 95vw; padding: 25px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">''')
    html.append('''    <h3 style="text-align: center; color: #1e293b; margin-top: 0; margin-bottom: 5px;">CTU RDO 简化时序视图：双约束交替依赖 vs 理想并发解耦</h3>''')
    html.append('''    <p style="text-align: center; color: #ef4444; font-size: 13px; font-weight: 600; margin-bottom: 25px;">约束1: 启动 Delay (大块等前2个小块完成) | 约束2: PK 屏障 (第5个CU8必须等前4个CU8和CU16完成)</p>''')

    html.append('''    <div style="overflow-x: auto; padding-bottom: 20px; border: 1px solid #cbd5e1; background: #fafafa; border-radius: 4px;">''')
    html.append('''        <div style="position: relative; min-width: 1000px;">''')

    def draw_scenario(title, get_starts_func, title_color):
        lines = []
        lines.append(f'''            <div style="position: sticky; left: 160px; font-weight: 700; margin: 20px 0 10px 0; font-size: 15px; z-index: 60; padding: 5px 10px; background: #fff; border: 1px solid {title_color}; color: {title_color}; border-radius: 4px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); display: inline-block;">{title}</div>''')

        # Axis
        lines.append('''            <div style="position: relative; height: 20px; border-bottom: 1px solid #cbd5e1; margin-bottom: 5px;">''')
        for t in range(0, 8000, 1000):
            lines.append(f'''                <div class="axis-label" style="left: {t * SCALE_X + 150}px; height: 100%;">T={t}</div>''')
        lines.append('''            </div>''')

        timelines = get_starts_func()

        configs = [
            {'name': 'CU8',  'delay': 64,   'color': '#ef4444'},
            {'name': 'CU16', 'delay': 256,  'color': '#f97316'},
            {'name': 'CU32', 'delay': 1024, 'color': '#eab308'},
            {'name': 'CU64', 'delay': 4096, 'color': '#6366f1'}
        ]

        for cfg in configs:
            name = cfg['name']
            events = timelines[name]
            lines.append(f'''            <div class="row-container">''')
            lines.append(f'''                <div class="row-label" style="color: {cfg['color']};">{name} ({len(events)} 组)</div>''')

            # ctrl arrival marker for the very first event
            if events:
                first_start_clk = events[0]
                lines.append(f'''                <div class="ctrl-marker" style="left: {first_start_clk * SCALE_X + 150 - 4}px; height: {BLOCK_H + 4}px; top: 9px;" title="cu ctrl 首次抵达"></div>''')

            # render blocks
            for start_clk in events:
                w = cfg['delay'] * SCALE_X
                lines.append(f'''                <div class="wf-bar" style="left: {start_clk * SCALE_X + 150}px; width: {w}px; height: {BLOCK_H}px; top: 11px; background: {cfg['color']};"></div>''')

            lines.append('''            </div>''')
        return "\n".join(lines)

    # --- Scenario 1: Dual Constraints (Ctrl Delay + PK Barrier) ---
    def get_barrier_staggered():
        tls = {'CU8': [], 'CU16': [], 'CU32': [], 'CU64': []}
        T = 0

        for i64 in range(1):
            T_32 = T
            cu32_finishes = []

            for i32 in range(4):
                T_16 = T_32
                cu16_finishes = []

                for i16 in range(4):
                    T_8 = T_16
                    cu8_finishes = []

                    # 4 groups of CU8 run sequentially
                    for i8 in range(4):
                        tls['CU8'].append(T_8)
                        T_8 += 64
                        cu8_finishes.append(T_8)

                    # Constraint 1: CU16 starts after 2 CU8s finish
                    cu16_start = cu8_finishes[1]
                    tls['CU16'].append(cu16_start)
                    cu16_finish = cu16_start + 256
                    cu16_finishes.append(cu16_finish)

                    # Constraint 2: PK Barrier - next spatial area cannot start until ALL blocks in this area are done
                    T_16 = max(cu8_finishes[-1], cu16_finish)

                # Constraint 1: CU32 starts after 2 CU16s finish
                cu32_start = cu16_finishes[1]
                tls['CU32'].append(cu32_start)
                cu32_finish = cu32_start + 1024
                cu32_finishes.append(cu32_finish)

                # Constraint 2: PK Barrier
                T_32 = max(T_16, cu32_finish)

            # Constraint 1: CU64 starts after 2 CU32s finish
            cu64_start = cu32_finishes[1]
            tls['CU64'].append(cu64_start)
            cu64_finish = cu64_start + 4096

            # Constraint 2: PK Barrier
            T = max(T_32, cu64_finish)

        return tls

    # --- Scenario 2: No Delay (Ideal Concurrent) ---
    def get_ideal_starts():
        tls = {'CU8': [], 'CU16': [], 'CU32': [], 'CU64': []}

        T = 0
        for _ in range(64):
            tls['CU8'].append(T)
            T += 64

        T = 0
        for _ in range(16):
            tls['CU16'].append(T)
            T += 256

        T = 0
        for _ in range(4):
            tls['CU32'].append(T)
            T += 1024

        T = 0
        for _ in range(1):
            tls['CU64'].append(T)
            T += 4096

        return tls

    html.append(draw_scenario("❌ 现状流水线：双重约束互相阻塞 (Delay + PK Barrier，总耗时 7680 clks)", get_barrier_staggered, "#ef4444"))
    html.append('''            <div style="height: 40px;"></div>''')
    html.append(draw_scenario("🌟 理想流水线：彻底解耦，并发齐发无视屏障 (总耗时压降至 4096 clks)", get_ideal_starts, "#10b981"))

    html.append('''        </div>''')
    html.append('''    </div>''')
    html.append('''</div>''')
    html.append('''</body></html>''')

    return "\n".join(html)

if __name__ == '__main__':
    html_output = generate_gantt_html()
    output_path = Path(__file__).resolve().parent.parent / 'html' / 'inter_rdo_timing_gantt.html'
    output_path.write_text(html_output, encoding='utf-8')
    print(f"Generated {output_path}")
