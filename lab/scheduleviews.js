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
  const runs=model.runs;
  const term=r=>sum(r.pixels.map(p=>Math.abs(r.original-p)));
  const readyAt=r=>r.first+r.pixels.length-1;
  function c3Status(t){
    const [p0,p1,p2]=runs;
    const base=term(p0)+term(p1);
    if(t>=readyAt(p2))return base+' + '+term(p2)+' = '+(base+term(p2));
    if(t>=readyAt(p1))return '保留 '+term(p0)+' + '+term(p1)+' = '+base+'，等待 P2 完成';
    if(t>=p1.first)return '拍末还剩 '+(readyAt(p1)-t)+' 组，P2 要到 T152 才能读';
    if(t>=128)return 'P1 尚未首写，等 '+(p1.first-t)+' 拍后再写 16 组';
    if(t>=readyAt(p0))return '保留 P0 的 '+term(p0)+'，其他候选不得覆盖';
    return 'C3 单独建账，段内累加与已提交代价分开存';
  }
  // The return stream and the candidate register have different commit boundaries.
  function samples(t){
    const run=runs.find(r=>t>=r.first&&t<=readyAt(r));
    if(!run){
      const next=runs.find(r=>r.first>t);
      return text(310,284,next?'等待 '+next.name+' 首组 · T'+next.first+' 返回，当前无组累加':'分段已收齐',17,teal);
    }
    const {name,pixels,first,original}=run,j=t-first;
    const old=sum(pixels.slice(0,j).map(p=>Math.abs(original-p)));
    const delta=Math.abs(original-pixels[j]);
    return text(76,261,name+' 第 '+(j+1)+' 组',15)+text(76,293,'原值 '+original,16)+
      series(8,k=>tile(150+k*56,240,51,36,k?original:pixels[j],k?gray:gold))+
      text(375,302,'预测首点 |'+original+'−'+pixels[j]+'| = '+delta+'　段内 '+old+' + '+delta+' = '+(old+delta),17,teal);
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
    '15/1':t=>['H','V'].map((d,i)=>{
      const parts=runs.filter(r=>r.name.startsWith(d)),terms=parts.map(term),ready=parts.map(readyAt);
      return text(50,61+i*84,'TT_'+d)+terms.map((x,j)=>tile(103+j*110,30+i*84,80,48,t>=ready[j]?x:'P'+j,t>=ready[j]?green:gray)).join('')+
        arrow(413,54+i*84,464,54+i*84)+tile(470,30+i*84,125,48,'Σ '+sum(terms.filter((_,j)=>t>=ready[j])),i===0&&t>=103?green:blue);
    }).join('')+text(310,198,t>=103?'39 < 42，横向胜出':'交错返回，按方向在拍末累加'),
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
    '17/0':t=>series(4,i=>{
      const parts=runs.filter(r=>r.name.startsWith('C'+i));
      const terms=parts.map(term),ready=parts.map(readyAt),y=10+i*47;
      return text(35,y+23,'C'+i)+terms.map((x,j)=>tile(72+119*j,y,112,37,t>=ready[j]?x:'P'+j,t>=ready[j]?blue:gray)).join('')+
        arrow(427,y+18,481,y+18)+tile(488,y,108,37,'Σ '+sum(terms.filter((_,j)=>t>=ready[j])),i===0&&t>=175?green:gray);
    })+text(310,217,t<175?'按候选和分段寻址，拍末更新部分和':'最小值 44，选 C0'),
    '17/1':t=>runs.map((r,i)=>{
      const a=r.first,b=readyAt(r)+1,cost=term(r);
      return dial(103+207*i,71,counter(t,a,b),b-a,'P'+i+' 返回组数')+text(103+207*i,171,t>=b-1?'代价 '+cost:'未提交');
    }).join('')+text(310,205,c3Status(t)),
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
  container.innerHTML='<svg viewBox="0 0 620 '+(runs?320:244)+'" role="img" aria-label="'+esc(model.title)+'"></svg><small>关键拍　</small>'+focus[key].filter(t=>t<=view.last).map(t=>'<button data-at="'+t+'">T'+t+'</button>').join(' ');
  container.onclick=e=>{if(e.target.dataset.at)playerAt(+e.target.dataset.at)};
  return t=>{container.firstChild.innerHTML=draw(t)+(runs?samples(t):'')};
}
if(typeof module!=='undefined')module.exports=scheduleViews;
