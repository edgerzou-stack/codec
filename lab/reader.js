'use strict';
function cycleView(events,count){
  const lanes=Array.from({length:count},()=>[]);
  const edges=new Set(), waits=new Set(), outputs=new Set();
  for(const e of events){
    lanes[e[2]].push(e);
    edges.add(e[0]);edges.add(e[1]);
    if(['hold','bubble'].includes(e[5]) && !(lanes[e[2]].at(-2)?.[1]===e[0] && lanes[e[2]].at(-2)[5]===e[5]))waits.add(e[0]);
    if(e[5]==='out')outputs.add(e[0]);
  }
  const sorted=set=>[...set].sort((a,b)=>a-b);
  const boundaries=sorted(edges),last=boundaries.pop()-1;
  return {last,boundaries,waits:sorted(waits),outputs:sorted(outputs),
    at:t=>lanes.map(row=>{
      let lo=0,hi=row.length;
      while(lo<hi){
        const mid=(lo+hi)>>1;
        if(row[mid][1]<=t)lo=mid+1;else hi=mid;
      }
      return row[lo]?.[0]<=t?row[lo]:undefined;
    })};
}
if(typeof module!=='undefined')module.exports={cycleView};
let localStop=()=>{};
function clockPanel(panel,last,paint,ms=460,stride=1,origin=0){
  let index=0,interval=null;
  const controls=document.createElement('div');
  controls.className='localControls';
  controls.innerHTML='<button>▶ 播放</button><button aria-label="上拍">−1</button><button aria-label="下拍">+1</button><button>复位</button><input type="range" aria-label="回放位置" min="0" value="0" max="'+last+'"><output></output>';
  panel.append(controls);
  const [start,prev,next,first]=controls.querySelectorAll('button');
  const slider=controls.querySelector('input'),out=controls.querySelector('output');
  function halt(){
    panel.classList.remove('running');
    clearInterval(interval);interval=null;start.textContent='▶ 播放';
  }
  function render(t){
    index=Math.max(0,Math.min(t,last));
    if(index===last)halt();
    slider.value=index;out.value='T '+(origin+index)+' / '+(origin+last);
    paint(index);
  }
  const go=t=>{halt();render(t)};
  prev.onclick=()=>go(index-1);next.onclick=()=>go(index+1);
  first.onclick=()=>go(0);slider.oninput=()=>go(+slider.value);
  start.onclick=()=>{
    if(interval)return halt();
    claimClock(halt);stop();localStop();localStop=halt;
    if(index===last)render(0);
    interval=setInterval(()=>render(typeof stride==='function'?stride(index):index+stride),ms);
    panel.classList.add('running');
    start.textContent='Ⅱ 暂停';
  };
  return {go,halt,get time(){return index}};
}
// A step stays selected until the next derivation boundary, including on rewind.
function stepIndex(steps,t){
  return steps.findLastIndex(row=>row[0]<=t);
}
if(typeof module!=='undefined')module.exports.stepIndex=stepIndex;

function pathFigure(route,number,base,key,variant=0,position=null,settings={}){
  const sample=key==='17/0';
  const source=base.runs?(variant?base.alternate:base):variant===2?base:liveExample(key,variant);
  const model=sample?rdModel(source,settings.lambda):base.runs?{...source,projection:settings.projection}:source;
  if(sample){model.track=settings.track;model.scale=settings.scale;model.projection=settings.projection}
  const suffix=base.runs?(variant?'-horizontal':''):['-a','-b','-ref'][variant];
  const figure=document.createElement('figure');
  figure.className='pathFigure';
  const caseID='p'+key.replace('/','-e');
  figure.id=caseID;
  const names=model.nodes,edges=model.trace?[]:route.filter((x,i)=>i%2);
  const view=cycleView(model.events,names.length);
  const stalls=key==='15/2';
  let timing=stalls?stallTiming(model,view):eventTiming(key,model,view);
  const choices=model.runs?['竖直边界','水平边界']:stalls?['A · 8 点','B · 4 点','原题']:['输入 A','输入 B','原题'];
  let style=settings.style??'spec';
  const {steps}=model;
  const story=storyFor(key,variant,model);
  const stops=[...new Set([...view.boundaries,...steps.map(row=>row[0])])].sort((a,b)=>a-b);
  const important=[...steps.map(s=>s[0]),...view.waits,...view.outputs].sort((a,b)=>a-b);
  const proof=steps.map(([t,title,detail])=>
    '<li><button data-jump="'+t+'">T'+t+'</button><div><b>'+esc(title)+'</b>　'+esc(detail)+'</div></li>').join('');
  const states={work:'运算',hold:'等待',bubble:'气泡',out:'输出'};
  figure.innerHTML='<figcaption><b>例 '+number+'　'+esc(model.trace?'输入 '+(variant?'B':'A'):base.title)+'</b><a class="exampleLink" href="#'+caseID+'">定位此例</a></figcaption>'+
    '<h3>'+esc(model.question)+'</h3>'+
    '<p class="scenario">'+esc(story.scene)+'</p><p class="motivation">'+esc(story.why)+'</p>'+
    '<dl class="premises"><dt>给定输入</dt><dd>'+esc(model.given)+'</dd><dt>规则与假设</dt><dd>'+esc(model.rule)+'</dd></dl>'+
    '<details class="demo" open><summary>算法推导　·　'+esc(model.trace?'点击步骤定位到对应拍':model.title)+'</summary>'+
    '<div class="stepRail"></div><div class="workArea" data-case="'+key+'"></div>'+
    (!model.trace&&key==='19/1'?'<small>横向为 x，纵向为 y，蓝色为当前访问，绿色为已处理。格内标访问拍，非零点判决后改显输入与输出等级。</small>':'')+
    '<div class="reason"><button aria-label="上一步推导">‹</button><div><b></b><div></div></div><button aria-label="下一步推导">›</button></div>'+
    '<div class="cycleControls"></div><div class="marks"></div>'+
    '<details class="proof"><summary>查看完整推导 · '+steps.length+' 步</summary><ol>'+proof+'</ol></details>'+
    '<div class="outcome"><b>计算结果</b><p class="derivation">'+esc(model.solution)+'</p><b>效果对比</b><p class="effect">'+esc(story.effect)+'</p></div>'+
    '<div class="implementation"><b>硬件数据流</b><p class="mapping">'+esc(story.hardware)+'</p><small>'+esc(model.note)+'</small></div>'+
    '<div class="timeBar"><b></b><button>上一拍</button><button>下一拍</button><button>返回算法图 ↑</button></div>'+
    '<div class="explain" aria-live="polite"></div><details class="samples" open><summary>流水线 · 点击拍号回看</summary><div class="stripe"></div></details></details>';
  const demo=figure.querySelector('.demo');
  const reason=demo.querySelector('.reason'),back=reason.firstElementChild,forward=reason.lastElementChild;
  const items=Array.from(demo.querySelectorAll('.proof li'));
  const rail=demo.querySelector('.stepRail');
  const timeBar=demo.querySelector('.timeBar');
  const [priorBeat,nextBeat,up]=timeBar.querySelectorAll('button');
  priorBeat.onclick=()=>player.go(player.time-1);
  nextBeat.onclick=()=>player.go(player.time+1);
  up.onclick=()=>rail.scrollIntoView({block:'start'});
  let stage=-1;
  const area=figure.querySelector('.workArea');
  if(model.trace)area.classList.add('liveDiagram');
  const draw=model.trace?t=>{
    area.innerHTML=model.trace.paint(t);
    area.dataset.tick=t;
  }:workedView(figure.querySelector('.workArea'),key,model,view,t=>player.go(t));
  if(key==='17/0')area.before(demo.querySelector('.cycleControls'));
  const stripe=demo.querySelector('.stripe'),marks=demo.querySelector('.marks');
  let timingWidth=0;
  function paintTiming(t){
    timingWidth=stripe.clientWidth||timingWidth||800;
    stripe.innerHTML=timing.paint(t,style,Math.max(224,timingWidth));
    stripe.querySelector('.stOps').insertAdjacentHTML('afterend','<section class="stInputs"><button data-run="1">'+demo.querySelector('.cycleControls .localControls button').textContent+'</button>'+
      choices.map((n,i)=>'<button data-input="'+i+'" aria-pressed="'+(i===variant)+'">'+n+'</button>').join('')+'</section>');
  }
  {
    demo.querySelector('.samples summary').textContent='接口时序 · 点击采样沿回看';
    const panel=demo.querySelector('.cycleControls');
    const buttons=new MutationObserver(()=>{
      stripe.querySelector('[data-run]').textContent=panel.querySelector('.localControls button').textContent;
    });
    buttons.observe(panel,{attributes:true,attributeFilter:['class']});
    const layout=new ResizeObserver(()=>{
      if(stripe.clientWidth&&stripe.clientWidth!==timingWidth)paintTiming(player.time);
    });
    layout.observe(stripe);
    figure.dispose=()=>{
      buttons.disconnect();
      layout.disconnect();
      area.disconnectLayout?.();
      player.halt();
      if(localStop===player.halt)localStop=()=>{};
      if(pause===player.halt)pause=()=>{};
    };
  }
  const next=(times,t)=>times.find(x=>x>t)??times[0];
  const player=clockPanel(demo.querySelector('.cycleControls'),view.last,t=>{
    const now=view.at(t);
    paintTiming(t);
    draw(t);
    figure.dataset.tick=t;
    if(sample)root.syncControl?.(figure,model,t);
    timeBar.querySelector('b').textContent='T'+t+' · '+(now.some(e=>e?.[5]==='hold')?'有等待':now.some(e=>e?.[5]==='bubble')?'有气泡':'当前拍');
    priorBeat.disabled=t===0;nextBeat.disabled=t===view.last;
    const current=stepIndex(steps,t);
    if(stage!==current){
      if(stage>=0)items[stage].removeAttribute('aria-current');
      stage=current;
      const [start,title,detail]=steps[stage];
      reason.querySelector('b').textContent='推导 '+(stage+1)+' / '+steps.length+'　T'+start+' · '+title;
      reason.querySelector('b + div').textContent=detail;
      items[stage].setAttribute('aria-current','step');
      const begin=Math.max(0,Math.min(stage-2,steps.length-5));
      rail.innerHTML=steps.slice(begin,begin+5).map(([t,name],j)=>
        '<button data-jump="'+t+'" aria-current="'+(begin+j===stage?'step':'false')+'">'+(begin+j+1)+' · '+esc(name)+'</button>').join('');
      const active=rail.querySelector('[aria-current=step]');
      requestAnimationFrame(()=>{
        if(active.isConnected)rail.scrollLeft=active.offsetLeft-(rail.clientWidth-active.offsetWidth)/2;
      });
      back.disabled=stage===0;
      forward.disabled=stage===steps.length-1;
    }
    figure.querySelector('.exampleLink').href='#'+caseID+'-t'+t+suffix;
    const lines=now.map((e,i)=>e?'<div><strong data-state="'+e[5]+'">'+states[e[5]]+'</strong><span><b>'+esc(names[i])+' · '+esc(e[3])+'</b>　'+esc(e[4])+
      (e[1]-e[0]>1?'　［第 '+(t-e[0]+1)+' / '+(e[1]-e[0])+' 拍］':'')+'</span></div>':'').join('');
    const upcoming=model.events.find(e=>e[0]>t);
    demo.querySelector('.explain').innerHTML=lines||(upcoming?
      '当前无节点更新。再过 '+(upcoming[0]-t)+' 拍，'+esc(names[upcoming[2]])+' 将在 T'+upcoming[0]+' 处理 '+esc(upcoming[3])+'。':'本次推演结束。');
  },model.trace&&view.last<50?1100:650,t=>{
    const stride=model.runs||stalls?1:Math.ceil((view.last+1)/90);
    const marks=model.trace?important:stops;
    return Math.min(t+stride,marks.find(x=>x>t)??view.last);
  });
  if(sample){
    const panel=demo.querySelector('.cycleControls');
    const tabs=['像素空间','数学推导','RD 决策','事务关联','硬件架构','信号波形','流水时空','控制逻辑'];
    panel.insertAdjacentHTML('beforeend','<div class="rdTune"><label>λ <output>'+model.lambda+'</output><input type="range" min="0" max="4" step="0.01" value="'+model.lambda+'" aria-label="每比特代价"></label>'+
      [0,0.12,0.56,2].map(n=>'<button data-price="'+n+'">'+n+'</button>').join('')+'</div>'+
      '<div class="rdTabs">'+tabs.map((n,i)=>'<button data-pane="'+i+'">'+n+'</button>').join('')+'</div>');
    const choose=i=>{
      figure.dataset.pane=i;
      panel.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===String(i))));
    };
    choose(settings.pane??0);
    panel.querySelectorAll('[data-pane]').forEach(b=>b.onclick=()=>choose(b.dataset.pane));
    const slider=panel.querySelector('.rdTune input');
    slider.oninput=()=>{
      model.reprice(+slider.value);
      timing=eventTiming(key,model,view);
      panel.querySelector('.rdTune output').textContent=slider.value;
      const next=storyFor(key,variant,model);
      figure.querySelector('.motivation').textContent=next.why;
      figure.querySelector('.effect').textContent=next.effect;
      figure.querySelector('.derivation').textContent=model.solution;
      figure.querySelector('.premises dd:last-child').textContent=model.rule;
      items.forEach((li,i)=>li.querySelector('div').lastChild.textContent='　'+steps[i][2]);
      if(stage>=0)items[stage].removeAttribute('aria-current');
      stage=-1;
      player.go(player.time);
    };
    panel.querySelectorAll('[data-price]').forEach(b=>b.onclick=()=>{
      slider.value=b.dataset.price;
      slider.oninput();
    });
  }
  back.onclick=()=>player.go(steps[stage-1][0]);
  forward.onclick=()=>player.go(steps[stage+1][0]);
  rail.onclick=demo.querySelector('.proof').onclick=ev=>{
    if(ev.target.dataset.jump!==undefined)player.go(Number(ev.target.dataset.jump));
  };
  stripe.onclick=ev=>{
    const {time,style:mode,input}=ev.target.dataset;
    if(ev.target.dataset.run)demo.querySelector('.cycleControls .localControls button').click();
    if(time!=null)player.go(+time);
    if(mode){style=mode;paintTiming(player.time)}
    if(input!=null&&+input!==variant){
      const top=stripe.getBoundingClientRect().top;
      const replaced=switchTo(+input,model.runs?player.time:null);
      window.scrollBy(0,replaced.querySelector('.stripe').getBoundingClientRect().top-top);
    }
  };
  for(const [label,times] of [['下一变化',view.boundaries],['等待 / 气泡',view.waits],['查看输出',view.outputs]]){
    if(!times.length){marks.append('未标注停顿');continue}
    const btn=document.createElement('button');
    btn.textContent=label;
    btn.onclick=()=>player.go(next(times,player.time));
    marks.append(btn);
  }
  if(view.last>=90&&!model.runs&&!stalls)marks.append('长区间加速播放，±1 精确单步');
  demo.ontoggle=()=>{if(!demo.open)player.halt()};

  figure.dataset.scene=suffix.slice(1)||'vertical';
  function switchTo(i,t){
    player.halt();
    if(i===variant){player.go(t);return}
    const replacement=pathFigure(route,number,base,key,i,t,{lambda:model.lambda,pane:figure.dataset.pane,track:model.track,scale:model.scale,projection:model.projection,style,from:t==null?{trace:timing,t:player.time,step:stepIndex(steps,player.time),last:view.last}:null});
    replacement.querySelector('.samples').open=demo.querySelector('.samples').open;
    replacement.querySelector('.proof').open=demo.querySelector('.proof').open;
    const restoreFocus=figure.contains(figure.getRootNode().activeElement);
    figure.dispose();
    figure.replaceWith(replacement);
    if(restoreFocus)replacement.querySelector('.calcPick [aria-pressed=true]').focus({preventScroll:true});
    return replacement;
  }
  figure.seekScene=(scene,t)=>switchTo(base.runs?Number(scene==='horizontal'):scene==='a'?0:scene==='b'?1:2,t);
  {
    const chooser=document.createElement('div');
    chooser.className='calcPick';
    (model.runs?['竖直边界','水平边界']:['输入 A','输入 B','原题']).forEach((name,i)=>{
      const b=document.createElement('button');
      b.textContent=name;
      b.setAttribute('aria-pressed',String(i===variant));
      b.onclick=()=>{
        if(i===variant)return;
        switchTo(i,model.runs?player.time:stalls?null:0);
      };
      chooser.append(b);
    });
    figure.querySelector('figcaption').after(chooser);
    if(model.runs)figure.querySelector('.premises').insertAdjacentHTML('afterend',
      '<details class="codeRule"><summary>像素、蝶形与码字怎么算</summary>'+
      '<p>坐标 (x,y) 从左上开始。直流取上、左 32 点的舍入均值 '+model.runs[0].dc+'，双向预测逐点取 (上+左+1) 右移一位。小块按先行后列的顺序读取，每组两行，每行四点。每段读齐后，每拍将一组送入流水。</p>'+
      '<p>行蝶形的四组权重依次为 ++++、+−+−、++−−、+−−+。列蝶形把上下两行相加与相减。逆向先列后行，再除以 8。等级 q 为正时序号 n=2q−1，否则 n=−2q。把 n+1 写成二进制，在前面补“位数减一”个零。例如 −2 → 4 → 101 → 00101，占 5 bit。零也占 1 bit。</p>'+
      '<p>这是简化的整数变换和码字模型。只计模式与系数，省略共同的划分语法。时序沿用原图读写窗口，内部八级为教学假设。</p></details>');
  }
  if(sample)figure.sharedClock=player;
  {
    figure.showTiming=mode=>{
      style=mode;
      demo.open=true;
      demo.querySelector('.samples').open=true;
      paintTiming(player.time);
      stripe.scrollIntoView({block:'start'});
    };
    if(settings.from&&!stalls){
      const {step,last,t}=settings.from;
      position=t===last?view.last:timing.finish===last+1?t:steps[Math.min(step,steps.length-1)][0];
    }else if(settings.from){
      const {trace,t}=settings.from;
      const k=trace.jumps.findLastIndex(a=>a<=t);
      const a=trace.jumps[k]??0,b=timing.jumps[k]??0;
      const freeze=k>=0&&k<8&&k%2===0;
      const offset=freeze||a===trace.end?t-a:Math.floor((t-a)*trace.ppc/timing.ppc);
      position=Math.min(b+offset,(timing.jumps[k+1]??timing.finish)-1);
    }
  }
  // Retain values only. A reference to the player would keep the trace and SVG alive.
  figure.snapshot=()=>({
    variant,t:player.time,style,lambda:model.lambda,pane:figure.dataset.pane,
    track:model.track,scale:model.scale,projection:model.projection,
    open:demo.open,proof:demo.querySelector('.proof').open,samples:demo.querySelector('.samples').open,
    code:figure.querySelector('.codeRule')?.open
  });
  demo.open=settings.open??true;
  demo.querySelector('.samples').open=settings.samples??true;
  demo.querySelector('.proof').open=!!settings.proof;
  if(settings.code)figure.querySelector('.codeRule').open=true;
  player.go(position??0);
  return figure;
}
function chapterBody(){
  const article=select('article');
  article.replaceChildren();
  $('toc').replaceChildren();
  let routeIndex=0;
  chapter.sections.forEach(({name,ref,html,paths},index)=>{
    const section=document.createElement('section');
    section.className='lessonText';
    section.id='lesson-'+(index+1);
    const title=sectionTopic(page,index,name);
    section.innerHTML='<small>第 '+two(index+1)+' 节　 /　 算法推演</small><h2>'+esc(title)+'</h2>';
    const practice=document.createElement('div');
    practice.className='practice';
    paths.forEach((path,i)=>{
      const number=(index+1)+'–'+(i+1),key=page+'/'+routeIndex;
      const base=chapter.cycles[routeIndex++];
      practice.append(caseSlot(path,number,base,key,title));
    });
    const content=document.createElement('details');
    content.className='engineering';
    content.innerHTML='<summary>原资料注解（固定参数） · '+esc(name)+'</summary><small>原资料定位　'+esc(ref)+'</small>'+html;
    section.append(practice,content);
    article.append(section);
    const a=document.createElement('a');
    a.href='#p'+page+'-s'+(index+1);
    a.textContent=two(index+1)+'　'+title;
    $('toc').append(a);
  });
  $('readerTitle').textContent='本章目录　·　'+chapter.sections.length+' 节';
  $('readerCount').textContent=chapter.sections.reduce((n,s)=>n+s.paths.length,0)+' 个分节算例';
  $('summary').textContent=chapter.sections.length+' 节　/　'+$('readerCount').textContent;
}
function specialViews(){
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

// Keep searchable prose in document order, even when the graphics are absent.
function caseSlot(path,number,base,key,title){
  const id='p'+key.replace('/','-e');
  const slot=document.createElement('div');
  slot.className='caseSlot';
  const summary=document.createElement('figure');
  summary.id=id;
  summary.className='pathFigure';
  const brief=base.runs?base:liveExample(key,0,true);
  const story=brief.story??storyFor(key,0,brief);
  textIndex[page]+=' '+[...course[page],title,brief.question,story.scene,story.why,story.effect,story.hardware].join(' ').toLowerCase();
  summary.innerHTML='<figcaption><b>例 '+number+'</b><a href="#'+id+'">查看推导</a></figcaption>'+
    '<h3>'+esc(brief.question)+'</h3><p class="scenario">'+esc(story.scene)+'</p><p class="motivation">'+esc(story.why)+'</p>'+
    '<p class="derivation">'+esc(brief.solution)+'</p><p class="effect">'+esc(story.effect)+'</p><p class="mapping">'+esc(story.hardware)+'</p>';
  slot.append(summary);
  let saved={};
  slot.load=()=>{
    if(slot.firstElementChild===summary){
      const f=pathFigure(path,number,base,key,saved.variant,saved.t,saved);
      slot.replaceChildren(f);
      slot.style.minHeight='';
    }
    return slot.firstElementChild;
  };
  slot.release=()=>{
    const f=slot.firstElementChild;
    if(f===summary||slot.pinned||key==='17/0'&&root.syncControl)return;
    saved=f.snapshot();
    slot.style.minHeight=slot.getBoundingClientRect().height+'px';
    f.dispose();
    for(const selector of ['h3','.scenario','.motivation','.derivation','.effect','.mapping']){
      summary.querySelector(selector).textContent=f.querySelector(selector).textContent;
    }
    summary.dataset.tick=saved.t;
    summary.dataset.scene=f.dataset.scene;
    slot.replaceChildren(summary);
  };
  nearby.observe(slot);
  return slot;
}
