'use strict';
// Project recorded events. Absence means "no observation", not zero or a
// reset. Only schedule models with explicit port semantics get enables.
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
    if(size(s)<=5&&!/^@\d+$/.test(s))return s;
    if(!aliases.has(s)){
      const id='@'+(aliases.size+1);
      aliases.set(s,id);
      labels.set(id,s);
    }
    return aliases.get(s);
  }
  function pin(name,i){
    const s=name.replace(/\s+/g,'');
    if(size(s)<=10)return s;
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
    bits('issue',(_,t)=>issue[t],true);
    bus('读组',range.map(t=>tags(issue[t])));
    for(const [s,k,name] of [[0,'pred','S0 预测'],[1,'err','S1 残差'],[3,'coeff','S3 系数'],[4,'q','S4 等级'],[6,'recon','S6 重建']]){
      bus(name,range.map(t=>short(lane[t-s]?.g[k][0])),'q');
    }
    bits('组写回',(_,t)=>lane[t-8],true);
    bus('写组',range.map(t=>tags(lane[t-8])));
    bus('组 J',range.map(t=>{
      const x=lane[t-8];
      return x?short((model.price??((d,r)=>d+2*r))(x.g.d,x.g.r+(x.i?0:x.r.prefix.length))):null;
    }),'q');
    bits('段提交',(_,t)=>{const x=lane[t-8];return x&&x.i===x.r.groups.length-1},true);
    for(const r of model.runs){put(r.issue,'读 '+r.name);put(r.first,'返回 '+r.name)}
    note='读写组号带候选和分段。各级显示沿后首点或首系数，组 J 汇总八点，首组含适用的前缀。';
  }else if(model.trace&&model.nodes[0].endsWith('发射许可')){
    for(let i=0;i+3<model.nodes.length;i+=4){
      const p=model.nodes[i].slice(0,-4);
      bits(p+'停发',f=>f[i]?.[5]==='hold');
      bits(p+'读使能',f=>f[i+1]?.[5]==='work',true);
      bus(p+'读任务',frames.map(f=>f[i]?.[5]==='work'?short(f[i][3]):null));
      bus(p+'读组',frames.map(f=>f[i+1]?.[5]==='work'?short(f[i+1][3].replace('组 ','')):null));
      bus(p+'未决数',frames.map(f=>f[i+2][3]),'q');
      bits(p+'写使能',f=>f[i+3]?.[5]==='out',true);
      bus(p+'写任务',frames.map(f=>f[i+3]?.[5]==='out'?short(f[i+3][3]):null));
      for(const [a,b,id,val,,type] of model.events)if(id===i+3&&type==='out')put(a,p+'写 '+val);
    }
    if(key==='18/2')bus('返回掩码',frames.map(f=>f[4][3]),'q');
    note='读写任务按编号配对。未决数取拍末值，写口等待期间没有有效写入。';
  }else{
    const type=(f,state)=>f.some(e=>e?.[5]===state);
    if(holds.length)bits('有等待',f=>type(f,'hold'));
    if(bubbles.length)bits('有气泡',f=>type(f,'bubble'));
    if(outputs.length)bits('有输出',f=>type(f,'out'),true);
    model.nodes.forEach((name,i)=>{
      const a=frames.map(f=>f[i]?.[3]??null);
      const signal=pin(name,i);
      if(a.every(v=>v==='0'||v==='1'))bits(signal,(_,t)=>a[t]==='1');
      else bus(signal,a.map(short));
    });
    note='按上升沿对齐教学记录。事件行是各单元状态的汇总，同拍可并存。总线显示记录的数值或动作，灰区没有记录，不推断握手电平。';
  }
  for(const [a,b] of holds){
    put(a,'等待');put(b,'解除');
    if(b-a>1)intervals.push([a,b,'等待 '+(b-a)+' 拍']);
  }
  for(const [a,b] of bubbles){
    put(a,'气泡');
    if(!holds.length&&b-a>1)intervals.push([a,b,'气泡 '+(b-a)+' 拍']);
  }
  for(const [a] of outputs)put(a,'输出');
  if(marks.size<3)for(const [t,title] of model.steps)put(t,title);
  const jumps=Array.from(marks.keys()).sort((a,b)=>a-b);
  function paint(t,mode,width){
    const k=jumps.findIndex(n=>n>=t);
    const i=Math.max(0,Math.min(jumps.length-4,(k<0?jumps.length:k)-2));
    const button=(at,text)=>'<button data-time="'+at+'">'+escape(text)+'</button>';
    const choice=(id,label)=>'<button data-style="'+id+'" aria-pressed="'+(mode===id)+'">'+label+'</button>';
    const wave=render({rows,tick:t,width,mode,intervals,title:model.title+' · T'+t});
    const refs=[...new Set(wave.match(/@\d+/g)||[])].filter(id=>labels.has(id));
    const line=rows.filter(r=>r.values[t]!=null&&(r.type==='bus'||r.values[t])).map(r=>{
      const v=r.values[t];
      return r.name+' '+(labels.get(v)??v);
    }).join('　');
    return '<section class="stallPanel" data-mode="'+mode+'"><section class="stOps">'+
      choice('spec','Spec 时序图')+choice('debug','调试波形')+
      '<strong>T'+t+' / '+view.last+'</strong>'+button(Math.max(0,t-1),'−1')+button(Math.min(view.last,t+1),'+1')+'</section>'+
      '<section class="stSteps">'+jumps.slice(i,i+4).map(n=>button(n,marks.get(n)+' T'+n)).join('')+'</section>'+
      '<p class="stRead">'+escape(line||'本拍无活动记录')+'</p>'+wave+
      '<p class="stLegend">'+note+' 圆点标记对应事件，右端终点不另计一拍。</p>'+
      (refs.length||legends.length?'<section class="eventCodes">'+legends.concat(refs.map(id=>id+' = '+labels.get(id))).map(v=>'<code>'+escape(v)+'</code>').join('')+'</section>':'')+'</section>';
  }
  return {rows,paint,jumps,finish:length};
}
if(typeof module!=='undefined')module.exports=eventTiming;
