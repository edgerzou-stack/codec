'use strict';
function renderHardware(model,startTick){
  const panel=$('hardware');
  const {title,note,frames,nodes:groups,signals:nodes,size,edges,wires,origin=0}=model;
  const kinds={reg:'寄存器',mem:'存储',mux:'选择',ctl:'控制',alu:'运算'};
  const {label:caption,wire,box,path,op,reg,mux,decoder}=circuitSvg();
  const ink='#1e4154',data='#16579a',check='#7d5098',off='#7c93a5',run='#006e64',wait='#ab4c09';
  // Operator markings are indexed by actual netlist signal, not by the order
  // in which the floorplan groups happen to be drawn.
  const operators=arithmeticPath(page);
  const intra=page===6;
  const sheetSize=intra?[980,705]:size;
  const control=([a,b,name])=>intra&&['方向','模式'].includes(name)||nodes[a][0]==='ctl'||/许可|使能|就绪|允许|有效|阻塞|释放|握手|冻结|地址|选择|启动|准入|空闲|决定|计时|更新预约|切区|控制|索引|换项|到期|仲裁|完成|标签|槽号|清零|读完|确认|组号/.test(name);
  const symbol=i=>(operators[i]||'ALU').replaceAll('|',' → ');
  const styles=`<style>
  #hardware.logic{background:white;color:#193e51;border:1px solid #bfcfda;border-radius:10px}
  .logic .hwTrace:not(:empty){padding:12px;background:#f5f9fa;border-top:1px solid #c9d8e0;overflow-wrap:anywhere;color:#173e53}
  .logic .hwTrace .stOps{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
  .logic .hwTrace b{margin-right:auto}
  .logic .hwTrace p{font-size:14px;margin:5px 0;color:#075d57;min-height:2em}
  .logic .hwTrace .stOps button{font-size:13px;padding:5px 10px}
  .logic .hwTrace [aria-pressed=true]{background:#173e53;color:white}
  .logic .hwTrace small{color:#496473}
  .logic .lessonHead :is(h2,.question,summary,p){color:#173d50}
  .logic .lessonHead small,.logic .steps summary,.logic .key b,.logic .probe .fired b{color:#006e64}
  .logic .key strong{color:#a7490b}
  .logic .hwControls{background:#f2f7f8}
  .logic .hwControls .localControls button:first-child{background:#08685f;color:white}
  .logic .schematic{background:white;overscroll-behavior-x:contain}
  .logic .schematic svg{min-width:var(--sheet);height:auto;cursor:default}
  .logic .schematic.wide svg{min-width:0}
  .logic .schematic.intra:not(.wide) svg{min-width:min(810px,100%)}
  @media(max-width:740px){.logic .schematic.intra:not(.wide) svg{min-width:810px}}
  .logic .schematic:not(.intra):not(.wide) svg{min-width:min(900px,100%)}
  @media(max-width:1000px){.logic .schematic:not(.intra):not(.wide) svg{min-width:900px}}
  .logic .schematic .routing,.logic .schematic .net{pointer-events:none}
  .logic .schematic.intra [data-math]{font-family:ui-monospace,monospace}
  .logic .schematic.intra .part[data-mode=idle] .sample{font-size:15px}
  .logic .net .halo{stroke:white;stroke-width:6}
  .logic .net.linked .halo{stroke:#e4b1fb;stroke-width:7}
  .logic .net .wire{stroke:#8297a5;stroke-width:1.8}
  .logic .net.control .wire{stroke:#9f89bd;stroke-dasharray:6 3}
  .logic .net.live .wire{stroke:#00796d;stroke-width:3}
  .logic .net.blocked .wire{stroke:#ad4c0b}
  .logic .net.live:not(.blocked) .pulse{stroke:#d2fff9;stroke-width:2}
  .logic .part{--tone:#526e7f;--base:#f7fafc}
  .logic .part[data-mode=work]{--tone:#006e64;--base:#e1f5ef}
  .logic .part[data-mode=out]{--tone:#1a529c;--base:#e9f1fd}
  .logic .part[data-mode=hold]{--tone:#a44708;--base:#fff2d5}
  .logic .part[data-mode=bubble]{--tone:#a93e4b;--base:#ffebef}
  .logic .part .unitName{font:600 16px system-ui;fill:#163b52}
  .logic .part .sample{font:700 17px ui-monospace,monospace}
  .logic .part[data-mode=idle] .sample{font:14px system-ui;fill:#597182}
  .logic .part .shell{stroke:var(--tone);fill:var(--base);stroke-width:1.5}
  .logic .part:is(.picked,:hover,:focus-visible) .shell{stroke:#7646ac;stroke-width:3}
  .logic .key,.logic .probe,.logic .steps{border-color:#c9d8e0}
  .logic .narrowValues div,.logic .probe span{background:#edf3f8;color:#25445a}
  .logic .narrowValues b{color:#00685c}
  .logic .portView{overflow:auto;overscroll-behavior-x:contain;background:#fafcfd;border:1px solid #dce7ec;margin:8px 0}
  .logic .portView svg{display:block;width:100%;height:auto;min-width:730px}
  .logic .portView g[role=button]{cursor:pointer}
  .logic .portView g[role=button]:is(:hover,:focus-visible) rect{stroke:#7646ac;stroke-width:3}
  .logic .portList{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}
  .logic .portList button{font-size:12px}
  .logic .portList button[aria-pressed=true]{background:#145486;color:white}
  </style>`;
  panel.classList.add('logic');
  const state=v=>({'!':'hold','~':'bubble','=':'out'}[String(v)[0]]||(v==null?'idle':'work'));
  const label={work:'●',hold:'等待',bubble:'气泡',out:'输出',idle:'—'};
  const value=v=>String(v??'').replace(/^[!~=]/,'');
  const markers=[off,run,wait];
  const drawWire=(points,i)=>{
    const [a,b,name]=edges[i],d='M'+points.map(p=>p.join(' ')).join('L');
    return '<g class="net'+(control(edges[i])?' control':'')+'" data-i="'+i+'"><title>'+esc(nodes[a][1]+' → '+name+' → '+nodes[b][1])+'</title>'+
      '<path class="halo" d="'+d+'"/><path class="wire" d="'+d+'" marker-end="url(#pin0)"/><path class="pulse" d="'+d+'"/></g>';
  };
  panel.innerHTML=styles+'<div class="lessonHead"><small>算法实例　/　硬件逐拍</small><h2>'+esc(title)+'</h2><p class="question">'+esc(model.question)+'</p><details><summary>输入与时序假设</summary><p>'+esc(note)+'</p></details></div>'+
    '<div class="hwControls"></div><div class="reason" aria-live="polite"></div>'+
    '<div class="schematic'+(intra?' intra':'')+'" style="--sheet:'+Math.ceil(sheetSize[0]*.81)+'px" tabindex="0"><svg viewBox="0 0 '+sheetSize.join(' ')+'" role="group" aria-label="'+esc(title)+'"><desc>① 阅读当拍计算。② 沿箭头观察并行读写。③ 选择单元检查输入与反馈。</desc>'+
    '<defs>'+markers.map((c,i)=>'<marker id="pin'+i+'" markerWidth="9" markerHeight="9" refX="8" refY="4.5" markerUnits="userSpaceOnUse" orient="auto"><path fill="'+c+'" d="M0 0L9 4.5L0 9Z"/></marker>').join('')+'</defs>'+
    (intra?intraCircuit(model,drawWire,circuitSvg()):chapterSheet(model,drawWire,circuitSvg()))+'</svg></div>'+
    '<div class="key">实线传数据　┄ 控制与地址　<b>● 本拍活动</b>　<strong>Ⅱ 等待</strong>　灰字为单元职责　<button class="zoom">查看全图</button></div>'+
    '<div class="narrowValues"></div><div class="hwTrace"></div><div class="probe"></div><details class="steps"><summary>展开完整算例 · '+frames.length+' 拍推导</summary>'+frames.map((f,i)=>'<button><b>T'+(i+origin)+'</b> '+esc(f[2])+'</button>').join('')+'</details>';
  const parts=all('#hardware .part').sort((a,b)=>a.dataset.port-b.dataset.port),nets=all('#hardware .net'),steps=all('#hardware .steps button');
  const probe=select('#hardware .probe'),sheet=select('#hardware .schematic');
  let selected=-1;
  const trace=select('#hardware .hwTrace');
  if(!intra){
    const jump=document.createElement('button');
    jump.textContent='同步波形 ↓';
    jump.onclick=()=>trace.scrollIntoView({block:'center'});
    select('#hardware .key').append(jump);
  }
  let mode=panel.dataset.waveMode||'spec';
  function plot(t){
    const focus=selected<0?firstTap:selected;
    const {rows,quiet}=sheetSignals(model,focus);
    const codes=new Map(),labels=new Map();
    function compact(v){
      if(v==null||String(v).replace(/[^ -~]/g,'xx').length<=5)return v;
      if(!codes.has(v)){
        const id='@'+(codes.size+1);
        codes.set(v,id);labels.set(id,v);
      }
      return codes.get(v);
    }
    const width=Math.max(224,Math.floor(trace.clientWidth||panel.clientWidth)-24);
    const svg=timingSvg({rows:rows.map(r=>({...r,values:r.values.map(compact)})),first:origin,tick:t+origin,
      mode,width,decode:v=>labels.get(v)??v,title:nodes[focus][1]+' · T'+(t+origin)});
    const tab=(m,text)=>'<button data-format="'+m+'" aria-pressed="'+(mode===m)+'">'+text+'</button>';
    const values=rows.filter(r=>r.type==='bus'&&r.values[t]!=null).map(r=>esc(r.name+' '+r.values[t]));
    trace.dataset.tick=t+origin;
    trace.dataset.port=focus;
    trace.innerHTML='<div class="stOps"><b>'+esc(nodes[focus][1])+'　T'+(t+origin)+'</b>'+
      tab('spec','Spec 时序图')+tab('debug','Verdi 风格波形')+
      '<button data-prev>−1</button><button data-next>+1</button><button data-return>回到电路 ↑</button></div><p>'+ (values.join('　')||'当前探针无数据记录')+'</p>'+svg+
      (labels.size?'<p>'+Array.from(labels,([key,v])=>esc(key+' = '+v)).join('　')+'</p>':'')+
      (quiet.length?'<p>本窗口未记录活动，保留图中连线并省略波形行　'+esc(quiet.join('、'))+'</p>':'')+
      '<small>点击电路单元选择探针，点击波形定位采样沿。入、出表示连线在本拍被标记，等待另列。紫线表示寄存器沿后记录。灰区无观测值。</small>';
  }
  trace.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.hasAttribute('data-prev'))player.go(player.time-1);
    if(b.hasAttribute('data-next'))player.go(player.time+1);
    if(b.dataset.time!=null)player.go(Number(b.dataset.time)-origin);
    if(b.dataset.format){
      mode=panel.dataset.waveMode=b.dataset.format;
      plot(player.time);
    }
    if(b.hasAttribute('data-return'))sheet.scrollIntoView({block:'center'});
  };
  // A stable tap per chapter. Display neighbours' own sampled values, not
  // assumed bus payloads. An unobserved port is never interpreted as a zero.
  const firstTap={1:10,2:7,3:7,4:8,5:7,6:5,7:3,8:3,9:7,10:5,11:9,12:9,13:9,14:5,15:6,16:9,18:7,19:7,20:9,21:3,22:2}[page];
  function localCircuit(t,i){
    const [values,active]=frames[t];
    const [type,name,role]=nodes[i];
    const via=edges.map((e,j)=>j);
    const left=via.filter(j=>edges[j][1]===i),right=via.filter(j=>edges[j][0]===i);
    const extent=Math.max(2,left.length,right.length);
    const y=45+extent*35;
    const sample=j=>values[j]==null?'—':label[state(values[j])]+' '+value(values[j]);
    const color=j=>({idle:off,work:run,out:data,hold:wait,bubble:'#ad3346'})[state(values[j])];
    const c=color(i);
    const choices={
      reg:()=>reg(376,y,128,'寄存器','D  →  Q',c),
      mem:()=>box(376,y-32,128,64,c,'#edf4f8')+path('M376 '+(y-16)+'h128M376 '+(y+16)+'h128M398 '+(y-32)+'v64',c,1)+caption(451,y+5,'存储读写',16,c),
      mux:()=>mux(376,y,128,88,'选择',c),
      ctl:()=>decoder(376,y,128,'控制',name,c),
      alu:()=>operators[i].includes('|')?box(376,y-24,128,48,c,'#f4fafc')+caption(440,y+5,symbol(i),14,c):op(440,y,symbol(i),c,29)
    };
    const body=choices[type]();
    const side=(list,direction)=>list.map((j,k)=>{
      const [a,b,net]=edges[j],inbound=direction===1,other=inbound?a:b;
      const yd=(k-(list.length-1)/2),yy=y+yd*70,pin=y+yd*Math.min(12,38/Math.max(1,list.length-1));
      const start=inbound?180:700;
      const x=type==='alu'&&!operators[i].includes('|')?440-direction*Math.sqrt(29**2-(pin-y)**2):440-direction*64;
      const bend=inbound?338-12*Math.abs(yd):542+12*Math.abs(yd);
      const points=yy===pin?[start,yy,x,pin]:[start,yy,bend,yy,bend,pin,x,pin];
      const trace=active.includes(j)?([a,b].some(h=>state(values[h])==='hold')?wait:run):off;
      const route=inbound?points:yy===pin?[x,pin,start,yy]:[x,pin,bend,pin,bend,yy,start,yy];
      const xp=inbound?6:700;
      return '<g role="button" tabindex="0" data-touch="'+other+'" aria-label="追踪'+esc(nodes[other][1])+'">'+
        box(xp,yy-26,174,52,color(other),'white',3)+
        caption(xp+87,yy-5,nodes[other][1],15,ink)+caption(xp+87,yy+16,sample(other),16,color(other),700)+
        '<g'+(control(edges[j])?' stroke-dasharray="6 3"':'')+'>'+wire(route,trace,true,active.includes(j)?2.8:1.7)+'</g>'+
        caption(inbound?250:630,yy-7,net,14,trace,650)+'</g>';
    }).join('');
    const html=caption(93,23,'来源单元',15,ink)+caption(440,23,'T'+(origin+t)+'　'+name,18,ink,750)+caption(787,23,'下游单元',15,ink)+
      side(left,1)+side(right,-1)+body+caption(440,y-50,role,16,ink)+
      caption(440,y+63,sample(i),18,c,750)+
      (!left.length?caption(93,y,'外部输入或初值',15,off):'')+
      (!right.length?caption(787,y,'本级输出',15,off):'');
    return '<div class="portView"><svg viewBox="0 0 880 '+(y*2)+'" role="group" aria-label="端口关系及各单元当拍读数">'+html+'</svg></div>';
  }
  function inspectPart(t){
    const [,active]=frames[t];
    const ids=selected<0?active:edges.map((e,i)=>i).filter(i=>edges[i].slice(0,2).includes(selected));
    const tapped=selected<0?firstTap:selected;
    const keep=probe.querySelector('.portView')?.scrollLeft;
    probe.innerHTML=(selected<0?'<b>端口追踪</b>　点选单元，查看各端当拍值。灰线未激活，— 表示未记录。':('<button>返回当拍通路</button>　<b>'+esc(kinds[nodes[selected][0]]+' · '+nodes[selected][1]+' · '+nodes[selected][2])+'</b>'))+
      localCircuit(t,tapped)+
      '<div class="portList">'+nodes.map((n,i)=>'<button data-touch="'+i+'" aria-pressed="'+(tapped===i)+'">'+esc(n[1])+'</button>').join('')+'</div>'+
      '<div>'+ids.map(i=>{
        const [a,b,name]=edges[i];
        return '<span class="'+(active.includes(i)?'fired':'')+'">'+esc(nodes[a][1])+' → <b>'+esc(name)+'</b> → '+esc(nodes[b][1])+'</span>';
      }).join('')+'</div>';
    const detail=probe.querySelector('.portView');
    detail.scrollLeft=keep??(detail.scrollWidth-detail.clientWidth)/2;
    if(selected>=0)probe.querySelector('button').onclick=()=>{selected=-1;paint(t)};
    probe.querySelectorAll('[data-touch]').forEach(tap=>{
      tap.onclick=()=>{
        player.halt();
        selected=Number(tap.dataset.touch);
        paint(t);
        const el=parts[selected],a=el.getBoundingClientRect(),b=sheet.getBoundingClientRect();
        sheet.scrollLeft+=a.left-b.left+(a.width-b.width)/2;
      };
      if(tap.tagName==='g')tap.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();tap.onclick()}};
    });
  }
  function paint(t){
    const [values,active,why]=frames[t];
    select('#hardware .reason').innerHTML='<b>T'+(origin+t)+'</b><span>'+esc(why)+'</span>';
    if(intra){
      const logic=intraMath(model,t);
      for(const el of sheet.querySelectorAll('[data-math]')){
        el.textContent=logic[el.dataset.math];
        const count=el.textContent.replace(/[^\x00-\xff]/g,'xx').length;
        el.setAttribute('font-size',Math.min(16,Math.floor(el.dataset.measure/(0.64*count))));
      }
    }
    parts.forEach((g,i)=>{
      const v=values[i],s=state(v);
      g.dataset.mode=s;
      g.classList.toggle('picked',selected===i);
      const el=g.querySelector('.sample');
      el.textContent=v==null?nodes[i][2]:label[s]+' '+value(v);
      el.removeAttribute('textLength');
      if(el.textContent.replace(/[^\x00-\xff]/g,'xx').length>(intra?12:Math.floor((groups[i].w-18)/10.6))){
        el.setAttribute('textLength',intra?158:groups[i].w-18);el.setAttribute('lengthAdjust','spacingAndGlyphs');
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
    if(!intra)plot(t);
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
    e.target.textContent=sheet.classList.toggle('wide')?'恢复可读尺寸':'查看全图';
  };
  player.go(startTick===null?0:startTick-origin);
  if(!intra){
    let prior=trace.clientWidth;
    const resize=new ResizeObserver(()=>{
      if(trace.clientWidth&&prior!==trace.clientWidth){
        prior=trace.clientWidth;
        plot(player.time);
      }
    });
    resize.observe(trace);
    player.disconnect=()=>resize.disconnect();
  }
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
  return {go,halt:()=>clock().halt(),disconnect(){observer.disconnect();root.syncControl=null}};
}
