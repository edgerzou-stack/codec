'use strict';
// Use the replay's transfer events. The original exercise has its own lane
// numbers and also reports earlier blocks writing during an input pause.
function stallTiming(model,view){
  const rows=[],samples=[],gaps=[];
  let accepted=0,frozen=0,written=0,end=0,write=-1;
  for(let t=0;t<=view.last;t++){
    const e=view.at(t);
    const fire=model.trace?e[0]?.[3]==='读':e[2]?.[5]==='work';
    const halt=model.trace?e[0]?.[3]==='停':e[2]?.[5]==='bubble';
    const we=model.trace?e[3]?.[5]==='out':e[3]?.[3]==='QT'&&e[3]?.[5]==='out';
    if(fire){accepted++;end=t+1}
    if(halt){
      if(!samples.at(-1)?.halt)gaps.push([t,t]);
      gaps.at(-1)[1]++;
      frozen++;
    }
    if(we){if(write<0)write=t;written++}
    samples.push({fire,halt,we,accepted,frozen,written});
  }
  const finish=samples.length,ppc=1280/accepted;
  const add=(name,type,get,phase='in',mark=false)=>rows.push({name,type,values:samples.map(get),phase,mark,initial:0});
  add('input_fire','bit',s=>+s.fire,'in',true);
  add('stall','bit',s=>+s.halt);
  add('in_group','bus',s=>s.fire?s.accepted:null);
  add('accept_cnt','bus',s=>s.accepted,'q');
  add('stall_cnt','bus',s=>s.frozen,'q');
  add('drain_wait','bit',(s,t)=>+(t>=end&&t<write));
  add('qt_wr_en','bit',s=>+s.we,'in',true);
  add('qt_wr_cnt','bus',s=>s.written,'q');
  const intervals=[...gaps.map(([a,b])=>[a,b,'冻结 '+(b-a)+' 拍']),[end,write,'排空等待 '+(write-end)+' 拍']];
  const jumps=[...gaps.flat(),end,write,finish-1];
  function describe(t){
    const s=samples[t],prev=samples[t-1]??{accepted:0,frozen:0,written:0};
    if(s.halt){
      const [a,b]=gaps.find(([a,b])=>a<=t&&t<b);
      return '冻结第 '+(t-a+1)+' / '+(b-a)+' 拍　已收 '+s.accepted+' × '+ppc+' = '+s.accepted*ppc+' 点。接收计数保持，冻结计数 '+prev.frozen+' → '+s.frozen+'。T'+b+' 恢复。';
    }
    if(s.fire)return (prev.halt?'恢复接收':'接收')+'第 '+s.accepted+' 组　接收计数 '+prev.accepted+' → '+s.accepted+'，共 '+s.accepted*ppc+' 点。冻结计数保持 '+s.frozen+'。';
    if(!s.we)return '排空等待　入口已收 '+accepted+' 组，T'+end+' 关读口。再过 '+(write-t)+' 拍，T'+write+' 开始写 QT。';
    return 'QT 写回　写计数 '+prev.written+' → '+s.written+'，'+s.written+' × '+ppc+' = '+s.written*ppc+' 点。'+
      (t===finish-1?'最后一组在本拍写入，T'+finish+' 完成，不再多算一拍。':'还剩 '+(written-s.written)+' 组。');
  }
  const render=typeof module==='undefined'?timingSvg:require('./timingSvg.js');
  function paint(t,mode,width){
    const gap=gaps.findIndex(([a,b])=>t>=a&&t<b);
    const k=gap>=0?gap:Math.max(0,gaps.findLastIndex(([a])=>t>=a));
    const [,hi]=gaps[k];
    const key=(at,label)=>'<button data-time="'+at+'">'+label+'</button>';
    const choice=(id,name)=>'<button data-style="'+id+'" aria-pressed="'+(mode===id)+'">'+name+'</button>';
    return '<section class="stallPanel" data-mode="'+mode+'"><section class="stOps">'+
      choice('spec','Spec 时序图')+choice('debug','Verdi 风格波形')+
      '<strong>'+ppc+' 点 / 拍</strong>'+key(Math.max(0,t-1),'−1')+key(Math.min(t+1,finish-1),'+1')+'</section>'+
      '<section class="stSteps">'+gaps.map(([a],i)=>key(a,'冻结 '+(i+1)+' · T'+a)).join('')+
      key(hi,'恢复 T'+hi)+key(end,'排空 T'+end)+key(write,'首写 T'+write)+key(finish-1,'末写 T'+(finish-1))+'</section>'+
      '<p class="stRead"><strong>T'+t+'</strong>　'+describe(t)+'</p>'+
      render({first:0,tick:t,rows,mode,width,intervals,title:'冻结与 QT 写回，T'+t})+
      '<p class="stLegend">上升沿采样，圆点标记接收或写入。组号从 1 开始，灰区无有效输入。计数器显示沿后值。'+
      '已知的是接收事件，不单独推断 valid 和 ready。写口只画末块 QT。</p>'+
      '<p class="stTotal">T'+end+' 停读 → T'+write+' 首写 → T'+finish+' 完成　·　'+accepted+' 有效 + '+frozen+' 冻结 + '+(write-end)+' 等待 + '+written+' 写回 = '+finish+' 拍。写回已含在 '+(finish-end)+' 拍排空中。</p></section>';
  }
  return {samples,rows,gaps,ppc,end,write,finish,jumps,paint};
}
if(typeof module!=='undefined')module.exports=stallTiming;
