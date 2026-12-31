"""Route port-to-port signals around author-positioned functional regions."""
WIDTH, PITCH, STEP = 210, 310, 60


def segments(path):
    for (x,y),(u,v) in zip(path,path[1:]):
        assert (x==u)!=(y==v),path
        yield (x==u,x if x==u else y,*sorted((y,v) if x==u else (x,u)))


def score(path,used):
    result=18*len(path)
    for vert,z,lo,hi in segments(path):
        result+=hi-lo
        for axis,w,l,r in used:
            if axis==vert:
                if abs(z-w)<7 and min(hi,r)>=max(l,lo)-2:
                    result+=10000
            elif l<=z<=r and lo<=w<=hi:
                result+=46
    return result


def draw(plan,model):
    units=[]
    ports={}
    owner={}
    for name,col,row,ids in plan:
        x,y=56+PITCH*col,48+STEP*row
        h=40+STEP*len(ids)
        for old in units:
            assert x!=old['x'] or y>=old['y']+old['h'] or y+h<=old['y'],(old,name)
        for j,node in enumerate(ids):
            assert node not in ports
            ports[node]=(x,y+70+STEP*j)
            owner[node]=len(units)
        units.append(dict(name=name,x=x,y=y,h=h,ids=ids))
    assert set(ports)==set(range(len(model['nodes'])))
    width=max(g['x'] for g in units)+WIDTH+56
    height=max(g['y']+g['h'] for g in units)+48
    used=[]
    paths=[None]*len(model['edges'])

    def options(a,b):
        x,y=ports[a]
        u,v=ports[b]
        for dy in [0,-8,8,-16,16,-24,24]:
            if x==u:
                for side in [0,WIDTH]:
                    for gap in [10,18,26,34,42]:
                        spine=x+side+(gap if side else -gap)
                        yield [(x+side,y+dy),(spine,y+dy),(spine,v+dy),(x+side,v+dy)]
                continue
            sign=1 if u>x else -1
            start=x+(WIDTH if sign>0 else 0)
            end=u+(WIDTH if sign<0 else 0)
            if abs(x-u)==PITCH:
                if y==v:
                    yield [(start,y+dy),(end,v+dy)]
                else:
                    for gap in range(10,91,8):
                        spine=start+sign*gap
                        yield [(start,y+dy),(spine,y+dy),(spine,v+dy),(end,v+dy)]
            else:
                for mid in range(12,height-7,10):
                    if any(min(x,u)<g['x']<max(x,u) and g['y']-7<mid<g['y']+g['h']+7 for g in units):
                        continue
                    if min(abs(mid-y-dy),abs(mid-v-dy))<8:
                        continue
                    for gap in [18,26,34,42,50,58,66,74,82]:
                        p=start+sign*gap
                        q=end-sign*gap
                        yield [(start,y+dy),(p,y+dy),(p,mid),(q,mid),(q,v+dy),(end,v+dy)]

    def span(i):
        a,b,_=model['edges'][i]
        return abs(ports[a][0]-ports[b][0])
    for i in sorted(range(len(paths)),key=span,reverse=True):
        a,b,_=model['edges'][i]
        path=min(options(a,b),key=lambda p:score(p,used))
        if score(path,used)>=10000:
            def alternate():
                for candidate in options(a,b):
                    if len(candidate)<4:
                        continue
                    for delta in (-21,-14,-7,0,7,14,21):
                        q=candidate.copy()
                        for j in [-1,-2]:
                            q[j]=(q[j][0],ports[b][1]+delta)
                        if q[-2]!=q[-3]:
                            yield q
            path=min(alternate(),key=lambda p:score(p,used))
        assert score(path,used)<10000,(model['title'],a,b,path,paths)
        for vertical,z,lo,hi in segments(path):
            for g in units:
                x,y,h=g['x'],g['y'],g['h']
                across,along,w,length=(x,y,WIDTH,h) if vertical else (y,x,h,WIDTH)
                assert not (across<z<across+w and lo<along+length and hi>along),(g,path)
        paths[i]=path
        used.extend(segments(path))
    model['signals']=model.pop('nodes')
    model.update(nodes=units,wires=paths,size=[width,height])


def arbiter(model):
    """Separate selector pins at full row pitch. Feedback enters from below."""
    units=[
        ('候选完成位',30,34,[0,1,2,3]),
        ('候选选择',306,70,[12]),
        ('尾段发射条件',454,154,[4,5]),
        ('读口与变换核',766,154,[6,7]),
        ('返回标签',766,434,[11,10]),
        ('C3 代价回写',454,434,[9,8])]
    paths=[[(240,y),(306,y)] for y in (104,164,224,284)]
    paths.extend([
        [(664,224),(684,224),(684,284),(664,284)],
        [(664,298),(717,298),(717,224),(766,224)],
        [(976,224),(1001,224),(1001,284),(976,284)],
        [(871,306),(871,440)],
        [(976,504),(1001,504),(1001,564),(976,564)],
        [(766,564),(714,564),(714,504),(664,504)],
        [(454,504),(421,504),(421,564),(454,564)],
        [(871,588),(871,643),(135,643),(135,314)],
        [(664,564),(690,564),(690,524),(664,524)],
        [(390,284),(454,284)]])
    model['signals']=model.pop('nodes')
    model.update(nodes=[dict(name=name,x=x,y=y,h=40+60*len(ids),ids=ids)
                        for name,x,y,ids in units],wires=paths,size=[1030,672],selector=True)
