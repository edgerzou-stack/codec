'use strict';
function renderHardware(model,startTick){
  const panel=$('hardware');
  const {title,note,frames,nodes,edges,wires,origin=0}=model;
  const kinds={reg:'寄存器',mem:'存储',mux:'选择',ctl:'控制',alu:'运算'};
  const icons={
    reg:'M2 1H30V27H2Z M2 13L9 19L2 25 M10 6H15V13H10Z M21 14H26V21H21Z',
    mem:'M1 2H31V26H1Z M1 10H31 M1 18H31 M11 2V26 M21 2V26',
    mux:'M7 1L25 7V22L7 28Z M0 7H7 M0 21H7 M25 14H32 M16 25V30',
    alu:'M1 1H13L16 7L19 1H31L24 27H8Z M11 16H21 M16 11V21',
    ctl:'M0 14H6L13 5H24V14H31 M6 14L13 23H24V14 M18 2L22 5L18 8'
  };
  const state=v=>({'!':'hold','~':'bubble','=':'out'}[String(v)[0]]||(v==null?'idle':'work'));
  const label={work:'●',hold:'等待',bubble:'气泡',out:'输出',idle:'—'};
  const value=v=>String(v??'').replace(/^[!~=]/,'');
  const markers=['#7896a8','#50f0cb','#ffb461'];
  const drawWire=(points,i)=>{
    const [a,b,name]=edges[i],d='M'+points.map(p=>p.join(' ')).join('L');
    const control=nodes[a][0]==='ctl'||/许可|使能|就绪|允许|有效|阻塞|释放|握手|冻结|反馈|地址|选择/.test(name);
    return '<g class="net'+(control?' control':'')+'" data-i="'+i+'"><title>'+esc(nodes[a][1]+' → '+name+' → '+nodes[b][1])+'</title>'+
      '<path class="halo" d="'+d+'"/><path class="wire" d="'+d+'" marker-end="url(#pin0)"/><path class="pulse" d="'+d+'"/></g>';
  };
  const cell=([kind,name,role],i)=>{
    const x=32+(i%4)*260,y=38+Math.floor(i/4)*184;
    return '<g class="part" transform="translate('+x+','+y+')" role="button" tabindex="0" aria-label="'+esc(name)+'">'+
      '<rect class="board" width="196" height="108" rx="8"/><path class="symbol '+kind+'" transform="translate(10 10)" d="'+icons[kind]+'"/>'+
      '<text x="50" y="30" class="unitName">'+esc(name)+'</text><text x="98" y="58" class="unitRole" text-anchor="middle">'+esc(role)+'</text>'+
      '<rect x="7" y="68" width="182" height="33" rx="4" class="readout"/><text x="98" y="91" text-anchor="middle" class="sample"></text></g>';
  };
  panel.innerHTML='<div class="lessonHead"><small>算法实例　/　硬件逐拍</small><h2>'+esc(title)+'</h2><p class="question">'+esc(model.question)+'</p><details><summary>输入与时序假设</summary><p>'+esc(note)+'</p></details></div>'+
    '<div class="hwControls"></div><div class="reason" aria-live="polite"></div>'+
    '<div class="schematic" tabindex="0"><svg viewBox="0 0 1040 552" role="group"><title>'+esc(title)+'</title><desc>① 阅读当拍计算。② 沿箭头观察并行读写。③ 选择单元检查输入与反馈。</desc>'+
    '<defs>'+markers.map((c,i)=>'<marker id="pin'+i+'" markerWidth="9" markerHeight="9" refX="8" refY="4.5" markerUnits="userSpaceOnUse" orient="auto"><path fill="'+c+'" d="M0 0L9 4.5L0 9Z"/></marker>').join('')+'</defs>'+
    '<g class="routing">'+wires.map(drawWire).join('')+'</g>'+nodes.map(cell).join('')+'</svg></div>'+
    '<div class="key">实线传数据　┄ 控制与地址　<b>● 本拍活动</b>　<strong>Ⅱ 等待</strong>　— 本拍未标注　<button class="zoom">放大图纸</button></div>'+
    '<div class="narrowValues"></div><div class="probe"></div><details class="steps"><summary>展开完整算例 · '+frames.length+' 拍推导</summary>'+frames.map((f,i)=>'<button><b>T'+(i+origin)+'</b> '+esc(f[2])+'</button>').join('')+'</details>';
  const parts=all('#hardware .part'),nets=all('#hardware .net'),steps=all('#hardware .steps button');
  const probe=select('#hardware .probe'),sheet=select('#hardware .schematic');
  let selected=-1;
  function inspectPart(t){
    const [values,active]=frames[t];
    const ids=selected<0?active:edges.map((e,i)=>i).filter(i=>edges[i].slice(0,2).includes(selected));
    probe.innerHTML=(selected<0?'<b>当拍通路</b>　点图中单元查看端口':('<button>返回当拍通路</button>　<b>'+esc(kinds[nodes[selected][0]]+' · '+nodes[selected][1])+'</b>'))+
      '<div>'+ids.map(i=>{
        const [a,b,name]=edges[i];
        return '<span class="'+(active.includes(i)?'fired':'')+'">'+esc(nodes[a][1])+' → <b>'+esc(name)+'</b> → '+esc(nodes[b][1])+'</span>';
      }).join('')+'</div>';
    if(selected>=0)probe.querySelector('button').onclick=()=>{selected=-1;paint(t)};
  }
  function paint(t){
    const [values,active,why]=frames[t];
    select('#hardware .reason').innerHTML='<b>T'+(origin+t)+'</b><span>'+esc(why)+'</span>';
    parts.forEach((g,i)=>{
      const v=values[i],s=state(v);
      g.dataset.mode=s;
      g.classList.toggle('picked',selected===i);
      const el=g.querySelector('.sample');
      el.textContent=label[s]+' '+value(v);
      el.removeAttribute('textLength');
      if(el.textContent.replace(/[^\x00-\xff]/g,'xx').length>17){
        el.setAttribute('textLength',169);el.setAttribute('lengthAdjust','spacingAndGlyphs');
      }
    });
    nets.forEach((g,i)=>{
      const [a,b]=edges[i],on=active.includes(i),blocked=on&&[a,b].some(j=>state(values[j])==='hold');
      g.classList.toggle('live',on);
      g.classList.toggle('blocked',blocked);
      g.classList.toggle('linked',selected>=0&&(a===selected||b===selected));
      g.querySelector('.wire').setAttribute('marker-end','url(#pin'+(blocked?2:on?1:0)+')');
      if(on)g.parentNode.append(g);
    });
    steps.forEach((btn,i)=>btn.classList.toggle('current',i===t));
    select('#hardware .narrowValues').innerHTML=Object.entries(values).map(([i,v])=>
      '<div>'+esc(nodes[i][1])+'　<b>'+label[state(v)]+' '+esc(value(v))+'</b></div>').join('');
    inspectPart(t);
  }
  const controls=select('#hardware .hwControls'),player=clockPanel(controls,frames.length-1,paint,1450,1,origin);
  const waits=frames.map((f,i)=>i).filter(i=>Object.values(frames[i][0]).some(v=>['hold','bubble'].includes(state(v))));
  if(waits.length){
    const btn=document.createElement('button');btn.textContent='定位等待';
    btn.onclick=()=>player.go(waits.find(t=>t>player.time)??waits[0]);
    controls.firstChild.append(btn);
  }
  parts.forEach((g,i)=>{
    g.onclick=()=>{player.halt();selected=selected===i?-1:i;paint(player.time)};
    g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();g.onclick()}};
  });
  steps.forEach((btn,i)=>btn.onclick=()=>{player.go(i);controls.scrollIntoView({block:'start'})});
  select('#hardware .zoom').onclick=e=>{
    e.target.textContent=sheet.classList.toggle('wide')?'适应宽度':'放大图纸';
  };
  player.go(startTick===null?0:startTick-origin);
}
