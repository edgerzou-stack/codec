"""Integer teaching codec. No VVC bitstream or measured internal stage timing."""
from collections import defaultdict

MODES={'C0':('直流','0'),'C1':('上邻垂直复制','10'),'C2':('左邻水平复制','110'),
       'C3':('双向均值','111'),'H':('上邻垂直复制','0'),'V':('左邻水平复制','1')}
SCENE=['竖直明暗边界','水平明暗边界']
Q=16
WEIGHT=2


def pixel(x,y,v):
    # A step edge, gentle lighting ramp and deterministic texture, including halo.
    return 52+2*x+y+int((x if not v else y)>=7)*68+(3*x+5*y)%7


def rounded(x,n):
    return (1 if x>=0 else -1)*((abs(x)+n//2)//n)


def horizontal(a):
    out=[]
    for x,y,z,w in (a[:4],a[4:]):
        out.extend([x+y+z+w,x-y+z-w,x+y-z-w,x-y-z+w])
    return out


def vertical(a):
    return [a[i]+s*a[i+4] for s in (1,-1) for i in range(4)]


def code(q):
    # Signed Exp-Golomb, with 0,+1,-1,+2,-2,... mapped to 0,1,2,3,4,...
    bits=bin(2*abs(q)-(q>0)+1)[2:]
    return '0'*(len(bits)-1)+bits


def group(x,y,v,mode,dc):
    points=[(x+i,y+j) for j in range(2) for i in range(4)]
    src=[pixel(i,j,v) for i,j in points]
    top=[pixel(i,-1,v) for i,j in points]
    left=[pixel(-1,j,v) for i,j in points]
    pred=[dc if mode=='C0' else u if mode in ('C1','H') else l if mode in ('C2','V')
          else (u+l+1)//2 for u,l in zip(top,left)]
    err=[s-p for s,p in zip(src,pred)]
    row=horizontal(err)
    coeff=vertical(row)
    q=[rounded(c,Q) for c in coeff]
    iq=[c*Q for c in q]
    inv=vertical(iq)
    restored=[rounded(x,8) for x in horizontal(inv)]
    recon=[max(0,min(255,p+e)) for p,e in zip(pred,restored)]
    sq=[(s-r)**2 for s,r in zip(src,recon)]
    bits=[code(c) for c in q]
    return dict(x=x,y=y,src=src,top=top,left=left,pred=pred,err=err,row=row,coeff=coeff,
                q=q,iq=iq,inv=inv,restored=restored,recon=recon,sq=sq,bits=bits,
                d=sum(sq),r=sum(map(len,bits)))


def segment(tag,start,a,b,v=0):
    name=tag.replace('TT_','').replace('·','·P').replace('_','·')
    mode,part=name.split('·')
    p=int(part[-1])
    dc=rounded(sum(pixel(i,-1,v)+pixel(-1,i,v) for i in range(16)),32)
    lo,hi=[(0,4),(4,12),(12,16)][p]
    groups=[group(x,y,v,mode,dc) for y in range(0,16,2) for x in range(0,16,4)
            if lo<=(x if mode=='V' else y)<hi]
    assert len(groups)==b-a and a==start+len(groups)+8
    prefix=MODES[mode][1] if p==0 else ''
    d=sum(g['d'] for g in groups)
    r=len(prefix)+sum(g['r'] for g in groups)
    return dict(name=name,mode=mode,issue=start,first=a,groups=groups,dc=dc,
                prefix=prefix,d=d,r=r,j=d+WEIGHT*r,v=v)


def formula(run):
    return f"D={run['d']}，R={run['r']}，J={run['d']}+{WEIGHT}×{run['r']}"


def summary(runs):
    stats=defaultdict(lambda:[0,0])
    for r in runs:
        pair=stats[r['mode']]
        pair[0]+=r['d']
        pair[1]+=r['r']
    text='；'.join(f'{k} 的 J={d}+{WEIGHT}×{b}={d+WEIGHT*b}' for k,(d,b) in stats.items())
    if len(stats)>1:
        winner=min(stats,key=lambda k:stats[k][0]+WEIGHT*stats[k][1])
        text+=f'。选 {winner}（{MODES[winner][0]}）'
    return text+'。'


def cost_trace(runs,tail=False):
    v=runs[0]['v']
    modes=dict.fromkeys(r['mode'] for r in runs)
    given=f'{SCENE[v]}，16×16。坐标从 0 起，像素为 52+2x+y+((3x+5y) mod 7)，'+('y' if v else 'x')+'≥7 再加 68。上、左参考沿用同一式，分别取 y=−1、x=−1。'
    given+='模式与前缀为 '+'，'.join(f'{m} {MODES[m][0]} ({MODES[m][1]})' for m in modes)+'。'
    rule='每组 4×2 点做行列 Hadamard，步长 16，除法就近取整，半值远离零。逆变换除 8，重建限幅到 0～255。D 为平方误差和，R 为有符号 Exp-Golomb 等级码长加一次模式前缀，J=D+2R。'
    class Steps(dict):
        # Inputs, pipeline operations and returns can coincide at one edge.
        def __setitem__(self,t,value):
            if t in self:
                title,text=self[t]
                value=(title+' / '+value[0],text+value[1])
            super().__setitem__(t,value)
    steps=Steps()
    if tail:
        steps[0]=('准备源块','前三路先读，C3 要等 3×8=24 拍。段内维护 D 和 R，只有末组返回才提交这一段。')
    totals=defaultdict(int)
    for r in runs:
        name,key,a=r['name'],r['mode'],r['first']
        g=r['groups'][0]
        steps[r['issue']]=('读 '+name,f"首组左上 ({g['x']},{g['y']})，原值 {g['src']}。{len(r['groups'])} 组，预计 T{a} 首回。")
        steps[a-8]=(name+' 预测',f"{MODES[key][0]} → {g['pred']}。")
        steps[a-7]=('作差',f"原像素逐点减预测，残差 {g['err']}。")
        steps[a-6]=('行蝶形',f"每行做四点和差，结果 {g['row']}。")
        steps[a-5]=('列蝶形',f"上下两行相加、相减，系数 {g['coeff']}。")
        steps[a-4]=('量化',f"各项除 16 再取整，等级 {g['q']}。")
        steps[a-3]=('逆量化与逆列',f"等级乘 16 得 {g['iq']}，逆列得 {g['inv']}。")
        steps[a-2]=('重建',f"逆行后除 8 得 {g['restored']}，加预测并限幅得 {g['recon']}。")
        steps[a-1]=('计失真与码长',f"首组平方误差 {g['sq']}，D={g['d']}。八个等级占 {g['r']} bit。")
        steps[a]=(name+' 首回',f"首组写入段内累加器。模式前缀另计 {len(r['prefix'])} bit，D+2R={g['d']+2*(g['r']+len(r['prefix']))}。")
        end=a+len(r['groups'])-1
        old=totals[key]
        totals[key]+=r['j']
        steps[end]=(name+' 提交',f"{formula(r)}={r['j']}。{key} 从 {old} 加到 {totals[key]}。")
    if tail:
        steps[128]=('等前段','P1 读完还需 8 拍首写和 16 拍返回，P2 要等 24 拍。')
    return given,rule,[(t,title,detail+(summary(runs) if t==end else '')) for t,(title,detail) in sorted(steps.items())]
