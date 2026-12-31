"""Replay measured drawing boundaries. All internal examples are explicitly illustrative."""
def case(title, note, *rows):
    return dict(title=title, note=note, events=list(rows))


def e(a,b,i,value,detail,state='work'):
    return [a,b,i,str(value),detail,state]


def tree(tracks):
    kids=tracks[0]['bars'][:4]
    s,end,_=tracks[1]['bars'][0]
    assert s==kids[1][1]==128 and end==384
    dispatch=case('4 个 CU8 如何唤醒 CU16','按双约束图，每拍处理一个位置。末拍采样完成信号，下一拍可用。')
    barrier=case('第 5 个 CU8 为何晚了 128 拍','完成位从右向左置位。父块与后两个孩子并行，决选前不能换组。')
    for k,(a,b,_) in enumerate(kids):
        dispatch['events'] += [e(a,b,0,k+1,f'区域 0 内子块 {k+1}，占 {b-a} 拍'),
            e(a,b,1,'CU8',f'送往 8×8 通道，组号 {k+1}'),
            e(a,b,2,f'{64*k}…{64*k+63}','按四个子块顺序编号，拍偏移即块内位置'),
            e(b-1,b,3,f'{k+1}/4',f'T{b} 前完成 {k+1} 项，启动阈值为 2','out')]
        barrier['events'].append(e(b-1,b,0,format(2**(k+1)-1,'04b'),f'第 {k+1} 个 CU8 返回'))
    barrier['events'] += [e(0,s,1,'等第2项','尚未收齐前两个完成码','hold'),
        e(s,end,1,'CU16','128 + 16² = 384'),e(256,end,2,'4/5','子项齐，父代价未到','hold'),
        e(256,end,3,'空128拍','CU8 已空闲，区域号仍锁定','bubble'),
        e(end,end+64,3,'CU8 #5','父子均已完成，进入区域 1','out')]
    ideal=case('四路在 T4096 一起交卷','理想图取消跨组约束。示例设四路独立版本，索引从 0 起，用教学输入 D、R 计算代价，末拍组合决选。',

        e(0,4096,1,'64/16/4/1','各路工作量为块数 × 边长平方，均为 4096'),
        e(4095,4096,2,'min=73','比较 [89,73,91,86]，选索引 1'),
        e(4095,4096,3,'1111','假设末拍读完四个版本，下一拍均可复用','out'))
    for tick in range(0,4096,64):
        ids=[tick//(size*size) for size in (8,16,32,64)]
        ideal['events'].append(e(tick,tick+1,0,'/'.join(map(str,ids)),f'CU8、16、32、64 各路块号为 {ids}，每 64 拍检查一次版本'))
    return [dispatch,barrier,ideal]


def shapes(tracks,n):
    groups=[]
    for j in (0,2):
        tasks=[]
        prev=tail=0
        for a,b,_ in tracks[j+1]['bars']:
            d=b-a
            delay=3*d+13
            s=max(prev,tail-delay)
            assert s+delay==a and any(x==s and y==s+d for x,y,_ in tracks[j]['bars'])
            tasks.append((prev,s,d,delay,a,b))
            prev,tail=s+d,b
        groups.append(tasks)
    assert [g[-1][-1] for g in groups]==[293,317]
    g=groups[n-13]
    calc=case('发射比较器 · 序列一' if n==13 else '面积译码 · 序列二','原图读写边界。发射前组合计算 d=面积/8、L=3d+13，比较上笔输入结束 I 和末写 O−L。')
    compare=case('第 5 项为何要等到 T72' if n==13 else '两次大转小，累计空 48 拍','按相邻延迟下降量计入口等待，写口只允许一项。')
    drain=case('序列二的 11 个输入如何配对返回' if n==13 else 'T208 停读后还有多少结果','输出采用左闭右开区间。末拍计数，区间右端才算完成。')
    loss=tail=0
    for k,(p,s,d,l,a,b) in enumerate(g,1):
        calc['events'] += [e(p,s+d,0,f'#{k}·{8*d}',f'任务 {k}，面积 {8*d}'),
            e(p,s+d,1,d if n==14 else l,f'd={8*d}/8={d}，L=3×{d}+13={l}'),
            e(s,s+d,2,f'L{l} S{s}',f'max({p},{tail}−{l})={s}'),
            e(s,s+d,3,f'#{k} @ {s}',f'每拍 8 点，预约写 [{a},{b})','out')]
        if p<s:
            for tick in range(p,s):
                calc['events'].append(e(tick,tick+1,2,f'等{s-tick}',f'若 T{tick} 读，T{tick+l} 就要写，早于前项释放边界 T{tail}','hold'))
            calc['events'].append(e(p,s,3,'无读','入口未获许可','bubble'))
        if n==14:
            loss+=s-p
            compare['events'] += [e(p,s+d,0,k,f'第 {k} 项，{8*d} 点'),
                e(p,s+d,1,l,f'前项延迟 {g[k-2][3] if k>1 else 0}，本项 {l}'),
                e(s,s+d,2,loss,f'新增 {s-p} 拍，累计 {loss}')]
            if s>p:
                compare['events'] += [e(p,s,2,'+24','61−37=24，入口延期','hold'),e(p,s,3,'停发','小块不能抢写','bubble')]
        tail=b
    # Both final sections inspect sequence two. Keep its input and return IDs paired.
    tail=0
    for k,(p,s,d,l,a,b) in enumerate(groups[1],1):
        if n==13:
            drain['events'] += [e(s,s+d,0,k,f'第 {k} 项连续读 {d} 拍'),e(s,s+1,1,s,f'记录 #{k} 的发射时刻')]
            if p<s:
                drain['events'].append(e(p,s,0,'空24拍',f'第 {k} 项首写不能早于 T{tail}，T{tail}−{l}={s} 才可发射','bubble'))
        if tail and tail<a:
            drain['events'].append(e(tail,a,2,f'空{a-tail}',f'第 {k} 项要到 {s}+{l}={a} 才能写','bubble'))
        drain['events'].append(e(a,b,2,k,f'#{k} 从 T{s} 到首写延迟 {l} 拍，T{b} 完成'))
        tail=b
    if n==13:
        for tick in range(48,72):
            compare['events'].append(e(tick,tick+1,1,f'{tick+37}<109',f'{tick}+37={tick+37}，距入口许可还差 {72-tick} 拍','hold'))
        compare['events'] += [e(0,32,0,'#1…3','8+8+16=32 拍，第四项即将进入'),e(32,109,0,'#4→109','32+61+16=109'),
            e(48,72,2,'#5','保持 64 点任务','hold'),
            e(48,72,3,'空24拍','本项未进入运算核','bubble'),e(72,73,1,'109=109','72+37 刚好衔接'),
            e(72,80,2,'发 #5','8 拍读完'),e(80,109,3,'#5 在途','8 拍已读完，余 2×8+13=29 拍进入写回'),e(109,117,3,'写 #5','紧跟第四项写回','out')]
    else:
        compare['events'].append(e(208,316,3,'尾段','读完第 11 项，首写 T285，末拍 T316'))
        drain['events'].append(e(0,37,1,'填充','首项宽 8 拍，3×8+13=37 才有首写'))
        compare['events'].append(e(316,317,3,317,'160+48+109=317','out'))
        drain['events'] += [e(176,208,0,'#11','末项读 32 拍'),e(208,213,1,'2 项','第 10、11 项尚未写完'),
            e(213,317,1,'1 项','末项 176+109=285 开写')]
    drain['events'].append(e(tail-1,tail,3,tail,'第 11 项写完，未决清零','out'))
    return [calc,compare,drain]


def ports(tracks,n):
    note='沿用原图，每拍 8 点。入口比较 S=max(I,O−L)，I 为读口空闲拍，O 为上笔末写边界。'
    flow=case('QT 先读，BT 等 48 拍' if n==12 else 'TT_H 与 TT_V 如何穿插 QT',note+' 运算列只标记首组进入延迟链。')
    gate=case('从末写 141 回推发射许可' if n==12 else '从 T221 和 T237 反推两次放行',note+' 组合比较在发射拍生效。')
    writes=case('160 拍有效写入与写口空洞','从 T0 统计，利用率分母包含首次填充。') if n==12 else case('分方向收齐 11 项后释放','假设末写采样后用一拍读决选，再一拍释放。完整掩码按任务号编码。')
    p=o=busy=0
    for k,t in enumerate(tracks,1):
        (s,r,_),_,(a,b,_)=t['bars']
        d=r-s
        l=3*d+13
        assert a==s+l and s==max(p,o-l)
        name=t['name'].split(' (')[0].replace(' Part','·')
        flow['events'] += [e(p,r,0,name,f'#{k}，{8*d} 个样本'),e(s,r,1,f'发{k}',f'读 [{s},{r})'),
            e(s,s+1,2,f'+{l}',f'首组进入核，T{s}+{l}=T{a} 返回'),
            e(a,b,3,name,f'#{k} 连写 {d} 组，末拍更新该分支','out')]
        gate['events'] += [e(p,r,0,o,f'前项写到 T{o}'),e(p,r,1,o-l,f'{o}−{l}={o-l}'),
            e(s,r,2,s,f'max({p},{o-l})={s}'),e(s,r,3,f'#{k}',f'每拍取 8 点，共 {d} 拍','out')]
        if k==1:
            writes['events'].append(e(0,a,0,'填充',f'首写尚未到达，首项延迟 3×{d}+13={a}，不计作写口气泡'))
        if p<s:
            for item,i in [(flow,1),(gate,2)]:
                for tick in range(p,s):
                    item['events'].append(e(tick,tick+1,i,f'等{s-tick}',f'T{tick} 发会在 {tick+l} 写，早于 {o}','hold'))
                item['events'].append(e(p,s,i+1,'空档',f'读口推迟 {s-p} 拍，旧任务仍可返回','bubble'))
        if o and o<a:
            flow['events'].append(e(o,a,3,f'空{a-o}',f'前笔已写完，{name} 首写为 {s}+{l}={a}','bubble'))
            writes['events'].append(e(o,a,0,f'空{a-o}',f'下一项 {name} 要到 T{a} 才返回','bubble'))
        busy+=d
        writes['events'].append(e(a,b,0,name,f'写 #{k}，区间 [{a},{b})'))
        if n==12:
            writes['events'] += [e(b-1,b,1,busy,f'{busy-d}+{d}={busy}'),e(b-1,b,2,f'{busy/b:.1%}',f'累计有效 {busy} / 已过 {b}','out')]
        else:
            writes['events'].append(e(b-1,b,1,f'{(1<<k)-1:03X}',f'置位 {k-1}，已收到 {k}/11'))
        p,o=r,b
    if n==18:
        writes['events'] += [e(o,o+1,2,'7FF','11 位齐，读五个分支'),e(o+1,o+2,3,'释放','末次消费确认，清除有效位','out')]
    return [flow,gate,writes]


def candidates(tracks,n,v=0):
    from .rd import segment,formula
    note='输入和返回取自原图。红条只证明入口冻结，具体互锁信号未知。'
    count=case('160 次握手与 40 拍尾段' if n==15 else '384 次握手与五段冻结',note+' 每拍 8 点，Delay 和输出重叠。')
    sums=case('TT_H 和 TT_V 分开存代价' if n==15 else '四候选独立累加 TT 代价',note+' 只比较 TT。内部按教学级划分，使用简化变换和码长模型，不等同标准码流。')
    busy=p=gap=0
    costs={}
    sums['runs']=[]
    for k,t in enumerate(tracks[::2],1):
        (s,r,_),(a,b,_)=t['bars'][-2:]
        tag=t['name'].split(' (')[0].replace(' Part','·')
        if s>p:
            gap+=s-p
            for tick in range(p,s):
                count['events'].append(e(tick,tick+1,1 if n==15 else 2,f'等{s-tick}',f'{tag} 暂缓，拍末累计冻结 {gap-s+tick+1} 拍','hold'))
            count['events'].append(e(p,s,2 if n==15 else 0,'空档','入口无握手，有效计数不增加','bubble'))
        count['events'].append(e(s,r,0,tag,f'#{k} 输入 {r-s} 组'))
        for tick in range(s,r):
            busy+=1
            count['events'].append(e(tick,tick+1,2 if n==15 else 1,busy,f'接收第 {busy} 组，共 {8*busy} 点'))
        if n==15:
            count['events'].append(e(s,s+1,1,'许可',f'T{s} 接收 {tag}'))
        count['events'].append(e(a,b,3,tag,f'T{b} 完成第 {k} 项','out'))
        if tag.startswith('TT'):
            key=tag[:4] if n==15 else tag[:5]
            run=segment(tag,s,a,b,v)
            sums['runs'].append(run)
            term=run['j']
            cost=costs.get(key,0)+term
            costs[key]=cost
            sums['events'] += [e(s,r,0,tag,f'分段编号 {tag[-1]}'),e(s,s+1,1,key,f'选择 {key} 对应的表项'),
                e(b-1,b,2 if n==15 else 3,cost,f'{formula(run)}={term}，{key} 累加 {cost-term}+{term}={cost}')]
            if n==17:
                sums['events'].append(e(a,b,2,tag,f'输出 {b-a} 组，返回第 {k} 笔'))
            last=b
        p=r
    assert (busy,gap,b)==((160,32,232) if n==15 else (384,112,536))
    sums['events'].append(e(last-1,last,3 if n==15 else 4,min(costs,key=costs.get),f'比较 {list(costs.values())}，取最小值','out'))
    if n==17:
        sums['events'] += [e(80,88,0,'等 C0','原图入口停 8 拍，C0 尾段在 T88 发射','hold'),e(80,88,1,'空8拍','旧任务继续返回','bubble'),e(128,152,0,'等 C3','C3 P1 尚未写完，P2 推迟到 152','hold'),
            e(128,152,1,'空24拍','无新 TT 任务发往变换核','bubble'),e(160,168,1,'在途','C3 P2 已发完，152+16=168 返回')]
        selected=[r for r in sums['runs'] if r['mode']=='C3']
        x,y,z=[r['j'] for r in selected]
        tail=case('C3 从 P0 到 P2 的 3 次返回',note+' 假设 P2 需 P1 返回完毕。',e(0,24,0,'C0…2','前三项 P0 各读 8 拍'),
            e(32,47,0,'在途','C3 P0 在 T40 开始写，T48 完成'),
            e(48,112,0,'001','保存 C3 P0，入口先处理其他候选'),
            e(160,168,2,'P2 在途','T160 输入结束，T168 首组返回'),
            e(24,32,0,'C3·0','读 64 点'),
            e(47,48,0,'001',f'P0 末组到达，{formula(selected[0])}={x}'),e(112,128,1,'C3·1','发 128 点'),
            e(128,136,1,'等首写','P1 已读完，尚需等到 T136 才出首组','hold'),e(136,152,1,'收 P1','每拍收一组 D 和 R，末组到齐再合并','hold'),e(128,152,2,'空24拍','尾段等待前段','bubble'),
            e(152,160,2,'C3·2','P1 已返回，发末段 64 点'),e(168,175,3,f'保留{x+y}',f'P2 返回中，未收齐八组，部分和 {x}+{y}={x+y} 不变'),e(175,176,3,x+y+z,f'第八组到达，{x}+{y}+{z}={x+y+z}','out'))
        tail['runs']=selected
        return [sums,tail,count]
    sums['events'] += [e(16,24,0,'等 H1','H0 正在返回，H1 尚未获准','hold'),
        e(56,64,0,'等 H2','H1 输出尚未完成','hold'),e(72,80,0,'等 V2','V1 输出尚未完成','hold'),
        e(88,96,0,'BT_H','TT 已发完，BT 开始占用入口'),e(96,103,2,'V2 返回','最后 8 组到达，末拍累加')]
    count['events'].append(e(192,200,3,'QT 在途','160+40=200 才开始返回'))
    transform=case('8×8 常量残差的直流分量','原图首段读 [0,8)、写 [16,24)。内部为教学假设，每点残差 2，只跟踪未归一化行列求和，量化步长 16。')
    for i in range(8):
        transform['events'] += [e(i,i+1,0,f'行{i}',f'地址 {8*i}…{8*i+7} 全为 2'),
            e(i+1,i+2,1,16,f'第 {i} 行 8×2=16'),e(i+2,i+3,2,f'列0·{i}',f'转置写入行和 16，已有 {i+1} 项')]
    transform['events'] += [e(10,16,3,128,'读 8 个行和，8×16=128，假设六拍到量化'),
        e(16,17,4,8,'128/16=8，反量化误差 0','out'),e(17,24,4,0,'常量块其余频率为零','out')]
    return [transform,sums,count]


def parallel(tracks):
    note='TT、BT、QT 各用独立时基并排比较，没有共享写口冲突。'
    read=case('TT 的六段地址',note+' 示例地址按发射顺序连续打包。')
    book=case('19、25、37 三个首写拍',note+' 三种模式的首项并列计算，按首写拍锁存。')
    hit=case('末项同时起写，结束却不同',note+' 以模式为位，TT、BT、QT 分别占低到高位。')
    for t in tracks:
        if not t['name'].startswith('TT'):
            continue
        (s,r,_),_,(a,b,_)=t['bars']
        read['events'] += [e(s,r,0,t['name'][:6],f'读 {8*(r-s)} 点'),e(s,r,1,f'{8*s}…{8*r-1}','每拍地址递增 8'),
            e(a,b,2,f'L{a-s}',f'{s}+{a-s}={a} 开写'),e(b-1,b,3,b,f'T{b} 完成','out')]
    read['events'].append(e(16,19,2,'填充','所有输入已读，T19 才有首写'))
    book['events'] += [e(1,19,2,'等 TT','首次输出延迟 19'),e(21,25,2,'等 BT','BT 首项要到 T25'),e(29,37,2,'等 QT','QT 首项要到 T37')]
    hit['events'] += [e(0,19,1,'000','首次命中位清零'),e(20,25,1,'001','仅 TT 首项命中'),e(26,37,1,'011','BT 与 TT 已命中')]
    read['events'].append(e(27,33,2,'空6拍','TT4 在 T27 写完，TT5 变宽，8+25=33 才能写','bubble'))
    book['events'] += [e(0,1,0,'2/4/8','三次试验首读均从 0 开始，d 分别为 2、4、8'),
        e(0,1,1,'19/25/37','3×d+13 分别得 19、25、37')]
    for i,t in enumerate(tracks[:3]):
        (s,r,_),_,(a,b,_)=t['bars']
        book['events'].append(e(a,a+1,2,t['name'][:2],f'首写命中 {a}，预约 [{a},{b})'))
        book['events'].append(e(a,b,3,a,f'{t["name"]} 首写 [{a},{b})','out'))
        hit['events'] += [e(a,a+1,0,t['name'][:2],f'首写 T{a}'),e(a,a+1,1,(1<<(i+1))-1,f'锁存第 {i+1} 个首写时刻')]
    hit['events'] += [e(37,41,2,'TT·BT·QT','三路末项同时开始'),e(41,45,2,'QT','T41 起仅余 QT，写完 [41,45) 的四组'),
        e(44,45,3,'41/41/45','最晚边界 37+8=45','out')]
    return [read,book,hit]


def build(data):
    result={}
    for n in (5,12,13,14,15,16,17,18):
        tracks=data[str(n)]['time']['tracks']
        if n==5:
            result[n]=tree(tracks)
        elif n==16:
            result[n]=parallel(tracks)
        else:
            fn=ports if n in (12,18) else shapes if n in (13,14) else candidates
            result[n]=fn(tracks,n)
    return result
