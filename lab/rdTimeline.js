'use strict';
// Horizontal distance is elapsed time. Vertical distance separates the three
// sampling ports; all groups in a segment share the same scheduling offsets.
function rdTimeline(runs,groups){
  const colors=['#086b68','#295cb0','#a64a12','#77429e'];
  const names=['发射','预测','写回'];
  const start=r=>[r.issue,r.first-8,r.first];
  const end=Math.max(...runs.map(r=>r.first+r.groups.length));
  const pos=n=>100*n/end+'%';
  const first=new Map(groups.filter(x=>x.i===0).map(x=>[x.r.name,x]));
  const styles=`<style>
    .rdTx{font-size:14px;line-height:1.55;font-variant-numeric:tabular-nums;color:#203e51}
    .rdTx .txInfo{display:flex;align-items:center;gap:6px 14px;flex-wrap:wrap}
    .rdTx .txInfo b{font-size:16px;color:#104252}
    .rdTx .txInfo span{color:#734208;background:#fff0c9;padding:3px 8px;border-radius:5px;font-weight:650}
    .rdTx .txArea{display:grid;grid-template-columns:46px minmax(0,1fr);padding:0 8px 0 0}
    .rdTx .txAxis,.rdTx .txNames{position:relative;height:210px}
    .rdTx .txAxis{background:linear-gradient(#eaf1f4 28px,transparent 28px) 0 32px/100% 66px;border-radius:4px}
    .rdTx .txAxis i,.rdTx .txNames b{position:absolute;font-style:normal;font-size:13px}
    .rdTx .txAxis i{top:4px;white-space:nowrap;transform:translateX(-50%);color:#59717d}
    .rdTx .txAxis i:first-child{transform:none}
    .rdTx .txAxis i.txEnd{transform:translateX(-100%)}
    .rdTx .txAxis button{position:absolute;height:28px;min-width:0;padding:0;margin:0;border:1px solid white;border-radius:4px;
      font-size:13px;line-height:1;color:white;background:var(--tx);overflow:hidden}
    .rdTx .txAxis button:hover,.rdTx .txAxis button:focus-visible{box-shadow:inset 0 0 0 2px #ffcd60}
    .rdTx button.txSelected{border:2px solid #ffbd48}
    .rdTx .txAxis button.txGap{color:#914518;background:repeating-linear-gradient(120deg,#fff3d9 0 4px,#ffdeb1 4px 6px)}
    .rdTx .txAxis svg{position:absolute;inset:0;display:block;width:100%;height:210px;pointer-events:none;cursor:default}
    .rdTx .txAxis .txDot{position:absolute;width:10px;height:10px;border-radius:50%;transform:translate(-50%,-50%);background:#ffbc43;border:2px solid #62400c;pointer-events:none}
    .rdTx .txAxis .txCursor{position:absolute;top:26px;height:172px;transform:translateX(-50%);width:2px;background:#ad2340;box-shadow:0 0 0 1px #fff9;pointer-events:none}
    .rdTx .txCursor:before{position:absolute;content:"";border:5px solid transparent;border-top:7px solid #ad2340;left:-4px;top:-3px}
    .rdTx .txSteps{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
    .rdTx .txSteps button{font-size:14px;padding:6px 2px;color:#164754;background:white}
    .rdTx .txSteps button[aria-current=true]{background:#173e50;color:white}
    .rdTx .txNote{background:#f1f6f7;border-radius:6px;padding:7px 10px}
    @container(max-width:630px){.rdTx .txAxis button span,.rdTx .txAxis i.txOdd,.rdTx .txAxis i:nth-child(11){display:none}.rdTx .txSteps button{font-size:13px}}
  </style>`;
  const ticks=Array.from({length:12},(_,i)=>'<i class="'+(i===11?'txEnd':i%2?'txOdd':'')+'" style="left:'+pos(i*16)+'">'+(i===11?'175':i*16)+'</i>').join('');
  const gaps=runs.flatMap((r,i)=>{
    const lo=i?runs[i-1].issue+runs[i-1].groups.length:0;
    return r.issue>lo?[{lo,hi:r.issue,x:first.get(r.name)}]:[];
  });
  const gapBars=gaps.map(({lo,hi,x})=>
    '<button class="txGap" data-at="'+lo+'" data-group="'+x.t0+'" style="top:32px;left:'+pos(lo)+';width:'+pos(hi-lo)+'" title="T'+lo+'–'+(hi-1)+' 发射停顿" aria-label="跳到 T'+lo+' 等待"><span>'+(hi-lo)+'</span></button>').join('');
  return (t,selected)=>{
    const {r,i,t0}=selected;
    const times=[r.issue+i,t0,t0+8],cx=times.map(a=>a+.5);
    const bars=runs.map(run=>{
      const focus=r.name===run.name;
      const index=focus?i:0;
      return start(run).map((s,k)=>{
        const name=run.name+' '+names[k]+' T'+s+'–'+(s+run.groups.length-1);
        return '<button class="'+(focus?'txSelected':'')+'" data-at="'+(s+index)+'" data-group="'+(run.first-8+index)+
          '" aria-label="'+name+'" title="'+name+'" style="top:'+(32+k*66)+'px;left:'+pos(s)+';width:'+pos(run.groups.length)+';--tx:'+colors[+run.mode[1]]+'"><span>'+run.mode+'</span></button>';
      }).join('');
    }).join('');
    const connectors=[0,1].map(k=>{
      const y=60+66*k;
      const d='M'+cx[k]+' '+y+' C'+cx[k]+' '+(y+21)+' '+cx[k+1]+' '+(y+17)+' '+cx[k+1]+' '+(y+38);
      return '<path d="'+d+'" fill="none" stroke="#bb7600" stroke-width="2.5" vector-effect="non-scaling-stroke"/>';
    }).join('');
    const dot=cx.map((v,k)=>'<span class="txDot" style="left:'+pos(v)+';top:'+(46+66*k)+'px"></span>').join('');
    const paused=gaps.find(g=>t>=g.lo&&t<g.hi);
    const status=paused?'入口还需等 '+(paused.hi-t)+' 拍。'+(paused.lo===128?'教学假设为 C3·P1 全部写回后才能发 P2。':'原始时序未说明冻结原因。'):
      t<times[0]?'该组尚未发射。':t<t0?'已读入，距预测还有 '+(t0-t)+' 拍。':
      t<t0+8?'正在 S'+(t-t0)+'，距写回还有 '+(t0+8-t)+' 拍。':t===t0+8?'本拍写回。':'该组已写回。';
    const output=groups.find(x=>x.t0+8===t);
    const tag=x=>x.r.name+' #'+(x.i+1);
    return '<div class="rdTx" data-tick="'+t+'">'+styles+'<div class="txInfo"><b>事务关联 · T'+t+'</b><span>'+tag(selected)+'</span>'+
      '发射至预测 '+(t0-times[0])+' 拍，预测至写回 8 拍</div>'+
      '<div class="txArea"><div class="txNames">'+names.map((n,k)=>'<b style="top:'+(36+66*k)+'px">'+n+'</b>').join('')+
      '</div><div class="txAxis">'+ticks+gapBars+bars+'<svg aria-hidden="true" viewBox="0 0 '+end+' 210" preserveAspectRatio="none">'+connectors+'</svg>'+
      '<span class="txCursor" style="left:'+pos(t+.5)+'"></span>'+dot+'</div></div>'+
      '<div class="txSteps">'+times.map((v,k)=>'<button data-at="'+v+'" data-group="'+t0+'" aria-current="'+(t===v)+'">'+names[k]+' T'+v+'</button>').join('')+'</div>'+
      '<div class="txNote">'+status+(output?'当前写回 '+tag(output)+'。':'本拍无写回。')+'</div>'+
      '<small>红线为当前拍，金线追踪同一组。色条覆盖整段，点其他段跳到首组。斜纹标记入口停顿，空白表示该口无事务。</small></div>';
  };
}
if(typeof module!=='undefined')module.exports=rdTimeline;
