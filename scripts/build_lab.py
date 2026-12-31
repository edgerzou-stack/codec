"""Build the offline course from the template and the frozen lesson list."""
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
names = dict(cabac="熵编码", deblock="去块滤波", inter_pred="帧间预测",
             intra_pred="帧内预测", rate_control="码率控制", rdo="率失真优化", sao="样点自适应偏移")
titles = """CABAC 与 EMC 架构
去块滤波 C 模型
帧间预测架构
插值与并发流水
帧间 RDO 甘特图
帧内预测架构
码率控制与缓冲
HMVP 流水线优化
CTU 内的 HMVP 列表
RDO 架构总览
帧内与帧间 SCABAC
流水线 · 组合
流水线 · 动画对比
流水线 · 静态对比
流水线 · 定稿
流水线 · 交互
流水线 · 交织
流水线 · 优化
RDOQ 硬件架构
VVC 变换核心
EMC 熵编码（SAO 目录）
SAO C 模型""".splitlines()
paths = sorted(p.relative_to(root) for p in (root / 'modules').rglob('*.html'))
if len(paths) != len(titles):
    raise ValueError("旧页清单变化，请核对标题")
links = []
for path, title in zip(paths, titles):
    group = path.parts[1]
    links.append(f'<a href="{path.as_posix()}"><small>{names[group]} / {group.upper()}</small>{title} ↗</a>')
page = (root / 'lab/course.tpl').read_text().replace('<!--library-->', '\n'.join(links))
for name in ('style.css', 'model.js', 'view.js', 'system.js', 'predict.js', 'entropy.js', 'filter.js', 'router.js'):
    page = page.replace(f'<!--{name}-->', (root / 'lab' / name).read_text())
page = page.replace('<script>', '<script>\n' + (root / 'lab/pipelineSvg.js').read_text() + '\n', 1)
target = root / 'experiments.html'
if '--check' in sys.argv:
    if target.read_bytes() != page.encode():
        sys.exit('请重新生成首页')
else:
    target.write_bytes(page.encode())
