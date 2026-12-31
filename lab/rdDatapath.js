'use strict';
// Only the four-way TT example. Each entry describes the group at a different
// pipeline boundary. Reconstruct state from the chosen trace, even on rewind.
function rdDatapath(runs,groups,lane,input,model={}){
  const price=model.price??((d,r)=>d+2*r);
  const colors=['#086b68','#295cb0','#a64a12','#77429e'];
  const dim='#637989',ink='#17344a',back='#edf2f5';
  const tag=x=>x?x.r.name+' #'+(x.i+1):'空拍';
  const color=x=>x?colors[+x.r.mode[1]]:dim;
  const sum=a=>a.reduce((p,v)=>p+v,0);
  const last=r=>r.first+r.groups.length-1;
  function state(t){
    const pipe=Array.from({length:9},(_,s)=>lane.get(t-s));
    const out=pipe[8],read=input.get(t);
    const pending=groups.filter(x=>x.r.issue+x.i<=t&&x.t0>t);
    const bank=colors.map((_,i)=>{
      const done=runs.filter(r=>r.mode==='C'+i&&last(r)<=t);
      return {j:price(sum(done.map(r=>r.d)),sum(done.map(r=>r.r))),mask:done.map(r=>r.name.at(-1)).join('')};
    });
    const winner=bank.every(b=>b.mask==='012')?bank.findIndex(b=>b.j===Math.min(...bank.map(v=>v.j))):-1;
    const old=out?out.r.groups.slice(0,out.i):[];
    const d=sum(old.map(g=>g.d)),r=sum(old.map(g=>g.r))+(out?.i?out.r.prefix.length:0);
    const header=out&&out.i===0?out.r.prefix.length:0;
    const D=d+(out?.g.d??0),R=r+(out?.g.r??0)+header;
    return {pipe,read,pending,bank,winner,d,r,D,R,header,commit:out&&t===last(out.r)};
  }
  const text=(x,y,v,c=ink,size=16,w=600)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+c+'" font-size="'+size+'" font-weight="'+w+'">'+v+'</text>';
  const rect=(x,y,w,h,fill=back,c='none',r=5)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'" stroke="'+c+'"/>';
  const path=(d,c,width=2)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+width+'" stroke-linejoin="round"/>';
  const arrow=(x,y,u,c)=>path('M'+x+' '+y+'H'+(u-5),c)+'<path d="M'+u+' '+y+'l-7 -4v8Z" fill="'+c+'"/>';
  const block=(x,y,w,v,c)=>rect(x,y-17,w,34,'#fff',c)+text(x+w/2,y+6,v,c);
  const reg=(x,y,w,name,val,c)=>rect(x,y-22,w,44,'#f1f6fb',c,2)+path('M'+(x+4)+' '+(y+22)+'l5 -6 5 6',c)+
    text(x+w/2+2,y-5,name,ink,13)+text(x+w/2+2,y+15,val??'—',c,17,750);
  const op=(x,y,v,c)=>'<circle cx="'+x+'" cy="'+y+'" r="17" fill="#fff" stroke="'+c+'" stroke-width="2"/>'+text(x,y+6,v,c,19);
  let tracked;
  function badge(x,y,item){
    const watch=item&&item===tracked;
    return rect(x,y-14,98,28,watch?'#ffedbf':item?color(item):back,watch?'#ce8014':'none')+
      text(x+49,y+5,tag(item),watch?'#704409':item?'white':'#536878',15);
  }
  const panel=(name,body,foot)=>'<section><h4>'+name+'</h4><svg viewBox="0 0 400 208" role="img" aria-label="'+name+'"><title>'+name+'</title>'+body+'</svg><footer>'+foot+'</footer></section>';
  function source(read,pending,x){
    const g=x?.g,c=color(x),w=color(read);
    const mode=Number(x?.r.mode[1]);
    const cols=[x?.r.dc,g?.top[0],g?.left[0],g?Math.floor((g.top[0]+g.left[0]+1)/2):null];
    const addr=read?read.g.x+16*read.g.y:null;
    let a=badge(6,22,read)+text(55,57,addr==null?'停止写入':'地址 '+addr,w,15)+arrow(104,22,141,w);
    a+=rect(141,4,125,61,'#eef6f6','#6c989c')+text(203,23,'组缓存 · '+pending.length,ink,15);
    for(let i=0;i<16;i++)a+=rect(149+i%8*14,31+Math.floor(i/8)*15,11,12,pending[i]?color(pending[i]):'#cfdddf','none',1);
    a+=arrow(266,22,299,c)+reg(299,26,93,'原值 X ×8',g?.src[0],c)+text(345,66,'→ S1 / S7',ink,14);
    a+=path('M8 78H392','#d5e0e6',1);
    const names=['直流','上邻','左邻','均值'];
    for(let j=0;j<4;j++){
      const y=98+j*30,k=mode===j?c:dim;
      a+=text(51,y+5,'C'+j+' '+names[j],mode===j?c:ink,15)+text(118,y+5,cols[j]??'—',ink);
      a+=arrow(147,y,190,k);
    }
    a+='<path d="M190 84L235 111V175L190 202Z" fill="#e8f4f2" stroke="'+c+'" stroke-width="2"/>'+
      text(211,149,x?.r.mode??'—',c)+arrow(235,143,299,c)+reg(299,143,93,'预测 P ×8',g?.pred[0],c)+
      text(345,187,'→ S1 / S6',ink,14)+badge(275,99,x);
    return panel('01　双口组缓存与预测选择 · S0',a,read?'写入八点　'+read.g.src.join(' '):'本拍无写入，缓存仍可向预测级供数');
  }
  function transform(p){
    const [a,b,d,q]=p.slice(1,5),c=color(a);
    let v=badge(6,27,a)+text(150,18,'X '+(a?.g.src[0]??'—'),c)+text(150,51,'P '+(a?.g.pred[0]??'—'),c);
    v+=path('M182 13H202V21M182 46H202V37',c)+op(218,29,'−',c)+arrow(235,29,292,c)+reg(292,29,100,'S1 残差 ×8',a?.g.err[0],c);
    for(const [j,x] of [b,d].entries()){
      const k=color(x),y=80+50*j,g=x?.g;
      const terms=g?(j?[g.row[0],g.row[4]]:[sum(g.err.slice(0,2)),sum(g.err.slice(2,4))]):[];
      v+=badge(6,y,x)+text(146,y-5,terms[0]??'—',k,15)+text(146,y+15,terms[1]??'—',k,15);
      v+=path('M173 '+(y-10)+'h18l35 20h18M173 '+(y+10)+'h18l35 -20h18',k);
      v+=text(256,y-5,'+',k)+text(256,y+14,'−',k)+arrow(268,y+10,292,k)+reg(292,y,100,j?'S3 列蝶形':'S2 行蝶形',j?g?.coeff[0]:g?.row[0],k)+arrow(268,y-10,292,k);
    }
    v+=badge(6,181,q)+text(142,186,q?.g.coeff[0]??'—',color(q))+arrow(170,181,192,color(q))+
      block(192,181,77,'÷16 取整',color(q))+arrow(269,181,292,color(q))+reg(292,181,100,'S4 等级 Q',q?.g.q[0],color(q));
    return panel('02　残差与二维蝶形 · S1–S4',v,'行首系数取两对和之和，列首系数取上下行之和');
  }
  function inverse(p){
    const [a,b,h]=p.slice(5,8),c=color(a),k=color(b),l=color(h);
    let v=badge(6,27,a)+text(135,32,a?.g.q[0]??'—',c)+arrow(160,27,181,c)+block(181,27,88,'×16 逆列',c)+
      arrow(269,27,292,c)+reg(292,27,100,'S5 逆列',a?.g.inv[0],c);
    v+=badge(6,84,b)+block(115,84,92,'逆行 ÷8',k)+arrow(207,84,229,k)+op(246,84,'+',k)+
      text(247,57,'P '+(b?.g.pred[0]??'—'),k,14)+path('M246 60v7',k)+arrow(263,84,292,k)+reg(292,84,100,'S6 限幅',b?.g.recon[0],k);
    v+=path('M8 113H392','#d5e0e6',1)+badge(6,155,h)+text(55,190,'S7 并行',ink,15);
    v+=text(150,143,h?h.g.src[0]+'−'+h.g.recon[0]:'X−重建',l,15)+arrow(186,138,203,l)+op(220,138,'x²',l)+arrow(237,138,257,l)+
      block(257,138,54,'Σ8',l)+arrow(311,138,330,l)+block(330,138,64,h?'D '+h.g.d:'D —',l);
    v+=text(149,189,h?'Q '+h.g.q[0]:'等级',l)+arrow(182,184,199,l)+block(199,184,112,'码长 ×8 求和',l)+
      arrow(311,184,330,l)+block(330,184,64,h?'R '+h.g.r:'R —',l);
    return panel('03　重建与失真、码率双路 · S5–S7',v,h?'八个等级的码长　'+h.g.bits.map(s=>s.length).join(' + ')+' bit':'X、P、Q 随组号延迟对齐，模式前缀在 S8 计入');
  }
  function feedback(s){
    const {pipe,d,r,D,R,header,bank,winner,commit}=s;
    const x=pipe[8],c=color(x),j=price(D,R);
    let v=badge(6,21,x)+text(197,26,x?(commit?'段末写候选表':'段内暂存'):'无有效返回',c,16)+
      text(331,26,x?'J段 '+j:'J段 —',ink,16);
    for(const [i,name] of ['D','R'].entries()){
      const y=76+73*i,old=i?r:d,next=i?R:D;
      const add=x?i?x.g.r+header:x.g.d:null;
      v+=text(39,y+5,name+' '+(add??'—'),c)+arrow(75,y,95,c)+op(112,y,'+',c)+
        arrow(129,y,153,c)+reg(153,y,80,'Σ'+name,x?next:null,c);
      v+=path('M233 '+y+'h12v-30H112v13',c)+text(63,y-23,x?'旧 '+old:'旧 —',c,14);
      v+=path('M108 '+(y-23)+'l4 6 4 -6',c);
    }
    v+=text(120,196,header?'首组 R 含模式 '+header+' bit':x?'本段累计 '+D+' + '+(model.lambda??2)+'×'+R:'无写使能，候选表保持',ink,15);
    for(let i=0;i<4;i++){
      const y=44+i*39,write=commit&&x.r.mode==='C'+i;
      v+=rect(262,y,132,35,write?colors[i]:back,'none',4)+text(284,y+23,'C'+i,write?'white':colors[i],15);
      for(let j=0;j<3;j++)v+=rect(306+9*j,y+10,6,15,bank[i].mask.includes(String(j))?(write?'white':colors[i]):'#c6d2d8','none',1);
      v+=text(362,y+23,bank[i].mask?bank[i].j:'—',write?'white':ink,bank[i].j%1?13:16);
      if(write)v+=arrow(247,y+17,262,c);
    }
    return panel('04　段内反馈与候选 J 表 · S8',v,winner>=0?'三段齐全　C'+winner+' 最小，J = '+bank[winner].j:
      commit?x.r.mode+' 写入　'+Number((bank[+x.r.mode[1]].j-j).toFixed(2))+' + '+j+' = '+bank[+x.r.mode[1]].j:'每行三格依次标记 P0、P1、P2，段末才更新 J');
  }
  function chain(pipe,selected){
    const names=['预测','残差','行变换','列变换','量化','逆列','重建','D / R','写回'];
    return '<div class="rdChain" aria-label="流水寄存器，点击跟踪一组">'+pipe.map((x,i)=>
      '<button data-stage="'+i+'" style="--lane:'+color(x)+'" '+(!x?'disabled':x===selected?'aria-pressed="true"':'aria-pressed="false"')+'>'+
      '<b>S'+i+' '+names[i]+'</b><span>'+tag(x)+'</span></button>').join('')+'</div>';
  }
  function follow(s,selected,t){
    const stage=s.pipe.indexOf(selected);
    if(!selected||stage<0){
      const next=s.pending[0];
      return next?'缓存队首 '+tag(next)+'，T'+next.t0+' 取出。还需 '+(next.t0-t)+' 拍。':'变换核没有选中组。';
    }
    const {g,r}=selected;
    const explain=[
      ['直流均值 '+r.dc,'复制上邻 '+g.top[0],'复制左邻 '+g.left[0],
        '('+g.top[0]+' + '+g.left[0]+' + 1) >> 1 = '+g.pred[0]][+r.mode[1]],
      g.src[0]+' − '+g.pred[0]+' = '+g.err[0],
      '('+g.err.slice(0,2).join(' + ')+') + ('+g.err.slice(2,4).join(' + ')+') = '+g.row[0],
      g.row[0]+' + '+g.row[4]+' = '+g.coeff[0],
      g.coeff[0]+' ÷ 16 取整得 '+g.q[0],
      '('+g.q[0]+' + '+g.q[4]+') × 16 = '+g.inv[0],
      '逆行归一得到 '+g.restored[0]+'，加预测 '+g.pred[0]+'，限幅得 '+g.recon[0],
      '('+g.src[0]+' − '+g.recon[0]+')² = '+g.sq[0]+'，八点合计 D = '+g.d+'，R = '+g.r+' bit',
      '本组 J = '+g.d+' + '+(model.lambda??2)+' × ('+g.r+' + '+s.header+') = '+price(g.d,g.r+s.header)
    ];
    return '<b>'+tag(selected)+'　S'+stage+'</b>　'+explain[stage];
  }
  function paint(t,selected){
    const s=state(t),{pipe,read,pending}=s;
    tracked=selected;
    const gap=t>=128&&t<152?'等 C3·P1 写完，T152 发 P2（教学假设）':
      t>=80&&t<88?'入口冻结到 T88，互锁原因未知':read?'读 '+tag(read):'入口无新组';
    const mode=runs[0].v?'水平':'竖直';
    return '<div class="rdCircuit" data-cycle="'+t+'"><div class="rdLegend"><b>'+mode+'边界　T'+t+'</b>'+
      colors.map((c,i)=>'<span style="color:'+c+'">● C'+i+'</span>').join('')+'<strong>'+gap+'</strong></div>'+
      chain(pipe,selected)+'<div class="rdProbe">'+follow(s,selected,t)+'</div><div class="rdCells">'+source(read,pending,pipe[0])+transform(pipe)+inverse(pipe)+feedback(s)+'</div></div>';
  }
  return {state,paint};
}
if(typeof module!=='undefined')module.exports=rdDatapath;
