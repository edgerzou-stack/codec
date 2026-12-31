'use strict';
// A complete image is an offline comparison. Only the selected 4×2 tile below
// advances with the clock. Group identity comes from the pipeline, not the UI.
function rdPixels(runs,groups){
  const styles=`<style>
  .rpView{color:#17384b;font-size:14px;line-height:1.55;font-variant-numeric:tabular-nums}
  .rpView h4{margin:10px 0 6px;font-size:16px;color:#153d50}
  .rpView .rpSource{display:grid;grid-template-columns:86px 1fr;align-items:center;gap:14px;background:#f2f6f7;padding:10px;border-radius:8px}
  .rpView .rpCompare{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:4px 0}
  .rpView .rpCompare button{display:grid;gap:6px;background:#fff;padding:8px 5px;color:#264557;border:1px solid #c7d6db;line-height:1.4}
  .rpView .rpCompare button[aria-pressed=true]{background:#fff7e4;border-color:#c98a21;box-shadow:inset 0 0 0 1px #c98a21}
  .rpView .rpCompare button:hover,.rpView .rpSteps button:hover{border-color:#0a7568}
  .rpView .rpTriplet{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;font-size:12px}
  .rpView .rpTriplet span{display:grid;gap:3px;min-width:0}
  .rpView svg{width:100%;height:auto;display:block;cursor:inherit}
  .rpView .rpSteps{display:flex;flex-wrap:wrap;gap:5px}
  .rpView .rpSteps button{padding:4px 7px;font-size:13px;background:white}
  .rpView .rpSteps button[aria-current=step]{background:#0a665e;border-color:#0a665e;color:white}
  .rpView .rpWork{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;padding:5px 0}
  .rpView .rpTile{display:grid;gap:4px;text-align:center}
  .rpView .rpNums{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2px}
  .rpView .rpNums span{font:600 14px/2 ui-monospace,monospace;border-radius:3px;background:#e8f0f4;color:#1e394d}
  .rpView .rpTile:last-child .rpNums span{background:#cdeee4;color:#12554a}
  .rpView .rpNums span:first-child{box-shadow:inset 0 0 0 2px #e49d2f}
  .rpView .rpFormula{padding:8px 12px;background:#fff7e5;border-left:3px solid #d58b1e;color:#69400d;overflow-wrap:anywhere}
  @container(max-width:720px){.rpView .rpCompare{grid-template-columns:repeat(2,minmax(0,1fr))}}
  @container(max-width:540px){.rpView .rpWork{grid-template-columns:repeat(2,minmax(0,1fr))}.rpView .rpTile:last-child{grid-column:1/-1}.rpView .rpNums span{font-size:12px}.rpView .rpSource{grid-template-columns:68px 1fr;gap:8px}}
  @container(max-width:390px){.rpView .rpWork{grid-template-columns:1fr}.rpView .rpNums span{font-size:14px}}
  </style>`;
  const labels=[...new Set(runs.map(r=>r.mode))];
  const direction=m=>m==='H'?2:m==='V'?1:Number(m[1]);
  const types=labels.map(m=>['直流','上邻复制','左邻复制','双向均值'][direction(m)]);
  const names=['预测','残差','行蝶形','列蝶形','量化','逆列','重建','计分','写回'];
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const modes=types.map((_,i)=>groups.filter(x=>x.r.mode===labels[i]));
  const gray=v=>'rgb('+v+','+v+','+v+')';
  function heat(v){
    const k=Math.min(1,Math.abs(v)/80);
    return 'rgb('+(v<0?[30,99,161]:[202,67,16]).map(c=>Math.round(248+(c-248)*k)).join(',')+')';
  }
  // Coalesce equal values into paths once per input instead of 3328 DOM cells per frame.
  function image(items,field){
    const bins=new Map();
    for(const {g} of items)g[field].forEach((v,i)=>{
      const addr='M'+(g.x+i%4)+' '+(g.y+(i>>2))+'h1v1h-1Z';
      bins.set(v,(bins.get(v)||'')+addr);
    });
    return [...bins].map(([v,d])=>'<path fill="'+(field==='err'?heat(v):gray(v))+'" d="'+d+'"/>').join('');
  }
  const original=image(modes[0],'src');
  const pictures=modes.map(items=>['pred','err','recon'].map(k=>image(items,k)));
  const lookup=new Map(groups.map(item=>[item.r.mode+'/'+item.g.x+'/'+item.g.y,item]));
  const dcSum=sum(modes[0].filter(x=>x.g.y===0).flatMap(x=>x.g.top.slice(0,4)))+
    sum(modes[0].filter(x=>x.g.x===0).flatMap(x=>[x.g.left[0],x.g.left[4]]));
  const tile=(name,data)=>'<span class="rpTile"><b>'+name+'</b><span class="rpNums">'+
    data.map(v=>'<span>'+v+'</span>').join('')+'</span></span>';
  const total=a=>a.map(x=>x<0?'('+x+')':x).join(' + ');
  return (t,selected,lambda=2)=>{
    const {r,g,i,t0}=selected,s=t-t0;
    const stage=Math.min(8,s),header=i===0?r.prefix.length:0;
    const imageAt=(title,paths)=>'<svg viewBox="0 0 16 16" role="img" aria-label="'+title+'"><title>'+title+'</title>'+
      '<g shape-rendering="crispEdges">'+paths+'</g><rect x="'+(g.x+.12)+'" y="'+(g.y+.12)+'" width="3.76" height="1.76" fill="none" stroke="#ffc929" stroke-width=".24"/></svg>';
    const cards=modes.map((_,m)=>{
      const other=lookup.get(labels[m]+'/'+g.x+'/'+g.y);
      const at=other.t0+Math.max(0,stage);
      return '<button data-at="'+at+'" data-group="'+other.t0+'" aria-pressed="'+(r.mode===labels[m])+'">'+
        '<b>'+labels[m]+' · '+types[m]+'</b><span class="rpTriplet">'+['预测','残差','重建'].map((v,j)=>
          '<span>'+imageAt(labels[m]+' '+v,pictures[m][j])+v+'</span>').join('')+'</span>'+
          '<span>首点残差 '+other.g.err[0]+' · T'+at+'</span></button>';
    }).join('');
    const predict=['上、左 32 点求均值，'+dcSum+' ÷ 32 取整','沿列向下复制上邻 '+g.top[0],
      '沿行向右复制左邻 '+g.left[0],'('+g.top[0]+' + '+g.left[0]+' + 1) >> 1'][direction(r.mode)];
    const lengths=g.bits.map(v=>v.length);
    const firstRate=g.r+header,J=Number((g.d+lambda*firstRate).toFixed(6));
    const pairs=[0,4].flatMap(k=>{
      const [a,b,c,d]=g.err.slice(k,k+4);
      return [a+b,c+d,a-b,c-d];
    });
    const matrices=[
      [['上邻展开',g.top],['左邻展开',g.left],['预测 P',g.pred]],
      [['原块 X',g.src],['预测 P',g.pred],['残差 X − P',g.err]],
      [['残差',g.err],['两对和、两对差',pairs],['两行独立变换',g.row]],
      [['上行同列操作数',[...g.row.slice(0,4),...g.row.slice(0,4)]],['下行同列操作数',[...g.row.slice(4),...g.row.slice(4)]],['变换系数',g.coeff]],
      [['变换系数',g.coeff],['量化步长',Array(8).fill(16)],['等级 Q',g.q]],
      [['等级 Q',g.q],['反量化 Q × 16',g.iq],['逆列和差',g.inv]],
      [['逆行归一',g.restored],['预测 P',g.pred],['重建像素',g.recon]],
      [['原块 X',g.src],['重建像素',g.recon],['平方误差',g.sq]],
      [['平方误差',g.sq],['等级 Q',g.q],['码长 / bit',lengths]]
    ];
    const formula=[
      predict+' → '+g.pred[0],
      g.src[0]+' − '+g.pred[0]+' = '+g.err[0]+'。正值表示预测偏暗，负值表示偏亮。',
      total(g.err.slice(0,4))+' = '+g.row[0]+'。每行依次用 ++++、+−+−、++−−、+−−+ 求和。',
      total([g.row[0],g.row[4]])+' = '+g.coeff[0]+'。上排加，下排减，首列之差为 '+g.coeff[4]+'。',
      g.coeff[0]+' ÷ 16 取最近整数得 '+g.q[0]+'，正负半值向远离零的方向取整。',
      g.q[0]+' × 16 = '+g.iq[0]+'，逆列首项 '+total([g.iq[0],g.iq[4]])+' = '+g.inv[0]+'。',
      '('+total(g.inv.slice(0,4))+') ÷ 8 取整得 '+g.restored[0]+'，加预测 '+g.pred[0]+' 后限幅至 0～255，得到 '+g.recon[0]+'。',
      '('+g.src[0]+' − '+g.recon[0]+')² = '+g.sq[0]+'。D = '+total(g.sq)+' = '+g.d+'。等级 '+g.q[0]+' 编成 '+g.bits[0]+'，占 '+lengths[0]+' bit。',
      '等级码长 '+total(lengths)+' = '+g.r+' bit，另计模式前缀 '+header+' bit。本组 J = '+g.d+' + '+lambda+' × '+firstRate+' = '+J+'。'
    ];
    const ready=t>=r.issue+i;
    const waiting=ready?'已读入，T'+t0+' 开始预测。':'等待 T'+(r.issue+i)+' 读入原块。';
    return styles+'<section class="rpView" data-rp-tick="'+t+'"><div class="rdSpace"><h4>同一条'+(runs[0].v?'水平':'竖直')+'边缘，谁预测得更准？</h4>'+
      '<div class="rpSource">'+imageAt('16×16 原始亮度',original)+'<span><b>原块 16×16　·　黄框起点 ('+g.x+', '+g.y+')</b><br>'+
      '整块离线预览。残差越接近白色，预测越准。<b style="color:#205c96">蓝 −80</b> 至 <b style="color:#b63e0b">橙 +80</b>，超出范围按端点着色。点击候选追踪同一位置。</span></div>'+
      '<div class="rpCompare">'+cards+'</div></div><div class="rdMath"><h4>八点演算　'+r.name+' #'+(i+1)+'　·　T'+t+'</h4>'+
      '<div class="rpSteps">'+names.map((n,k)=>'<button data-group="'+t0+'" data-at="'+(t0+k)+'"'+
      (stage===k?' aria-current="step"':'')+'>S'+k+' '+n+'</button>').join('')+'</div>'+
      '<div class="rpWork">'+(s<0?tile('原块预览',g.src):matrices[stage].map(pair=>tile(...pair)).join(''))+'</div>'+
      '<div class="rpFormula">'+(s<0?waiting:formula[stage])+'</div></div></section>';
  };
}
if(typeof module!=='undefined')module.exports=rdPixels;
