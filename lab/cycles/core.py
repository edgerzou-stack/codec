"""Worked transactions for HMVP, RDO budgets and integer transforms.

Each list follows the path order in the corresponding authored chapter.
The functions are independent of the viewer and do not execute legacy scripts.
"""


class Trace:
    def __init__(self, title, note):
        self.events = []
        self.data = dict(title=title, note=note, events=self.events)

    def add(self, start, node, value, detail, duration=1, state='work'):
        self.events.append([start, start + duration, node, str(value), detail, state])

    def wait(self, start, stop, node, value, why, downstream):
        self.add(start, node, value, why, stop - start, 'hold')
        self.add(start, node + 1, '空拍', downstream, stop - start, 'bubble')

    def result(self, start, node, value, detail, duration=1):
        self.add(start, node, value, detail, duration, 'out')

    def finish(self):
        self.events.sort(key=lambda e: (e[0], e[2]))
        ends = {}
        for t, end, node, value, detail, state in self.events:
            assert ends.get(node, 0) <= t < end, (self.data['title'], node, t)
            ends[node] = end
            assert value and detail
        assert sorted(ends) == list(range(len(ends)))
        assert any(e[-1] == 'out' for e in self.events)
        return self.data


def stream(title, note, *transactions):
    """One-cycle registered operations. Each cell describes its own operand."""
    trace = Trace(title, note + ' 各级一拍，输入按序连续发射，未占用的首尾区间为填充和排空。')
    for t, cells in enumerate(transactions):
        assert len(cells) == len(transactions[0])
        for node, (value, detail) in enumerate(cells):
            emit = trace.result if node == len(cells) - 1 else trace.add
            emit(t + node, node, value, detail)
    return trace.finish()


def motion():
    a = Trace('CU1 等待 24 拍后读到 CU0',
              '按章节 L=40、I=16，CU0 在第 0 拍发射。设后端用 38 拍，写表用一拍，下一拍可读。')
    a.add(0, 0, 'CU0', '发送 CU0 的两项运动候选，代价尚未决定。')
    a.add(1, 0, '准备CU1', '按既定 16 拍间隔准备下一请求，这 15 拍不计为反馈停顿。', 15)
    a.add(1, 1, 'J=83/71', '累计两项代价 83、71，结束时选第二项 (4,1)。', 38)
    a.add(16, 0, 'CU1待发', 'CU1 请求依赖 CU0 的提交状态，需等 40−16=24 拍。', 24, 'hold')
    a.add(16, 3, '缺CU0', '若在此区间建表会读到旧版本，关闭 CU1 候选有效位。', 24, 'bubble')
    a.add(39, 2, '写(4,1)', '将代价较小的第二项推进历史队尾，写边界为第 40 拍。')
    a.result(40, 3, '(4,1)', 'CU1 取更新后的队尾，距预定发射点 24 拍。')
    yield a.finish()

    amvp = []
    for index, (px, py) in enumerate(((10, -2), (7, -2))):
        dx, dy = 12-px, -3-py
        amvp.append([(f'{px},{py}', f'按序读出第 {index} 个预测矢量。'),
                     (f'MVP{index}', f'选 p=({px},{py})，终点仍是 (12,−3)。'),
                     (f'{dx},{dy}', f'逐坐标相减，横差 12−{px}，纵差 −3−({py})。'),
                     (f'代理{abs(dx)+abs(dy)}', f'累加差值绝对值 {abs(dx)}+{abs(dy)}，不含索引位。')])
    yield stream('AMVP 两种预测器的 MVD 幅值', '仅比较相同精度下的绝对差和代理，非真实 CABAC 码长。两套预测器独立，无需等待。', *amvp)

    yield stream('固定 MV 时两个样本的 SAD=3',
                 '整像素终点 (12,−3)，块起点 (20,10)。假设参考口每拍返回一点，累加器可连续更新。',
                 [('v=12,−3', '搜索确定第一点的位移。'), ('32,7', '地址为 (20+12,10−3)。'),
                  ('38', '整像素直接取 38，不做分数插值。'), ('SAD=2', '原样本 40，绝对差为 2。')],
                 [('v=12,−3', '同一块第二点复用运动矢量。'), ('33,7', '横坐标加一，纵坐标不变。'),
                  ('61', '相邻地址直接读到 61。'), ('SAD=3', '累计 2+abs(60−61)=3，预测器选择未改变参考位置。')])

    pairs = []
    for version, dx, samples in [('旧', 2, (38,61)), ('新', 5, (32,64))]:
        sad = sum(abs(x-y) for x,y in zip(samples,(40,60)))
        pairs.append([(f'{version}MV={dx}', f'取{version}表第一项，水平位移 {dx}。'),
                      ('idx=0', '同一参考帧，同一个 Merge 索引，不附加 MVD。'),
                      (f'x={20+dx}', f'块首横坐标 20 加位移 {dx}，读取相邻两点。'),
                      (f'{samples[0]},{samples[1]}', '整数相位保留两个参考值。'),
                      (f'SAD={sad}', f'|40−{samples[0]}|+|60−{samples[1]}|={sad}。')])
    yield stream('Merge 索引 0 的失真从 3 到 12', '两份分支表分别计算，假设每拍能取两个相邻点，缓存已命中。', *pairs)

    for name, first, second, coords, costs, other in [
        ('HB','上','下','3,1',(34,27),66), ('VB','左','右','−2,4',(29,37),61)
    ]:
        total = sum(costs)
        a = Trace(f'{name} 两子块总代价 {total}', '两种划分都从 S=(1,0) 进入，互不覆盖。假设首块两拍决选，后块只能用本分支的更新，另一方案代价已锁存。')
        a.add(0,0,'S=(1,0)',f'复制同一父入口，供{name}分支读取。')
        a.add(1,1,first+'块',f'用 S 搜索{first}半块，得到 J={costs[0]}。')
        a.wait(2,3,1,coords,f'{first}半块写入运动项 ({coords})，仍在本分支。',f'{second}半块暂不能使用旧队尾，等局部写回。')
        a.add(3,2,second+'块',f'用本分支 ({coords}) 作为候选，取得 J={costs[1]}。')
        a.result(4,3,f'{total}比{other}',f'{costs[0]}+{costs[1]}={total}，{name}'+('胜出，允许提交。' if total<other else '落选，丢弃局部更新。'))
        yield a.finish()

    a = Trace('CU2 读到 CU0 的 MMVD 细化结果',
              '设发射间隔 4 拍，WF 延迟 4 拍且可每 4 拍接一个候选。基准横向位移 6，CU1 允许读取旧表，因此发射无阻塞。各读写口每四拍只服务一次，间隙属于正常节拍。')
    for i,delta in enumerate((2,-1)):
        t=4*i
        a.add(t,0,f'CU{i} 基准6',f'CU{i} 发射时尚未提交本组任何历史项。')
        a.add(t+1,1,f'v={6+delta}',f'基准 6 加细化偏移 {delta}。')
        a.add(t+2,2,f'CU{i} 决选',f'比较候选后保留位移 {6+delta}，四拍后交给写口。',4)
        a.add(t+6,3,f'写{6+delta}',f'提交 CU{i} 的获胜项，下一拍可见。')
        a.add(t+7,3,f'表尾{6+delta}',f'历史项已可见，保持到 CU{i+2} 按四拍节奏读取。',1,'hold')
        a.result(t+8,4,f'CU{i+2} 读{6+delta}',f'距发射两次间隔，CU{i+1} 仍未写回，所以读到 CU{i}。')
    yield a.finish()


def push(queue, item):
    return (queue.replace(item,'')+item)[-5:]


def history():
    queue='ABCDE'
    rows=[]
    for x in 'CF':
        old=queue
        queue=push(old,x)
        rows.append([(f'提交{x}',f'上一棵树送出运动项 {x}。'),(old,'读取提交之前的五项，左端最旧。'),
                     (queue,('先移除重复 C，再把 C 放到最新端。' if x=='C' else '容量已满，淘汰最旧的 A 后追加 F。')),
                     (queue[::-1],'从右往左尝试合并候选，实际列表还需筛选。')])
    assert queue=='BDECF'
    yield stream('五槽 FIFO 先去重再淘汰', '根入口级按序接收提交快照，假设前一工作表更新能同拍旁路到入口，不额外插入空拍。',*rows)

    yield stream('z5 与 z13 读取已提交的父区域',
                 '两个独立查询使用预先备好的胜出记录，S0 为 P0、P1、P2，前三个 CU32 依次记为 A、B、C，均取 NS。',
                 [('32,0','父编号 p=1，局部 q=0。'),('z5','4×1+0+1=5，只有左上父区域已结束。'),
                  ('012A','在原三项后追加 A，未满五项。'),('尾 A','z5 先看 A，不能追加 A 内落选的 z3、z4。')],
                 [('32,32','右下父编号 p=3，局部 q=0。'),('z13','4×3+0+1=13，可看前三个父区域。'),
                  ('12ABC','原三项加前三个区域，占六项，淘汰 P0。'),('尾 C','从 C 起读，当前右下子树不可见。')])

    a=Trace('d 完成后逐层恢复 G、H 和根',
            '用数字 0、1、2 代指 P0、P1、P2。三层入口依次压栈，d 结束后每拍恢复一层，读栈有独立端口。')
    for i,(name,q) in enumerate([('根','012'),('H','12ABC'),('G','BCDEF')]):
        a.add(i,0,name+'入口',f'保存 {name} 的入口版本 {q}。')
        a.add(i+1,1,q,f'压入深度 {i+1}，不随子块写口变化。')
    a.wait(4,5,1,'BCDEF','d 的工作项尚在决选，G 的入口保持不动。','未到切回父节点的边界，暂停恢复。')
    for i,(name,q) in enumerate([('G','BCDEF'),('H','12ABC'),('根','012')]):
        a.add(5+i,2,q,f'按栈顶恢复 {name}，舍去其内部运动项。')
        a.result(6+i,3,name+'读'+q[-1],f'{name} 的 NS 候选从入口最新项 {q[-1]} 开始。')
    yield a.finish()

    q='BCDEF'
    rows=[]
    for x in 'abcd':
        before=q
        q=push(q,x)
        rows.append([(x+'胜出',f'右下 CU16 中的子块 {x} 提供独立运动项。'),
                     (q,f'{before} 加入 {x} 后只留最近五项。'),
                     (q[-1]+'最新','工作表仅供后续兄弟使用。' if x!='d' else '已无更晚兄弟，不能给 G 的 NS 建表。')])
    assert q=='Fabcd'
    yield stream('四个不同 CU8 写入，最终 Fabcd', '四个子块均有不同的有效运动项，按序写回。上一拍的队尾可连续转发，不采用只写 c、d 的简图。',*rows)

    a=Trace('QT 胜出后重放七个叶子', '从 S0 恢复，依次提交 A 至 G，根 NS 落选。每拍一项，最后一次写完才允许下一树读取。')
    a.add(0,0,'QT胜','选中前三个 CU32 与右下四个 CU16。')
    q='012'
    for i,x in enumerate('ABCDEFG'):
        a.add(i+1,1,x,f'按树序发送第 {i+1} 个胜出叶子。')
        q=push(q,x)
        a.add(i+2,2,q,f'提交运动项 {x}，仅保留最近五项。')
    a.add(2,3,'等7项','中途版本不对后继树公开，最后一次写入结束才放行。',7,'bubble')
    a.result(9,3,q,'后继 CTU 保留 C、D、E、F、G，首先尝试 G。')
    assert q=='CDEFG'
    yield a.finish()


def budgets():
    for channel,ppc,pipes,count,base,budget,q in [('亮度',8,2,3,126,2,25),('色度',4,1,3,61,75,8)]:
        a=Trace(f'WF8 {channel} 4K30 余 {budget} 拍',
                f'采用该分量卡片的延迟与剩余量。只看预算查询，前两级一拍，WF 占用 {base} 拍，不能将另一分量余量转给本通道。')
        a.add(0,0,'CU8×3',f'送入三个候选，{channel}通路有 {pipes} 条工作流。')
        a.add(1,1,f'{ppc} PPC',f'选择{channel}，按表中单路每拍 {ppc} 个样本配置。')
        a.add(2,2,f'{base}拍',f'本档采用'+('二叉' if channel=='亮度' else '四叉')+f'，卡片基线为 {base} 拍。',base)
        a.result(2+base,3,f'{budget}余/{q}需',f'总窗口 {budget+base} 减 {base}，余 {budget}。'+('单候选可以准入。' if budget>q else '连一次增强都放不下。'))
        yield a.finish()

    a=Trace('WF4 亮度 18 拍如何分给四项', '30 帧档，按顺序预留，每项需 8 拍。仅演示控制路径的准入和分流，增强执行与代价返回另计，比较结果可旁路。')
    left=18
    for i in range(4):
        ok=left>8
        a.add(i,0,f'QT #{i}',f'四叉工作流发出第 {i+1} 项。')
        a.add(i+1,1,'Q=8','WF4 亮度的每候选增强延迟为 8。')
        a.add(i+2,2,f'B={left}',f'判定 {left} > 8 为'+('真，预留 8 拍。' if ok else '假，不扣减。'))
        left-=8 if ok else 0
        a.result(i+3,3,f'#{i}'+('增强' if ok else '旁路'),f'记录选择标记，尚余 {left} 拍，等待对应代价。')
    assert left==2
    yield a.finish()

    rows=[]
    for component,base,b,q in [('Lu',1941,107,304),('Ch',1617,431,93)]:
        k=min(4,(b-1)//q)
        rows.append([(f'WF32 {component}', '4K30 二叉，候选数均为四。'),
                     (f'{base}拍',f'查基线 {base}，窗口 2048−{base}={b}。'),
                     (f'可做{k}项',f'严格门限下取 min(4,⌊({b}−1)/{q}⌋)。'),
                     (f'余{b-k*q}',f'写入 {k} 个增强标记和 {4-k} 个旁路标记。')])
    yield stream('WF32 两类通道分别准入 0 和 4 项', '预算元数据按分量独立查询，不占用量化阵列，因此没有资源冲突。',*rows)

    a=Trace('WF64 亮度串行处理 4 × 1216 拍',
            '4K15 的 5547 拍只统计可供增强引擎占用的窗口。控制与输出另计，比较寄存器保存迄今最低代价。')
    left,best=5547,1000
    for i,cost in enumerate([923,891,909,880]):
        t=1216*i
        assert left>1216
        a.add(t,0,f'余{left}',f'第 {i+1} 项可准入，预留 1216 拍。')
        if i < 3:
            a.add(t+1,0,f'等#{i+1}', '下一候选先等待，共用引擎释放前一拍才能为下一项预留。',1215,'hold')
        left-=1216
        a.add(t+1,1,f'候选{i}',f'独占引擎 1216 拍，示例优化代价为 {cost}。',1216)
        if i:
            a.add(t+2,2,'等返回','上次比较已结束，共享引擎尚未产出新代价。',1215,'bubble')
        best=min(best,cost)
        a.add(t+1217,2,f'J={best}',f'将 {cost} 与当前最低值比较，保留 {best}。')
    assert left==683
    a.result(4866,3,'#3 J=880','引擎共占 4864 拍，留 683 拍。最后一项以 880 胜出。')
    yield a.finish()

    yield stream('WF16 亮度在 14 拍余量下旁路', '4K30 的 BT 记录为 498+14，增强需 93 拍。比较器预存 J=410，每拍可接收一个已算好的基础代价。',
                 [('14<93','首项不能准入。'),('J=417','传递基础代价，未把代价清零。'),
                  ('410','417 大于 410，保持原胜者。'),('原项410','先输出当前最小值。')],
                 [('14<93','前项走旁路，剩余量仍为 14。'),('J=396','第二项使用已计算的基础值。'),
                  ('396','396 小于 410，更新胜者。'),('次项396','最终保留第二项及其数据标签。')])


def dct4(row):
    matrix=((64,64,64,64),(83,36,-36,-83),(64,-64,-64,64),(36,-83,83,-36))
    return [sum(v*c for v,c in zip(row,basis)) for basis in matrix]


def transform():
    a=Trace('16×8 常量残差的二维直流项', '仅跟踪直流分量，每拍一行，输入均为 1。两遍各除以 64，教学量化步长为 8，忽略舍入。')
    for i in range(8):
        a.add(i,0,f'行{i}×16',f'接收第 {i+1} 行的 16 个一。')
        a.add(i+1,1,'DC=16','常数 64 点积后除以 64，行和为 16。')
        a.add(i+2,2,f'{i+1}/8',f'收齐 {i+1} 个横向直流项，列目标为八项。')
    for t in range(3,10):
        a.add(t,3,f'缺{10-t}行',f'拍初已收 {t-2} 行，仍缺 {10-t} 行，本拍末再收一行。',1,'bubble')
    a.add(10,3,'DC=128','八项求和，8×16=128。')
    a.result(11,4,'等级16','128 除以示例步长 8 得 16。')
    yield a.finish()

    yield stream('逆向直流重建后检查两个误差',
                 '只取 16×8 块的直流项，教学归一化按两个方向分别除以 8、16。假设两块零频以外皆零，转置仅需零频，连续可读。',
                 [('128','等级 16 乘步长 8。'),('16','128 除以高度 8。'),('横频0=16','其余横频置零，无需收集。'),
                  ('重建1','16 除以行宽 16。'),('SSE=0','原样本均为 1，128 点重建无误差。')],
                 [('256','下一块等级 32 乘 8。'),('32','256 除以高度 8。'),('横频0=32','直接转发下一行的直流。'),
                  ('重建2','32 除以行宽 16。'),('SSE=128','原样本仍为 1，128×(2−1)²=128。')])

    rows=[]
    for x,w in [(0,8),(8,16),(24,8)]:
        rows.append([('101','32×32 竖向三叉，切分沿横轴。'),(f'x={x}',f'本段覆盖 {x} 至 {x+w-1} 列。'),
                     (f'{w}×32',f'宽 {w} 点、高 32 点。'), (f'H{w}/H32',f'切换行矩阵为 {w} 点，列保持 32 点。')])
    yield stream('竖 TT 的三个横向起点 0、8、24','只展开控制字，不在此处占用实际算术核，独立标签可连续发送。',*rows)

    a=Trace('16×16 横 TT 的边条色度高度为 2', '选第一块亮度 16×4，色度为两个 8×2。共享通路 4 PPC，按两份色度再亮度发送，示例代价按批次结束时给出。')
    a.add(0,0,'111','水平三叉模式 111，取最上方四行。')
    a.add(1,1,'8×2×2','两份色度各需 16 个样本。')
    for t,d,s,j in [(2,4,'Cb',7),(6,4,'Cr',8),(10,16,'Y',41)]:
        a.add(t,2,f'{s} {d}拍',f'{s} 的 {d*4} 个样本每拍四个，代价 {j}。',d)
    a.add(6,3,'等Cr与Y','Cb 已有结果 7，Cr 还在传送。',4,'bubble')
    a.add(10,3,'等Y','色度合计 7+8=15，等待亮度的 16 拍。',16,'bubble')
    a.result(26,3,'J=56','三项代价 7+8+41=56。')
    yield a.finish()

    a=Trace('色度 7+19 在两个比较层使用一次','假设缓存只有一个区域，内部 PK 与外层 PK 相隔两拍，真实代价只在外层启用。')
    a.add(0,0,'R7 D19','两项均折算至同一代价尺度。')
    a.add(1,1,'存26','记录 7+19，保持有效。')
    a.add(2,1,'锁26','内部比较屏蔽色度，不清空寄存器。',1,'hold')
    a.add(2,2,'内部送0','CU8 内部比较压零，缓存保持原值。')
    a.result(3,3,'J=42','内部亮度代价 42 加零。')
    a.wait(3,4,1,'保留26','对应 CU16 的比较尚未到达，禁止覆盖。','无跨层比较使能，暂停读取。')
    a.add(4,3,'等外层','上一拍没有读色度，联合决选缺少外层输入。',1,'bubble')
    a.add(4,2,'外层26','同一空间区域发生跨层比较，选真实值。')
    a.result(5,3,'J=68','42+26=68，完成最后一次使用后可释放。')
    yield a.finish()

    yield stream('两条亮度完成脉冲复用同一份 26',
                 '假设两个候选绑定相同的有效色度结果，读口允许每拍一次，两个候选的总代价分别参加决选。',
                 [('Lu=42','候选 0 完成，亮度代价 42。'),('读26','命中本区域，取 7+19。'),('68','候选 0 的总值为 42+26。')],
                 [('Lu=39','候选 1 完成，亮度代价 39。'),('再读26','命中同一缓存，未重新计算。'),('65','39+26=65，胜过 68，两项不能相加。')])

    a=Trace('16×32 末列需要四批八点','对末列 x=15 考察八路逆列输出，其他十五列假定已齐。第一个完整行在首批写入后即可使用，逆行按四点一拍。')
    a.add(0,0,'16×32','长边在垂直方向。')
    a.add(1,1,'8/4 PPC','逆列八路，逆行四路。')
    for i in range(4):
        a.add(i+2,2,f'第{i+1}批',f'产生前后对称位置各四点，合计 {8*(i+1)} 点。')
        a.add(i+3,3,f'写{8*(i+1)}点',f'批次 {i} 落位，第一批已包含第零行。')
    a.result(4,4,'行0重建','第一行已具备 16 个频点，16÷4=4 拍送完，其他行暂存。',4)
    yield a.finish()

    yield stream('四点常量沿正变换到反量化',
                 '只沿直流项计算。其余三行均为零，缓存可直接补齐。每遍缩放 64，量化步长 4，两个块均可直接进入。',
                 [('DC=8','行内四个 2，和为 8。'),('8,0,0,0','其余三行置零。'),('8','列和仍为 8。'),
                  ('等级2','8÷4=2。'),('反量化8','2×4 恢复 8。')],
                 [('DC=12','行内四个 3。'),('12,0,0,0','切换到下一块的同频列。'),('12','纵向直流和为 12。'),
                  ('等级3','12÷4=3。'),('反量化12','3×4 恢复 12。')])

    a=Trace('反量化后把四个频点拼回同一行','四列各仅含直流等级 1、2、3、4，步长 4，纵向直流均分，横向按逆行矩阵首位置点积除以 256，保留小数。')
    for i in range(4):
        v=i+1
        a.add(i,0,f'列{i}={4*v}',f'等级 {v} 乘 4。')
        a.add(i+1,1,f'{4*v},0,0,0','将其余三个纵频补零。')
        a.add(i+2,2,f'行0={v}',f'四点逆列取直流的四分之一，得到 {v}。')
        a.add(i+3,3,f'频{i}={v}',f'写入行零的第 {i} 个横向频率位置。')
    for t in range(4,7):
        a.add(t,4,f'缺{7-t}项',f'拍初已有 {t-3} 项，本拍再写频率 {t-3}，最后一项在 T6 末可见。',1,'bubble')
    a.result(7,4,'x0≈2.21','示例逆行首位置 (64×1+83×2+64×3+36×4)/256=566/256≈2.21。')
    yield a.finish()

    a=Trace('TU8 两行各保持两拍','行口只交付一次，每行送出 8 个频率，四点一组。第二行可预装，行核忙时不重复计入输入。')
    a.add(1,0,'保持行0','每行两拍的正常发射节奏，第二行地址尚未递增。',1,'hold')
    for i in range(2):
        t=2*i
        a.add(t,0,f'行{i}',f'子块起点 x=0，选择第 {i} 行。')
        a.add(t+1,1,f'8×{i+1}',f'八个样本都为 {i+1}，内部保持两拍。',2,'hold')
        for j in range(2):
            a.add(t+2+j,2,f'频{4*j}–{4*j+3}','频率 4 至 7 均为交流，输出四个零。' if j else f'频率 0 为 8×{i+1}×64={512*(i+1)}，频率 1 至 3 为零。')
            a.result(t+3+j,3,f'地址{8*i+4*j}',f'从地址 {8*i+4*j} 连写四项，前后两行无空拍。')
    yield a.finish()

    a=Trace('竖 TT 从左块切换到 x=4','16×16 竖三叉首块有两个候选，第二份色度晚两拍。未收齐前下一子块不得发射。')
    a.add(0,0,'J0=50','亮度 40 与色度 10 均齐。')
    a.add(1,1,'1/2','首候选已完成，仍不允许切换。')
    a.add(1,0,'Lu=38','第二项只收到亮度 38。')
    a.wait(2,4,0,'锁38','第二份色度还没到，缓存 38。','没有完整代价，完成计数保持一。')
    a.add(4,0,'J1=47','色度 9 到达，38+9=47。')
    a.add(4,1,'等联合值','完整代价将在本拍结束后到达计数级。',1,'bubble')
    a.add(5,1,'2/2','第二候选代价小，允许结束首块。')
    a.add(2,2,'等2/2','左侧四列尚未决选，中段不得发射。',4,'bubble')
    a.add(6,2,'x=4','下一块起点为 0+4，宽度为 8。')
    a.result(7,3,'x=4…11','载入中段第一行的八项。')
    yield a.finish()

    # First three bars per stage, using the chapter's x/5 coordinates.
    for label,starts in [('正向',(1,3,7,9)),('逆向',(48,50,54,56))]:
        offset=starts[0]
        gap=3 if label=='正向' else 4
        a=Trace(f'FLOW8 {label}首组的 {gap} 拍间隔',
                f'原图 {label}四轨第一组，横坐标统一减 {offset} 拍。两条色度各四拍，亮度八拍。按条带还原，未给出端口冲突原因。')
        for node,begin in enumerate(starts):
            t=begin-offset
            emit=a.result if node==3 else a.add
            for i in range(2):
                emit(t+4*i,node,f'Ch{i} 4×4',f'原坐标 {begin+4*i}，第 {i+1} 条色度占 16÷4=4 拍。',4)
            if node>=2:
                a.add(t+8,node,f'空{gap}拍','转置后首条亮度尚未出现在该轨，按原图保留空档。',gap,'bubble')
            start=t+8+(gap if node>=2 else 0)
            emit(start,node,'Y 8×4',f'原坐标 {start+offset}，32 个样本占八拍。',8)
        yield a.finish()

    a=Trace('32×16 只保留十六个横频','每行 4 拍产生十六项，每列 4 拍。采用整块转置后才读，不同时写下一块。按量化每拍四个频点。')
    a.add(0,0,'32×16','选行长 32，保留低十六频率。')
    for i in range(16):
        a.add(1+4*i,1,f'行{i}',f'接收行 {i} 的 32 个样本，生成四个四点组。',4)
        a.add(5+4*i,2,f'存{i+1}/16',f'第 {i} 行每拍写四项，四拍后累计 {(i+1)*16} 项。',4)
        a.add(69+4*i,3,f'列{i}',f'纵向 16 点，产生第 {i} 列十六项。',4)
        a.result(73+4*i,4,f'量化列{i}',f'列 {i} 分四拍接收，四拍后累计量化 {(i+1)*16} 项。',4)
    for i in range(1,16):
        a.add(5+4*i,3,f'等行{i}',f'已有 {i} 行完整，正在写第 {i} 行。还需写满至行 15，T69 才能读列。',4,'bubble')
    yield a.finish()

    a=Trace('FLOW16 垂直三叉的整块色度绑定','首条窄亮度为 4×16，色度仍用两份 8×8。假设提出两份读请求后，由共享入口逐份消费，每拍四点。')
    a.add(0,0,'101 左条','取 4×16 的左侧亮度，不将色度切成 2×8。')
    a.add(1,1,'2×8×8','绑定两份独立 8×8 色度，参考数据已预取。')
    for i,(name,j) in enumerate([('Cb',11),('Cr',14),('Y',63)]):
        a.add(2+16*i,2,name+' 64点',f'共享端口用 16 拍送完 {name}，代价 {j}。',16)
    a.add(18,3,'缺Cr、Y','第一份色度已完成，正在送 Cr。',16,'bubble')
    a.add(34,3,'缺Y','色度合计 11+14=25，等待亮度的 16 拍。',16,'bubble')
    a.result(50,3,'总计88','11+14+63=88，三段合计占用 48 拍。')
    yield a.finish()

    a=Trace('标签 11 被反压，13 不能超越','观察各块的最后一批结果。假设一级输出寄存器可在读出同拍换入下一批，输出 ready 在第 3、4 拍为零。')
    for i,(tag,w,h) in enumerate([(11,32,16),(13,16,32)]):
        a.add(i,0,f'编码{tag}',f'输入握手，标签 {tag} 必须和数据一起传递。')
        a.add(i+1,1,f'{w}×{h}',f'行长 {w}，列高 {h}，面积 512。')
    a.add(2,2,'标签11','生成最后四点，输出寄存器装载标签 11。')
    a.wait(3,5,2,'锁11','下游未就绪，数据和标签均不变化。','ready=0，没有输出握手。')
    a.add(3,1,'保留13','算术级尚有未读结果，不能越过标签 11。',2,'hold')
    a.result(5,3,'接收11','下游恢复，消费 32×16 末组。')
    a.add(5,2,'装载13','在空出的寄存器写入 16×32 末组。')
    a.result(6,3,'接收13','顺序保持，未发生重复发射。')
    yield a.finish()

    rows=[]
    for x in [(1,2,3,4),(4,3,2,1)]:
        coeff=dct4(x)
        o=(x[0]-x[3],x[1]-x[2])
        assert coeff[0]==640 and coeff[1]==83*o[0]+36*o[1]
        rows.append([(','.join(map(str,x)),'接收一行四个有符号残差。'),
                     (f'{o[0]},{o[1]}','镜像和为 5、5，差按左减右。'),
                     (f'AC1={coeff[1]}',f'83×({o[0]})+36×({o[1]})。'),
                     (f'DC{coeff[0]}',f'按频率顺序写回未缩放的 {coeff}。')])
    yield stream('镜像翻转使 AC1 从 −285 变成 285','用两行互逆顺序的数据检验奇频符号。四路点积并行，不需额外停顿。',*rows)

    pairs=[]
    for i in range(2):
        x,y=i+1,32-i
        pairs.append([(f'x{i}={x}',f'残差行依次为 1 到 32，取位置 {i}。'),
                      (f'A{x} B{y}',f'镜像索引 31−{i}，右操作数为 {y}。'),
                      (f'{x+y},{x-y}',f'同拍执行 {x}+{y} 与 {x}−{y}。'),
                      (f'O{i}={x-y}',f'写一级偶支路 {x+y} 和奇支路 {x-y}。')])
    yield stream('32 点蝶形的前两对相加均为 33','只跟踪一条加减通道连续两次选择，其他通道未画出，同一行输入稳定。',*pairs)

    a=Trace('蝶形的第三级如何得到 132','以 1 至 32 的残差行产生的十六个 33 为起点。只追踪和支路，共用一组加减器，每轮需先写回再反馈。')
    for i in range(4):
        t=4*i
        v=33*2**i
        a.add(t,0,f'{16>>i}×{v}',f'第 {i+1} 级寄存器提供 {16>>i} 项，全部为 {v}。')
        a.add(t+1,1,f'{v}+{v}','选镜像两端送回共享阵列。')
        a.add(t+2,2,f'E={2*v}',f'和为 {2*v}，差为零。')
        a.result(t+3,3,f'级{i+2}={2*v}',f'写回 {8>>i} 个 {2*v}，再下一拍可读。')
        if i<3:
            a.add(t+3,2,'等反馈','下一层尚未取得本次写回的和。',3,'bubble')
            a.add(t+1,0,f'存{v}','等待共享阵列完成当前层的累加和写回。',3,'hold')
            a.add(t+2,1,'缺下层和','反馈值还未被寄存器重新读出。',3,'bubble')
            a.add(t+4,3,'等阵列','下一组和正在读出、选路和相加，暂时没有写回。',3,'bubble')
    yield a.finish()

    rows=[]
    for u in (-3,5):
        rows.append([(str(u),'选择蝶形差支路的有符号输入。'),(f'87u={87*u}',f'共享常数乘法器求 87×({u})。'),
                     (f'83u={83*u}',f'从 {87*u} 减去左移两位的 {4*u}。'),
                     (f'和={83*u-36}',f'另一路为 36×(−1)，相加得到 {83*u-36}。')])
    yield stream('常数 83 的共享乘积验证','假设 87u 与左移两位的 u 已对齐，另一路常数积独立供给，因此可连续计算。',*rows)

    a=Trace('4×4 横存竖取的地址 0、4、8、12','按编号 0 至 15 写入寄存器，装满才读。每拍写四项或读一列，四点并行做直流。')
    for i in range(4):
        a.add(i,0,f'{4*i}…{4*i+3}',f'写入行 {i} 的四个连续编号。')
        a.add(i+1,1,f'第{i}行',f'行基址 {4*i}，已写 {(i+1)*4} 项。')
        col=list(range(i,16,4))
        a.add(i+5,2,','.join(map(str,col)),f'列 {i} 选择同一横频，每次跨四项。')
        a.result(i+6,3,f'和={sum(col)}',f'列 {col} 求和，直流乘 64 后除 64。')
    for t in range(2,5):
        a.add(t,2,f'等{5-t}行',f'拍初已有 {t-1} 行，尚缺 {5-t} 个同频样本。本拍写入行 {t-1}。',1,'bubble')
    yield a.finish()

    rows=[]
    for x,y in [(5,-3),(2,1)]:
        lo,hi=64*(x+y),64*(x-y)
        rows.append([(f'{x},{y}','读入 8×2 色度的两项同频列。'),
                     (f'{lo},{hi}',f'两点蝶形乘 64，和支路 {lo}、差支路 {hi}。'),
                     (f'有效2项','只记录逻辑上的两个结果，不推定四点总线的填充方式。'),
                     (f'{lo//64},{hi//64}',f'教学量化步长 64，两项分别为 {lo//64} 和 {hi//64}。')])
    yield stream('TU2 列核检查 128 和 512','两列独立逐拍送入，假设每拍可传两个有效项，空闲通道不计入。',*rows)

    rows=[]
    for j,ac in enumerate((83,36)):
        rows.append([('2,1,0,0',f'读低两频，计算镜像位置 {j} 和 {3-j}。'),
                     (f'+{ac}/−{ac}','零频同号，第一奇频在镜像两端反号。'),
                     (f'128,{ac}',f'偶项 64×2，奇项 {ac}×1。'),
                     (f'{128+ac},{128-ac}',f'分别计算 128+{ac} 与 128−{ac}。'),
                     (f'位置{j},{3-j}',f'把 {128+ac} 写到 {j}，{128-ac} 写到 {3-j}。')])
    yield stream('逆列的两对镜像输出 211、45 和 164、92','每拍选一个空间位置及其镜像，假设两写口可独立选址，无冲突。',*rows)

    rows=[]
    for n,c in [(4,83),(8,89),(16,90),(32,90)]:
        rows.append([(f'TU{n}',f'取 H{n} 的第一奇频和最外两个空间位置。'),
                     ('长组' if n==32 else '短组',f'按 {n} 点配置选择幅值 {c}。'),
                     (f'{c*2}',f'输入系数为 2，幅值乘积 {c}×2。'),
                     (f'±{c*2}','右端按奇频镜像关系反号。'),
                     (f'{c*2},−{c*2}','偶频贡献置零，两端输出互为相反数。')])
    yield stream('四种长度共用奇频符号路径','每次只读取第一奇频，模式随乘积寄存。假设二选一输入可每拍切换，不执行整块变换。',*rows)

    a=Trace('逆转置先写行 0 和 3，再写 1 和 2','四点逆列分两拍送出。仅最后一列尚未到达，每拍支持两个写位，读写不冲突时可并行。')
    for i,(pair,values) in enumerate([((0,3),(211,45)),((1,2),(164,92))]):
        a.add(i,0,','.join(map(str,values)),'接收未缩放镜像点对。')
        a.add(i+1,1,f'行{pair[0]},{pair[1]}','按逻辑坐标定位，不能直接连续放置。')
        a.add(i+2,2,f'写{values[0]},{values[1]}',f'写第 3 列的两点，行号分别为 {pair}。')
    for j,v in enumerate([211,164,92,45]):
        a.result(j+3,3,f'行{j}尾{v}',f'读取已齐的第 {j} 行，最后一个横频为 {v}，按行序交付。')
    yield a.finish()

    rows=[]
    for base,w,dc in [(0,8,1),(8,16,0),(24,8,-1)]:
        rows.append([(f'DC={dc}',f'只保留局部宽 {w} 的直流项。'),
                     (f'两端{64*dc}',f'零频乘 64 得 {64*dc}，左右同号。'),
                     (f'0与{w-1}',f'选择本段首尾，局部镜像和为 {w-1}。'),
                     (f'{base},{base+w-1}',f'全局起点 {base}，末点 {base+w-1}。'),
                     (f'重建{100+dc}',f'除 64 恢复残差，加预测 100，两端均为 {100+dc}。')])
    yield stream('垂直 TT 三个局部镜像对','只抽取每个已算好子块的首尾点，独立读出，省略子块之间的整块处理时间。',*rows)

    yield stream('面积同为 512 的两个标签交替到达',
                 '配置寄存器逐拍传标签，假设中间级无反压，仅展示控制信息，不代表整块只需一拍。',
                 [('32×16','水平二叉，编码 11。'),('H32/H16','行长 32，列高 16。'),
                  ('标签11','不随下一笔改写。'),('逆列16','按高度 16 选逆列，逆行长度 32。'),('4/8 PPC','逆列四路，逆行八路。')],
                 [('16×32','垂直二叉，编码 13。'),('H16/H32','行长 16，列高 32。'),
                  ('标签13','保留独立宽高信息。'),('逆列32','高度 32，逆行长度 16。'),('8/4 PPC','逆列八路，逆行四路。')])

    column=(64,89,83,75,64,50,36,18)
    rows=[]
    for j in (2,5):
        raw=3*(2*j+1)
        r=raw%32
        b=min(r,32-r)
        c=column[min(b,16-b)]*(1 if b<8 else -1)
        assert c==(-89 if j==2 else 89)
        rows.append([(f'k=3,j={j}',f'位置乘积为 3×(2×{j}+1)={raw}。'),
                     (f'b={b}',f'{raw} 模 32 为 {r}，镜像折回 {b}。'),
                     (str(c),f'查第一列索引 1 的 89，根据 b 是否超过 8 取符号。'),
                     (f'积={2*c}',f'该位置输入设为 2，点积贡献为 {2*c}。')])
    yield stream('TU8 第三频率的正负 89','两个镜像位置在相邻拍查同一列常数，假设表每拍可读一次，无端口冲突。',*rows)


def build():
    pages={8:list(motion()),9:list(history()),10:list(budgets()),20:list(transform())}
    assert [len(cases) for cases in pages.values()]==[7,5,6,28]
    return pages
