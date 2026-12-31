"""Orthogonal wiring for four columns of hardware. Coordinates are SVG units."""



def center(i):
    return 130+260*(i%4),92+184*(i//4)


def segments(points):
    for (x,y),(u,v) in zip(points,points[1:]):
        assert (x==u) != (y==v)
        yield (x==u,x if x==u else y,*sorted((y,v) if x==u else (x,u)))


def options(a,b):
    x,y=center(a)
    u,v=center(b)
    dx=1 if u>x else -1
    dy=1 if v>y else -1
    for d in [0,15,-15,30,-30]:
        if abs(x-u)==260 and y==v:
            yield [(x+98*dx,y+d),(u-98*dx,v+d)]
        if abs(y-v)==184 and x==u:
            yield [(x+d,y+54*dy),(u+d,v-54*dy)]
        if x!=u and y!=v:
            for gap in [0,10,-10,18,-18]:
                h=x+130*dx+gap
                k=v-92*dy+gap
                yield [(x+98*dx,y+d),(h,y+d),(h,k),(u+d,k),(u+d,v-54*dy)]
                h=u-130*dx+gap
                k=y+92*dy+gap
                yield [(x+d,y+54*dy),(x+d,k),(h,k),(h,v+d),(u-98*dx,v+d)]
        for sign in [-1,1]:
            for gap in [0,10,-10,18,-18]:
                if x!=u and (y==v or v-y==184*sign):
                    k=y+sign*89+gap
                    if 7<k<545 and abs(v-k)>65:
                        yield [(x+d,y+54*sign),(x+d,k),(u+d,k),(u+d,v+(54 if k>v else -54))]
                if y!=v and (x==u or u-x==260*sign):
                    h=x+sign*127+gap
                    if 7<h<1033 and abs(u-h)>109:
                        yield [(x+98*sign,y+d),(h,y+d),(h,v+d),(u+(98 if h>u else -98),v+d)]


def cost(points,used):
    total=20*len(points)
    for vertical,z,lo,hi in segments(points):
        total+=hi-lo
        for axis,w,l,r in used:
            if axis==vertical:
                if abs(z-w)<7 and min(r,hi)>=max(lo,l)-3:
                    total+=100000
            elif l<=z<=r and lo<=w<=hi:
                total+=75
    return total


def route(edges):
    used=[]
    result=[None]*len(edges)
    def span(i):
        a,b,_=edges[i]
        return abs(a%4-b%4)+abs(a//4-b//4)
    for index in sorted(range(len(edges)),key=span,reverse=True):
        a,b,label=edges[index]
        assert 0<=a<12 and 0<=b<12 and a!=b and label
        choices=list(options(a,b))+[list(reversed(path)) for path in options(b,a)]
        points=min(choices,key=lambda p:cost(p,used))
        if cost(points,used)>=100000:
            # Let the source and sink use independent pin offsets.
            expanded=[]
            for p in choices:
                if len(p)!=5:
                    continue
                for d in [-30,-15,0,15,30]:
                    x,y=center(b)
                    u,v=p[-1]
                    if u==p[-2][0]:
                        expanded.append(p[:3]+[(x+d,p[-2][1]),(x+d,v)])
                    else:
                        expanded.append(p[:3]+[(p[-2][0],y+d),(u,y+d)])
            for p in choices:
                if len(p)!=5:
                    continue
                for delta in [-36,-27,-18,-9,9,18,27,36]:
                    q=p.copy()
                    for i in (1,2):
                        x,y=q[i]
                        q[i]=(x+delta,y) if p[1][0]==p[2][0] else (x,y+delta)
                    if (abs(q[1][0]-center(a)[0])<=151 and abs(q[1][1]-center(a)[1])<=114
                            and (abs(q[1][0]-center(a)[0])>=110 or abs(q[1][1]-center(a)[1])>=68)):
                        expanded.append(q)
            points=min(choices+expanded,key=lambda p:cost(p,used))
        assert cost(points,used)<100000,(a,b,label)
        for vertical,z,lo,hi in segments(points):
            for i in range(12):
                x,y=center(i)
                across,along,w,h=(x,y,98,54) if vertical else (y,x,54,98)
                assert abs(across-z)>=w or hi<=along-h or lo>=along+h,(points,i)
        used.extend(segments(points))
        result[index]=points
    return result


def attach_hardware(book):
    from . import datapath,frontarch,timingarch
    pages={**datapath.build(),**frontarch.build(),**timingarch.build()}
    assert set(pages)==set(range(1,23))
    for number,m in pages.items():
        assert len(m['nodes'])==12 and m['note'] and m['title']
        assert all(k in ('reg','alu','mem','mux','ctl') and name and role for k,name,role in m['nodes'])
        assert {i for a,b,_ in m['edges'] for i in (a,b)}==set(range(12)),number
        for values,active,why in m['frames']:
            assert why and values and all(0<=int(i)<12 for i in values)
            assert all(0<=k<len(m['edges']) for k in active)
            assert all(a in values and b in values for a,b,_ in (m['edges'][k] for k in active))
        assert any(str(v).startswith(('!','~')) for values,_,_ in m['frames'] for v in values.values())
        m['question']=QUESTIONS[number-1]
        m['wires']=route(m['edges'])
        book[str(number)]['hardware']=m


QUESTIONS = [
    '运动差分是 +1。两个阈值判断和一个符号位，会把初始宽度 510 改成多少？',
    '平坦边界左侧是 96，右侧是 108。修正量最多为 3，两个像素各往哪边改？',
    '原像素是 110。候选 1 比候选 0 多花 22 bit，预测更准能否抵消这笔开销？',
    '八个参考点都是 100。插到半像素位置后，与原像素 110 还差多少？',
    '四个 CU8 的代价为 18、21、17、20。它们都算完了，为什么第 5 个还不能读？',
    '亮度样本 104、色度样本 99。亮度选出方向 26 后，色度直接复用它划算吗？',
    '视频以每秒 25 帧发送，目标每秒 200 万 bit。队列里已经压了 260 万 bit，这一帧该分多少？',
    '搜索终点固定不动。换两个预测向量，谁要编码的运动差分更小？',
    '五个槽装着 1、2、3、4、5。记录 3 再次出现，接着又来一项，谁会被挤出去？',
    '剩余预算 10 拍，增强一次要 8 拍。两个候选如何在预算内完成决选？',
    '左邻是 10，上邻是 26。当前块试模式 10 和 15，分别要编码哪些标志？',
    '窄块最后一组在 T236 写完。中块已经开始读，为什么写口仍要空 24 拍？',
    '第 5 项要经过 37 拍才能写。上笔到 T109 才让出端口，T66 能发吗？',
    '两个队列处理相同面积。到第 10 项时，哪一队会多等 24 拍？',
    'H0 的 64 个残差都是 2。读 V0 的同时，H0 的直流量化值如何得到？',
    '从同一个 T0 开始，三分、二分和整块的最后一项都在 T37 开写，谁先结束？',
    '候选 C3 的首段代价为 14，中段为 21。什么时候能发尾段，部分和应保存多久？',
    '整块还在写回，横向三分的尾段已经就绪。它为什么还要等二分任务？',
    '系数 15 除以步长 26 后最接近 1。把码率也算上，保留 1 还是清零？',
    '4×4 残差块的四行依次填满 1、2、3、4。如何从行和得到纵向前两个系数？',
    '当前区间宽 510，码值 300。先判断父块是否划分，再用更新后的码值判断左上子块。',
    '两个重建像素都是 140，误差分别为 4 和 5。同拍命中带 17，怎样避免漏加一笔？'
]
