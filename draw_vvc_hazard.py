import matplotlib

matplotlib.use('Agg')

import matplotlib.pyplot as plt
import matplotlib.patches as patches
from pathlib import Path

# Set Chinese font for Mac
plt.rcParams['font.sans-serif'] = ['Arial Unicode MS', 'PingFang SC', 'Heiti TC', 'SimHei', 'sans-serif']
plt.rcParams['axes.unicode_minus'] = False

def draw_vvc_data_hazard():
    fig, ax = plt.subplots(figsize=(12, 10), facecolor='white')
    ax.set_xlim(-1, 10)
    ax.set_ylim(-1, 10)
    ax.invert_yaxis()
    
    props = dict(boxstyle='round,pad=0.5', facecolor='#fff1f2', edgecolor='#f43f5e')
    ax.text(4.5, -0.5, "【数据冒险 (Data Hazard) - VVC扩展】\n1. 系数级：当前点 ctxInc 强依赖 右2/下2/右下1 共 5 个邻居。\n2. SB块级：当前 4x4 块上下文 强依赖 右侧 SB 和 下方 SB 的 SBF。\n双重空间依赖导致极其严重的流水线串行阻塞！", 
            ha='center', va='center', fontweight='bold', color='#b91c1c', fontsize=13, bbox=props, zorder=10)
    
    # Draw Sub-blocks (4x4 grids)
    # 0: Current, 1: Right, 2: Bottom, 3: Bottom-Right
    sb_configs = [
        (1, 1, '#faf5ff', '#9333ea', "当前 4x4 SB\n(等待右和下SBF)"),
        (5, 1, '#f0fdf4', '#16a34a', "右侧 4x4 SB\n(sbf_r 已固化)"),
        (1, 5, '#f0fdf4', '#16a34a', "下方 4x4 SB\n(sbf_b 已固化)"),
        (5, 5, '#f8fafc', '#cbd5e1', "右下方 4x4 SB\n(已固化)")
    ]

    for sx, sy, bg, edge, label in sb_configs:
        # Draw SB boundary
        ax.add_patch(patches.Rectangle((sx, sy), 4, 4, facecolor=bg, edgecolor=edge, lw=2.5, linestyle='--', zorder=1))
        # Draw 1x1 coeff pixels inside SB
        for i in range(4):
            for j in range(4):
                ax.add_patch(patches.Rectangle((sx+i, sy+j), 1, 1, facecolor='none', edgecolor='#94a3b8', lw=0.5, zorder=2))
        
        # Add SB Label at the top-left of each SB
        ax.text(sx + 0.2, sy + 0.4, label, color=edge, fontweight='bold', fontsize=12, zorder=5)

    # Current Point at (3, 3) inside Current SB
    cx, cy = 3, 3
    ax.add_patch(patches.Rectangle((cx, cy), 1, 1, facecolor='#fee2e2', edgecolor='#ef4444', lw=2, zorder=3))
    ax.text(cx+0.5, cy+0.5, "当前点\n(x,y)", ha='center', va='center', fontweight='bold', color='#b91c1c', fontsize=11, zorder=4)
    
    # 5 Neighbors
    neighbors = [
        (4, 3, "右1"),
        (5, 3, "右2"),
        (3, 4, "下1"),
        (3, 5, "下2"),
        (4, 4, "右下")
    ]
    
    for nx, ny, label in neighbors:
        ax.add_patch(patches.Rectangle((nx, ny), 1, 1, facecolor='#dbeafe', edgecolor='#3b82f6', lw=2, zorder=3))
        ax.text(nx+0.5, ny+0.5, label, ha='center', va='center', fontweight='bold', color='#1d4ed8', fontsize=10, zorder=4)

    # SB Dependency Arrows
    ax.annotate('', xy=(4.9, 2.5), xytext=(5.6, 2.5), arrowprops=dict(arrowstyle="<-", color="#16a34a", lw=3, ls='dashed'), zorder=5)
    ax.text(5.25, 2.3, "SB级强依赖", ha='center', color='#15803d', fontsize=11, fontweight='bold', zorder=5)
    
    ax.annotate('', xy=(2.5, 4.9), xytext=(2.5, 5.6), arrowprops=dict(arrowstyle="<-", color="#16a34a", lw=3, ls='dashed'), zorder=5)
    ax.text(2.6, 5.25, "SB级强依赖", ha='left', va='center', color='#15803d', fontsize=11, fontweight='bold', zorder=5)

    # Coeff Dependency Arrows
    arrow_props = dict(arrowstyle="-|>", color="#ef4444", lw=2)
    ax.annotate('', xy=(4.2, 3.5), xytext=(3.8, 3.5), arrowprops=arrow_props, zorder=5)
    ax.annotate('', xy=(5.2, 3.5), xytext=(3.8, 3.5), arrowprops=dict(arrowstyle="-|>", color="#ef4444", lw=2, connectionstyle="arc3,rad=-0.3"), zorder=5)
    ax.annotate('', xy=(3.5, 4.2), xytext=(3.5, 3.8), arrowprops=arrow_props, zorder=5)
    ax.annotate('', xy=(3.5, 5.2), xytext=(3.5, 3.8), arrowprops=dict(arrowstyle="-|>", color="#ef4444", lw=2, connectionstyle="arc3,rad=0.3"), zorder=5)
    ax.annotate('', xy=(4.2, 4.2), xytext=(3.8, 3.8), arrowprops=arrow_props, zorder=5)

    plt.axis('off')
    plt.tight_layout()
    
    output_path = Path(__file__).resolve().parent / 'modules' / 'rdo' / 'html' / 'rdoq_data_hazard_py.png'
    plt.savefig(output_path, bbox_inches='tight', dpi=300)
    plt.close()
    print(f"Successfully generated and saved to {output_path}")

if __name__ == '__main__':
    draw_vvc_data_hazard()
