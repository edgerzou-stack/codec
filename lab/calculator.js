'use strict';
function computedExample(key,v){
  const n=Number(key.split('/')[0]);
  return ([1,11,19,21].includes(n)?calcEntropy:[8,9,10,20].includes(n)?calcCore:
    [5,12,13,14,15,16,17,18].includes(n)?calcSchedule:calcFront)(key,v);
}
function calculationPanel(figure,key,deep){
  const panel=document.createElement('details');
  panel.className='calculation';
  panel.open=!deep;
  panel.innerHTML='<summary>换输入复算</summary><div class="calcPick"><button>输入 A</button><button>输入 B</button></div>'+
    '<div class="calcSource"></div><div class="calcControls"></div><div class="calcSteps"></div>'+
    '<div class="calcLive"></div><div class="calcAnswer"></div>';
  const pick=panel.querySelectorAll('.calcPick button'),controls=panel.querySelector('.calcControls');
  const live=panel.querySelector('.calcLive'),steps=panel.querySelector('.calcSteps');
  let player;
  function choose(v){
    player?.halt();
    const m=computedExample(key,v);
    panel.querySelector('summary').textContent='换输入复算　·　'+m.title;
    pick.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===v)));
    panel.querySelector('.calcSource').innerHTML='<b>已知</b>　'+esc(m.input)+'<br><b>规则</b>　'+esc(m.rule)+
      '<br><small>独立教学时钟，每步演示一次运算或调度决策。下方原题时钟单独播放。</small>';
    steps.innerHTML=m.steps.map(([label],i)=>'<button data-step="'+i+'">'+(i+1)+' '+esc(label)+'</button>').join('');
    controls.replaceChildren();
    player=clockPanel(controls,m.steps.length-1,t=>{
      const [title,formula,hw,values]=m.steps[t];
      for(const b of steps.children)b.setAttribute('aria-pressed',String(+b.dataset.step===t));
      const focus=steps.children[t];
      if(focus.offsetTop<steps.scrollTop||focus.offsetTop+focus.offsetHeight>steps.scrollTop+steps.clientHeight)
        steps.scrollTop=Math.max(0,focus.offsetTop-20);
      const chips=values?.length?'<div class="calcValues">'+values.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'';
      live.innerHTML='<b>'+esc(title)+'</b><div>'+esc(formula)+'</div>'+chips+'<small>硬件动作　'+esc(hw)+'</small>';
      panel.querySelector('.calcAnswer').textContent=t===m.steps.length-1?'结果　'+m.result:'';
    },1350);
    player.go(0);
  }
  steps.onclick=e=>{if(e.target.dataset.step!==undefined)player.go(+e.target.dataset.step)};
  pick.forEach((b,j)=>b.onclick=()=>choose(j));
  panel.ontoggle=()=>{if(!panel.open)player.halt()};
  choose(0);
  const anchor=figure.querySelector('h3');
  anchor.before(panel);
  anchor.insertAdjacentHTML('beforebegin','<small class="fixedLabel">原题对照 · 固定输入与时钟</small>');
}
