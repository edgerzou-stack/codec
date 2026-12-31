'use strict';
// Adapt the existing sampled groups to a signal viewer. issue_fire is the
// observed admission event. There is no inferred ready/valid decomposition.
function rdWave(state,model,t,selected){
  const render=typeof module==='undefined'?signalWave:require('./signalWave.js');
  const end=Math.max(...model.runs.map(r=>r.first+r.groups.length));
  const count=Math.min(9,end),first=Math.max(0,Math.min(t-4,end-count));
  const frames=Array.from({length:count},(_,i)=>state(first+i));
  const rows=[];
  const group=label=>rows.push({type:'group',label});
  const bit=(label,get)=>rows.push({type:'bit',label,values:frames.map(f=>Number(Boolean(get(f))))});
  const bus=(label,owner,get)=>rows.push({type:'bus',label,
    values:frames.map(f=>owner(f)?get(owner(f),f):null),
    marks:frames.map(f=>!!selected&&owner(f)===selected)});
  const tag=x=>x.r.name+'#'+(x.i+1);
  const stage=s=>frame=>frame.pipe[s];
  const price=model.price??((d,r)=>d+2*r);
  rows.push({type:'clock',label:'clk'});
  group('读口　发射事件与原始亮度');
  bit('issue_fire',f=>f.read);
  bus('issue_tag',f=>f.read,tag);
  bus('issue_addr',f=>f.read,x=>x.g.y*16+x.g.x);
  bus('orig[0]',f=>f.read,x=>x.g.src[0]);
  group('C3 尾段控制   ·   完成位按 P2、P1、P0 排列');
  const binary=v=>v.toString(2).padStart(3,'0');
  bus('done_q',f=>f,f=>binary(f.ctrl.before[3]));
  for(const key of ['req','dep','grant'])bit('p2_'+key,f=>f.ctrl[key]);
  bus('done_d',f=>f,f=>binary(f.ctrl.after[3]));
  group('流水级　标签随组传递，数值取首点或首系数');
  for(const [s,name,key] of [[0,'pred','pred'],[3,'coeff','coeff'],[4,'quant','q'],[6,'recon','recon']]){
    bit(name+'_valid',stage(s));
    if(s===0)bus('pred_tag',stage(s),tag);
    bus(name+'[0]',stage(s),x=>x.g[key][0]);
  }
  group('S7　八点误差和与系数码长');
  bit('cost_valid',stage(7));
  bus('distortion',stage(7),x=>x.g.d);
  bus('rate_bits',stage(7),x=>x.g.r);
  group('S8　组写回与段末提交');
  const commit=f=>f.commit&&f.pipe[8];
  bit('acc_we',stage(8));
  bus('acc_tag',stage(8),tag);
  bus('group_j',stage(8),(x,f)=>price(x.g.d,x.g.r+f.header));
  bus('acc_j',stage(8),(x,f)=>price(f.D,f.R));
  bit('bank_we',commit);
  bus('bank_id',commit,x=>x.r.mode);
  bus('bank_j',commit,(x,f)=>f.bank[+x.r.mode[1]].j);
  bus('best_id',f=>f.winner>=0?f:null,f=>'C'+f.winner);
  const launch=selected.r.issue+selected.i;
  const stop=t>=80&&t<88?'入口冻结，具体互锁未知。':t>=128&&t<152?'教学假设为 C3·P1 写完再发 P2。':'';
  const links=[['读入',launch],['预测',selected.t0],['写回',selected.t0+8]].map(([name,time])=>
    '<button type="button" data-at="'+time+'" data-group="'+selected.t0+'">'+name+' T'+time+'</button>').join(' ');
  return '<div class="rdWave" data-tick="'+t+'"><p><b>'+tag(selected)+'</b>　'+links+'</p>'+
    '<p>金框跟踪选中组。读到预测 '+(selected.t0-launch)+' 拍，预测到写回 8 拍。'+stop+'</p>'+
    '<p>点击信号列对应的拍号或波形跳转。上升沿标记本拍，左列给出本拍值。灰线表示无有效数据。波形按教学模型推导，非 RTL 实测。</p>'+
    render({first,tick:t,count,rows,title:'四候选采样信号 T'+t})+
    '<p>issue_fire 仅表示本拍发射，无法据此还原 valid 和 ready。acc_j 为更新后的段内部分和，首组另计模式前缀。bank_j 为候选已提交的累计值，四路的三段全齐后才决选。</p></div>';
}
if(typeof module!=='undefined')module.exports=rdWave;
