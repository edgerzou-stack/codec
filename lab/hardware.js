'use strict';
function renderHardware(model,startTick){
  const panel=$('hardware');
  const {title,note,frames,nodes:groups,signals:nodes,size,edges,wires,origin=0}=model;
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
  const unit=({name,x,y,h,ids})=>{
    if(model.selector&&ids[0]===12){
      return '<g class="assembly mux" transform="translate(306,70)">'+
        '<path class="housing" d="M0 0L84 35V227L0 242Z"/>'+
        '<g class="part" data-port="12" role="button" tabindex="0" aria-label="选择 C3 的完成位">'+
        '<text x="42" y="83" text-anchor="middle" class="unitName">4 选 1</text>'+
        '<text x="42" y="120" text-anchor="middle" class="unitName">选 C3</text>'+
        '<text x="42" y="166" text-anchor="middle" class="sample"></text>'+
        '<path d="M0 214H84" stroke="#54e5c3" stroke-width="3"/></g></g>';
    }
    const kind=nodes[ids[0]][0];
    const shape={
      alu:'M0 0H210V'+(h-18)+'L192 '+h+'H18L0 '+(h-18)+'Z',
      mem:'M0 8Q105 -6 210 8V'+(h-7)+'Q105 '+(h+5)+' 0 '+(h-7)+'Z',
      mux:'M0 0L210 12V'+(h-12)+'L0 '+h+'Z',
      ctl:'M14 0H196L210 14V'+h+'H0V14Z',
      reg:'M0 0H210V'+h+'H0V'+(h-10)+'L9 '+(h-16)+'L0 '+(h-22)+'Z'
    }[kind];
    return '<g class="assembly '+kind+'" transform="translate('+x+','+y+')"><path class="housing" d="'+shape+'"/>'+
      '<text class="groupTitle" text-anchor="middle" x="105" y="28">'+esc(name)+'</text>'+
      ids.map((i,j)=>{
        const [type,signal,role]=nodes[i];
        return '<g class="part" data-port="'+i+'" transform="translate(0,'+(40+60*j)+')" role="button" tabindex="0" aria-label="'+esc(signal+'，'+role)+'">'+
          '<title>'+esc(kinds[type]+' · '+signal+' · '+role)+'</title>'+
          '<path class="pinLine" d="M12 0H198"/><path class="symbol '+type+'" transform="translate(13 12) scale(.85)" d="'+icons[type]+'"/>'+
          '<text x="48" y="20" class="unitName">'+esc(signal)+'</text>'+
          '<text x="48" y="43" class="sample"></text></g>';
      }).join('')+'</g>';
  };
  panel.innerHTML='<div class="lessonHead"><small>算法实例　/　硬件逐拍</small><h2>'+esc(title)+'</h2><p class="question">'+esc(model.question)+'</p><details><summary>输入与时序假设</summary><p>'+esc(note)+'</p></details></div>'+
    '<div class="hwControls"></div><div class="reason" aria-live="polite"></div>'+
    '<div class="schematic" tabindex="0"><svg viewBox="0 0 '+size.join(' ')+'" role="group"><title>'+esc(title)+'</title><desc>① 阅读当拍计算。② 沿箭头观察并行读写。③ 选择单元检查输入与反馈。</desc>'+
    '<defs>'+markers.map((c,i)=>'<marker id="pin'+i+'" markerWidth="9" markerHeight="9" refX="8" refY="4.5" markerUnits="userSpaceOnUse" orient="auto"><path fill="'+c+'" d="M0 0L9 4.5L0 9Z"/></marker>').join('')+'</defs>'+
    '<g class="routing">'+wires.map(drawWire).join('')+'</g>'+groups.map(unit).join('')+'</svg></div>'+
    '<div class="key">实线传数据　┄ 控制与地址　<b>● 本拍活动</b>　<strong>Ⅱ 等待</strong>　灰字为单元职责　<button class="zoom">放大图纸</button></div>'+
    '<div class="narrowValues"></div><div class="probe"></div><details class="steps"><summary>展开完整算例 · '+frames.length+' 拍推导</summary>'+frames.map((f,i)=>'<button><b>T'+(i+origin)+'</b> '+esc(f[2])+'</button>').join('')+'</details>';
  if(model.selector){
    const diagram=panel.querySelector('.schematic');
    diagram.classList.add('arbiter');
    diagram.querySelector('svg').insertAdjacentHTML('beforeend',
      '<g fill="#dceff5" font-size="17"><text x="454" y="48">① 只读 C3，完成位从左到右为 P2、P1、P0</text>'+
      '<text x="454" y="85">② 发 P2 的条件为 P1 = 1 且 P0 = 1</text>'+
      '<text x="454" y="122" fill="#ffce84" class="gateStatus"></text>'+
      '<text x="726" y="294" text-anchor="middle">许可</text>'+
      '<text x="889" y="379">返回</text><text x="708" y="590">组号</text>'+
      '<text x="388" y="540" text-anchor="middle">新和</text>'+
      '<text x="165" y="619">③ 最后一组写回后，置 C3 的 P1 完成位</text></g>');
  }
  const parts=all('#hardware .part').sort((a,b)=>a.dataset.port-b.dataset.port),nets=all('#hardware .net'),steps=all('#hardware .steps button');
  const probe=select('#hardware .probe'),sheet=select('#hardware .schematic');
  let selected=-1;
  function inspectPart(t){
    const [values,active]=frames[t];
    const ids=selected<0?active:edges.map((e,i)=>i).filter(i=>edges[i].slice(0,2).includes(selected));
    probe.innerHTML=(selected<0?'<b>当拍通路</b>　点图中单元查看端口':('<button>返回当拍通路</button>　<b>'+esc(kinds[nodes[selected][0]]+' · '+nodes[selected][1]+' · '+nodes[selected][2])+'</b>'))+
      '<div>'+ids.map(i=>{
        const [a,b,name]=edges[i];
        return '<span class="'+(active.includes(i)?'fired':'')+'">'+esc(nodes[a][1])+' → <b>'+esc(name)+'</b> → '+esc(nodes[b][1])+'</span>';
      }).join('')+'</div>';
    if(selected>=0)probe.querySelector('button').onclick=()=>{selected=-1;paint(t)};
  }
  function paint(t){
    const [values,active,why]=frames[t];
    select('#hardware .reason').innerHTML='<b>T'+(origin+t)+'</b><span>'+esc(why)+'</span>';
    if(model.selector)panel.querySelector('.gateStatus').textContent=
      origin+t===151?'本拍收齐 16 组，拍末置位，T152 放行':
      origin+t<152?'缺 P1，已收 '+values[10]+' 组，距放行还有 '+(152-origin-t)+' 拍':'P1 和 P0 都已完成，正在读取 P2';
    parts.forEach((g,i)=>{
      const v=values[i],s=state(v);
      g.dataset.mode=s;
      g.classList.toggle('picked',selected===i);
      const el=g.querySelector('.sample');
      el.textContent=v==null?nodes[i][2]:label[s]+' '+value(v);
      el.removeAttribute('textLength');
      if(el.textContent.replace(/[^\x00-\xff]/g,'xx').length>14){
        el.setAttribute('textLength',148);el.setAttribute('lengthAdjust','spacingAndGlyphs');
      }
    });
    all('#hardware .assembly').forEach((g,i)=>{
      g.classList.toggle('lit',groups[i].ids.some(id=>values[id]!=null));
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
  return player;
}

// The chapter view delegates every action to the example's one player.
function mountTailControl(){
  const panel=$('hardware'),figure=()=>$('p17-e0');
  panel.classList.add('tailMirror');
  panel.innerHTML='<h2>C3 尾段控制 · 为什么 T152 才能读 P2？</h2>'+
    '<div class="ctrlTools"><button data-input="0">竖直边界</button><button data-input="1">水平边界</button>'+
    '<label>λ <output></output> <input type="range" min="0" max="4" step=".01" aria-label="控制图每比特代价"></label>'+
    '<button class="ctrlGoto">在算例中对照其他视图 ↗</button></div>'+
    '<div class="ctrlTools"><button class="ctrlPlay">▶ 播放</button><button data-move="-1">−1</button><button data-move="1">+1</button>'+
    '<input class="ctrlTime" type="range" min="0" max="175" aria-label="控制图时钟"><b></b></div><div class="ctrlCopy"></div>';
  const one=q=>panel.querySelector(q),clock=()=>figure().sharedClock;
  const play=()=>one('.ctrlPlay').textContent=figure().querySelector('.localControls button').textContent;
  const observer=new MutationObserver(play);
  let current;
  root.syncControl=(f,model,t)=>{
    if(current!==f){
      observer.disconnect();
      current=f;
      observer.observe(f.querySelector('.cycleControls'),{attributes:true,attributeFilter:['class']});
    }
    one('.ctrlTime').value=t;
    one('b').textContent='T '+t+' / 175';
    one('output').value=model.lambda;
    one('label input').value=model.lambda;
    const copy=one('.ctrlCopy'),left=copy.querySelector('.ctrlSheet')?.scrollLeft;
    copy.replaceChildren(f.querySelector('.rdControl').cloneNode(true));
    if(left)one('.ctrlSheet').scrollLeft=left;
    panel.querySelectorAll('[data-input]').forEach(b=>b.setAttribute('aria-pressed',
      String((f.dataset.scene==='horizontal')===Boolean(+b.dataset.input))));
    one('.ctrlPlay').textContent=f.querySelector('.localControls button').textContent;
  };
  one('.ctrlTime').oninput=e=>clock().go(+e.target.value);
  one('label input').oninput=e=>{
    const slider=figure().querySelector('.rdTune input');
    slider.value=e.target.value;
    slider.dispatchEvent(new Event('input'));
  };
  panel.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    const f=figure();
    if(b.dataset.pan!=null)return controlPan(b);
    if(b.matches('.ctrlPlay'))f.querySelector('.localControls button').click();
    if(b.matches('.ctrlZoom'))panel.classList.toggle('controlFit');
    if(b.matches('.ctrlGoto')){
      f.querySelector('.demo').open=true;
      f.querySelector('[data-pane="7"]').click();
      f.querySelector('.cycleControls').scrollIntoView();
    }
    if(b.dataset.input!=null)f.querySelectorAll('.calcPick button')[+b.dataset.input].click();
    if(b.dataset.move)clock().go(clock().time+Number(b.dataset.move));
    if(b.dataset.at!=null)clock().go(+b.dataset.at);
  };
  const go=i=>clock().go(i+chapter.hardware.origin);
  go(0);
  return {go,halt:()=>clock().halt()};
}
