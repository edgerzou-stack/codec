"""Route independent chapter schematics on a 10-pixel Manhattan grid."""
from heapq import heappush, heappop
from math import ceil, floor

DIRECTIONS = [(1,0),(0,1),(-1,0),(0,-1)]


def pins(cell):
    x,y,w,h=cell[:4]
    for d,(dx,dy) in enumerate(DIRECTIONS):
        for offset in [0,20,-20,40,-40,60,-60]:
            if abs(offset)>(h if dx else w)/2-16:
                continue
            px=x+w if dx>0 else x if dx<0 else round((x+w/2)/10)*10+offset
            py=y+h if dy>0 else y if dy<0 else round((y+h/2)/10)*10+offset
            i=ceil((px+14)/10) if dx>0 else floor((px-14)/10) if dx<0 else px//10
            j=ceil((py+14)/10) if dy>0 else floor((py-14)/10) if dy<0 else py//10
            yield (i,j,d),(px,py),abs(offset)//5


def draw(layout,model):
    heading,rule,cells=layout
    assert len(cells)==len(model['nodes'])
    bottom=max(y+h for x,y,w,h,*_ in cells)+60
    blocked=set()
    for k,(x,y,w,h,kind,name) in enumerate(cells):
        assert 40<=x and x+w<=1040 and y>=110 and w>=140 and h>=95,(heading,k)
        for a,b,c,d,*_ in cells[:k]:
            assert x+w+35<=a or a+c+35<=x or y+h+35<=b or b+d+35<=y,(heading,k,name,a,b)
        for i in range(ceil((x-10)/10),floor((x+w+10)/10)+1):
            for j in range(ceil((y-10)/10),floor((y+h+10)/10)+1):
                blocked.add((i,j))
    occupied={}
    used=set()
    wires=[None]*len(model['edges'])

    def route(a,b):
        tx,ty,tw,th=cells[b][:4]
        def heuristic(i,j):
            return max(0,tx-24-i*10,i*10-tx-tw-24)+max(0,ty-24-j*10,j*10-ty-th-24)
        ends={(i,j,(d+2)%4):(p,cost) for (i,j,d),p,cost in pins(cells[b])
              if p not in used and (i,j) not in occupied}
        q=[]
        dist={}
        prev={}
        for state,p,cost in pins(cells[a]):
            i,j,d=state
            if p in used or (i,j) in occupied or (i,j) in blocked:continue
            dist[state]=cost
            prev[state]=p
            heappush(q,(cost+heuristic(i,j),cost,state))
        best=10**9
        found=None
        while q:
            forecast,cost,s=heappop(q)
            if forecast>=best:break
            if cost>dist[s]:continue
            i,j,d=s
            for turn in [0,1,-1]:
                nd=(d+turn)%4
                if turn and (i,j) in occupied:continue
                penalty=32 if turn else 0
                if (i,j,nd) in ends:
                    p,c=ends[i,j,nd]
                    if cost+c+penalty<best:
                        best=cost+c+penalty
                        found=s,p
                dx,dy=DIRECTIONS[nd]
                u,v=i+dx,j+dy
                if not (1<=u<=107 and 9<=v<bottom//10) or (u,v) in blocked:continue
                axis=occupied.get((u,v))
                if axis is not None:
                    if axis==2 or axis==nd%2:continue
                    penalty+=110
                nxt=u,v,nd
                delta=cost+10+penalty
                if delta>=dist.get(nxt,10**9):continue
                dist[nxt]=delta
                prev[nxt]=s
                heappush(q,(delta+heuristic(u,v),delta,nxt))
        assert found,(heading,a,b)
        s,p=found
        raw=[p]
        while len(s)==3:
            raw.append((s[0]*10,s[1]*10))
            s=prev[s]
        raw.append(s)
        raw.reverse()
        used.update([s,p])
        path=[s]
        for (x,y),(u,v),(z,r) in zip(raw,raw[1:],raw[2:]):
            pos=u//10,v//10
            turn=x!=z and y!=r
            occupied[pos]=2 if turn or pos in occupied else int(x==u)
            if turn:path.append((u,v))
        path.append(p)
        for endpoint in [raw[1],raw[-2]]:
            occupied[endpoint[0]//10,endpoint[1]//10]=2
        return path

    def distance(i):
        a,b,_=model['edges'][i]
        return sum(abs(cells[a][k]-cells[b][k]) for k in (0,1))
    for i in sorted(range(len(wires)),key=distance):
        a,b,_=model['edges'][i]
        wires[i]=route(a,b)
    model['signals']=model.pop('nodes')
    model.update(nodes=[dict(x=x,y=y,w=w,h=h,op=kind,name=name,ids=[i])
                        for i,(x,y,w,h,kind,name) in enumerate(cells)],
                 heading=heading,rule=rule,wires=wires,size=[1080,bottom])
