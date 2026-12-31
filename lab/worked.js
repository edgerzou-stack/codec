'use strict';
// Spatial and arithmetic views for cases where the arrangement matters.
function workedView(container,key,model,view,playerAt){
  const events=model.events;
  const caption=()=>{
    const output=document.createElement('div');
    output.style.cssText='grid-column:1/-1;text-align:center;font-size:14px;color:#174860;padding:6px';
    container.append(output);
    return output;
  };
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
  if(key==='7/10'){
    const grid=cells(4,4),line=caption(),weights=[12,5,3,3];
    const bits=weights.map(w=>Math.floor(200000*w/23));
    return t=>{
      grid.forEach((el,i)=>{
        el.textContent=t<i+1?'帧 '+(i+1):'权 '+weights[i]+(t>=i+3?' · '+bits[i]:'')+(t>=i+4?' · QP'+[18,30,42,42][i]:'');
        el.dataset.state=t<i+1?'idle':t<i+3?'work':'out';
      });
      const issued=bits.slice(0,Math.max(0,t-2)).reduce((a,b)=>a+b,0);
      line.textContent='每帧向下取整　已分配 '+issued+' bit，剩余 '+(200000-issued)+' bit。QP 另行给定。';
    };
  }
  if(key==='10/2'){
    const grid=cells(4,2),line=caption();
    return t=>{
      grid.forEach((el,i)=>{
        el.textContent='#'+i+(t<i?' 未到':t<i+3?' 申请 8 拍':i<2?' 增强':' 旁路');
        el.dataset.state=t<i?'idle':t<i+3?'work':i<2?'out':'hold';
      });
      line.textContent='服务预算 18 − 8 × '+Math.min(2,Math.max(0,t-2))+' = '+(18-8*Math.min(2,Math.max(0,t-2)))+' 拍。旁路仍参加决选。';
    };
  }
  if(key==='8/4'||key==='8/5'){
    const horizontal=key==='8/4',grid=cells(2,horizontal?1:2),line=caption();
    const costs=horizontal?[34,27]:[29,37];
    return t=>{
      grid.forEach((el,i)=>{
        const start=1+2*i;
        el.textContent=(horizontal?['上块','下块']:['左块','右块'])[i]+(t>=start?' J='+costs[i]:'');
        el.dataset.state=t>start?'out':t===start?'work':t===2?'bubble':'idle';
      });
      line.textContent=t<2?'父入口 S=(1,0)':t===2?'首块写回，后块停一拍':t===3?'后块读取 '+(horizontal?'(3,1)':'(−2,4)'):horizontal?'34+27=61 < 66，提交 HB':'29+37=66 > 61，丢弃 VB';
    };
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
    const grid=cells(2,2),line=caption();
    return t=>{
      const stage=Math.min(2,t-(key==='21/7'?1:3));
      const width=stage<0?0:100<<stage;
      container.style.gridTemplateColumns=stage<0?'1fr 1fr':(500-width)+'fr '+width+'fr';
      grid[0].textContent=stage<0?'初始宽度 500':stage===0?'低段 400':'固定标尺 500';
      grid[0].dataset.state='idle';
      grid[1].textContent=stage<0?'待选段':width;
      grid[1].dataset.state=stage<0?'idle':stage>=2?'out':'work';
      line.textContent=stage<0?'尚未锁存小区间':'左移 '+stage+' 次，区间下界 '+(400<<stage)+'，宽度 '+width+(width<256?' < 256，继续移位':' ≥ 256，停止移位');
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
    const changes=new Map(events.filter(e=>e[2]===2).map(e=>[e[0],e[3]]));
    return t=>{for(const [i,start] of visits){
      const result=changes.get(start+1);
      grid[i].dataset.state=start===t?'work':start<t?'out':'idle';
      grid[i].textContent=t>start && result && result!=='0→0'?result:start;
    }};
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
    const line=caption();
    return t=>grid.forEach((cell,i)=>{
      line.textContent=['队尾在右，先提交 C','移除中间的 C，再放回队尾','ABDEC 已写，F 将淘汰 A','写 BDECF，同时读上一版 CEDBA','逆向读出 FCEDB'][t];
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
      row.classList.toggle('best',t>=(sao?8:5)&&cost===(sao?-90:112));
    });
  }
  const chapterNumber=Number(key.split('/')[0]);
  const factory=[1,11,19,21].includes(chapterNumber)?entropyViews:
    [2,3,4,6,7,22].includes(chapterNumber)?frontViews:
    [8,9,10,20].includes(chapterNumber)?coreViews:scheduleViews;
  const draw=factory(container,key,model,view,playerAt);
  if(typeof draw!=='function')throw Error('缺少专用图 '+key);
  return draw;
}
