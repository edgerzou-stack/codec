'use strict';
// Spatial and arithmetic views for cases where the arrangement matters.
function workedView(container,key,model,view,playerAt){
  const events=model.events;
  const cells=(n,cols)=> {
    container.className='workedGrid';
    container.style.setProperty('--cols',cols);
    container.innerHTML=Array.from({length:n},(_,i)=>'<span>'+i+'</span>').join('');
    return [...container.children];
  };
  if(key==='1/5'){
    const bits=cells(6,6);
    return t=>bits.forEach((b,i)=>{
      b.textContent='110011'[i];
      b.dataset.state=t>=i+2?(i<3?'work':'out'):'idle';
    });
  }
  if(key==='2/3'){
    const grid=cells(4,4);
    return t=>grid.forEach((el,i)=>{
      const next=t>=4;
      el.textContent=['p₁','p₀','q₀','q₁'][i]+' '+(next?[97,99,105,108]:[96,96,108,108])[i];
      el.dataset.state=i<3&&next?'out':i===1||i===2?'work':'idle';
    });
  }
  if(key==='4/1'){
    const grid=cells(8,4);
    return t=>grid.forEach((el,i)=>{
      const c=[-1,4,-11,40,40,-11,4,-1][i];
      el.textContent=t<8?c+' × ?':c*100;
      el.dataset.state=t<2?'idle':t<8?'bubble':'out';
    });
  }
  if(key==='6/3'){
    container.innerHTML='<svg viewBox="0 0 440 144" style="max-width:510px;width:100%;display:block;margin:auto"><title>亮度映射到色度</title><path d="M42 10V120H421" stroke="#54768a" fill="none"/><path class="fit" d="M70 105L370 15" stroke="#0d8572" stroke-width="3"/><g fill="#193846"><circle cx="100" cy="96" r="5"/><text x="110" y="112">80 → 90</text><circle cx="340" cy="24" r="5"/><text x="350" y="31">120 → 110</text><text x="382" y="137">亮度</text><text x="4" y="22">色度</text></g><g class="estimate"><circle cx="220" cy="60" r="6" fill="#ba5910"/><text x="228" y="78">100 → 100</text></g><path class="error" stroke="#ba5910" stroke-width="4" d="M220 60V38.4"/><text class="error" x="157" y="33">106 − 100</text></svg>';
    return t=>container.querySelectorAll('.fit,.estimate,.error').forEach(el=>el.style.opacity=t>=(el.matches('.fit')?1:el.matches('.error')?3:2)?1:0);
  }
  if(key==='7/10'||key==='10/2'){
    const gop=key==='7/10',grid=cells(gop?4:3,3);
    const widths=gop?[12,5,3,3]:[8,8,2];
    container.style.gridTemplateColumns=widths.map(w=>w+'fr').join(' ');
    return t=>grid.forEach((el,i)=>{
      el.textContent=String(widths[i]);
      el.dataset.state=t<i+(gop?1:3)?'idle':!gop&&i===2?'hold':'out';
    });
  }
  if(key==='8/4'||key==='8/5'){
    const horizontal=key==='8/4',grid=cells(2,horizontal?1:2);
    return t=>grid.forEach((el,i)=>{
      el.textContent=(horizontal?['上块','下块']:['左块','右块'])[i];
      el.dataset.state=t>=1+2*i?'out':t===2?'bubble':'idle';
    });
  }
  if(key==='11/9'){
    const lines=['10','110','1111'],grid=cells(12,4);
    return t=>grid.forEach((el,i)=>{
      const row=Math.floor(i/4),column=i%4;
      el.textContent=lines[row][column]??'';
      el.dataset.state=!el.textContent||t<row?'idle':column?'out':'work';
    });
  }
  if(key==='21/7'||key==='1/6'){
    const grid=cells(2,2);
    container.style.gridTemplateColumns='4fr 1fr';
    return t=>{
      const stage=Math.max(0,t-(key==='21/7'?1:3));
      grid[0].textContent=stage?'选中段归一化':'未选区间 · 400';
      grid[0].dataset.state='idle';
      grid[1].textContent=[100,200,400][Math.min(2,stage)];
      grid[1].dataset.state=stage>=2?'out':'work';
      container.style.gridTemplateColumns='4fr '+Math.min(4,2**stage)+'fr';
    };
  }
  if(key==='19/1'){
    const grid=cells(64,8);
    const visits=events.filter(e=>e[2]===1 && /^\d,\d$/.test(e[3])).map(e=>{
      const [x,y]=e[3].split(',').map(Number);
      return [8*y+x,e[0]];
    });
    for(const [i,t] of visits)grid[i].textContent=t;
    container.title='横轴 x，纵轴 y，格内为访问时钟';
    container.setAttribute('aria-label',container.title);
    return t=>{for(const [i,start] of visits)grid[i].dataset.state=start===t?'hold':start<t?'out':'idle'};
  }
  if(key==='20/20'){
    const grid=cells(16,4);
    return t=>grid.forEach((cell,i)=>{
      const row=Math.floor(i/4);
      cell.dataset.state=t===row+1?'work':t>row+1?(i%4===t-5?'out':'work'):'idle';
      cell.textContent=(t===row+1?'写 ':i%4===t-5?'读 ':'')+i;
    });
  }
  if(key==='20/2'){
    const grid=cells(3,3);
    container.style.gridTemplateColumns='1fr 2fr 1fr';
    return t=>grid.forEach((cell,i)=>{
      cell.textContent=['x=0 · 8','x=8 · 16','x=24 · 8'][i];
      cell.dataset.state=i+1===t?'hold':i+1<t?'out':'idle';
    });
  }
  if(key==='9/0'){
    const grid=cells(5,5);
    return t=>grid.forEach((cell,i)=>{
      cell.textContent=(t<2?'ABCDE':t===2?'ABDEC':'BDECF')[i];
      cell.dataset.state=t>=2&&i===4?'out':t===1&&i===2?'hold':'work';
    });
  }
  if(key==='22/4'||key==='3/0'){
    const sao=key==='22/4';
    const list=sao?[[4,-88],[3,-90],[2,-76],[1,-46],[0,0]]:[[2,112],[4,120]];
    container.className='workedBars';
    container.innerHTML=list.map(([v,cost])=>'<div><b>'+(sao?'偏移 ':'MV ')+v+'</b><span><i></i></span><output></output></div>').join('');
    return t=>list.forEach(([v,cost],i)=>{
      const row=container.children[i],seen=t>=(sao?3:4)+i;
      row.querySelector('i').style.width=seen?(Math.abs(cost)/(sao?90:120)*100)+'%':'0';
      row.querySelector('output').value=seen?cost:'…';
      row.classList.toggle('best',seen&&cost===(sao?-90:112));
    });
  }
  // Preserve the timing and concurrency of the particular trace, including
  // multiple issues in a cycle and back-pressure on an individual resource.
  container.className='occupancy';
  const length=view.last+1;
  container.innerHTML=model.nodes.map((name,i)=>'<div><b>'+esc(name)+'</b><div class="duration">'+
    events.filter(e=>e[2]===i).map(([a,b,_,val,why,s])=>
      '<span data-t="'+a+'" data-state="'+s+'" title="'+esc('T'+a+'…'+(b-1)+' '+why)+'" style="left:'+100*a/length+'%;width:'+100*(b-a)/length+'%">'+
      (length<=8||(b-a)*12>=length?esc(val):'')+'</span>').join('')+'<i></i></div></div>').join('');
  container.onclick=e=>{if(e.target.dataset.t)playerAt(+e.target.dataset.t)};
  return t=>container.style.setProperty('--cursor',(t+.5)/length*100+'%');
}
