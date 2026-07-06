import matplotlib.pyplot as plt
import matplotlib.patches as patches
import numpy as np
import os

# Set Chinese font for Mac
plt.rcParams['font.sans-serif'] = ['Arial Unicode MS', 'PingFang SC', 'Heiti TC', 'SimHei', 'sans-serif']
plt.rcParams['axes.unicode_minus'] = False

def draw_vvc_data_hazard():
    fig, ax = plt.subplots(figsize=(10, 8), facecolor='white')
    ax.set_xlim(0, 8)
    ax.set_ylim(0, 8)
    ax.invert_yaxis()
    
    props = dict(boxstyle='round,pad=0.5', facecolor='#fff1f2', edgecolor='#f43f5e')
    ax.text(4, 0, "【数据冒险 (Data Hazard) - VVC扩展】\n1. 系数级：当前点 ctxInc 强依赖 右2/下2/右下1 共 5 个邻居。\n2. SB块级：当前 4x4 块上下文 强依赖 右侧 SB 和 下方 SB 的 SBF。\n双重空间依赖导致极其严重的流水线串行阻塞！", 
            ha='center', va='center', fontweight='bold', color='#b91c1c', fontsize=12, bbox=props, zorder=10)
    
    # Draw Sub-blocks
    # Current SB
    ax.add_patch(patches.Rectangle((1, 1), 4, 4, facecolor='#faf5ff', edgecolor='#9333ea', lw=2, linestyle='--', zorder=1))
    ax.text(1.2, 1.4, "当前 4x4 SB\n(等待右和下SBF)", color='#7e22ce', fontweight='bold', fontsize=11)
    
    # Right SB
    ax.add_patch(patches.Rectangle((5, 1), 2.5, 4, facecolor='#f0fdf4', edgecolor='#16a34a', lw=2, linestyle='--', zorder=1))
    ax.text(5.2, 1.4, "右侧 SB\n(sbf_r 已固化)", color='#15803d', fontweight='bold', fontsize=11)
    
    # Bottom SB
    ax.add_patch(patches.Rectangle((1, 5), 4, 2.5, facecolor='#f0fdf4', edgecolor='#16a34a', lw=2, linestyle='--', zorder=1))
    ax.text(1.2, 5.4, "下方 SB\n(sbf_b 已固化)", color='#15803d', fontweight='bold', fontsize=11)

    # Draw coefficients grids
    for i in range(1, 5):
        for j in range(1, 5):
            ax.add_patch(patches.Rectangle((i, j), 1, 1, facecolor='#f8fafc', edgecolor='#cbd5e1', lw=1, zorder=2))
            
    for i in range(5, 7):
        for j in range(1, 5):
            ax.add_patch(patches.Rectangle((i, j), 1, 1, facecolor='#f8fafc', edgecolor='#cbd5e1', lw=1, alpha=0.5, zorder=2))
            
    for i in range(1, 5):
        for j in range(5, 7):
            ax.add_patch(patches.Rectangle((i, j), 1, 1, facecolor='#f8fafc', edgecolor='#cbd5e1', lw=1, alpha=0.5, zorder=2))

    # Current Point (3, 3)
    ax.add_patch(patches.Rectangle((3, 3), 1, 1, facecolor='#fee2e2', edgecolor='#ef4444', lw=2, zorder=3))
    ax.text(3.5, 3.4, "当前点\n(x,y)", ha='center', va='center', fontweight='bold', color='#b91c1c', fontsize=11, zorder=4)
    
    # 5 Neighbors
    neighbors = [
        (4, 3, "右1\n(x+1,y)"),
        (5, 3, "右2\n(x+2,y)"),
        (3, 4, "下1\n(x,y+1)"),
        (3, 5, "下2\n(x,y+2)"),
        (4, 4, "右下\n(x+1,y+1)")
    ]
    
    for nx, ny, label in neighbors:
        ax.add_patch(patches.Rectangle((nx, ny), 1, 1, facecolor='#dbeafe', edgecolor='#3b82f6', lw=2, zorder=3))
        ax.text(nx+0.5, ny+0.5, label, ha='center', va='center', fontweight='bold', color='#1d4ed8', fontsize=9, zorder=4)

    # SB Dependency Arrows
    ax.annotate('', xy=(4.9, 1.8), xytext=(5.3, 1.8), arrowprops=dict(arrowstyle="<-", color="#16a34a", lw=2, ls='dashed'), zorder=5)
    ax.text(5.1, 1.7, "强依赖", ha='center', color='#16a34a', fontsize=10, fontweight='bold', zorder=5)
    
    ax.annotate('', xy=(1.8, 4.9), xytext=(1.8, 5.3), arrowprops=dict(arrowstyle="<-", color="#16a34a", lw=2, ls='dashed'), zorder=5)
    ax.text(1.7, 5.1, "强依赖", ha='right', va='center', color='#16a34a', fontsize=10, fontweight='bold', zorder=5)

    # Coeff Dependency Arrows
    ax.annotate('', xy=(3.9, 3.5), xytext=(4.1, 3.5), arrowprops=dict(arrowstyle="<-", color="#ef4444", lw=1.5), zorder=5)
    ax.annotate('', xy=(3.9, 3.7), xytext=(5.1, 3.7), arrowprops=dict(arrowstyle="<-", color="#ef4444", lw=1.5), zorder=5)
    ax.annotate('', xy=(3.5, 3.9), xytext=(3.5, 4.1), arrowprops=dict(arrowstyle="<-", color="#ef4444", lw=1.5), zorder=5)
    ax.annotate('', xy=(3.7, 3.9), xytext=(3.7, 5.1), arrowprops=dict(arrowstyle="<-", color="#ef4444", lw=1.5), zorder=5)
    ax.annotate('', xy=(3.9, 3.9), xytext=(4.1, 4.1), arrowprops=dict(arrowstyle="<-", color="#ef4444", lw=1.5), zorder=5)

    plt.axis('off')
    plt.tight_layout()
    
    output_path = '/Users/zouzhengting/Workplace/codec/modules/rdo/html/rdoq_data_hazard_py.png'
    plt.savefig(output_path, bbox_inches='tight', dpi=300)
    plt.close()
    print(f"Successfully generated and saved to {output_path}")

if __name__ == '__main__':
    draw_vvc_data_hazard()
