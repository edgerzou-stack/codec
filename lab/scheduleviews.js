'use strict';
// Each local clock is sampled at the start of t. Counts marked “拍末” include t.
function scheduleViews(container,key,model,view,playerAt){
  const ink='#193c50',teal='#087e70',orange='#ab4819',gray='#eaf0f2',green='#b8ecdc',gold='#ffe1a4',blue='#cce2fa';
  const text=(x,y,s,size=16,color=ink)=>'<text text-anchor="middle" x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'">'+esc(s)+'</text>';
  const rect=(x,y,w,h,c=gray)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="4" fill="'+c+'"/>';
  const tile=(x,y,w,h,s,c=gray)=>rect(x,y,w,h,c)+text(x+w/2,y+h/2+5,s);
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const counter=(t,a,b)=>Math.max(0,Math.min(t+1,b)-a);
  const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const arrow=(x,y,u,v)=>'<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="#6f96a4" stroke-width="2"/><path d="M-8 -4L0 0L-8 4Z" transform="translate('+u+' '+v+') rotate('+Math.atan2(v-y,u-x)*180/Math.PI+')" fill="#6f96a4"/>';
  const dial=(x,y,value,limit,name,c=teal)=>'<circle cx="'+x+'" cy="'+y+'" r="43" fill="none" stroke="'+gray+'" stroke-width="9"/><circle cx="'+x+'" cy="'+y+'" r="43" pathLength="100" transform="rotate(-90 '+x+' '+y+')" fill="none" stroke="'+c+'" stroke-width="9" stroke-dasharray="'+100*value/limit+' 100"/>'+text(x,y+6,value,19,c)+text(x,y+72,name);
  const grid=(x,y,n,w,fn)=>series(n*n,i=>rect(x+i%n*w,y+Math.floor(i/n)*w,w-1,w-1,fn(i)));
  const gate=(t,I,O,L,name)=>{
    const S=Math.max(I,O-L),attempt=Math.max(I,Math.min(t,S)),delta=O-attempt-L;
    return text(310,25,name+'　读口 T'+I+' 可用，写口 T'+O+' 释放',18)+
      tile(14,56,142,48,'试发 T'+attempt,blue)+arrow(157,80,230,80)+text(194,65,'+'+L)+
      tile(232,56,135,48,'首写 '+(attempt+L),delta>0?gold:green)+arrow(368,80,435,80)+
      tile(437,56,171,48,(delta>0?'不足 '+delta+' 拍':'满足写口条件'),delta>0?gold:green)+
      text(310,145,'S = max('+I+', '+O+' − '+L+') = '+S,19)+
      text(310,183,t<I?'前项仍占读口':t<S?'保持队首，距许可还差 '+(S-t)+' 拍':'T'+S+' 已放行，等待 '+(S-I)+' 拍',17,t<S?orange:teal);
  };
  // Resolve the current queue head, including cycles spent waiting before S.
  function currentGate(t){
    const [previous,back,grant,read]=view.at(t);
    const item=model.events.find(e=>e[2]===3 && e[5]==='out' && e[1]>t);
    const O=Number(previous[3]),L=O-Number(back[3]);
    return gate(t,previous[0],O,L,'任务 '+item[3])+
      text(310,220,grant[5]==='hold'?'读口空闲，旧任务继续推进':
        '读取第 '+(t-read[0]+1)+' / '+(read[1]-read[0])+' 组，此组在 T'+(t+L)+' 写回');
  }
  if(model.runs){
    const runs=model.runs,labels=[...new Set(runs.map(r=>r.mode))];
    const stages=['预测','残差','行蝶形','列蝶形','量化','反量化 / 逆列','逆行 / 重建','平方误差','段内写回'];
    const fields=['pred','err','row','coeff','q','inv','recon','sq'];
    const groups=runs.flatMap(r=>r.groups.map((g,i)=>({r,g,i,t0:r.first-8+i})));
    const lane=new Map(groups.map(x=>[x.t0,x]));
    const input=new Map(groups.map(x=>[x.r.issue+x.i,x]));
    const circuit=key==='17/0'?(typeof module==='undefined'?rdDatapath:require('./rdDatapath.js'))(runs,groups,lane,input,model):null;
    const price=model.price??((d,r)=>d+2*r);
    const interactive=circuit&&model.price;
    const pixelsView=interactive||!circuit?(typeof module==='undefined'?rdPixels:require('./rdPixels.js'))(runs,groups):null;
    const projection=!circuit?(typeof module==='undefined'?rdPipeline:require('./rdPipeline.js')):null;
    function sampleAt(t){
      const pipe=stages.map((_,s)=>lane.get(t-s)),out=pipe[8];
      return {pipe,read:input.get(t),pending:groups.filter(x=>x.r.issue+x.i<=t&&t<x.t0),
        header:out&&out.i===0?out.r.prefix.length:0};
    }
    const timeline=interactive?(typeof module==='undefined'?rdTimeline:require('./rdTimeline.js'))(runs,groups):null;
    const decision=interactive?(typeof module==='undefined'?rdDecision:require('./rdDecision.js').rdDecision):null;
    const tag=x=>x.r.name+' #'+(x.i+1);
    const vec=a=>a.join(' ');
    const row=(name,val)=>'<div><b>'+name+'</b> '+esc(val)+'</div>';
    const pill=(a,label)=>'<button data-at="'+a+'">'+label+'</button>';
    let selected=groups[0],pinned=false;
    const pixels=new Array(256);
    for(const {g,r} of groups){
      if(r.mode!==labels[0])continue;
      g.src.forEach((v,j)=>{pixels[16*(g.y+(j>>2))+g.x+j%4]=v});
    }
    const matrix=pixels.map((v,i)=>{
      const x=i%16,y=i>>4;
      return '<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="rgb('+v+','+v+','+v+')"/>';
    }).join('');
    function math(x,s){
      const {r,g,i}=x;
      const a=g.err,p=g.pred[0];
      const prefix=i===0?r.prefix:'';
      const first=g.q[0],n=2*Math.abs(first)-Number(first>0);
      const details=[
        (r.mode==='C0'?'上、左共 32 个参考取均值 → '+r.dc:r.mode==='C3'?'('+g.top[0]+'+'+g.left[0]+'+1) >> 1 = '+p:'参考复制 → '+p),
        g.src[0]+' − '+p+' = '+a[0],
        '首行和 '+a.slice(0,4).join(' + ')+' = '+g.row[0]+'，其余三项权重为 +−+−、++−−、+−−+',
        '首列 '+g.row[0]+' ± '+g.row[4]+' → '+g.coeff[0]+'、'+g.coeff[4],
        'round('+g.coeff[0]+' ÷ 16) = '+first,
        '反量化 '+vec(g.iq)+'，首列 '+g.iq[0]+' + '+g.iq[4]+' = '+g.inv[0],
        '逆行和 '+sum(g.inv.slice(0,4))+' ÷ 8 取整为 '+g.restored[0]+'，加预测 '+p+' 后限幅得 '+g.recon[0],
        '('+g.src[0]+' − '+g.recon[0]+')² = '+g.sq[0]+'，D组 = '+g.d+'。等级 '+first+' → 序号 '+n+' → '+g.bits[0],
        'D组 '+g.d+'，R组 '+g.r+(prefix?' + 模式 '+prefix+' 占 '+prefix.length+' bit':' bit')+'，J组 = '+price(g.d,g.r+prefix.length)
      ];
      return row('首点复算',details[s])+(s>=7?row('等级码字',g.bits.join(' · ')+' 共 '+g.r+' bit'):'');
    }
    function board(t){
      const stats=labels.map(key=>{
        const parts=runs.filter(r=>r.mode===key);
        const done=parts.filter(r=>r.first+r.groups.length<=t+1);
        const d=sum(done.map(r=>r.d)),b=sum(done.map(r=>r.r));
        return {key,d,b,j:price(d,b),parts};
      });
      const winner=t===view.last?stats.reduce((a,b)=>a.j<=b.j?a:b).key:'';
      return '<div class="rdScore"><b>段末提交</b><b>P0</b><b>P1</b><b>P2</b><b>D</b><b>R</b><b>J</b>'+
        stats.map(({key,d,b,j,parts})=>'<strong>'+key+(winner===key&&labels.length>1?' ✓':'')+'</strong>'+
          parts.map(r=>'<span>'+(t>=r.first+r.groups.length-1?r.j:'·')+'</span>').join('')+
          '<span>'+d+'</span><span>'+b+'</span><strong>'+j+'</strong>').join('')+'</div>';
    }
    function frame(t){
      const active=input.get(t),out=lane.get(t-8);
      const reason=active?'读 '+tag(active)+'　'+vec(active.g.src):
        t===view.last?'末组提交':t>=128&&t<152&&key.startsWith('17/')?'C3·P2 等待 P1，距许可 '+(152-t)+' 拍':
        t>=80&&t<88&&key==='17/0'?'入口冻结，旧组继续推进':'当前跟踪范围无新输入';
      let partial='';
      if(out){
        const {r,i}=out,got=r.groups.slice(0,i+1);
        const d=sum(got.map(g=>g.d)),b=r.prefix.length+sum(got.map(g=>g.r));
        partial=tag(out)+' · 本段已收 '+got.length+'/'+r.groups.length+' 组，'+d+' + '+(model.lambda??2)+'×'+b+' = '+price(d,b)+(got.length===r.groups.length?'，拍末提交':'，暂存');
      }
      const stageRows=stages.map((label,s)=>{
        const x=lane.get(t-s);
        const v=x?(s===8?'D '+x.g.d+'　R '+x.g.r+' bit':vec(x.g[fields[s]])):'';
        return '<button data-stage="'+s+'" '+(!x?'disabled':x===selected?'class="watch"':'')+'><b>'+label+'</b><span>'+(x?tag(x):'空')+'</span><code>'+v+'</code></button>';
      }).join('');
      const {g,t0}=selected,k=t-t0;
      const s=Math.min(k,8);
      const diagram='<svg viewBox="0 0 16 16" aria-label="16×16 原始像素和选区">'+matrix+'<rect x="'+g.x+'" y="'+g.y+'" width="4" height="2" fill="#ffa83055" stroke="#ffb545" stroke-width=".23"/></svg>';
      const extra=interactive?'<div class="rdTracking">T'+t+'　'+tag(selected)+'　'+
        (k<0?'等待预测 · T'+t0:'S'+s+' '+stages[s])+'　·　λ = '+model.lambda+'</div>'+
        pixelsView(t,selected,model.lambda)+decision(model,t,selected)+timeline(t,selected):'';
      const extraViews=projection?'<section class="rdSub">'+pixelsView(t,selected)+
        projection(sampleAt,model,t,selected,()=>tag(selected)+' · '+stages[s],
          x=>x.r.mode==='H'?'#09665c':x.r.mode==='V'?'#254f99':'#724399',target.clientWidth||810)+'</section>':'';
      return extra+extraViews+(circuit?circuit.paint(t,selected,target.clientWidth||820):'')+'<div class="rdInput">T'+t+'　'+reason+'</div><div class="rdSplit"><div class="rdPipe">'+stageRows+'</div>'+
        '<div class="rdFocus">'+diagram+'<b>'+tag(selected)+'　('+g.x+','+g.y+')</b>'+
        row('原值',vec(g.src))+row('上邻',vec(g.top.slice(0,4)))+row('左邻',g.left[0]+' / '+g.left[4])+(s<0?row('等待','T'+t0+' 进入预测级'):row(stages[s],s===8?'本组已返回':vec(g[fields[s]]))+math(selected,s))+
        '<div>'+pill(t0,'从预测跟踪')+pill(t0+8,'到写回')+'</div></div></div>'+
        '<div class="rdInput">'+(partial||'本拍无分段返回，已提交数值保持')+'</div>'+board(t);
    }
    container.className='rdLab';
    container.innerHTML='<div></div><div class="rdJump">首组预测　'+runs.map(r=>pill(r.first-8,r.name)).join('')+'</div><small>点击任一在途组跟踪它。每行对应同一拍的不同组，八点按上下两行排列。候选表只计已提交段。</small>';
    const target=container.firstChild;
    if(circuit&&container.insertAdjacentHTML){
      container.insertAdjacentHTML('afterbegin','<div class="rdGuide"><b>四路交织 · 共享一套八点变换核</b>'+
        '<span>换视图保留拍号与组号。λ 只改变每比特代价，不改变像素、码字和发射顺序。</span>'+
        '<small>教学微架构 · 点选流水级跟踪该组。图取首点，D、R 汇总八点。缓存格为拍末待预测组，按队首先后排列。S0–S8 每拍前进一级，寄存器显示拍末值，空拍不代表写零。</small></div>'+
        '<div class="rdStops">'+[[0,'读源块'],[8,'预测'],[16,'首回'],[23,'交织'],[80,'冻结'],[142,'等前段'],[175,'比代价']].map(([t,n])=>pill(t,n+' '+t)).join('')+'</div>');
    }
    if(interactive&&model.track!=null&&lane.has(model.track)){
      selected=lane.get(model.track);
      pinned=true;
    }
    let now=0,scrollX=0,scrollY=0;
    if(interactive&&container.dataset)container.dataset.scale=model.scale??'auto';
    if(container.ownerDocument){
      let width=0;
      const observer=new ResizeObserver(()=>{
        if(target.clientWidth&&target.clientWidth!==width){
          width=target.clientWidth;
          target.innerHTML=frame(now);
        }
      });
      observer.observe(container);
      container.disconnectLayout=()=>observer.disconnect();
      container.onkeydown=e=>{
        if((e.key==='Enter'||e.key===' ')&&e.target.matches('.pipelineSvg [data-at]')){
          e.preventDefault();
          e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
        }
      };
    }
    container.onclick=e=>{
      const b=e.target.closest('button,.pipelineSvg [data-at]');
      if(!b)return;
      if(b.dataset.pan!=null)return controlPan(b);
      if(b.matches('.ctrlZoom')){
        container.classList.toggle('controlFit');
        return;
      }
      if(b.dataset.projection){
        model.projection=b.dataset.projection;
        target.innerHTML=frame(now);
        return;
      }
      if(b.dataset.scale){
        container.dataset.scale=model.scale=b.dataset.scale;
        return;
      }
      if(b.dataset.stage!==undefined){
        selected=lane.get(now-Number(b.dataset.stage));
        pinned=true;
        playerAt(now);
      }else if(b.dataset.at!==undefined){
        const t=+b.dataset.at;
        if(b.dataset.group!==undefined)selected=lane.get(+b.dataset.group);
        if(b.closest('.rdJump'))selected=lane.get(t);
        if(b.closest('.rdStops')){
          selected=lane.get(t-8)||lane.get(t)||input.get(t)||groups[0];
          pinned=true;
        }
        pinned=true;
        playerAt(t);
      }
    };
    return t=>{
      now=t;
      const start=selected.r.issue+selected.i;
      if((t<start&&!(interactive&&((t>=80&&start===88)||(t>=128&&start===152))))||t>selected.t0+8)pinned=false;
      if(!pinned){
        const head=runs.find(r=>t>=r.first-8&&t<r.first);
        selected=(head&&lane.get(head.first-8))||lane.get(t-8)||input.get(t)||groups.find(x=>x.t0>=t)||groups.at(-1);
      }
      if(interactive){
        model.track=selected.t0;
        if(t===selected.t0)pinned=true;
      }
      const sheet=target.querySelector?.('.ctrlSheet');
      const prev=interactive&&target.querySelector?.('.rdCells');
      if(prev?.clientWidth){scrollX=prev.scrollLeft;scrollY=prev.scrollTop}
      const x=sheet?.scrollLeft;
      target.innerHTML=frame(t);
      if(x)target.querySelector('.ctrlSheet').scrollLeft=x;
      if(prev){
        const current=target.querySelector('.rdCells');
        current.scrollLeft=scrollX;current.scrollTop=scrollY;
      }
    };
  }
  const cases={
    '5/0':t=>series(4,i=>{
      const x=22+i%2*92,y=4+Math.floor(i/2)*102;
      return grid(x,y,8,10,j=>i*64+j===t?gold:i*64+j<t?green:gray)+text(x+40,y+95,'子 '+(i+1),14);
    })+arrow(205,96,258,96)+dial(315,97,Math.floor((t+1)/64),4,'拍末完成数')+
      tile(395,58,209,53,t===127?'拍末齐，T128 启动':t<128?'CU16 等第 2 项':'CU16 已获许可',t<128?gold:green)+text(500,145,'子块内位置 '+t%64),
    '5/1':t=>series(4,i=>tile(17+124*(i%2),17+61*Math.floor(i/2),114,51,'CU8 #'+(i+1),t>=64*(i+1)?green:gray))+
      text(133,173,'拍初完成码 '+((1<<Math.min(4,Math.floor(t/64)))-1).toString(2).padStart(4,'0'))+
      dial(330,80,Math.min(256,Math.max(0,t-128)),256,'拍初已算点数')+arrow(386,80,443,80)+
      tile(450,55,155,48,t>=384?'第 5 块运行':'区域锁定',t>=384?green:gold)+text(527,138,t<256?'子块未齐':t<384?'再等 '+(384-t)+' 拍':'五项已齐'),
    '5/2':t=>[8,16,32,64].map((s,i)=>{
      const n=64/s,x=11+i*153,count=Math.floor((t+1)/(s*s));
      return text(x+68,20,'CU'+s)+grid(x,32,n,136/n,j=>j<count?green:j===count?blue:gray)+text(x+68,194,count+'/'+n*n+' 块');
    }).join('')+text(310,226,t===4095?'min(89,73,91,86) = 73 → 版本 1':'拍末各路覆盖 '+(t+1)+' / 4096 点',17,teal),
    '12/0':t=>grid(14,15,16,10,i=>i<8*(t+1)?green:gray)+text(94,199,'QT 256 点')+
      series(128,i=>rect(446+i%16*10,51+Math.floor(i/16)*10,9,9,i<8*(t-79)?blue:gray))+
      text(526,161,'BT 128 点')+text(310,41,'读 32 → 延迟 109')+text(310,81,'首写 109 + 32')+
      text(310,118,'释放 T141',20,teal)+text(310,164,t<32?'QT 取数':t<80?'BT 等 '+(80-t)+' 拍':'BT 于 T80 放行',18,orange)+text(310,199,'141 − 61 = 80')+
      text(310,229,'当前读 '+(view.at(t)[1]?.[3]??'结束')+'　当前写 '+(view.at(t)[3]?.[3]??'填充中'),15),
    '12/1':currentGate,
    '12/2':t=>{
      const a=counter(t,0,109),gap=counter(t,237,261),writes=t+1-a-gap;
      return dial(92,74,a,109,'首项填充 / 109','#4887ad')+dial(310,74,writes,160,'有效写 / 160')+dial(528,74,gap,24,'断流 / 24',orange)+
        text(310,191,'拍末利用率 = '+writes+' ÷ '+(t+1)+' = '+(100*writes/(t+1)).toFixed(1)+'%',19);
    },
    '13/0':t=>{
      const tasks=model.events.filter(e=>e[2]===3&&e[5]==='out');
      return series(11,i=>{
        const [a,b]=tasks[i],d=b-a;
        return rect(9+55*i,141-d*3,47,d*3,t<a?gray:t<b?gold:green)+text(33+55*i,131-d*3,d)+text(33+55*i,163,'#'+(i+1),14);
      })+text(310,21,'各块读取拍数 d　·　橙色为当前选中输入')+text(310,196,'第 3 项　T16 + (3×16+13) = T77，晚于 T53 共 24 拍',16,teal)+text(310,226,'本拍 '+view.at(t)[0][3]+'　'+view.at(t)[2][4],15);
    },
    '13/1':t=>gate(t,48,109,37,'第 5 项与第 4 项'),
    '13/2':t=>{
      const reads=model.events.filter(e=>e[2]===1),writes=model.events.filter(e=>e[2]===2&&e[5]==='work');
      const issued=reads.filter(e=>e[0]<=t).length,done=writes.filter(e=>e[1]<=t+1).length;
      return text(310,26,'任务表　·　蓝色在途，绿色已写完')+series(11,i=>tile(10+55*i,51,49,46,i+1,i<done?green:i<issued?blue:gray))+
        text(310,139,'拍末已发 '+issued+' − 返回 '+done+' = 未决 '+(issued-done),20)+text(310,182,t<208?'序列二　末项 T176 开读，T208 停读':'输入关闭，拍末还剩 '+(316-t)+' 拍',16,teal);
    },
    '14/0':t=>series(64,i=>rect(10+i%16*11,68+Math.floor(i/16)*15,10,14,t<56?gray:t<80?gold:i<8*(t-79)?green:gray))+text(97,197,'64 个位置')+
      text(388,33,'第 4 → 5 项　面积减半',18)+text(388,76,'延迟 61 → 37，缩短 24 拍')+
      text(388,119,'若 T'+Math.min(80,Math.max(56,t))+' 发，预计 T'+(Math.min(80,Math.max(56,t))+37)+' 写')+
      tile(233,148,310,45,t<56?'前四项依次读取':t<80?'不能早于 117，等 '+(80-t)+' 拍':'T80 + 37 = T117，已放行',t<80?gold:green)+
      text(310,228,'本拍 '+view.at(t)[0][3]+'　'+view.at(t)[2][4],15),
    '14/1':t=>[['甲',[8,8,16,16,8,8,16,16,16,16,32]],['乙',[8,16,16,16,8,8,16,16,16,8,32]]].map(([name,ds],j)=>{
      let start=0;
      return text(24,58+85*j,name)+ds.map((v,i)=>{
        const wait=Math.max(0,(ds[i-1]-v)*3||0),s=start+wait;start=s+v;
        return tile(51+i*51,33+85*j,46,40,v,t<s-wait?gray:t<s?gold:t<start?blue:green)+(wait?text(74+i*51,24+85*j,'+24',14,orange):'');
      }).join('');
    }).join('')+text(310,194,'每格标读取拍数　·　16 → 8 每次插入 3×8 拍',16)+text(310,225,'拍末乙累计停顿 '+(counter(t,56,80)+counter(t,144,168))+' 拍，甲 '+counter(t,48,72)+' 拍'),
    '14/2':t=>dial(98,80,counter(t,208,213),5,'第 10 项余写')+dial(308,80,counter(t,213,285),72,'等第 11 项',orange)+dial(518,80,counter(t,285,317),32,'末块写回')+text(310,195,t<208?'末项尚未读完　'+(view.at(t)[2]?.[4]??'首项填充'):'排空 '+(t-207)+' / 109 拍　·　5 + 72 + 32'),
    '15/0':t=>grid(15,15,8,22,i=>Math.floor(i/8)===t?gold:i<8*t?green:gray)+
      series(8,i=>tile(211,15+i*22,60,21,t>i?'16':'·',t>i?blue:gray))+
      arrow(279,99,327,99)+dial(388,99,counter(t,2,10)*16,128,'行和入列')+
      arrow(441,99,483,99)+text(460,85,'÷16',14)+tile(488,76,117,46,t>=16?'DC = 8':'量化待定',t>=16?green:gray)+text(546,153,t>16?'AC = 0':'每行 8×2'),
    '15/2':t=>{
      const gaps=[16,56,72,120].map(a=>counter(t,a,a+8));
      return text(310,21,'四次入口冻结　·　每次 8 拍')+gaps.map((n,i)=>tile(54+i*131,40,116,35,n+' / 8',n===8?gold:gray)).join('')+
        text(310,114,'拍末有效握手 '+(Math.min(192,t+1)-sum(gaps))+'　＋　停顿 '+sum(gaps))+
        series(32,i=>rect(54+i*16,143,14,24,t>=200+i?green:gray))+text(310,195,'最后 QT 已写 '+counter(t,200,232)+' / 32 组，计入尾部 40 拍');
    },
    '16/0':t=>series(16,i=>tile(13+i%4*150,10+Math.floor(i/4)*40,143,36,8*i+'…'+(8*i+7),t===i?gold:t>i?(i<8?green:blue):gray))+
      text(310,200,t<16?'读指针 = '+t+' × 8 = '+t*8:t>=27&&t<33?'第 5 段等待首写，还差 '+(33-t)+' 拍':'前 4 段各占两格，后 2 段各占四格'),
    '16/1':t=>[2,4,8].map((d,i)=>{
      const a=3*d+13;
      return text(105+205*i,25,['TT','BT','QT'][i]+'　d = '+d)+dial(105+205*i,94,Math.min(t,a),a,'3×'+d+'+13 = '+a,t<a?'#5785a3':teal)+text(105+205*i,199,t>=a?'已首写':'还差 '+(a-t)+' 拍');
    }).join(''),
    '16/2':t=>[19,25,37].map((a,i)=>{
      const d=i===2?8:4,y=20+i*56;
      return text(35,y+23,['TT','BT','QT'][i])+tile(67,y,102,34,'首写 '+Number(t>=a),t>=a?blue:gray)+
        series(d,j=>rect(185+36*j,y,31,34,t>=37+j?green:gray))+tile(484,y,123,34,t>=36+d?'末拍已收':'未完成',t>=36+d?green:gray);
    }).join('')+text(310,204,'仅画末项数据　·　T37 同时起写，完成边界 41 / 41 / 45'),
    '17/2':t=>{
      const gaps=[[80,88],[128,152],[160,184],[296,320],[336,368]],lost=gaps.map(([a,b])=>counter(t,a,b));
      return text(310,22,'冻结原因按下一项标签分账')+['C0·P2','C3·P2','BT·C0','BT·C3','QT·C0'].map((s,i)=>text(64+123*i,61,s)+tile(11+123*i,75,107,37,lost[i]+' 拍',lost[i]?gold:gray)).join('')+
        text(310,151,'有效 '+(Math.min(t+1,496)-sum(lost))+' + 冻结 '+sum(lost)+' + 排空 '+counter(t,496,536)+' = '+(t+1),18)+
        text(310,194,'拍末输入利用率 '+(100*(Math.min(t+1,496)-sum(lost))/(t+1)).toFixed(2)+'%');
    },
    '18/0':t=>{
      const reads=model.events.filter(e=>e[2]===1&&e[5]==='work');
      return ['TT_H','TT_V','BT_H','BT_V','QT'].map((name,i)=>{
        const ids=[[0,4,8],[1,5,9],[2,7],[3,10],[6]][i];
        return text(65+i*122,29,name)+ids.map((id,j)=>{
          const [s,r]=reads[id];
          return tile(11+i*122,42+j*45,109,40,'#'+(id+1)+' · '+(r-s),t<s?gray:t<r?gold:green);
        }).join('');
      }).join('')+text(310,209,'格内为序号和读拍数　·　已读完 '+reads.filter(e=>t+1>=e[1]).length+' 项');
    },
    '18/1':currentGate,
    '18/2':t=>{
      const writes=model.events.filter(e=>e[2]===1),done=writes.filter(e=>e[0]<=t).length;
      return text(310,32,'分段返回位　·　低位在右')+series(11,i=>tile(10+55*i,56,49,49,t===294?0:Number(10-i<done),t!==294&&10-i<done?green:gray))+
        text(310,147,'拍末有效掩码 0x'+(t===294?'000':((1<<done)-1).toString(16).toUpperCase().padStart(3,'0')),20)+
        text(310,190,t===294?'读者确认，释放条目':t===293?'决选读取全部五个分支':done===11?'写齐，等决选读取':'还缺 '+(11-done)+' 项');
    }
  };
  const draw=cases[key];
  if(!draw)return;
  container.className='algorithm';
  const focus={
    '5/0':[63,128,192],'5/1':[128,256,383,384],'5/2':[64,1024,4095],
    '12/0':[32,79,80,141],'12/1':[80,144,168],'12/2':[109,237,261,292],
    '13/0':[16,48,72],'13/1':[48,71,72,109],'13/2':[56,80,144,168,208,213,285,316],
    '14/0':[40,56,80],'14/1':[56,144,168,316],'14/2':[208,213,285,316],
    '15/0':[2,10,16],'15/1':[23,63,87,103],'15/2':[16,192,200,231],
    '16/0':[8,27,33],'16/1':[19,25,37],'16/2':[37,41,44],
    '17/0':[23,71,111,175],'17/1':[40,47,128,136,151,152,168,175],'17/2':[80,320,496,535],
    '18/0':[80,112,160,200],'18/1':[112,160,176,200],'18/2':[292,293,294]
  };
  container.innerHTML='<svg viewBox="0 0 620 244" role="img" aria-label="'+esc(model.title)+'"></svg><small>关键拍　</small>'+focus[key].filter(t=>t<=view.last).map(t=>'<button data-at="'+t+'">T'+t+'</button>').join(' ');
  container.onclick=e=>{if(e.target.dataset.at)playerAt(+e.target.dataset.at)};
  return t=>{container.firstChild.innerHTML=draw(t)};
}
if(typeof module!=='undefined')module.exports=scheduleViews;
