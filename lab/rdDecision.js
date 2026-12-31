'use strict';
// Prices in hundredths avoid drift when summing groups and segments.
function rdModel(source,initial=2){
  const runs=source.runs.map(r=>({...r}));
  const model={...source,runs,events:source.events.map(e=>e.slice()),steps:source.steps.map(s=>s.slice())};
  const names=['直流','上邻垂直复制','左邻水平复制','双向均值'];
  const totals=names.map((name,i)=>({name,mode:'C'+i,d:0,r:0,j:0}));
  model.totals=totals;
  model.price=(d,r)=>(100*d+Math.round(model.lambda*100)*r)/100;
  model.reprice=lambda=>{
    model.lambda=lambda;
    model.rule=source.rule.replace('J=D+2R','J=D+'+lambda+'R');
    for(const v of totals)v.d=v.r=v.j=0;
    for(const run of runs){
      const v=totals[+run.mode[1]],prev=v.j;
      run.j=model.price(run.d,run.r);
      v.d+=run.d;v.r+=run.r;v.j=model.price(v.d,v.r);
      const end=run.first+run.groups.length-1;
      const formula='D='+run.d+'，R='+run.r+'，J='+run.d+'+'+lambda+'×'+run.r+'='+run.j;
      const e=model.events.find(e=>e[0]===end&&e[2]===3);
      e[3]=String(v.j);
      e[4]=formula+'，TT_'+v.mode+' 累加 '+prev+'+'+run.j+'='+v.j;
      const g=run.groups[0],first=model.steps.findIndex(s=>s[0]===run.first);
      model.steps[first][2]=source.steps[first][2].replace(/D\+2R=\d+/, 'D+'+lambda+'R='+model.price(g.d,g.r+run.prefix.length));
      const idx=model.steps.findIndex(s=>s[0]===end);
      const rest=end===175?'':source.steps[idx][2].split('。').slice(2).join('。');
      model.steps[idx][2]=formula+'。'+v.mode+' 从 '+prev+' 加到 '+v.j+'。'+rest;
    }
    const best=totals.reduce((a,b)=>a.j<=b.j?a:b);
    const summary=totals.map(v=>v.mode+' 的 J='+v.d+'+'+lambda+'×'+v.r+'='+v.j).join('；')+'。选 '+best.mode+'（'+best.name+'）。';
    model.solution='候选按各自的分段标签写回，比较四个完整的 J。'+summary;
    model.steps.at(-1)[2]+=summary;
    const final=model.events.find(e=>e[2]===4);
    final[3]='TT_'+best.mode;
    final[4]='比较 ['+totals.map(v=>v.j).join(', ')+']，取最小值';
  };
  model.reprice(initial);
  return model;
}

function rdDecision(model,t,selected){
  const {totals,lambda,runs}=model;
  const colors=['#086b68','#295cb0','#a64a12','#77429e'];
  const [best,second]=totals.slice().sort((a,b)=>a.j-b.j);
  const minR=totals.reduce((a,b)=>a.r<b.r?a:b),minD=totals.reduce((a,b)=>a.d<b.d?a:b);
  const delta=minR.d-minD.d,save=minD.r-minR.r;
  const left=minR.r-20,right=Math.max(...totals.map(v=>v.r))+25;
  const low=minD.d-12,high=Math.max(...totals.map(v=>v.d))+15;
  const X=r=>48+320*(r-left)/(right-left),Y=d=>205-178*(d-low)/(high-low);
  const line=(x,y,u,v,c,w=1)=>'<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+c+'" stroke-width="'+w+'"/>';
  const label=(x,y,v,c='#446373',anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+c+'" stroke="white" stroke-width="3" paint-order="stroke" font-size="14">'+v+'</text>';
  let graph=label(8,16,'失真 D ↓','#29404d','start')+label(374,247,'码率 R / bit →','#29404d','end');
  for(let i=0;i<=4;i++){
    const d=Math.round(low+(high-low)*i/4),r=Math.round(left+(right-left)*i/4);
    graph+=line(48,Y(d),368,Y(d),'#dae5e9')+label(25,Y(d)+5,d)+line(X(r),27,X(r),205,'#dae5e9')+label(X(r),224,r);
  }
  const start=lambda?Math.max(left,(best.j-high)/lambda):left;
  const end=lambda?Math.min(right,(best.j-low)/lambda):right;
  graph+=line(X(start),Y(best.j-lambda*start),X(end),Y(best.j-lambda*end),'#bd780c',2.5);
  let rows='';
  totals.forEach((v,i)=>{
    const x=X(v.r),y=Y(v.d),active=v.mode===selected.r.mode;
    const complete=runs.filter(r=>r.mode===v.mode&&r.first+r.groups.length<=t+1).length;
    if(v===best)graph+='<circle cx="'+x+'" cy="'+y+'" r="11" fill="#ffedbf" stroke="#bd780c"/>';
    graph+='<circle cx="'+x+'" cy="'+y+'" r="6" fill="'+colors[i]+'"/>'+label(x,y+(i===3?-11:21),v.mode,colors[i]);
    const group=runs.find(r=>r.mode===v.mode&&r.name.at(-1)===selected.r.name.at(-1));
    const t0=group.first-8+selected.i;
    rows+='<button data-at="'+t0+'" data-group="'+t0+'" style="--candidate:'+colors[i]+'" aria-pressed="'+active+'"><b>'+v.mode+'</b><span>'+v.r+'</span><span>'+v.d+'</span><b>'+v.j+(best===v?' ✓':'')+'</b><span>'+complete+'/3</span></button>';
  });
  return '<section class="rdDecision"><h4>同一个块，哪一路更值得编码？</h4>'+
    '<p>全块试算 · 金线 D = '+best.j+' − '+lambda+'R，向下平移到最后接触的点即为最低代价。点选表中候选可跳到同位置的预测拍。</p>'+
    '<div class="rdPlot"><svg viewBox="0 0 390 252" role="img" aria-label="四候选码率失真散点与最低等代价线">'+graph+'</svg>'+
    '<div class="rdRank"><div><b>模式</b><b>R</b><b>D</b><b>最终 J</b><b>已交段</b></div>'+rows+
    '<p>T'+t+' · '+(t===175?'硬件决选 '+best.mode:'仍在计算，尚未决选')+'。试算第一名 '+best.mode+' 比 '+second.mode+' 低 '+Number((second.j-best.j).toFixed(2))+'。</p></div></div>'+
    '<p class="rdCross">'+minR.mode+' 比 '+minD.mode+' 少 '+save+' bit，但多 '+delta+' 点失真。两者在 λ = '+delta+' ÷ '+save+' ≈ '+(delta/save).toFixed(4)+' 时等价。试着把 λ 从 0 慢慢调高。</p></section>';
}
if(typeof module!=='undefined')module.exports={rdModel,rdDecision};
