"""Consecutive windows onto the chapter time axes, with explicit illustrative internals."""


def circuit(title, note, origin, units, wires, frames):
    nodes = [s.split() for s in units]
    edges = [[a, b, signal] for a, b, signal in wires]
    assert all(len(node) == 3 for node in nodes)
    for values, active, detail in frames:
        assert all(isinstance(v, str) and v for v in values.values())
        assert all(a in values and b in values for a, b, _ in (edges[i] for i in active))
        assert len(active) == len(set(active)) and detail
    return dict(title=title, note=note, origin=origin, nodes=nodes, edges=edges, frames=frames)


def tree():
    frames = []
    for t in range(378, 390):
        first = t < 384
        v = {0:'区0' if first else '区1', 4:'1111' if first else '0000',
             8:'!等第2块', 9:'0/2' if first else '1/2', 10:'!等CU16', 11:'!等CU32'}
        wires = [0, 9]
        if first:
            v.update({1:'!第5块', 2:'~禁止切区', 3:'Σ=76', 5:f'点{t-128}',
                      6:f'{t-127}/256', 7:'!4/5'})
            wires += [3, 4, 5]
            detail = f'CU16 处理第 {t-127} 点。四个子代价 18、21、17、20 已到，父项还占 {384-t} 拍（含本拍）。'
            if t == 383:
                v.update({6:'J=79', 7:'=选子76'})
                wires += [2, 6, 7, 8, 14]
                detail = '末拍组合比较 min(76,79)=76。拍末释放区域 0，CU32 收到第一份 CU16 结果。'
        else:
            v.update({1:'发第5块', 2:f'点{t-384}', 3:'新组Σ=0', 5:'!等两子', 6:'0/256', 7:'0/5'})
            wires += [1, 3]
            detail = f'第 5 个 CU8 在区域 1 读位置 {t-384}。第二项要到 T512 才齐，CU32 仍需下一份父结果。'
        frames.append([v, wires, detail])
    return circuit('四尺度记分板 · 第五个 CU8 的许可',
        '双约束图每拍一位置。假设父子代价已含模式开销，末拍直接决选。高层只展开完成计数。', 378, [
        'reg 空间游标 区域与子号','ctl 切区门控 释放后递增','alu CU8核 64点代价','mem 子代价表 四项求和',
        'reg 子完成向量 四位有效码','alu CU16核 256点代价','reg 父代价锁存 计数与结果','mux 父子决选 比较两路代价',
        'ctl CU32许可 两父齐备','reg 父完成计数 每组前两项','alu CU32核 1024点代价','alu CU64核 4096点代价'],
        [(0,1,'区域'),(1,2,'启动'),(3,7,'子和'),(4,5,'两子有效'),(5,6,'父进度'),(4,7,'四子齐'),
         (6,7,'父代价'),(7,1,'释放'),(7,9,'完成'),(9,8,'计数'),(8,10,'许可'),(10,11,'两块完成'),
         (2,3,'子代价'),(2,4,'子有效'),(1,0,'换组')], frames)


def write_gap():
    frames = []
    for t in range(228, 244):
        used = min(128, t - 108)
        v = {4:'10号', 5:'3×16+13', 6:'T261', 7:f'差{261-t}',
             11:f'{used}/160'}
        wires = [3, 4, 5]
        if t < 232:
            j = t-216
            v.update({0:'11号', 1:f'+{j*8}', 2:f'组{j}', 3:f'T{t+61}'})
            wires += [0, 1, 2]
        else:
            v.update({0:'读完', 3:'尾写T293'})
        if t < 237:
            k = 8 if t < 229 else 9
            j = t - (221 if k == 8 else 229)
            v.update({8:f'#{k}·{j}',9:'valid 1',10:f'=写{j*8}…{j*8+7}'})
            wires += [6, 7, 8, 9]
            detail = f'第 {k} 项写第 {j+1} 组，本拍结束后累计 {used} 次写入。'
            if t < 232:
                detail += f'同时第 11 项读第 {t-215} 组，预计 T{t+61} 对应写回。'
        else:
            v.update({8:'!等10号',9:'valid 0',10:'~无写入'})
            wires += [6, 10]
            detail = f'中块在 T200 开读，200+61=261 才能写。写口已空 {t-236} 拍，累计有效仍为 128。'
        frames.append([v, wires, detail])
    return circuit('窄块转中块 · 读完后写口为何空 24 拍',
        '读写按原图独立计时，每拍八点。组号和地址为块内偏移，计数显示拍末累计。', 228, [
        'mem TT输入队列 最后一项','alu 地址累加 每次加八','reg 读数据 八点并行','alu 延迟链 输入拍加L',
        'mem 预约表 下一中块','alu 延迟计算 三倍占用加13','reg 首写时刻 起点加延迟','alu 时钟相减 首写倒数',
        'mem 返回队列 块号与组号','ctl 有效门控 首写命中','mux 单写端口 八点地址','reg 写拍计数 有效时加一'],
        [(0,1,'块号'),(1,2,'取数'),(2,3,'样本'),(4,5,'占用16'),(5,6,'L=61'),(6,7,'首写'),
         (8,9,'有效位'),(9,10,'允许'),(10,11,'写使能'),(11,9,'反馈计数'),(7,9,'未到期'),
         (3,8,'计算结果'),(3,4,'预约'),(6,9,'开始写')], frames)


def head():
    frames = []
    for t in range(66, 80):
        accept = t >= 72
        v = {0:'16×4', 1:'64÷8=8', 2:'3×8+13', 3:'L=37',
             4:'#5' if accept else '!#5', 5:'72', 6:'109' if t <= 72 else '117',
             7:'T109' if t <= 72 else 'T117', 11:f'#3差{77-t}' if t<77 else f'=#3组{t-77}'}
        wires = [0,1,2,3]
        if not accept:
            v.update({8:'~无读',9:f'!等{72-t}',10:f'{t+37}<109'})
            wires += [4,5,6,7,8,9]
            detail = f'第 5 项若立即发射会在 T{t+37} 开写，比第 4 项释放早 {72-t} 拍。第 3 项仍在推进。'
        else:
            v.update({8:f'=读{(t-72)*8}…{(t-71)*8-1}',9:f'组{t-72}',10:f'写T{t+37}'})
            wires += [8,9,10,11]
            detail = f'第 5 项读第 {t-71} 组，对应 T{t+37} 写。'
            if t == 72:
                wires += [4,5,6,7,12]
                detail += '首写 72+37=109，刚好接续。拍末预约边界改为 117。'
            if t >= 77:
                detail += f'读写并行，第 3 项同时返回第 {t-76} 组。'
        frames.append([v,wires,detail])
    return circuit('队首冻结 · 从 O−L 算出 T72',
        '原图序列一。假设首次握手锁存许可，后续七组连续读。O 显示拍初值，旧结果独立推进。',66,[
        'mem 形状队列 宽与高','alu 面积分类器 乘积除以八','alu 延迟估算 3d加13','reg 延迟锁存 首写偏移',
        'reg 队首寄存 第五项','alu 启动下界 O减L后锁存','reg 末写边界 有序预约O','mem 写口日历 最早空闲拍',
        'mux 八点输入 块内地址','ctl 发射门 许可与组号','alu 首写比较 当前拍加L','reg 在途出口 第三项返回'],
        [(0,1,'尺寸'),(1,2,'d'),(2,3,'L'),(0,4,'标签'),(7,6,'旧预约'),(6,5,'O'),(3,5,'L'),(5,9,'下界'),
         (3,10,'延迟'),(10,9,'比较'),(9,8,'使能'),(4,8,'块号'),(10,7,'更新预约'),(8,11,'延迟返回')],frames)


def differential():
    frames = []
    for t in range(140,156):
        wait = t>=144
        a = 9 if t<152 else 10
        j = t - (136 if a == 9 else 152)
        v = {0:f'#{a}',1:'16×8' if a==9 else '8×16',2:'L=61',3:f'=组{j}',
             4:'24拍',5:'差0',6:'61→61',7:f'读+{8*j}',
             8:'#10' if wait else '#9',9:'4×16' if wait else '8×16',
             10:'61→37' if wait else '61→61',11:f'!余{168-t}' if wait else f'=组{t-128}'}
        wires = [0,1,2,3,4,5,6,7,8,9,11]
        if wait:
            v[8]='!#10'
            v[9]='4×16'
            v[5]=f'差{t-143}拍'
            detail = f'甲第 {a} 项读第 {j+1} 组。乙的第 10 项使延迟下降 61−37=24 拍，已多停 {t-143} 拍，144+24=168 放行。'
        else:
            detail = f'两个第 9 项均读 128÷8=16 拍。甲读第 {j+1} 组，乙读第 {t-127} 组。'
        if t==143:
            wires.append(10)
        if t==151:
            wires.append(12)
        frames.append([v,wires,detail])
    return circuit('同面积两种排序 · 第二处延迟下降',
        '按原序列并列复算，假设两套独立入口。中排差值显示截至拍末序列二比序列一多停的拍数。',140,[
        'mem 序列一ROM 当前块号','reg 形状甲 宽与高','alu 延迟甲 面积除八后换算','mux 读口甲 有效组号',
        'reg 甲停顿累计 仅首处下降','alu 额外等待 乙累计减甲','reg 甲延迟对 前项与本项','alu 甲地址 每拍八点',
        'mem 序列二ROM 当前块号','reg 形状乙 宽与高','alu 乙延迟对 取正差','ctl 读口乙 倒数或发射'],
        [(0,1,'甲尺寸'),(1,2,'面积'),(2,3,'延迟'),(2,6,'本项L'),(6,4,'正差'),(4,5,'甲累计'),
         (3,7,'组号'),(8,9,'乙尺寸'),(9,10,'求L'),(10,11,'差值'),(11,8,'换项'),(11,5,'乙停顿'),(3,0,'读完')],frames)


def transform():
    frames = []
    for t in range(6,26):
        v,wires={},[]
        if t<16:
            j=t%8
            direction='H' if t<8 else 'V'
            x=2 if t<8 else 3
            v.update({0:direction+'0',1:f'{x}×8',2:f'和{8*x}',3:f'{direction}[{j}]={8*x}'})
            wires += [0,1,2]
            detail=f'{direction}0 第 {j+1} 组取八个残差 {x}，行和 8×{x}={8*x}。'
        elif t<24:
            v.update({0:'!H1',1:'~停读',3:'V库读'})
            detail=f'H0 的 8 组结果已返回 {t-16} 组，H1 本拍仍需等待。'
        else:
            v.update({0:'H1',1:'4×8',2:'和32',3:f'H[{t-24}]=32'})
            wires += [0,1,2]
            detail='H0 已完成，H1 用空出的 H 缓冲，8×4=32。'
        if 8<=t<24:
            j=t%8
            x=2 if t<16 else 3
            tag='H' if t<16 else 'V'
            v.update({4:f'{tag}0',5:f'{8*x*(j+1)}',6:f'+{8*x}',7:f'{tag}[{j}]'})
            wires += [3,4,5,6,12]
            if t==15:
                v[8]=tag+'0'
                v[9]=str(64*x)
                wires += [10,13]
            detail+=f' 并行读 {tag}[{j}]，部分和 {j*8*x}+{8*x}={(j+1)*8*x}。'
        if t>=16:
            j=t%8
            value=128 if t==16 else 192 if t==24 else 0
            tag='H' if t<24 else 'V'
            v.update({8:tag+'0',9:str(value),10:f'={value//16}',11:f'{tag}·{j}'})
            wires += [7,8,9]
            if j==0:
                if t==24:
                    v[5]='192'
                    wires += [10]
                detail+=f' 直流量化 {value}÷16={value//16}。'
            else:
                detail+=' 常量块的交流项全为 0。'
            if t==23:
                wires.append(11)
                detail+=' 拍末置 H0 完成位。'
        frames.append([v,wires,detail])
    return circuit('行和、列和与量化 · 读 V0 时计算 H0',
        '原图给出读写边界。教学模型按 8 组各 8 点归约直流，H/V 双缓冲，未归一化，步长 16。假设 H1 等 H0 末写。',6,[
        'mem TT任务表 方向与分段','mux 亮度读口 每拍八点','alu 一级加法树 八点求和','mem 转置双缓冲 按方向分库',
        'reg 归约标签 当前方向','reg 列和寄存 前缀和','alu 列累加器 加当前行和','mux 转置读口 异库并行读',
        'reg 输出标签 H或V','reg 频域系数 直流或交流','alu 移位量化 除以十六','mem 分段写口 八组置完成位'],
        [(0,1,'方向'),(1,2,'八点'),(2,3,'行和'),(3,7,'读库'),(7,6,'加数'),(5,6,'旧和'),(6,5,'新和'),
         (8,9,'选系数'),(9,10,'系数'),(10,11,'量化值'),(5,9,'归约完成'),(11,0,'允许H1'),(4,5,'清零控制'),(4,8,'延迟标签')],frames)


def comparison():
    frames=[]
    for t in range(26,45):
        v,wires,parts={},[],[]
        for row,(mode,starts,durations) in enumerate([
                ('TT',[19,21,23,25,33,37],[2,2,2,2,4,4]),
                ('BT',[25,29,33,37],[4]*4),('QT',[37],[8])]):
            base=row*4
            k=next((i for i,(s,d) in enumerate(zip(starts,durations)) if t<s+d),None)
            if k is None:
                v[base+3]=f'=T{starts[-1]+durations[-1]}'
                parts.append(f'{mode} 已于 T{starts[-1]+durations[-1]} 完成')
                continue
            s,d=starts[k],durations[k]
            launch=s-3*d-13
            v[base]=f'S{launch} d{d}'
            v[base+1]=f'T{s}'
            wires.append(base)
            if t<s:
                v[base+2]=f'~空{s-t}' if mode=='TT' else f'!填充{s-t}'
                v[base+3]='未命中' if not k else '首写19'
                parts.append(f'{mode} 等到 {launch}+3×{d}+13={s}')
            else:
                v[base+2]=f'#{k+1}·{t-s}'
                v[base+3]=f'=首{starts[0]}' if t<s+d-1 or k<len(starts)-1 else f'=末{s+d}'
                wires += [base+1,base+2]
                if t==s+d-1:
                    wires.append(base+3)
                parts.append(f'{mode} 第 {k+1} 项写第 {t-s+1}/{d} 组')
        frames.append([v,wires,'，'.join(parts)+'。'+('三路同时起写末项，只有 QT 此刻首次输出。' if t==37 else '')])
    nodes,wires=[],[]
    for mode in ('TT','BT','QT'):
        b=len(nodes)
        nodes += [f'mem {mode}参数表 读起点与占用',f'alu {mode}首写计算 S加3d加13',
                  f'mux {mode}有效门 块号与组号',f'reg {mode}时间戳 首拍及末边界']
        wires += [(b,b+1,'S、d'),(b+1,b+2,'到期'),(b+2,b+3,'有效'),(b+3,b,'换项')]
    return circuit('三种分割的末项为什么同时起写',
        '三行独立试验，按共同时间轴对照。每项写 d 拍，末拍锁存下一边界。TT 空档与 QT 初次填充分开标记。',26,nodes,wires,frames)


def interleave():
    from .rd import segment
    base=segment('TT_C3_P0',24,40,48)['j']
    run=segment('TT_C3_P1',112,136,152)
    total=base+run['j']
    groups=run['groups']
    frames=[]
    for t in range(142,160):
        v={0:'111',1:'111',2:'111',3:'001' if t<152 else '011',4:'C3·P2',
           8:str(base if t<152 else total),9:'P2在途'}
        v[12]='001' if t<152 else '011'
        wires=[3,4,13]
        if t<152:
            j=t-136
            v.update({9:'P1='+str(sum(g['d']+2*g['r'] for g in groups[:j+1])),5:f'!{152-t} 拍',6:'~无读',7:'P1返回',10:f'{j+1}/16',11:'C3·P1'})
            wires += [7,8,9]
            detail=f'P1 读起点 112，首写 112+16+8=136。现写第 {j+1}/16 组，P2 尚差 {152-t} 拍。本组 D={groups[j]["d"]}，R={groups[j]["r"]}，段内拍末累计 {v[9]}。'
            if t==151:
                v[8]=f'={total}'
                v[3]='=011'
                wires += [10,11,12]
                detail+=f' 拍末累计 {base}+{run["j"]}={total}，并将有效掩码更新为 011。'
        else:
            j=t-152
            v.update({5:'可发',6:f'=读{8*j}…{8*j+7}',7:f'组{j}'})
            wires += [5,6]
            detail=f'C3 两段已齐，读 P2 第 {j+1} 组，地址 {8*j} 至 {8*j+7}。首写 152+8+8=168，不能提前释放 {total}。'
        frames.append([v,wires,detail])
    return circuit('四候选共享变换核 · C3 的尾段依赖',
        '原图中 C3 的 P1 于 T152 完成。示例假设 P2 以它为前置条件，按下方竖直边界算例的 D+2R 累加，掩码低位对应 P0。',142,[
        'reg C0有效位 P2至P0','reg C1有效位 P2至P0','reg C2有效位 P2至P0','reg C3有效位 P2至P0',
        'mem 末段队列 候选号与分段','ctl 就绪仲裁 检查前两位','mux 八点读口 块内地址','alu 共享变换核 延迟为d加八',
        'mem C3部分和 末拍更新','alu 分段累加 代价加旧和','reg 末组检测 已写组序号','mux 返回分发 候选与分段','mux 候选选择 取C3的有效位'],
        [(0,12,'C0'),(1,12,'C1'),(2,12,'C2'),(3,12,'C3'),(4,5,'请求'),(5,6,'许可'),(6,7,'八点'),
         (7,11,'返回'),(11,10,'标签'),(10,9,'组进度'),(9,8,'新和'),(10,3,'完成位'),(8,9,'旧和'),(12,5,'有效位')],frames)


def decoupled():
    frames=[]
    for t in range(194,212):
        j=t-189
        k=8 if t<208 else 9
        s=200 if k==8 else 208
        o=237 if k==8 else 245
        direction='H' if k==8 else 'V'
        v={0:direction+'·P2',1:'011',2:f'O={o}',3:f'S={o-37}',
           4:'64÷8=8',5:'3×8+13',6:f'T{t+37}',8:f'QT·{j}',9:f'组{j}/31',10:f'=写{j*8}…{j*8+7}'}
        wires=[0,1,2,3,4,5,6,7,9,10,12,13]
        if t<s:
            v.update({7:f'!差{s-t}',11:'~无读'})
            detail=f'TT_{direction} 若现在发，首写 {t}+37={t+37}，比 BT_H 释放早 {s-t} 拍。'
        else:
            v.update({7:f'发{direction}2',11:f'=读{8*(t-s)}…{8*(t-s)+7}'})
            wires.append(8)
            detail=f'TT_{direction} 第 {t-s+1} 组读入，预计 T{t+37} 写。'
            if t==s:
                wires.append(11)
                detail+=f'新预约 [{o},{o+8})。'
        detail+=f' 与此同时 QT 写第 {j+1} 组，T221 才交给 BT_H。'
        frames.append([v,wires,detail])
    return circuit('交错读写 · QT 在写，TT_H 在等谁',
        '取原图尾部窗口。示例假设 TT 前两段已齐，按任务锁存前笔边界 O，组内读写地址从零起。',194,[
        'mem 分支队列 方向与尾段','reg 分段掩码 两段已齐','mem 预约快照 上一笔末写','alu 写口回推 O减37',
        'alu 面积译码 每拍八点','alu 延迟查算 三倍d加13','reg 预计写拍 读拍加37','ctl 读许可 首组比较后保持',
        'mem QT结果库 按组暂存','reg QT写计数 当前组号','mux 共享写回 八点写地址','mux TT读入口 八点读地址'],
        [(0,1,'方向'),(1,2,'已就绪'),(2,3,'O'),(0,4,'形状'),(4,5,'d'),(5,6,'L'),(3,7,'下界'),
         (6,7,'预计写'),(7,11,'读使能'),(8,9,'组号'),(9,10,'写使能'),(7,2,'新预约'),(10,9,'递增'),(5,3,'L')],frames)


def build():
    return {5:tree(),12:write_gap(),13:head(),14:differential(),15:transform(),
            16:comparison(),17:interleave(),18:decoupled()}
