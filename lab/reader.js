'use strict';
// Ready propagates towards the input. Each transfer samples the pre-edge state.
function elasticTrace(length,blocked){
  const ids=['A','B','C','D','E','F'];
  let slots=Array(length).fill(null),issued=0;
  const sent=[],frames=[];
  for(let t=0;t<length+12;t++){
    const ready=slots.map(()=>true);
    let accept=!blocked || t<length+1 || t>=length+3;
    for(let i=length-1;i>=0;i--){
      accept=ready[i]=!slots[i] || accept;
    }
    const final=slots[length-1];
    frames.push({slots,ready,sent:sent.slice(),issued});
    if(sent.length===ids.length) break;
    if(final && ready[length-1]) sent.push(final);
    const incoming=ready[0] && issued<ids.length ? ids[issued++] : null;
    slots=slots.map((s,i)=>ready[i]?(i?slots[i-1]:incoming):s);
  }
  if(sent.join('')!==ids.join('')) throw Error('transaction lost');
  return frames;
}
if(typeof module!=='undefined')module.exports={elasticTrace};
let localStop=()=>{};
function clockPanel(panel,last,paint,ms=460,stride=1){
  let index=0,interval=null;
  const controls=document.createElement('div');
  controls.className='localControls';
  controls.innerHTML='<button>▶ 播放</button><button aria-label="上拍">−1</button><button aria-label="下拍">+1</button><button>复位</button><input type="range" aria-label="回放位置" min="0" value="0" max="'+last+'"><output></output>';
  panel.append(controls);
  const [start,prev,next,first]=controls.querySelectorAll('button');
  const slider=controls.querySelector('input'),out=controls.querySelector('output');
  function halt(){
    clearInterval(interval);interval=null;start.textContent='▶ 播放';
  }
  function render(t){
    index=Math.max(0,Math.min(t,last));
    if(index===last)halt();
    slider.value=index;out.value='T '+index+' / '+last;
    paint(index);
  }
  const go=t=>{halt();render(t)};
  prev.onclick=()=>go(index-1);next.onclick=()=>go(index+1);
  first.onclick=()=>go(0);slider.oninput=()=>go(+slider.value);
  start.onclick=()=>{
    if(interval)return halt();
    stop();localStop();localStop=halt;
    if(index===last)render(0);
    interval=setInterval(()=>render(index+stride),ms);
    start.textContent='Ⅱ 暂停';
  };
  return {go,halt,get time(){return index}};
}
function pathFigure(route,number){
  const figure=document.createElement('figure');
  figure.className='pathFigure';
  const names=route.filter((x,i)=>i%2===0), edges=route.filter((x,i)=>i%2);
  figure.innerHTML='<figcaption><b>图 '+number+'　'+esc(names[0])+' → '+esc(names.at(-1))+'</b><span>局部数据流</span></figcaption>'+
    '<div class="chain">'+names.map((name,i)=>'<div class="unit"><small>'+two(i+1)+'</small><b>'+esc(name)+'</b><span>'+(edges[i]?esc(edges[i])+' →':'本段输出')+'</span><em></em></div>').join('')+'</div>'+
    '<details class="demo"><summary>逐拍推演　·　查看连续输入与反压</summary><p>仅演示这条路径的握手。将每个框抽象为一个可保持的单拍寄存器，依次发送六笔独立请求 A–F。反馈依赖、内部计算延迟和分支条件不在此模型内。色块表示拍初的槽位，虚线边框表示本拍不能前进。</p>'+
    '<label><input type="checkbox" checked> 第二笔抵达出口时暂停接收两拍</label><div class="stripe"></div><div class="feedback"></div></details>';
  const demo=figure.querySelector('details'),box=demo.querySelector('input');
  const cells=[...figure.querySelectorAll('em')];
  let player;
  function init(){
    if(player)player.halt();
    demo.querySelector('.localControls')?.remove();
    const frames=elasticTrace(names.length,box.checked);
    const stripe=demo.querySelector('.stripe');
    stripe.style.setProperty('--ticks',frames.length);
    stripe.innerHTML=names.map((s,i)=>'<div><b>'+esc(s)+'</b>'+frames.map((f,t)=>
      '<span title="T='+t+'" data-job="'+(f.slots[i]||'')+'" class="'+(f.ready[i]?'':'held')+'">'+(f.slots[i]||'·')+'</span>').join('')+'</div>').join('');
    player=clockPanel(demo,frames.length-1,t=>{
      const f=frames[t];
      cells.forEach((el,i)=>{
        el.textContent=f.slots[i]||'空';
        el.dataset.job=f.slots[i]||'';
        el.classList.toggle('held',!f.ready[i]);
      });
      stripe.querySelectorAll('span').forEach((el,i)=>el.classList.toggle('here',i%frames.length===t));
      const stalled=f.ready.filter(v=>!v).length;
      demo.querySelector('.feedback').textContent='已收 '+f.issued+'　·　在途 '+f.slots.filter(Boolean).length+'　·　已交付 '+(f.sent.join(' ')||'无')+
        (stalled?'　·　保持 '+stalled+' 级':'');
    });
    player.go(names.length+1);
  }
  demo.ontoggle=()=>{
    if(demo.open && !player)init();
    if(!demo.open)player?.halt();
  };
  box.onchange=init;
  return figure;
}
function chapterBody(){
  const article=select('article');
  article.replaceChildren();
  $('toc').replaceChildren();
  chapter.sections.forEach(({name,ref,html,paths},index)=>{
    const section=document.createElement('section');
    section.className='lessonText';
    section.id='lesson-'+(index+1);
    section.innerHTML='<small>SECTION '+two(index+1)+'　 /　 原资料定位　'+esc(ref)+'</small><h2>'+esc(name)+'</h2>';
    const content=document.createElement('div');
    content.innerHTML=html;
    const lead=content.querySelector(':scope > p:first-child');
    if(lead)section.append(lead);
    paths.forEach((path,i)=>section.append(pathFigure(path,(index+1)+'–'+(i+1))));
    section.append(content);
    article.append(section);
    const a=document.createElement('a');
    a.href='#p'+page+'-s'+(index+1);
    a.textContent=two(index+1)+'　'+name;
    $('toc').append(a);
  });
  $('readerTitle').textContent='设计详解　·　'+chapter.sections.length+' 节';
  $('readerCount').textContent=chapter.sections.reduce((n,s)=>n+s.paths.length,0)+' 幅分节数据流图';
  $('summary').textContent=chapter.sections.length+' 节　/　'+$('readerCount').textContent;
  $('special').replaceChildren();
  operationView();
  if(chapter.flows){transformPanel();transposeView();}
  if(chapter.time)eventLedger();
}
function eventLedger(){
  const d=document.createElement('details');
  d.innerHTML='<summary>逐项核对全部 '+visible.length+' 个时序区间</summary><div class="plate"><table><thead><tr><th>轨道</th><th>事件</th><th>起点</th><th>终点</th><th>拍数</th></tr></thead><tbody>'+
    [...visible].sort((a,b)=>a[0]-b[0]).map(([a,b,n,l])=>'<tr><td>'+esc(n)+'</td><td>'+esc(l)+'</td><td><button data-t="'+a+'">'+a+' ↗</button></td><td>'+b+'</td><td>'+(b-a)+'</td></tr>').join('')+'</tbody></table></div>';
  d.querySelectorAll('button').forEach(b=>b.onclick=()=>{jump(+b.dataset.t);$('scene').scrollIntoView()});
  $('special').append(d);
}
function transformPanel(){
  const panel=$('special');
  panel.innerHTML='<h2>变换与反变换的八路信号</h2><p>横轴采用原图的像素坐标除以 5，区间左闭右开。旧游标将坐标加一后显示。切换尺寸或点选条带，可跟踪同一拍的正反变换输入与输出。</p>'+
    '<div id="flowChoices"></div><div id="signalChart"></div><div id="clockNotes"></div><div id="meter"></div>'+
    '<details><summary>六个模块的参数、信号方向与位宽</summary>'+chapter.interfaces+'</details>'+
    '<details><summary>核对整数变换系数　·　2 至 32 阶</summary><div id="matrixIndex"></div><div id="coeffView"></div></details>';
  let player;
  function change(key){
    player?.halt();
    const tracks=chapter.flows[key];
    const max=Math.max(...tracks.map(r=>r.bars.at(-1)[1]));
    $('meter').replaceChildren();
    all('#flowChoices button').forEach(btn=>btn.classList.toggle('chosen',btn.value===key));
    $('signalChart').innerHTML=tracks.map((r,i)=>'<div class="signal"><b>'+esc(r.name)+'</b><div class="rail">'+r.bars.map(([a,b,l])=>
      '<button data-t="'+a+'" title="'+esc(l)+' ['+a+', '+b+')" aria-label="'+esc(l)+' 第 '+a+' 拍" style="left:'+a*100/max+'%;width:'+(b-a)*100/max+'%;background:'+colors[l.startsWith('ch')?2:i<4?0:1]+'"></button>').join('')+'<i class="cursor"></i></div><output></output></div>').join('');
    const lanes=all('.signal');
    const bounds=[...new Set(tracks.flatMap(r=>r.bars.flatMap(b=>b.slice(0,2))))].sort((a,b)=>a-b);
    let a=null,b=null;
    const delta=document.createElement('output');
    player=clockPanel($('meter'),max,t=>{
      lanes.forEach((lane,i)=>{
        lane.querySelector('.cursor').style.left=t*100/max+'%';
        const b=tracks[i].bars.find(([a,end])=>t>=a&&t<end);
        lane.querySelector('output').textContent=b?b[2]+' ['+b[0]+', '+b[1]+')':'空闲';
      });
      $('clockNotes').textContent='旧游标 '+(t+1)+'　·　橙色为色度，绿色为正变换亮度，蓝色为反变换亮度。区间末端 '+max+'。';
    },55,Math.max(1,Math.floor(max/500)));
    for(const direction of [-1,1]){
      const button=document.createElement('button');
      button.textContent=direction<0?'上一变化':'下一变化';
      button.onclick=()=>player.go(direction<0?bounds.findLast(t=>t<player.time)??0:bounds.find(t=>t>player.time)??max);
      $('meter').append(button);
    }
    all('.signal button').forEach(btn=>btn.onclick=()=>player.go(+btn.dataset.t));
    for(const label of ['标记 A','标记 B','清空']){
      const button=document.createElement('button');
      button.textContent=label;
      button.onclick=()=>{
        player.halt();
        if(label==='标记 A') a=player.time;
        else if(label==='标记 B') b=player.time;
        else a=b=null;
        delta.textContent='　A '+(a??'—')+'　B '+(b??'—')+'　间隔 '+(a===null||b===null?'—':Math.abs(b-a)+' 拍');
        for(const lane of lanes){
          lane.querySelectorAll('.marker').forEach(node=>node.remove());
          for(const at of [a,b]) if(at!==null){
            const line=document.createElement('i');
            line.className='marker';line.style.left=100*at/max+'%';
            lane.querySelector('.rail').append(line);
          }
        }
      };
      $('meter').append(button);
    }
    $('meter').append(delta);
    player.go(tracks[4].bars[0][0]);
  }
  for(const key of ['flow8','flow16','flow32','flow64']){
    const button=document.createElement('button');
    button.value=key;button.textContent=key.toUpperCase();button.onclick=()=>change(key);
    $('flowChoices').append(button);
  }
  change('flow64');
  chapter.matrices.forEach(matrix=>{
    const button=document.createElement('button');
    button.textContent=matrix.length+' × '+matrix.length;
    button.onclick=()=>{
      all('#matrixIndex button').forEach(b=>b.classList.toggle('chosen',b===button));
      $('coeffView').innerHTML='<div class="plate"><table>'+matrix.map((row,i)=>'<tr><th>'+i+'</th>'+row.map(v=>'<td style="background:'+(v<0?'#ffe6d8':'#d3f3e9')+'">'+v+'</td>').join('')+'</tr>').join('')+'</table></div>';
    };
    $('matrixIndex').append(button);
  });
  select('#matrixIndex button:nth-child(3)').click();
}

function transposeView(){
  const panel=document.createElement('section');
  panel.className='scope';
  panel.innerHTML='<h3>转置存储　/　六种读写布局</h3><p>数字是元素编号。橙色标出本次并行访问，绿色为已写入但尚未读出的元素。这里按组先写后读，一步对应一次访问事件。</p><div id="layoutChoices"></div><div class="paint"></div><div id="addrCtrl"></div>';
  $('special').append(panel);
  let run;
  function draw(mode){
    run?.halt();
    all('#layoutChoices button').forEach(b=>b.classList.toggle('chosen',b.textContent===mode));
    const layout=chapter.layouts[mode],rows=layout.sram;
    const seq=layout.in.concat(layout.out);
    $('addrCtrl').replaceChildren();
    run=clockPanel($('addrCtrl'),seq.length-1,t=>{
      const writes=layout.in.length;
      const cells=rows.flat();
      const remaining=new Set(layout.in.slice(0,t).flat());
      for(const value of layout.out.slice(0,Math.max(t-writes,0)).flat())remaining.delete(value);
      const hot=seq[t].map(v=>cells.indexOf(v));
      const done=cells.map((v,i)=>remaining.has(v)?i:-1);
      panel.querySelector('.paint').innerHTML=board(rows[0].length,cells,hot,done)+
        '<p>'+(t<writes?'写入':'读出')+'第 '+(t<writes?t+1:t-writes+1)+' 组　·　'+seq[t].join(' → ')+'</p>';
    });
    run.go(0);
  }
  for(const mode of Object.keys(chapter.layouts)){
    const button=document.createElement('button');
    button.textContent=mode;button.onclick=()=>draw(mode);
    $('layoutChoices').append(button);
  }
  draw('4x8-col');
}
