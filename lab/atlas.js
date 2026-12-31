const $=id=>root.getElementById(id);
const select=s=>root.querySelector(s);
const all=s=>[...root.querySelectorAll(s)];
const chapter=book[page];
let tick,limit,timer,paths=[],visible=[];
function stop(){clearInterval(timer);timer=null;$('play').textContent='▶ 播放'}
function play(){
  claimClock(stop);
  localStop();
  stop();
  if(tick===limit) setTick(0);
  $('play').textContent='Ⅱ 暂停';
  const amount=chapter.time?Math.max(1,Math.floor(limit/380)):1;
  timer=setInterval(()=>setTick(tick+amount),(chapter.time?65:1450)/Number($('speed').value));
}
$('speed').onchange=()=>{if(timer) play()};
$('play').onclick=()=>timer?stop():play();
$('next').onclick=()=>jump(tick+1);
$('back').onclick=()=>jump(tick-1);
$('start').onclick=()=>jump(0);
$('seek').oninput=()=>jump(Number($('seek').value));
function jump(t){stop();setTick(t)}
function setTick(t){
  tick=Math.min(limit,Math.max(0,t));
  $('seek').value=tick;
  if(tick===limit)stop();
  if(chapter.time) updateTime(); else updateMap();
}
function map(){
  const {nodes,links,trace}=chapter;
  // Keep main-path labels beside their links. Give each nonlocal dependency
  // a separate return track and distinct ports at both ends.
  const side=links.filter(([a,b])=>b!==a+1);
  const width=580+side.length*43,height=44+nodes.length*77;
  const cy=i=>74+i*77;
  const yPort=(link,i)=>{
    const ports=side.filter(([a,b])=>a===i||b===i);
    return cy(i)+12*(ports.indexOf(link)-(ports.length-1)/2);
  };
  const label=(x,y,v,size=15,fill='#26495e')=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="'+size+'" fill="'+fill+'">'+esc(v)+'</text>';
  paths=links.map(link=>{
    const [a,b,name]=link,k=side.indexOf(link);
    const x=552+43*k,y=yPort(link,a),v=yPort(link,b);
    const d=k<0?'M160 '+(cy(a)+24)+'V'+(cy(b)-26):'M506 '+y+'H'+x+'V'+v+'H509';
    const description=k<0?label(216,cy(a)+44,name,14):
      '<g transform="translate('+(x+16)+' '+((y+v)/2)+') rotate('+(v<y?-90:90)+')">'+
      label(0,5,name,14,v<y?'#744690':'#1c5679')+'</g>';
    return '<g class="route"><path class="edge '+(b<a?'returnPath':'')+'" d="'+d+'" marker-end="url(#arrow)"><title>'+
      esc(nodes[a][0]+' → '+name+' → '+nodes[b][0])+'</title></path>'+description+'</g>';
  });
  const header=label(82,23,'步骤',14)+label(179,23,'处理单元',14)+label(368,23,'当前值 / 最近结果',14)+label(556,23,'支路',14);
  const units=nodes.map(([name,role,out],i)=>{
    const store=/存储|缓冲|缓存|快照|暂存|队列|入口表|查表/.test(name);
    const choose=/选|判断|判定|门控|仲裁|比较|决策/.test(name);
    const shape=store?'M30 -15h36v30H30ZM30 -5h36M30 5h36M42 -15v30':
      choose?'M30 -17L63 -9V9L30 17ZM19 -9H30M19 9H30M63 0H74M46 -23V-13':
      'M32 0a16 16 0 1 0 32 0a16 16 0 1 0 -32 0M40 0H56M50 -6L56 0L50 6';
    return '<g class="node" role="button" tabindex="0" aria-label="'+esc(name+'，'+role)+'" transform="translate(0,'+cy(i)+')">'+
      '<rect x="8" y="-24" width="498" height="48" rx="4"/><path d="'+shape+'" fill="none" stroke="#27647a" stroke-width="2"/>'+
      label(87,6,two(i+1),15,'#526b77')+label(180,-3,name,16)+label(180,16,role,13,'#486879')+
      '<path d="M263 -17V17" stroke="#b4c8d2"/><text class="value" x="380" y="6" text-anchor="middle" font-size="17">'+esc(out)+'</text></g>';
  });
  $('diagram').innerHTML='<div class="routeBoard"><svg class="map" role="group" aria-label="算法路径和反馈" viewBox="0 0 '+width+' '+height+'" style="min-width:'+Math.ceil(width*.88)+'px"><defs><marker id="arrow" markerWidth="5" markerHeight="5" refX="5" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="#386179"/></marker></defs>'+
    header+paths.join('')+units.join('')+'</svg></div>';
  $('detail').innerHTML='<b>端口与反馈路径</b><p class="note">自上而下读主路径，右侧实线为分支，紫色虚线为回传。无连接点的交叉不相连。点单元跳到首次访问，点下方端口定位连接。每步是一次逻辑操作，多步可落在同一拍。</p><div class="ports">'+links.map(([a,b,label])=>'<button>'+esc(nodes[a][0])+' → '+esc(nodes[b][0])+'　· '+esc(label)+'</button>').join('')+'</div><p id="inspect"></p>';
  all('.ports button').forEach((btn,i)=>btn.onclick=()=>{
    stop();
    const [a,b,label]=links[i];
    $('inspect').textContent=nodes[a].join(' · ')+' → '+label+' → '+nodes[b].join(' · ');
    all('#diagram .edge').forEach((line,j)=>line.classList.toggle('hot',i===j));
  });
  all('#diagram .node').forEach((g,i)=>{
    g.onclick=()=>{
      const n=trace.findIndex(s=>s[0]===i);
      if(n>=0) jump(n); else stop();
      $('inspect').textContent=nodes[i].join(' · ');
    };
    g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();g.onclick()}};
  });
  limit=trace.length-1;
}
function updateMap(){
  const {trace,nodes,links}=chapter;
  const [active,token,note]=trace[tick];
  const history=trace.slice(0,tick);
  all('#diagram .node').forEach((g,i)=>{
    const prior=history.findLast(s=>s[0]===i);
    g.classList.toggle('active',i===active);
    g.classList.toggle('done',i!==active && !!prior);
    g.querySelector('.value').textContent=i===active?token:prior?prior[1]:nodes[i][2];
  });
  all('#diagram .edge').forEach((line,i)=>{
    const [a,b]=links[i];
    line.classList.toggle('hot',b===active && history.some(s=>s[0]===a));
  });
  const board=select('.routeBoard');
  if(board.scrollLeft>0)board.scrollLeft=0;
  $('clock').textContent='步骤 '+(tick+1)+' / '+(limit+1);
  $('caption').innerHTML='<b>'+esc(nodes[active][0])+'　'+esc(token)+'</b>'+esc(note);
}
// The long chart shows complete intervals. The wave window is the exact
// Boolean occupancy of those intervals, not an inferred ready/valid bus.
let occupancy=[];
function drawOccupancy(){
  const plot=$('occupancy');
  if(!plot.clientWidth)return;
  plot.innerHTML=timingSvg({rows:occupancy,width:Math.max(224,plot.clientWidth),tick:Math.min(tick,limit-1),title:'按区间复算的逐拍占用'});
  $('occupationNote').textContent=tick===limit?'T'+limit+' 是完成边界。图中停在最后一拍 T'+(limit-1)+'。':
    'T'+tick+'　高电平表示该拍处于所列区间。波形从原始区间推导，点采样沿跳拍。';
}
function timeline(){
  const {tracks,note}=chapter.time;
  limit=Math.max(...tracks.flatMap(t=>t.bars.map(b=>b[1])));
  visible=[];
  const events=[...new Set(tracks.flatMap(t=>t.bars.flatMap(b=>b.slice(0,2))))].sort((a,b)=>a-b);
  const lanes=page===5?['CU8','CU16','CU32','CU64']:page===13||page===14?['序列 1 输入','序列 1 输出','序列 2 输入','序列 2 输出']:['输入端','计算 / 等待','输出端'];
  const axis=Array.from({length:9},(_,i)=>'<i style="left:'+100*Math.round(limit*i/8)/limit+'%">'+Math.round(limit*i/8)+'</i>').join('');
  const ruler='<div class="lane ruler"><span>时钟 T</span><div>'+axis+'</div></div>';
  const phase=(name,label)=>/停顿|stall/i.test(label)?'pause':page===5?(name.includes('理想')?'out':'in'):
    (/输入/.test(name+label)?'in':/输出/.test(name+label)?'out':'delay');
  $('diagram').innerHTML='<div id="bus">'+lanes.map(name=>'<div>'+name+'<b></b></div>').join('')+'</div><div id="tracks">'+ruler+tracks.map(({name,bars},i)=>
    '<div class="lane"><span>'+esc(name)+'</span><div class="rail">'+bars.map(([a,b,label],j)=>{
      visible.push([a,b,name,label]);
      const title=label+' ['+a+', '+b+')';
      const compact=label.startsWith('#')?label.split(' ')[0]:/停顿|Stall/.test(label)?'停':/输入/.test(label)?'入':/输出/.test(label)?'出':/运算|潜伏/.test(label)?'算':'';
      const px=(b-a)/limit*$('diagram').clientWidth*0.72;
      const tag=px>label.length*10?label:px>=compact.length*7?compact:'';
      return '<button class="bar '+phase(name,label)+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" style="left:'+100*a/limit+'%;width:'+100*(b-a)/limit+'%">'+esc(tag)+'</button>';
    }).join('')+'<i class="cursor"></i></div></div>').join('')+'</div>';
  all('#diagram .bar').forEach((bar,i)=>bar.onclick=()=>jump(visible[i][0]));
  const bands=page===5?tracks.map(t=>t.name):[13,14].includes(page)?[...lanes,'序列 1 停顿','序列 2 停顿']:['输入','计算 / 等待','输出','显式停顿'];
  occupancy=bands.map(name=>({name,type:'bit',values:Array(limit).fill(0)}));
  for(const [a,b,name,label] of visible){
    const k=phase(name,label);
    let index=['in','delay','out','pause'].indexOf(k);
    if(page===5)index=bands.indexOf(name);
    if([13,14].includes(page)){
      index=tracks.findIndex(t=>t.name===name);
      if(k==='pause')index=4+Math.floor(index/2);
    }
    occupancy[index].values.fill(1,a,b);
  }
  occupancy=occupancy.filter(r=>r.values.includes(1));
  const legend=page===5?'绿色为双约束，蓝色为理想调度。':'绿色输入，蓝色输出，灰色运算或潜伏，斜纹表示显式停顿。';
  $('detail').innerHTML='<b>时序来源与边界</b><p>'+legend+esc(note)+' 每段按左闭右开读取。拖动进度条或点选条带定位起点，方向按钮每次移动一拍。播放较长轨迹时按比例采样。</p><button id="prevEvent">上一边界</button> <button id="nextEvent">下一边界</button><p id="inspect"></p>';
  $('detail').insertAdjacentHTML('beforeend','<h3>区间占用 · 逐拍放大</h3><p id="occupationNote"></p><div id="occupancy"></div>');
  $('occupancy').onclick=e=>{if(e.target.dataset.time!=null)jump(+e.target.dataset.time)};
  let w=0;
  new ResizeObserver(()=>{
    if(w!==$('occupancy').clientWidth){w=$('occupancy').clientWidth;drawOccupancy()}
  }).observe($('occupancy'));
  $('prevEvent').onclick=()=>jump(events.findLast(n=>n<tick)??0);
  $('nextEvent').onclick=()=>jump(events.find(n=>n>tick)??limit);
}
function updateTime(){
  drawOccupancy();
  const active=[];
  const ports=all('#bus b').map(()=>[]);
  all('#diagram .bar').forEach((bar,i)=>{
    const [a,b,name,label]=visible[i], on=a<=tick && tick<b;
    bar.classList.toggle('now',on);
    if(on){
      active.push(name+' · '+label+' ['+a+', '+b+')');
      const port=page===5?['CU8','CU16','CU32','CU64'].findIndex(k=>name.includes(k)):
        [13,14].includes(page)?chapter.time.tracks.findIndex(t=>t.name===name):
        /输入|Stall/.test(label)?0:/输出/.test(label)?2:1;
      ports[port].push(page===5?name.split(' ')[0]:[13,14].includes(page)?label:/Stall/.test(label)?'停顿':name.split(' (')[0]);
    }
  });
  all('#diagram .cursor').forEach(c=>c.style.left=100*tick/limit+'%');
  all('#bus b').forEach((b,i)=>{
    b.textContent=ports[i].join(' · ')||'空闲';
    b.parentNode.classList.toggle('live',!!ports[i].length);
  });
  $('clock').textContent='T = '+tick+' / '+limit;
  $('caption').innerHTML='<b>'+active.length+' 条活动轨道</b>'+esc(active.join('　')||(tick===limit?'全部区间结束':'该拍无活动条带'));
}
  $('eyebrow').textContent='CODEC LAB　/　'+two(order.indexOf(page)+1)+'　/　'+chapter.file.split('/')[1].toUpperCase();
  select('h1').textContent=course[page][0];
  $('diagram').scrollLeft=0;
  $('intro').textContent=course[page][1];
  $('engineering').textContent=chapter.intro;
  for(const key of ['example','check']) $(key).textContent=chapter[key];
  $('kind').textContent=chapter.time?'原始流水时序 · 周期':'算法数据流 · 教学轨迹';
  chapterBody();
  let hw,lastPort,lastTime,wide;
  function prepare(){
    if(hw)return hw;
    if(tick==null){
      if(chapter.time)timeline();else map();
      $('seek').max=limit;
      jump(0);
      specialViews();
    }
    $('hardware').style.minHeight='';
    if(page===17){
      const slot=$('p17-e0').parentElement;
      const resume=slot.firstElementChild.snapshot||slot.firstElementChild.dataset.tick!=null;
      const f=slot.load(),t=f.sharedClock.time;
      hw=mountTailControl();
      if(resume)f.sharedClock.go(t);
    }else{
      hw=renderHardware(chapter.hardware,lastTime??null);
      if(lastPort!=null)select('.part[data-port="'+lastPort+'"]').dispatchEvent(new MouseEvent('click'));
      if(wide)select('#hardware .zoom').click();
    }
    return hw;
  }
  const panels=$('references');
  panels.load=prepare;
  panels.release=()=>{
    if(!hw||panels.pinned)return;
    stop();
    if(panels.querySelector('.running'))localStop();
    if(page===17){
      hw.disconnect();
      const slot=$('p17-e0').parentElement,rect=slot.getBoundingClientRect();
      if(rect.bottom< -640||rect.top>innerHeight+640)slot.release();
    }else{
      hw.disconnect?.();
      lastPort=select('.part.picked')?.dataset.port;
      lastTime=hw.time+(chapter.hardware.origin||0);
      wide=!!select('.schematic.wide');
      if(localStop===hw.halt)localStop=()=>{};
      if(pause===hw.halt)pause=()=>{};
    }
    const panel=$('hardware');
    panel.style.minHeight=panel.offsetHeight+'px';
    panel.onclick=null;
    panel.replaceChildren();
    hw=null;
  };
  nearby.observe(panels);
  $('jumpSpecial').textContent=chapter.time?'区间明细':page===20?'FLOW 八路回放':'专项动画';
  $('jumpSpecial').href='#p'+page+'-view';

  $('source').href=chapter.file;
  const next=order[(order.indexOf(page)+1)%order.length];
  $('nextPage').href='#p'+next;$('nextPage').textContent=course[next][0]+' →';

if(page===order.at(-1)){
  $('nextPage').href='#basics';
  $('nextPage').textContent='进入配套实验 →';
}
all('.anchors a:not(#jumpSpecial),footer a:first-child').forEach(a=>a.onclick=e=>{
  e.preventDefault();
  if(a.hash!=='#reader')prepare();
  select(a.hash).scrollIntoView();
});
return {root,$,select,all,chapter,prepare,get hw(){return prepare()},stop,jump,get tick(){return tick},get timer(){return timer},get limit(){return limit},get visible(){return visible}};
