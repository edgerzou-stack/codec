'use strict';
const $=id=>document.getElementById(id);
const select=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const book=JSON.parse($('corpus').textContent);
const groups={'预测与残差':[6,3,4,5,20,19],'率失真决策':[10,8,9,11],'流水线对照':[13,14,12,15,16,17,18],'熵编码与环路':[1,21,2,22],'码率与缓冲':[7]};
const order=Object.values(groups).flat();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const two=n=>String(n).padStart(2,'0');
let chapter,page,tick,limit,timer,paths=[],visible=[];
const colors=['#74d5bd','#9dc2f2','#f6c279','#d7a6ed','#bcd992','#ff998c'];
const textIndex={};
for(const i of order){
  const scratch=document.createElement('template');
  scratch.innerHTML=book[i].sections.map(s=>s.name+' '+s.html+' '+s.paths.flat().join(' ')).join(' ');
  textIndex[i]=[book[i].title,book[i].intro,book[i].hardware.title,book[i].hardware.question,book[i].cycles.map(c=>c.question+' '+c.solution).join(' '),book[i].file,scratch.content.textContent].join(' ').toLowerCase();
}
function directory(){
  const q=$('find').value.trim().toLowerCase();
  select('nav').innerHTML=Object.entries(groups).map(([name,ids])=>{
    const list=ids.filter(i=>textIndex[i].includes(q));
    return list.length?'<h3>'+name+'</h3>'+list.map(i=>'<a class="'+(i===page?'on':'')+'" href="#p'+i+'">'+two(order.indexOf(i)+1)+'　'+esc(book[i].title)+'</a>').join(''):'';
  }).join('')||'无匹配章节';
}
$('find').oninput=directory;
function stop(){clearInterval(timer);timer=null;$('play').textContent='▶ 播放'}
function play(){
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
  const point=i=>[150+((Math.floor(i/3)%2)?2-i%3:i%3)*300,75+Math.floor(i/3)*160];
  const height=Math.ceil(nodes.length/3)*160;
  paths=links.map(([a,b,name],i)=>{
    const [x,y]=point(a),[u,v]=point(b);
    let d,lx,ly;
    if(x===u && Math.abs(v-y)>160){
      const side=x+(x>450?130:-130);
      const dir=x>450?1:-1;
      d='M'+(x+105*dir)+' '+y+'H'+side+'V'+v+'H'+(u+107*dir);
      return '<path class="edge" d="'+d+'" marker-end="url(#arrow)" style="stroke-dasharray:5 4"><title>'+esc(name)+'</title></path>';
    }else if(y===v && Math.abs(x-u)===300){
      const s=Math.sign(u-x);
      d='M'+(x+105*s)+' '+y+'H'+(u-107*s);lx=(x+u)/2;ly=y-9;
    }else if(x===u && Math.abs(v-y)===160){
      const s=Math.sign(v-y);
      d='M'+x+' '+(y+47*s)+'V'+(v-49*s);lx=x+55;ly=(y+v)/2+5;
    }else{
      const sy=v===y?(y>260?-1:1):Math.sign(v-y);
      const mid=y+sy*(60+i%3*6);
      const side=u+(u>x?-1:1)*(120+i%3*9);
      d='M'+(x+(u>x?56:-56))+' '+(y+sy*47)+'V'+mid+'H'+side+'V'+(v+sy*22)+'H'+(u+(u>x?-107:107));
      lx=(x+side)/2;ly=mid-4;
      return '<path class="edge" d="'+d+'" marker-end="url(#arrow)" style="stroke-dasharray:5 4"><title>'+esc(name)+'</title></path>';
    }
    return '<path class="edge" d="'+d+'" marker-end="url(#arrow)"/><text x="'+lx+'" y="'+ly+'" text-anchor="middle" font-size="13" fill="#c6e3eb">'+esc(name)+'</text>';
  });
  $('diagram').innerHTML='<svg class="map" role="group" aria-label="硬件数据流" viewBox="0 0 900 '+height+'"><defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#93cabb"/></marker></defs>'+paths.join('')+
    nodes.map(([name,role,out],i)=>{
      const [x,y]=point(i);
      return '<g class="node" role="button" tabindex="0" transform="translate('+x+','+y+')"><rect x="-105" y="-47" width="210" height="94" rx="12"/><text text-anchor="middle" fill="#f2faf8" font-size="18" font-weight="700" y="-16">'+esc(name)+'</text><text text-anchor="middle" fill="#bcd3dd" font-size="14" y="8">'+esc(role)+'</text><text class="value" text-anchor="middle" fill="#8de8ce" font-size="14" y="30">'+esc(out)+'</text></g>';
    }).join('')+'</svg>';
  $('detail').innerHTML='<b>端口与反馈路径</b><p class="note">选模块跳到该数据首次经过的位置。每步表示一次逻辑操作，多个步骤可以映射到同一拍。点击连接查看两端职责。</p><div class="ports">'+links.map(([a,b,label])=>'<button>'+esc(nodes[a][0])+' → '+esc(nodes[b][0])+'　· '+esc(label)+'</button>').join('')+'</div><p id="inspect"></p>';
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
  const board=$('diagram'), node=select('#diagram .node.active');
  const rect=node.getBoundingClientRect(), bounds=board.getBoundingClientRect();
  if(rect.left<bounds.left || rect.right>bounds.right)
    board.scrollLeft+=rect.left+rect.width/2-bounds.left-bounds.width/2;
  $('clock').textContent='步骤 '+(tick+1)+' / '+(limit+1);
  $('caption').innerHTML='<b>'+esc(nodes[active][0])+'　'+esc(token)+'</b>'+esc(note);
}
function timeline(){
  const {tracks,note}=chapter.time;
  limit=Math.max(...tracks.flatMap(t=>t.bars.map(b=>b[1])));
  visible=[];
  const events=[...new Set(tracks.flatMap(t=>t.bars.flatMap(b=>b.slice(0,2))))].sort((a,b)=>a-b);
  const lanes=page===5?['CU8','CU16','CU32','CU64']:page===13||page===14?['序列 1 输入','序列 1 输出','序列 2 输入','序列 2 输出']:['输入端','计算 / 等待','输出端'];
  $('diagram').innerHTML='<div id="bus">'+lanes.map(name=>'<div>'+name+'<b></b></div>').join('')+'</div><div id="tracks">'+tracks.map(({name,bars},i)=>
    '<div class="lane"><span>'+esc(name)+'</span><div class="rail">'+bars.map(([a,b,label],j)=>{
      visible.push([a,b,name,label]);
      const title=label+' ['+a+', '+b+')';
      const compact=label.startsWith('#')?label.split(' ')[0]:/停顿|Stall/.test(label)?'停':/输入/.test(label)?'入':/输出/.test(label)?'出':/运算|潜伏/.test(label)?'算':'';
      const px=(b-a)/limit*$('diagram').clientWidth*0.72;
      const tag=px>label.length*10?label:px>=compact.length*7?compact:'';
      return '<button class="bar" title="'+esc(title)+'" aria-label="'+esc(title)+'" style="left:'+100*a/limit+'%;width:'+100*(b-a)/limit+'%;background:'+(/停顿|stall|wait/i.test(label)?'#ff998c':colors[(i+j)%5])+'">'+esc(tag)+'</button>';
    }).join('')+'<i class="cursor"></i></div></div>').join('')+'</div>';
  all('#diagram .bar').forEach((bar,i)=>bar.onclick=()=>jump(visible[i][0]));
  $('detail').innerHTML='<b>时序来源与边界</b><p>'+esc(note)+' 每段按左闭右开读取。拖动进度条或点选条带定位起点，方向按钮每次移动一拍。播放较长轨迹时按比例采样。</p><button id="prevEvent">上一边界</button> <button id="nextEvent">下一边界</button><p id="inspect"></p>';
  $('prevEvent').onclick=()=>jump(events.findLast(n=>n<tick)??0);
  $('nextEvent').onclick=()=>jump(events.find(n=>n>tick)??limit);
}
function updateTime(){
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
function openPage(){
  const hash=location.hash.slice(1).replace(/-horizontal$/,'');
  if(['basics','intra','inter','transform','quant','scalar','scan','schedule','cabac','deblock','sao','alf','rc','system','library'].includes(hash)){
    location.replace('experiments.html#'+hash);return;
  }
  localStop();
  const example=hash.match(/^(p[0-9]+-e[0-9]+)(?:-t[0-9]+)?$/);
  const cycle=!example && hash.match(/-t(\d+)$/);
  const [number,sub]=hash.slice(1).replace(/-(view|t\d+|e\d+(-t\d+)?)$/,'').split('-s');
  page=Number(number);
  if(!book[page])page=19;
  stop();chapter=book[page];directory();
  document.title=chapter.title+' · Codec Lab';
  $('eyebrow').textContent='CODEC LAB　/　'+two(order.indexOf(page)+1)+'　/　'+chapter.file.split('/')[1].toUpperCase();
  select('h1').textContent=chapter.title;
  $('diagram').scrollLeft=0;
  for(const key of ['intro','example','check']) $(key).textContent=chapter[key];
  $('kind').textContent=chapter.time?'原始流水时序 · 周期':'硬件数据流 · 教学轨迹';
  if(chapter.time)timeline();else map();
  $('seek').max=limit;
  jump(0);
  chapterBody();
  renderHardware(chapter.hardware,cycle?Number(cycle[1]):null);
  $('jumpSpecial').textContent=chapter.time?'区间明细':page===20?'FLOW 八路回放':'专项动画';
  $('jumpSpecial').href='#p'+page+'-view';

  $('source').href=chapter.file;
  const next=order[(order.indexOf(page)+1)%order.length];
  $('nextPage').href='#p'+next;$('nextPage').textContent=book[next].title+' →';
  if(example && $(example[1]))$(example[1]).scrollIntoView();
  else if(cycle)$('hardware').scrollIntoView();
  else if(hash.endsWith('-view'))$('special').scrollIntoView();
  else if(sub && $('lesson-'+sub))$('lesson-'+sub).scrollIntoView();
  else scrollTo(0,0);
}

all('.anchors a:not(#jumpSpecial),footer a:first-child').forEach(a=>a.onclick=e=>{e.preventDefault();select(a.hash).scrollIntoView()});
window.addEventListener('hashchange',openPage);
openPage();
