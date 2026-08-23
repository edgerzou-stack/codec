import graphviz
from pathlib import Path

script_dir = Path(__file__).resolve().parent
assets_dir = script_dir.parent / 'assets'
assets_dir.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------
# Diagram 1: Intra vs Inter Delay
# ---------------------------------------------------------
dot1 = graphviz.Digraph(comment='Intra vs Inter Delay', format='svg', engine='dot')
dot1.attr(rankdir='LR', splines='spline', nodesep='0.6', ranksep='0.8', pad='0.2', fontname='Helvetica, Arial, sans-serif')

with dot1.subgraph(name='cluster_Intra') as c1:
    c1.attr(label='Intra 预测 (瞬发)', style='dashed, rounded', color='#4a148c', fontname='Helvetica, Arial, sans-serif', fontsize='20', margin='16')
    c1.attr('node', shape='box', style='filled, rounded', fontname='Helvetica, Arial, sans-serif', fontsize='18', margin='0.2,0.1')
    c1.attr('edge', fontname='Helvetica, Arial, sans-serif', fontsize='14', penwidth='1.8', color='#4a148c')

    c1.node('I_Mode', '1. 模式选择\n(Mode)', fillcolor='#ede7f6', color='#7e57c2')
    c1.node('I_Gen', '2. 纯算术逻辑\n生成像素', fillcolor='#e1f5fe', color='#0288d1')
    c1.node('I_Pred', '3. Pred Data\n立刻就绪', fillcolor='#e8f5e9', color='#2e7d32')

    c1.edge('I_Mode', 'I_Gen', label=' 读本地短距Cache', weight='10')
    c1.edge('I_Gen', 'I_Pred', label=' 0~1 Cycle', weight='10')

with dot1.subgraph(name='cluster_Inter') as c2:
    c2.attr(label='Inter 预测 (长延迟)', style='dashed, rounded', color='#c2185b', fontname='Helvetica, Arial, sans-serif', fontsize='20', margin='16')
    c2.attr('node', shape='box', style='filled, rounded', fontname='Helvetica, Arial, sans-serif', fontsize='18', margin='0.2,0.1')
    c2.attr('edge', fontname='Helvetica, Arial, sans-serif', fontsize='14', penwidth='1.8', color='#c2185b')

    c2.node('MEMD', '1. MEMD\n锁定候选MV', fillcolor='#fce4ec', color='#c2185b')
    c2.node('SRAM', '2. 取参考块\n(SRAM/DDR)', fillcolor='#fff3e0', color='#f57c00')
    c2.node('MC', '3. 分数插值\n(8-tap FIR)', fillcolor='#e1f5fe', color='#0288d1')
    c2.node('Inter_Pred', '4. Pred Data\n缓慢就绪', fillcolor='#e8f5e9', color='#2e7d32')

    c2.edge('MEMD', 'SRAM', label=' 发起总线请求', weight='10')
    c2.edge('SRAM', 'MC', label=' 数据返回', weight='10')
    c2.edge('MC', 'Inter_Pred', label=' 数十拍Latency', weight='10')

dot1.render(str(assets_dir / 'diagram_1_delay'), cleanup=True)

# ---------------------------------------------------------
# Diagram 3: Pred Buffer Sync-Fire
# ---------------------------------------------------------
dot3 = graphviz.Digraph(comment='Sync-Fire Buffer', format='svg', engine='dot')
dot3.attr(rankdir='LR', splines='spline', nodesep='0.4', ranksep='0.6', pad='0.2', fontname='Helvetica, Arial, sans-serif')

dot3.attr('node', shape='box', style='filled, rounded', fontname='Helvetica, Arial, sans-serif', fontsize='18', margin='0.2,0.1')
dot3.attr('edge', fontname='Helvetica, Arial, sans-serif', fontsize='14', penwidth='1.8')

with dot3.subgraph(name='cluster_MC') as cmc:
    cmc.attr(label='MC 插值引擎 (串行输出)', style='dashed, rounded', color='#999999', fontsize='20', margin='16')
    cmc.node('MC8', 'CU8 插值出图', fillcolor='#e1f5fe', color='#0288d1')
    cmc.node('MC16', 'CU16 插值出图', fillcolor='#e1f5fe', color='#0288d1')
    cmc.node('MC32', 'CU32 插值出图', fillcolor='#e1f5fe', color='#0288d1')
    cmc.node('MC64', 'CU64 插值出图', fillcolor='#e1f5fe', color='#0288d1')

with dot3.subgraph(name='cluster_Buffer') as cbuf:
    cbuf.attr(label='预测数据缓冲池 (Pred Buffer)', style='filled, rounded', fillcolor='#fff8e1', color='#ffb300', fontsize='20', margin='16', penwidth='2')
    cbuf.node('B8', 'CU8 缓存', shape='cylinder', fillcolor='#fff3e0', color='#f57c00')
    cbuf.node('B16', 'CU16 缓存', shape='cylinder', fillcolor='#fff3e0', color='#f57c00')
    cbuf.node('B32', 'CU32 缓存', shape='cylinder', fillcolor='#fff3e0', color='#f57c00')
    cbuf.node('B64', 'CU64 缓存', shape='cylinder', fillcolor='#fff3e0', color='#f57c00')

dot3.node('Sync', '全局 Sync\n同步点 (Data Ready)', shape='hexagon', fillcolor='#fce4ec', color='#c2185b', fontsize='20')

with dot3.subgraph(name='cluster_RDO') as crdo:
    crdo.attr(label='RDO 引擎 (宏观并发起跑)', style='filled, rounded', fillcolor='#e8f5e9', color='#2e7d32', fontsize='20', margin='16', penwidth='2')
    crdo.node('R8', 'CU8 dcost计算', fillcolor='#c8e6c9', color='#2e7d32')
    crdo.node('R16', 'CU16 dcost计算', fillcolor='#c8e6c9', color='#2e7d32')
    crdo.node('R32', 'CU32 dcost计算', fillcolor='#c8e6c9', color='#2e7d32')
    crdo.node('R64', 'CU64 dcost计算', fillcolor='#c8e6c9', color='#2e7d32')

# Edges
dot3.edge('MC8', 'B8')
dot3.edge('MC16', 'B16')
dot3.edge('MC32', 'B32')
dot3.edge('MC64', 'B64')

dot3.edge('B8', 'Sync', style='dashed')
dot3.edge('B16', 'Sync', style='dashed')
dot3.edge('B32', 'Sync', style='dashed')
dot3.edge('B64', 'Sync', style='dashed')

dot3.edge('Sync', 'R8', label=' Fire! 同一拍触发', color='#c2185b', fontcolor='#c2185b')
dot3.edge('Sync', 'R16', label=' Fire! 同一拍触发', color='#c2185b', fontcolor='#c2185b')
dot3.edge('Sync', 'R32', label=' Fire! 同一拍触发', color='#c2185b', fontcolor='#c2185b')
dot3.edge('Sync', 'R64', label=' Fire! 同一拍触发', color='#c2185b', fontcolor='#c2185b')

dot3.render(str(assets_dir / 'diagram_3_buffer'), cleanup=True)

# ---------------------------------------------------------
# Diagram 4: Y-shape Data-Control Decoupling
# ---------------------------------------------------------
dot4 = graphviz.Digraph(comment='Data Control Decoupling', format='svg', engine='dot')
dot4.attr(rankdir='LR', splines='spline', nodesep='0.6', ranksep='0.7', pad='0.2', fontname='Helvetica, Arial, sans-serif')

dot4.attr('node', shape='box', style='filled, rounded', fontname='Helvetica, Arial, sans-serif', fontsize='18', margin='0.2,0.1')
dot4.attr('edge', fontname='Helvetica, Arial, sans-serif', fontsize='14', penwidth='1.8')

dot4.node('MEMD', 'MEMD 提前锁定\n各 Size MV', fillcolor='#ede7f6', color='#7e57c2', fontsize='20')

with dot4.subgraph(name='cluster_Fast') as cfast:
    cfast.attr(label='快车道 (高速 Data Path)', style='filled, rounded', fillcolor='#f1f8e9', color='#33691e', penwidth='2', fontsize='20', margin='16')
    cfast.node('MC', 'MC 引擎\n(行交织+缓冲池)', fillcolor='#c5e1a5', color='#33691e')
    cfast.node('RDO_D', 'RDO Data\n(并发多路 DCT/Q)', fillcolor='#aed581', color='#33691e')
    cfast.node('dcost', '产出 dcost\n(失真代价值)', shape='note', fillcolor='#8bc34a', color='#33691e')
    cfast.edge('MC', 'RDO_D', weight='10')
    cfast.edge('RDO_D', 'dcost', weight='10')

with dot4.subgraph(name='cluster_Slow') as cslow:
    cslow.attr(label='慢车道 (低速 Ctrl Path)', style='filled, rounded', fillcolor='#fff3e0', color='#e65100', penwidth='2', fontsize='20', margin='16')
    cslow.node('Build', '构建语法特征\n(MVD/Merge List)', fillcolor='#ffcc80', color='#e65100')
    cslow.node('CABAC', 'CABAC 概率模型\n(查表估算比特)', fillcolor='#ffb74d', color='#e65100')
    cslow.node('rcost', '产出 rcost\n(码率代价值)', shape='note', fillcolor='#ffa726', color='#e65100')
    cslow.edge('Build', 'CABAC', weight='10')
    cslow.edge('CABAC', 'rcost', weight='10')

dot4.node('Merge', '+', shape='circle', fillcolor='#fce4ec', color='#c2185b', fontsize='24', width='0.6')
dot4.node('J', '最终代价\nJ = D + λR', shape='rect', fillcolor='#f8bbd0', color='#c2185b', fontsize='20', penwidth='2')

dot4.edge('MEMD', 'MC', label=' 纯物理MV', style='dashed', weight='1', color='#33691e')
dot4.edge('MEMD', 'Build', label=' MV语法及邻居状态', style='dashed', weight='1', color='#e65100')

dot4.edge('dcost', 'Merge', color='#33691e')
dot4.edge('rcost', 'Merge', color='#e65100')
dot4.edge('Merge', 'J', color='#c2185b', penwidth='3')

dot4.render(str(assets_dir / 'diagram_4_decoupling'), cleanup=True)
