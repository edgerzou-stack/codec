'use strict';
// Project recorded events. Absence means "no observation", not zero or a
// reset. Controls come from the operation that drives each port.
function eventTiming(key,model,view){
  const render=typeof module==='undefined'?timingSvg:require('./timingSvg.js');
  const length=view.last+1,range=Array.from({length},(_,i)=>i);
  const frames=range.map(view.at),rows=[],intervals=[],legends=[];
  const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const bits=(name,test,mark=false)=>rows.push({name,type:'bit',mark,values:range.map(t=>Number(!!test(frames[t],t)))});
  const bus=(name,values,phase='in')=>rows.push({name,type:'bus',values,phase,initial:null});
  const labels=new Map(),aliases=new Map();
  const size=v=>Array.from(v).reduce((n,c)=>n+(c.charCodeAt(0)>127?2:1),0);
  function short(v){
    if(v==null)return null;
    const s=String(v);
    if(size(s)<=5&&!/^@\d+$/.test(s))return v;
    if(!aliases.has(s)){
      const id='@'+(aliases.size+1);
      aliases.set(s,id);
      labels.set(id,s);
    }
    return aliases.get(s);
  }
  function pin(name,i){
    const s=name.replace(/\s+/g,'');
    if(size(s)<=12)return s;
    legends.push('P'+i+' = '+name);
    return 'P'+i;
  }
  const marks=new Map(),put=(t,name)=>{if(t>=0&&t<length&&!marks.has(t))marks.set(t,name)};
  const ranges=type=>{
    const a=[];
    for(let t=0;t<length;t++)if(frames[t].some(e=>e?.[5]===type)){
      if(a.at(-1)?.[1]===t)a.at(-1)[1]++;
      else a.push([t,t+1]);
    }
    return a;
  };
  const holds=ranges('hold'),bubbles=ranges('bubble'),outputs=ranges('out');
  let note;
  if(model.runs){
    const issue=[],lane=[];
    for(const r of model.runs)r.groups.forEach((g,i)=>{
      const sample={r,g,i};
      issue[r.issue+i]=sample;
      lane[r.first-8+i]=sample;
    });
    const tags=x=>x?short(x.r.name+'#'+(x.i+1)):null;
    bits('读使能',(_,t)=>issue[t],true);
    bus('原像素0',range.map(t=>issue[t]?.g.src[0]??null));
    let pending=0;
    bus('缓存组数Q',range.map(t=>pending+=Number(!!issue[t])-Number(!!lane[t])),'q');
    rows.at(-1).initial=0;
    bits('S0入级',(_,t)=>lane[t]);
    bits('S0气泡',(_,t)=>!lane[t]&&lane.slice(Math.max(0,t-8),t).some(Boolean));
    bus('读组',range.map(t=>tags(issue[t])));
    for(const [s,k,name] of [[0,'pred','S0 预测'],[1,'err','S1 残差'],[2,'row','S2 行变换'],[3,'coeff','S3 系数'],[4,'q','S4 等级'],[5,'inv','S5 逆列'],[6,'recon','S6 重建']]){
      bus(name,range.map(t=>short(lane[t-s]?.g[k][0])),'q');
    }
    bus('S7失真',range.map(t=>lane[t-7]?.g.d??null),'q');
    bus('S7码长',range.map(t=>lane[t-7]?.g.r??null),'q');
    bits('组写回',(_,t)=>lane[t-8],true);
    bus('写组',range.map(t=>tags(lane[t-8])));
    bus('组 J',range.map(t=>{
      const x=lane[t-8];
      return x?short((model.price??((d,r)=>d+2*r))(x.g.d,x.g.r+(x.i?0:x.r.prefix.length))):null;
    }),'q');
    bits('段提交',(_,t)=>{const x=lane[t-8];return x&&x.i===x.r.groups.length-1},true);
    const totals=new Map();
    let last=null;
    bus('段累计J Q',range.map(t=>{
      const x=lane[t-8];
      if(!x)return last;
      const a=totals.get(x.r)??{d:0,r:x.r.prefix.length};
      a.d+=x.g.d;a.r+=x.g.r;totals.set(x.r,a);
      return last=short((model.price??((d,r)=>d+2*r))(a.d,a.r));
    }),'q');
    for(const r of model.runs){put(r.issue,'读 '+r.name);put(r.first,'返回 '+r.name)}
    note='读写组号带候选和分段。各级显示沿后首点或首系数，S7 码长只计本组数据。S8 首组加前缀，段累计 J 在写回时更新，空拍保持。';
  }else if(model.trace&&model.nodes[0].endsWith('发射许可')){
    for(let i=0;i+3<model.nodes.length;i+=4){
      const p=model.nodes[i].slice(0,-4);
      const samples=model.trace.ports[i/4];
      bus(p+'队首编号',samples.map(s=>s.head));
      bus(p+'试发首写',samples.map(s=>s.probe));
      bus(p+'写口空闲拍',samples.map(s=>s.free));
      bits(p+'队首有效',f=>f[i]!=null);
      bits(p+'停发',f=>f[i]?.[5]==='hold');
      bits(p+'读使能',f=>f[i+1]?.[5]==='work',true);
      bus(p+'读任务',frames.map(f=>f[i]?.[5]==='work'?short(f[i][3]):null));
      bus(p+'读组',frames.map(f=>f[i+1]?.[5]==='work'?short(f[i+1][3].replace('组 ','')):null));
      bits(p+'未决更新', (f,t)=>Number(f[i+2][3])!==Number(t?frames[t-1][i+2][3]:0));
      bus(p+'未决数',frames.map(f=>f[i+2][3]),'q');
      rows.at(-1).initial=0;
      bits(p+'待首写',f=>f[i+3]?.[5]==='hold');
      bits(p+'写气泡',f=>f[i+3]?.[5]==='bubble');
      bits(p+'写使能',f=>f[i+3]?.[5]==='out',true);
      bus(p+'写任务',frames.map(f=>f[i+3]?.[5]==='out'?short(f[i+3][3]):null));
      bus(p+'写组',samples.map(s=>s.group));
      for(const [a,b,id,val,,type] of model.events)if(id===i+3&&type==='out')put(a,p+'写 '+val);
    }
    if(key==='18/2')bus('返回掩码',frames.map(f=>f[4][3]),'q');
    note='队首试发的首写拍早于写口空闲拍时停发；读组内继续显示按当前拍试发的假设值。读写任务按编号配对。未决数取拍末值，写口等待期间没有有效写入。';
  }else{
    const supplied=model.trace?.signals??[];
    const covered=new Set(model.trace?.covered);
    for(const row of supplied){
      if(row.values.length!==length)throw Error(key+' timing length '+row.name);
      if(row.values.every(v=>v==null))continue;
      rows.push({...row,initial:row.type==='bit'?row.initial??0:short(row.initial),
        values:row.type==='bus'?row.values.map(short):row.values});
    }
    const states=(name,state)=>bits(name,f=>f.some(e=>e?.[5]===state));
    if(holds.length)states('等待事件','hold');
    if(bubbles.length)states('空拍事件','bubble');
    model.nodes.forEach((name,i)=>{
      if(covered.has(i))return;
      const values=frames.map(f=>f[i]?.[3]??null);
      if(values.every(v=>v==null))return;
      const signal=pin(name,i);
      if(!model.trace){
        // Archive events describe an observed transaction, not an RTL pin.
        const flags=[['work','运算'],['hold','等待'],['bubble','空拍'],['out','结果']];
        for(const [state,label] of flags){
          if(frames.some(f=>f[i]?.[5]===state))bits(pin(name+label,i+'_'+state),f=>f[i]?.[5]===state);
        }
      }
      bus(signal,values.map(short));
    });
    note=model.trace?'依据本例运算建立的教学时序。'+(model.trace.signalNote||''):
      '原题只提供操作区间。运算、等待、空拍和结果行按起止拍译出，不代表物理引脚或握手。';
  }
  // Repeated stage names, e.g. two arithmetic decode operations, have distinct probes.
  const used=new Set();
  for(const [i,r] of rows.entries()){
    const label=r.name;
    r.name=pin(label,'S'+i);
    if(used.has(r.name)){
      r.name='S'+i;
      legends.push(r.name+' = '+label+'（第 '+(i+1)+' 行）');
    }
    used.add(r.name);
  }
  for(const [a,b] of holds){
    put(a,'等待');put(b,'解除');
    if(b-a>1)intervals.push([a,b,'等待 '+(b-a)+' 拍']);
  }
  for(const [a,b] of bubbles){
    put(a,'气泡');
    if(!holds.length&&b-a>1)intervals.push([a,b,'气泡 '+(b-a)+' 拍']);
  }
  for(const [a] of outputs)put(a,model.trace?'结果':'记录');
  if(marks.size<3)for(const [t,title] of model.steps)put(t,title);
  const jumps=Array.from(marks.keys()).sort((a,b)=>a-b);
  function paint(t,mode,width){
    const k=jumps.findIndex(n=>n>=t);
    const i=Math.max(0,Math.min(jumps.length-4,(k<0?jumps.length:k)-2));
    const button=(at,text)=>'<button data-time="'+at+'">'+escape(text)+'</button>';
    const choice=(id,label)=>'<button data-style="'+id+'" aria-pressed="'+(mode===id)+'">'+label+'</button>';
    const wave=render({rows,decode:v=>labels.get(v)??v,tick:t,width,mode,intervals,title:model.title+' · T'+t});
    const refs=[...new Set(wave.match(/@\d+/g)||[])].filter(id=>labels.has(id));
    const line=rows.filter(r=>r.values[t]!=null&&(r.type==='bus'||r.values[t]||r.values[t-1])).map(r=>{
      const v=r.values[t];
      const prior=t?r.values[t-1]:r.initial;
      const from=r.phase==='q'&&prior!=null&&prior!==v?(labels.get(prior)??prior)+' → ':'';
      return r.name+' '+from+(labels.get(v)??v);
    }).join('　');
    return '<section class="stallPanel" data-mode="'+mode+'"><section class="stOps">'+
      choice('spec','Spec 时序图')+choice('debug','Verdi 风格波形')+
      '<strong>T'+t+' / '+view.last+'</strong>'+button(Math.max(0,t-1),'−1')+button(Math.min(view.last,t+1),'+1')+'</section>'+
      '<section class="stSteps">'+jumps.slice(i,i+4).map(n=>button(n,marks.get(n)+' T'+n)).join('')+'</section>'+
      '<p class="stRead">'+escape(line||'本拍无活动记录')+'</p>'+wave+
      '<p class="stLegend">'+escape(note)+' 使能在上升沿采样，寄存器 Q 显示沿后值。灰区无数据记录，水平线表示值不变。右端终点不另计一拍。</p>'+
      (refs.length||legends.length?'<section class="eventCodes">'+legends.concat(refs.map(id=>id+' = '+labels.get(id))).map(v=>'<code>'+escape(v)+'</code>').join('')+'</section>':'')+'</section>';
  }
  // Keep the model lossless. Only SVG text uses a compact bus identifier.
  return {rows:rows.map(r=>({...r,values:r.values.map(v=>labels.get(v)??v)})),paint,jumps,finish:length};
}
if(typeof module!=='undefined')module.exports=eventTiming;
