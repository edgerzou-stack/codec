'use strict';
function replaySchedule(key,v,calc){
  const visual=(typeof module==='undefined'?algorithmDrawing:require('./algorithmDrawing.js'))();
  const [page,id]=key.split('/').map(Number);
  const {data,steps}=calc,ticks=[],w=data.width;
  const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const cells=(n,cols,fn)=>'<div class="timingCells" style="--n:'+cols+'">'+range(n,fn)+'</div>';
  const item=(s,cls='')=>'<span class="'+cls+'">'+s+'</span>';
  const count=(t,a,b)=>Math.max(0,Math.min(t+1,b)-a);
  const strip=(label,value,max)=>'<div class="fillRow"><b>'+label+'</b><progress value="'+value+'" max="'+max+'"></progress> '+value+' / '+max+'</div>';
  const ev=(i,value,detail,state='work')=>[i,String(value),detail,state];
  const put=(step,events)=>ticks.push({step,events});
  const done=(lanes,paint,note)=>({...scheduleSignals(key,data,steps,ticks,lanes),ticks,lanes,paint:t=>visual.frame(t,steps[ticks[t].step][0],paint(t)),note});
  if(page===5){
    const {size,area,parent,trigger,unlock}=data;
    if(id===2){
      const length=steps[0][3][2],units=steps.slice(0,4);
      for(let t=0;t<length;t++){
        const events=units.map(([label,,,vals],i)=>{
          const [blocks,d]=vals;
          return ev(i,'#'+(1+Math.floor(t/d)),label+'，块内偏移 '+t%d+'，拍末已完成 '+Math.floor((t+1)/d)+' / '+blocks,t===length-1?'out':'work');
        });
        put(t===length-1?4:Math.min(3,Math.floor((t+1)/area)),events);
      }
      return done(units.map(x=>x[0]),t=>'<div class="quadTiles">'+units.map(([label,,,vals])=>{
        const [n,d]=vals;
        return '<div><b>'+label+'</b>'+cells(n,Math.sqrt(n),j=>item('',(j+1)*d<=t+1?'written':j*d<=t?'reading':''))+Math.floor((t+1)/d)+' / '+n+' 块</div>';
      }).join('')+'</div>'+strip('各路进度',t+1,length),'四路并发。按前四个小块完成边界依次核对各路，黄色为在读块，绿色为已写块。');
    }
    const end=id?unlock+1:parent;
    for(let t=0;t<end;t++){
      const doneKids=Math.min(4,Math.floor((t+1)/area));
      const events=[ev(0,t===unlock?'#5':t<parent?'#'+(1+Math.floor(t/area)):'空',t<parent?'子块内位置 '+t%area:t===unlock?'区域解除，读下一组':'等待父通道释放',t===unlock?'out':t<parent?'work':'bubble'),
        ev(1,((1<<doneKids)-1).toString(2).padStart(4,'0'),'拍末已有 '+doneKids+' 项，启动门限为 2',doneKids===4?'out':'work'),
        t<trigger?ev(2,'等 '+(trigger-t),'第二个完成位下一拍才可用','hold'):ev(2,count(t,trigger,unlock),'父通道共需 '+parent+' 拍',t+1>=unlock?'out':'work')];
      put(Math.min(id?4:3,Math.floor(t/area)),events);
    }
    return done(['子通道','完成位','父通道'],t=>'<div class="childTiles">'+cells(4,2,k=>item('子 '+(k+1)+' · '+count(t,k*area,(k+1)*area)+'/'+area,t+1>=(k+1)*area?'written':t>=k*area?'reading':''))+
      '<div>启动阈值 2 → '+(t<trigger?'等待 T'+trigger:'已启动')+strip('父块',count(t,trigger,unlock),parent)+'</div></div>'+
      (t>=unlock?'区域锁解除，第五块进入':t>=parent?'距解锁 '+(unlock-t)+' 拍':'每块 '+size+'×'+size+'，一拍一点'),'拍末更新完成位，父级下一拍可见。');
  }
  if(key==='15/0'){
    const {pred,source,e,row,dc,q,r}=data;
    for(let t=0;t<11;t++){
      const events=[];
      if(t<8)events.push(ev(0,'行 '+t,source+' 减 '+pred+' 得 '+e));
      if(t>=1&&t<=8)events.push(ev(1,row,'第 '+(t-1)+' 行和写入转置缓存'),ev(2,t*row,'已收 '+t+' 行，直流累加 '+t*row));
      if(t===9)events.push(ev(3,q,dc+'÷16='+q+'，逆向恢复残差 '+r));
      if(t===10)events.push(ev(4,pred[0]+r,'重建首行 '+pred.map(p=>p+r),'out'));
      put(t===0?0:t<=8?1:t-7,events);
    }
    return done(['八路减法','行和','列累加','量化回环','重建口'],t=>'<b>行残差 → 直流 → 逆量化</b>'+cells(64,8,i=>item(i>>3<=t?e[i%8]:'·',i>>3<t?'written':i>>3===t?'reading':''))+
      '列累加 '+Math.min(t,8)*row+(t>=9?' → 等级 '+q+' → 残差 '+r:'')+(t===10?cells(8,8,i=>item(pred[i]+r,'written')):''),'每拍八点，下一拍行和到账，八行齐备后量化、重建各用一拍。');
  }
  if(page===15||page===17){
    const {n,count:copies,patterns}=data;
    // Reconstruct the freeze points from accepted sample counts, not absolute clock offsets.
    const thresholds=(n===4?[80,120,128,240,256]:[16,48,56,96]).map(x=>x*8/w);
    const total=n*copies*256/w;
    let valid=0,lost=0,index=0,remaining=0;
    const records=[];
    while(valid<total){
      if(!remaining&&thresholds[index]===valid)remaining=patterns[index++];
      const stalled=remaining>0;
      if(stalled){lost++;remaining--}else valid++;
      records.push({valid,lost,index,stalled});
    }
    const end=records.length;
    for(let i=0;i<8+256/w;i++)records.push({valid,lost,index,stalled:false});
    // Align the proof to actual handshake and pause boundaries.
    steps.length=0;
    records.forEach(({valid,lost,index,stalled},t)=>{
      const written=count(t,end+8,records.length);
      const label=t>=end?(t<end+8?'排空等待':'QT 写回'):stalled?'冻结 '+index:'接收 '+(index+1);
      if(steps.at(-1)?.[0]!==label)steps.push([label,t<end?(stalled?'已收 '+valid+' 组，暂停 '+patterns[index-1]+' 拍。':'累计样本从 '+(valid-1)*w+' 开始，每拍增加 '+w+' 点。'):
        t<end+8?'有效 '+total+' + 停顿 '+lost+' = '+end+'，再等 8 拍首写。':'T'+(end+8)+' 起写 '+256/w+' 组。','按输入有效信号计数']);
      const events=[ev(0,t>=end?'关':stalled?'停':'读',label,stalled?'hold':'work'),ev(1,valid,valid+'×'+w+'='+valid*w+' 点'),ev(2,lost,'入口累计停 '+lost+' 拍',stalled?'bubble':'work')];
      if(t>=end)events.push(ev(3,written,'末块还有 '+(256/w-written)+' 组',written?'out':'hold'));
      put(steps.length-1,events);
    });
    return done(['入口','握手计数','冻结计数','末项写口'],t=>{
      const x=records[t];
      const progress=t<end?x.valid*w:count(t,end+8,records.length)*w;
      const region=t<end?Math.floor(Math.max(0,progress-1)/256):0;
      const shown=progress-region*256;
      return '<section class="algSeat"><section>'+visual.region(shown,256,w,t<end?!x.stalled:shown>0)+
        '</section><section><b>'+(t<end?'线性输入 · 第 '+(region+1)+' 个 256 点区间':'末块 QT 写回')+'</b><br>'+shown+' / 256 点　每行 16 点'+
        '<br>橙色为本拍传输，绿色为之前已传输。</section></section>'+strip('有效输入',x.valid,total)+cells(patterns.length,patterns.length,k=>item('停 '+Math.min(patterns[k],Math.max(0,x.lost-patterns.slice(0,k).reduce((a,b)=>a+b,0))),x.stalled&&k===x.index-1?'reading':k<x.index?'written':''))+
        strip('末块写回',count(t,end+8,records.length),256/w)+'拍末有效占比 '+x.valid+' / '+(t+1)+' = '+(100*x.valid/(t+1)).toFixed(2)+'%';
    },'按接收样本数触发冻结，末组读完后第八拍开始写。');
  }
  if(page===16){
    const streams=id?data.answers:[data.answers[0]],names=['TT','BT','QT'];
    const end=Math.max(...streams.map(a=>a.at(-1).end));
    if(id){
      steps.unshift(['并行起读','每拍 '+w+' 点，三路分别累计地址。','独立通道']);
    }
    const boundaries=new Set([0]);
    if(id){
      const pending=steps.slice(1,4);
      steps.length=1;
      for(const t of [...new Set(pending.map(s=>s[3][0]))].sort((a,b)=>a-b)){
        boundaries.add(t);
        const hit=pending.filter(x=>x[3][0]===t);
        steps.push([hit.map(x=>x[0]).join('、'),hit.map(x=>x[1]).join('。'),'首写命中']);
      }
      boundaries.add(end-1);
      steps.push(['完成边界',calc.result,'最后一组写入']);
    }
    for(let t=0;t<end;t++){
      const events=[];
      streams.forEach((a,k)=>{
        const r=a.find(j=>j.addr/w<=t&&t<j.addr/w+j.end-j.first),o=a.find(j=>j.first<=t&&t<j.end);
        if(r)events.push(ev(k*2,t*w,'读地址 '+t*w+'～'+(t*w+w-1)));
        if(o)events.push(ev(k*2+1,'#'+(a.indexOf(o)+1),'写第 '+(t-o.first+1)+' / '+(o.end-o.first)+' 组','out'));
        else if(t<a.at(-1).end)events.push(ev(k*2+1,'等 '+(a.find(j=>j.first>t).first-t),'尚未到达下一笔首写',t<a[0].first?'hold':'bubble'));
      });
      const step=id?[...boundaries].filter(b=>b<=t).length-1:streams[0].findLastIndex(j=>j.addr<=t*w);
      put(step,events);
    }
    return done(streams.flatMap((_,k)=>[names[k]+' 读',names[k]+' 写']),t=>streams.map((a,k)=>'<b>'+names[k]+'　块内地址</b>'+cells(a.length,a.length,(j)=>{
      const r=a[j];return item(r.addr+'～'+(r.addr+(r.end-r.first)*w-1),t>=r.end?'written':t>=r.first?'reading':t>=r.addr/w?'issued':'');
    })+strip('写回组数',a.reduce((n,r)=>n+count(t,r.first,r.end),0),a.reduce((n,r)=>n+r.end-r.first,0))).join(''),'蓝色在途，黄色正在写，绿色已写完。各模式独立。');
  }
  return portReplay(key,calc,visual);
}

function portReplay(key,calc,visual){
  const {rows,width}=calc.data,compare=rows.length===2,mask=key==='18/2';
  const labels=compare?['甲','乙']:[''],ticks=[],steps=calc.steps;
  const end=Math.max(...rows.map(a=>a.at(-1).end))+(mask?2:0);
  const lanes=labels.flatMap(p=>['发射许可','读口','在途表','写口'].map(k=>p+k));
  if(mask)lanes.push('返回掩码');
  const states=[];
  steps.length=0;
  for(let t=0;t<end;t++){
    const events=[],changes=[];
    const frame=rows.map((a,k)=>{
      const emit=(j,value,detail,state='work')=>events.push([k*4+j,String(value),labels[k]+detail,state]);
      const task=a.find(r=>t<r.start+r.d),write=a.find(r=>t>=r.a&&t<r.end);
      const pending=a.filter(r=>t>=r.start&&r.end>t+1).length;
      const done=a.filter(r=>r.end<=t+1).length;
      const wait=task&&task.start>t;
      const next=a.find(r=>r.a>t);
      const tag=r=>'#'+(r.k+1);
      if(task){
        const {i,start,l,o,d}=task;
        if(i===t)changes.push(labels[k]+tag(task)+' 读 '+d*width+'÷'+width+'='+d+' 拍，L=3×'+d+'+13='+l+'，S=max('+i+','+o+'−'+l+')='+start+'。');
        if(wait){
          emit(0,'等 '+(start-t),'试发 T'+t+' 会在 T'+(t+l)+' 写，早于 T'+o,'hold');
          emit(1,'停发',tag(task)+' 保持队首','bubble');
        }else{
          if(start===t&&i<start)changes.push(labels[k]+tag(task)+' 等了 '+(start-i)+' 拍，写口允许发射。');
          emit(0,tag(task),'预计写 ['+task.a+','+task.end+')');
          emit(1,'组 '+(t-start+1),tag(task)+' 读取点 '+(t-start)*width+'～'+((t-start+1)*width-1));
        }
      }else if(t===a.at(-1).start+a.at(-1).d)changes.push(labels[k]+'读完全部 '+a.length+' 笔，继续排空。');
      emit(2,pending,'拍末 '+done+' 笔已写完，'+pending+' 笔未决');
      if(write){
        emit(3,tag(write),'写第 '+(t-write.a+1)+' / '+write.d+' 组，T'+write.end+' 释放','out');
        if(write.a===t)changes.push(labels[k]+tag(write)+' 首写 '+write.start+'+'+write.l+'='+t+'，写到 T'+write.end+' 边界。');
      }else if(next)emit(3,'余 '+(next.a-t),'距 '+tag(next)+' 首写还有 '+(next.a-t)+' 拍',done?'bubble':'hold');
      const valid=mask&&t===end-1?0:(1<<done)-1;
      if(mask){
        emit(4,'0x'+valid.toString(16).toUpperCase(),t===end-1?'确认消费，清除有效位':t===end-2?'决选读出，尚不能清除':'拍末已提交 '+done+' 位',t>=end-2?'out':'work');
        if(t===end-2)changes.push('掩码已齐，读出五个分支。');
      }
      if(t===a.at(-1).end-1)changes.push(labels[k]+'末组写回，边界为 T'+(t+1)+'。');
      return {task,write,pending,wait,valid};
    });
    if(t===end-1)changes.push(calc.result);
    if(changes.length)steps.push([t===end-1?'结算':'端口变化',changes.join(' '),'按读、写任务编号核对']);
    ticks.push({step:steps.length-1,events});
    states.push(frame);
  }
  function paint(t){
    return states[t].map(({task,write,pending,wait,valid},k)=>{
      const jobs=rows[k];
      const slot=(r,j)=>'<span class="'+(r===task&&wait?'held':r===write?'reading':r.end<=t?'written':r.start<=t?'issued':'')+'">'+(j+1)+'</span>';
      const name=r=>r?'#'+(r.k+1):'—';
      const gap=jobs.reduce((n,r)=>n+Math.max(0,Math.min(r.start,t+1)-r.i),0);
      const summary=task?'T'+(wait?t:task.start)+' + '+task.l+' = '+((wait?t:task.start)+task.l)+(wait?' < ':' ≥ ')+task.o:'读完，排空中';
      const masks=mask?'<div>返回有效位　'+valid.toString(2).padStart(11,'0')+'</div>':'';
      return '<div class="portJob"><section class="algSeat">'+(task?'<section>'+visual.admission(task,t)+'</section>':'')+'<section><b>'+labels[k]+' 入口 '+name(task)+'</b>　'+(wait?'暂停 '+(task.start-t)+' 拍':task?'读取 '+(t-task.start+1)+' / '+task.d:'输入关闭')+
        '　累计停发 '+gap+' 拍<div class="timingCells" style="--n:11">'+jobs.map(slot).join('')+'</div>'+
        '<div>首写比较　'+summary+'</div><div>写口 '+name(write)+'　'+(write?(t-write.a+1)+' / '+write.d+' 组':'无返回')+'　拍末未决 '+pending+' 项</div>'+masks+'</section></section></div>';
    }).join('');
  }
  const ports=labels.map((p,k)=>states.map((row,t)=>{
    const {task,write}=row[k];
    return {head:task?task.k+1:null,free:task?.o??null,probe:task?t+task.l:null,
      group:write?t-write.a+1:null};
  }));
  return {ports,ticks,lanes,paint:t=>visual.frame(t,steps[ticks[t].step][0],paint(t)),note:'粉色为冻结的队首，蓝色为在途项，黄色为写回项，绿色为已完成项。区间右端不计入。'};
}
if(typeof module!=='undefined')module.exports=replaySchedule;

// Control and datapath sampled from the same addressing schedule as the animation.
function scheduleSignals(key,data,steps,ticks,lanes){
  const signals=[],covered=lanes.map((_,i)=>i);
  const add=(name,type,get,phase='in',initial=null)=>signals.push({name,type,phase,initial,
    values:ticks.map(({events},t)=>get(t,events))});
  const bit=(name,get)=>add(name,'bit',(t,e)=>+!!get(t,e));
  const bus=(name,get)=>add(name,'bus',get);
  const q=(name,get,initial=0)=>add(name,'bus',get,'q',initial);
  let signalNote;
  if(key==='5/2'){
    for(const [label,,,[blocks,d]] of steps.slice(0,4)){
      const id='边'+Math.sqrt(d);
      bus(id+'块号',t=>1+Math.floor(t/d));
      bit(id+'完成',t=>(t+1)%d===0);
      q(id+'已交',t=>Math.min(blocks,Math.floor((t+1)/d)));
    }
    signalNote='每路完成脉冲由块内末地址产生，累计值在该沿之后加一。块号从 1 起。';
  }else if(key.startsWith('5/')){
    const {area,parent,trigger,unlock}=data;
    bit('子读',t=>t<parent||t===unlock);
    bus('子内地址',t=>t<parent?t%area:t===unlock?0:null);
    bit('完成位置位',t=>t<parent&&(t+1)%area===0);
    q('完成位Q',t=>((1<<Math.min(4,Math.floor((t+1)/area)))-1).toString(2).padStart(4,'0'),'0000');
    bit('父等待',t=>t<trigger);
    bit('父启动',t=>t===trigger);
    bit('父读',t=>t>=trigger&&t<unlock);
    bus('父地址',t=>t>=trigger&&t<unlock?t-trigger:null);
    if(key==='5/1'){
      bit('第五块等',t=>t>=parent&&t<unlock);
      bit('区域释放',t=>t===unlock);
    }
    signalNote='父级看沿前完成位。子块 2 结束的沿后位图变为 0011，下一拍父地址从 0 开始。';
  }else if(key==='15/0'){
    const {pred,source,e,row,q:level,r}=data;
    bit('减法使能',t=>t<8);
    bus('行地址',t=>t<8?t:null);
    bus('原点0',t=>t<8?source[0]:null);
    bus('预测0',t=>t<8?pred[0]:null);
    q('残差0 Q',()=>e[0],null);
    bit('行写使能',t=>t>=1&&t<=8);
    bus('行和D',t=>t>=1&&t<=8?row:null);
    q('直流Q',t=>t?Math.min(t,8)*row:0);
    bit('量化使能',t=>t===9);
    q('等级Q',t=>t>=9?level:null,null);
    q('恢复量Q',t=>t>=9?r:null,null);
    bit('重建写',t=>t===10);
    bus('重建D',t=>t===10?pred[0]+r:null);
    signalNote='八路同时做减法，图示首点。下一拍起行和逐笔加到直流寄存器，写满八行后量化。';
  }else if(key.startsWith('16/')){
    const streams=key==='16/0'?data.answers.slice(0,1):data.answers;
    streams.forEach((a,i)=>{
      const p=['TT','BT','QT'][i],w=data.width;
      const writes=ticks.map((_,t)=>a.find(j=>j.first<=t&&t<j.end));
      bit(p+'读使能',(_,e)=>e.some(r=>r[0]===2*i));
      bus(p+'读地址',(_,e)=>e.find(r=>r[0]===2*i)?.[1]??null);
      bit(p+'待写',t=>!writes[t]&&t<a.at(-1).end);
      bit(p+'写使能',t=>writes[t]);
      bus(p+'写块',t=>writes[t]?1+a.indexOf(writes[t]):null);
      bus(p+'写地址',t=>writes[t]?writes[t].addr+(t-writes[t].first)*w:null);
      let used=0;
      q(p+'写计数',t=>used+=Number(!!writes[t]));
    });
    signalNote='按各分段首写拍和结束边界产生写使能，地址为段首地址加组内偏移。读写可以重叠。';
  }else{
    bit('接收事件',(_,e)=>e[0][1]==='读');
    bit('入口冻结',(_,e)=>e[0][1]==='停');
    q('接收Q',(_,e)=>e[1][1]);
    q('冻结Q',(_,e)=>e[2][1]);
    bit('排空等待',(_,e)=>e[3]?.[3]==='hold');
    bit('QT写',(_,e)=>e[3]?.[3]==='out');
    q('QT组数Q',(_,e)=>e[3]?.[1]??0);
    signalNote='接收事件表示 valid 和 ready 同时成立。冻结只累加停顿数，末块按写使能计数。';
  }
  return {signals,covered,signalNote};
}
