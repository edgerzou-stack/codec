'use strict';
function rdPipeline(state,model,t,selected,follow,color,width){
  const render=typeof module==='undefined'?pipelineSvg:require('./pipelineSvg.js');
  const stages=['S0 预测','S1 残差','S2 行变换','S3 列变换','S4 量化','S5 逆列','S6 重建','S7 D/R','S8 写回'];
  const mode=model.projection??'stage';
  const end=Math.max(...model.runs.map(r=>r.first+r.groups.length));
  const count=Math.max(2,Math.min(11,Math.floor((width-(width<400?80:94))/75)));
  const center=t-Math.floor(count/2);
  const start=mode==='group'&&count>=9&&t>=selected.t0&&t<=selected.t0+8?
    selected.t0-Math.floor((count-9)/2):center;
  const first=Math.max(0,Math.min(start,end-count));
  const samples=Array.from({length:count},(_,i)=>state(first+i)),now=samples[t-first];
  const tag=x=>x.r.name+'#'+(x.i+1);
  const price=model.price??((d,r)=>d+2*r);
  function cell(x,s,frame){
    if(!x)return null;
    const g=x.g;
    const value=s<7?g[['pred','err','row','coeff','q','inv','recon'][s]][0]:
      s===7?g.d+'/'+g.r:'J'+price(g.d,g.r+frame.header);
    return {id:x.t0,label:tag(x),value,color:color(x)};
  }
  const frames=samples.map(f=>f.pipe.map((x,s)=>cell(x,s,f)));
  const tracks=[
    {label:'读口 · X₀',cells:samples.map(f=>f.read?{id:f.read.t0,label:tag(f.read),value:f.read.g.src[0],color:color(f.read)}:{label:'未发射'})},
    {label:'缓存 · 拍末',cells:samples.map(f=>({label:f.pending.length+' / 16'}))}
  ];
  const occupancy=now.pipe.filter(Boolean).length;
  const holes=now.pipe.flatMap((x,s)=>x?[]:['S'+s]);
  const next=now.pending[0];
  const gap=now.pipe[0]?'S0 接收 '+tag(now.pipe[0]):next?'S0 空，队首 '+tag(next)+' 在 T'+next.t0+' 进入':'S0 无新组';
  const full=model.runs.length===12;
  const why=!full?'只显示本例列出的分段。段内读齐后每拍送入一组，S0 至 S8 相隔八拍。未列出的任务不计入占用。':t>=40&&t<56?'T32 开始读 C0·P1，16 组到 T47 才读齐。S0 在 T40–47 空出 8 拍，S8 到 T48–55 才出现这段空拍。':
    t>=80&&t<88?'T80–87 读口暂停，原因未知。缓存中的 C2·P1 仍逐拍送入 S0，计算核没有气泡。':
    t>=120&&t<136?'C3·P1 在 T127 读齐，T128 才进入 S0。前面的空拍继续向写回级传播。':
    t>=136&&t<168?'教学调度假设 C3·P1 写完后再发 P2。T152 开始读 P2，T160 才进入 S0。':
    '一组含 8 点。连续供数时每拍进入一组，从 S0 到 S8 相隔 8 拍。';
  const choice=(key,label)=>'<button data-projection="'+key+'" aria-pressed="'+(mode===key)+'">'+label+'</button>';
  const scene=(tick,label)=>'<button data-at="'+tick+'">'+label+'</button>';
  const focus=now.pipe.includes(selected)?follow(now,selected,t):
    '跟踪 '+tag(selected)+' · T'+selected.t0+' 预测，T'+(selected.t0+8)+' 写回';
  return '<div class="rdPipeline" data-tick="'+t+'" data-mode="'+mode+'">'+
    '<div class="plTools">'+choice('stage','硬件流水级')+choice('group','数据组')+
    (full?scene(40,'T40 气泡')+scene(80,'T80 停发'):scene(selected.r.issue+selected.i,'读入本组'))+scene(selected.t0,'跟到 S0')+scene(selected.t0+8,'跟到 S8')+'</div>'+
    '<div class="plRead">T'+t+'　'+gap+'　·　有效 '+occupancy+'/9　'+(holes.length?'空级 '+holes.join(' '):'满流水')+'</div>'+
    '<div class="plFocus">'+focus+'</div>'+
    '<div class="plWhy">'+why+'</div>'+
    render({first,tick:t,frames,stages,tracks,mode,selected:selected.t0,width})+
    (mode==='group'&&!frames.some(f=>f.some(Boolean))?'<p>窗口内没有在途计算组。点「跟到 S0」查看所选组开始预测。</p>':'')+
    '<small>金列为当前拍，金框跟踪同一组。点彩格同步跳转。S0–S6 显示首点或首系数，S7 为八点 D/R，S8 为含适用前缀的本组 J。'+
    (mode==='group'?'每行只列该组实际执行的步骤，行外留白不代表硬件空闲。':'灰色「空」表示这一级没有有效组，沿右下方向追踪空拍。')+'</small></div>';
}
if(typeof module!=='undefined')module.exports=rdPipeline;
