'use strict';
// The computation emits its own register operands. Every rendered state is a snapshot,
// so stepping backward never reuses a later write or a different input's queue.
function replayEntropy(key,v,calc){
  const visual=(typeof module==='undefined'?algorithmDrawing:require('./algorithmDrawing.js'))();
  const {steps,trace}=calc,lanes=[],ticks=[],frames=[];
  const is=(...keys)=>keys.includes(key);
  const num=x=>typeof x==='number'?+x.toFixed(3):x;
  const vec=a=>a.length?a.map(num).join(' · '):'空';
  const fmt=x=>esc(String(x));
  const colors=['#e6edf2','#a1ead9','#ffdb99','#cbdffe'];
  const line=(title,s)=>'<div style="margin:5px 0;overflow-wrap:anywhere"><b style="color:#16665b">'+fmt(title)+'</b>　'+fmt(s)+'</div>';
  const tile=(x,state=0)=>'<span style="display:inline-grid;place-items:center;min-width:32px;min-height:34px;padding:3px 7px;border-radius:5px;background:'+colors[state]+';color:#12384b;font:600 15px/1.4 system-ui">'+fmt(num(x))+'</span>';
  const cells=(data,style=()=>0)=>'<div style="display:flex;flex-wrap:wrap;gap:4px;margin:5px 0">'+data.map((x,j)=>tile(x,style(j))).join('')+'</div>';
  const grid=(data,n,style=()=>0)=>'<div style="display:grid;grid-template-columns:repeat('+n+',minmax(0,1fr));gap:3px;margin:5px 0;max-width:'+n*65+'px">'+data.map((x,j)=>tile(x,style(j))).join('')+'</div>';
  const bits=(word,pos=-1)=>'<section class="algWords">'+Array.from({length:Math.ceil(word.length/4)},(_,k)=>
    '<span>'+[...word.slice(k*4,k*4+4)].map((x,j)=>{
      const i=k*4+j;
      return '<i title="从左数第 '+(i+1)+' 位" aria-current="'+(i===pos)+'" style="background:'+colors[i===pos?2:i<pos?1:3]+'">'+fmt(x)+'</i>';
    }).join('')+'</span>').join('')+'</section>';
  const block=(title,body)=>'<div style="min-width:0;flex:1 1 170px"><b style="color:#135854;font-size:14px">'+fmt(title)+'</b>'+body+'</div>';
  const pair=(...blocks)=>'<div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">'+blocks.join('')+'</div>';
  const binary=(x,w=8)=>x.toString(2).padStart(w,'0');
  const filled=(value,limit)=>'<div style="background:#d5e2e9;border-radius:4px;overflow:hidden;height:12px;margin:4px 0"><div style="height:100%;background:#159078;width:'+100*value/limit+'%"></div></div>';
  const strip=(x,l,r,m)=>visual.interval(x,r?l:null,m)+(r?line('区间','绿 [0, '+l+')　橙 ['+l+', '+x+')'):'');
  const bars=(values,label)=>values.map((x,i)=>'<div style="display:grid;grid-template-columns:5em minmax(40px,1fr) 5em;gap:8px;align-items:center;font-size:14px"><span>'+fmt(label(i))+'</span>'+filled(x,Math.max(1,...values))+'<b>'+fmt(num(x))+'</b></div>').join('');
  const event=(unit,value,detail,state='work')=>{
    if(!lanes.includes(unit))lanes.push(unit);
    return [lanes.indexOf(unit),String(value),detail,state];
  };
  const emit=(step,body,...events)=>{
    frames.push(body);
    ticks.push({step,events});
  };
  const hold=(step,unit,msg,blocked,count)=>{
    for(let k=count;k;k--)emit(step,frames.at(-1)+line('暂停 '+blocked,msg+'，还需 '+k+' 拍'),
      event(unit,'余 '+k+' 拍',msg,'hold'),event(blocked,'空档','本拍禁止消费或重复写入。','bubble'));
  };
  const lookups=[],commits=[],history=[],charges=[],selected=[],tree=[],traces=[];
  let previous=[],buffer='',count=0,focus=0,current='',scale=1;
  let note='教学时序，每拍执行当前标出的硬件操作，结果在拍末锁存。';
  steps.forEach(([label,formula,hw,data=[]],s)=>{
    const r=trace[s],end=s===steps.length-1;
    const result=(name,value,detail=hw,state='work')=>event(name,value,detail,state);
    const last=()=>steps[s-1]?.[3]||[];
    if(is('1/0','1/2','21/1')){
      note='每拍选择一级象限，叶子单独占一拍发请求。末尾每个 3 需退栈一层。';
      if(label==='树游标'){
        const pops=current.match(/3*$/)[0].length;
        if(pops)hold(s-1,'路径栈','回退 '+pops+' 层，保留已发叶地址','下一叶读口',pops);
        current=r.path;tree.length=0;
      }
      const issue=label.startsWith('发叶子');
      if(label.startsWith('定位'))tree.push(data);
      current=r.path;
      const [x,y,w]=tree.at(-1)||[0,0,64];
      const view='<svg style="width:100%;max-width:188px;display:block" viewBox="0 0 130 130"><rect x="1" y="1" width="128" height="128" fill="#e4edf3"/>'+
        [[0,0,64],...tree].map(([i,j,d],k)=>'<rect x="'+(2*i+1)+'" y="'+(2*j+1)+'" width="'+d*2+'" height="'+d*2+'" fill="'+(k===tree.length?'#91e5cf':'none')+'" stroke="#24546b"/><path d="M'+(2*i+1)+' '+(2*j+d+1)+'h'+2*d+'M'+(2*i+d+1)+' '+(2*j+1)+'v'+2*d+'" stroke="#528297" fill="none"/>').join('')+'</svg>';
      if(issue)commits.push(current+' → ('+x+','+y+')');
      const body=pair(block('64 × 64 地址空间',view),block('象限栈',cells([...current],i=>i===tree.length-1?2:i<tree.length?1:0)+line('当前区域','('+x+','+y+') · '+w+'×'+w)+line('已发',commits.join(' / ')||'无')));
      emit(s,body,result('象限栈',current,label),issue?result('叶请求 FIFO',w+'²'):result('坐标加法器',x+','+y));
    }else if(is('1/3','21/2','21/5')){
      const [idx]=data,found=label==='取预测';
      const source=label==='读 Skip'?'叶标志':found?'预测 RAM':r.pos?'旁路口':'模型口';
      if(found)commits.push(idx);
      const body=pair(block('索引位流',bits(r.code,r.pos??-1)+line('当前位',r.bit??'—')),block('可选预测项',cells([0,1,2,3,4],i=>i===idx?(found?1:2):i<idx?0:3)+line('已提交',commits.join('、')||'无')));
      emit(s,body,result(source,found?'槽 '+idx:r.bit??'Skip',hw),result('连续 1 计数器',idx,formula));
    }else if(is('1/4','21/4')){
      const i=r.i;
      if(i!==undefined)commits.push(data[0]);
      const body=pair(block('Y　　Cb　　Cr',cells(r.flags,j=>j===i?2:0)+cells([0,1,2].map(k=>commits[k]??'·'),k=>k<commits.length?1:0)),block('非零 FIFO',cells(r.fifo,k=>k<r.cursor?1:k===r.cursor?2:0)+line('读指针',r.cursor)));
      emit(s,body,result('分量标志',i===undefined?r.flags.join(''):r.flags[i],label),i===undefined?result('读指针',0):r.flags[i]?result('符号恢复',data[0]):result('非零 FIFO','不读',hw,'bubble'));
    }else if(is('1/5','21/6')){
      if(label==='数前缀')buffer='';
      if(label==='移入后缀')buffer+=r.code[r.pos];
      const body=pair(block('前缀 · 终止位 · 后缀',bits(r.code,r.pos??-1)+line('前缀长度',r.n)),block('后缀移位寄存器',bits(buffer||'·',buffer.length-1)+line(label,vec(data))));
      emit(s,body,result(label==='移入后缀'?'旁路移位':label==='加回基数'?'基数加法器':'阶数计数',vec(data)),result('位缓冲',r.code,formula));
    }else if(is('1/1','1/6','21/7')){
      note='区间选择和归一化分别锁存，每拍至多左移一位。';
      const gate=label==='等待 CBF',split=!!r.lps;
      const body=r.width?line('初始范围','[0,'+r.width+')')+strip(r.width,r.width-(r.lps||0),r.lps||0)+
        (split?line('常见段 / 罕见段',vec(data)+'，编码位 '+r.b):line(label,vec(data))):
        pair(block('下界寄存器',line('Low',data[0])+bits(binary(data[0]))),block('宽度寄存器',line('Range',data[1])+filled(data[1],512)+line('检查 256',data[1]<256?'继续移位':'归一化完毕')))+(r.byte?line('已交付字节',r.byte):'');
      if(gate)emit(s,body,result('系数槽','锁定',hw,'hold'),result('区间更新','无效','等待 CBF 放行','bubble'));
      else if(r.width)emit(s,body,result(split?'范围减法器':'语法入口',vec(data)));
      else emit(s,body,result('Low',data[0],formula),result('Range',data[1]),...(r.byte?[result('输出字节',r.byte)]:[]));
    }else if(key==='1/7'){
      const body=pair(block(label==='拆分'?'进位反馈':end?'交付字节':'旧缓存',bits(binary(data[0],s===1?1:8),0)),block(s?'新缓存':'加法输出',bits(binary(data[1]),0)))+line('十进制',vec(data));
      emit(s,body,result(s===1?'进位线':'字节锁存',data[0],hw,s?'work':'hold'),result('低位通路',data[1],formula));
    }else if(is('1/8','21/8','21/9')){
      const write=data.length>count;
      count=data.length;
      emit(s,line('扫描位置 '+r.i,'当前等级 '+r.arr[r.i])+cells(r.arr,i=>i===r.i?2:i<r.i?1:0)+line(key==='21/9'?'符号串':'余量 FIFO','已写 '+count+' 项')+cells(data.length?data:['空'],i=>write&&i===count-1?2:3),
        result('扫描 RAM',r.arr[r.i],formula),result(key==='21/9'?'符号移位':'余量写口',write?data.at(-1):'关闭',hw,write?'work':'bubble'));
    }else if(is('1/10','11/3')){
      const read=label==='读上下文';
      if(!read)history.push(data[0]);
      if(s===2&&key==='1/10')hold(s-1,'状态写口','同址先写回，下一拍可见','上下文读口',1);
      const body=pair(block('输入位',bits(String(r.bit),0)+line('来源',s===2&&key==='11/3'?'旁送新值':'状态 RAM')),block('状态轨迹',cells([0,...history],j=>j===history.length?1:0)+line('概率级 / 常见位',(data[0]>>1)+' / '+(data[0]&1))));
      emit(s,body,result(read?(s===2&&key==='11/3'?'旁送 MUX':'上下文读口'):'状态转移',data[0]),result('输入位',r.bit,formula));
    }else if(is('1/11','21/10')){
      const [value,width]=data;
      if(r.cut!==undefined)commits.push(r.b);
      const body=line('码值 '+value+' / 宽度 '+width,r.cut===undefined?'红线为当前相对码值':'比较边界 '+r.cut)+strip(width,r.cut??width,r.cut===undefined?0:width-r.cut,value)+line('已恢复字段',commits.join(' → '));
      emit(s,body,result('码值寄存器',value),result('范围寄存器',width,formula),...(r.cut!==undefined?[result('字段分支',r.b)]:[]));
    }else if(key==='21/0'){
      const [start,w,rd,used]=data;
      scale=Math.max(scale,used);
      const body=line('拍初占用',start)+cells(Array.from({length:start},(_,i)=>i<rd?'出':'留'),i=>i<rd?2:0)+line('拍末占用',used+'，峰值 '+scale)+cells(Array.from({length:used},(_,i)=>i<start-rd?'留':'入'),i=>i<start-rd?0:1);
      emit(s,body,result('并写口','+'+w,formula),result('读指针','−'+rd,hw,rd?'work':'hold'),result('水位寄存器',used));
    }else if(key==='21/3'){
      if(s)history.push(data[0]);
      emit(s,pair(block('帧内方向',tile(history[0]??'待选',s===1?2:0)+line('残差读','根标志 1')),block('帧间位移',tile(history[1]??'待选',s===2?2:0)+line('残差读','根标志 0'))),
        result(s===0?'Skip 解码':s===1?'方向寄存器':'位移加法器',data[0]),result('残差请求',s?data[1]:'待判',hw,s===2?'bubble':'work'));
    }else if(is('11/2','11/12','19/9')){
      if(label==='打包')commits.push(data[0]);
      const split=label.startsWith('拆'),body=pair(block('初始化表字节',r.z?bits(binary(r.z),4)+line('QP',r.qp):line('显著位',1)),
        block('状态 RAM',cells(commits.length?commits:['空'],i=>label==='打包'&&i===commits.length-1?1:0)))+
        line(split?'高、低半字节与斜率、截距':label,vec(data));
      if(split)emit(s,body,result('斜率译码',data[2]),result('截距译码',data[3],formula));
      else emit(s,body,result(label==='预状态'?'乘移限幅':label==='打包'?'状态 RAM':'显著位 XOR',data[0]));
    }else if(key==='11/11'){
      const start=r.j?data[0]:0,length=r.j?data[1]-start+1:0;
      emit(s,pair(block('参考窗 '+r.n+' × '+r.n,'<svg viewBox="0 0 100 100" style="display:block;width:140px"><rect width="100" height="100" fill="#dfeaf0"/><rect width="100" height="'+100*start/r.n+'" fill="#59c4ab"/><rect y="'+100*start/r.n+'" width="100" height="'+100*length/r.n+'" fill="#ffc271"/></svg>'),
        block('整行 DMA',line(label,vec(data))+line('已写行',start+length)+line('可读',end?'是':'否'))),
        result(r.j?'DMA 写口':'批量计算',r.j?length+' 行':data[0]),result('参考窗有效位',Number(end),end?'整窗写完':'防止提前读未完成的行',end?'out':'hold'));
    }else if(key==='11/7'){
      if(s)commits.push(data[1]);
      emit(s,line('候选有效表','前四槽已占用')+cells(['A','B','C','D',s?data[1]:'空'],i=>i===4?2:0)+line('独立块的缩放结果',vec(commits)),
        result(s?'带符号乘移':'有效位检测',s?data[1]:'11110'));
    }else if(is('19/7','19/8')){
      const j=(r.x%4)+4*(r.y%4);
      if(label==='地址求和')commits.push(data[0]);
      emit(s,pair(block('4×4 组内增量',grid(Array.from({length:16},(_,k)=>k===0?2:(k%4+(k>>2)<=2?1:0)),4,i=>i===j?2:0)),block('模式 '+r.m,line('全局坐标',r.x+'，'+r.y)+line(label,vec(data))+line('已发地址',vec(commits)))),
        result(label==='地址求和'?'上下文地址加法器':'局部增量表',vec(data)));
    }else if(is('19/0','19/2','19/3')){
      if(key==='19/0'){
        if(label==='量化')previous=data;
        emit(s,pair(block('候选等级',cells(previous,()=>3)),block('并行重建误差²',label==='反量化'?bars(data,i=>'q='+previous[i]):line('等待','下一拍重建'))),
          result(label==='量化'?'去重器':'平方误差阵列',vec(data)));
      }else{
        if(!s)focus=Number(data[0]!==0);
        if(s>=2)charges.push(data.at(-1));
        const body=pair(block('当前与邻居标志',grid(['当前',focus,key==='19/3'?1:0,'·'],2,i=>i===0?2:i===1?1:0)),block('候选代价',charges.length?bars(charges,i=>i?'保留':'清零'):line(label,vec(data))));
        if(s<2)emit(s,body,result(s?'模板寻址':'右邻写回',data[0]),...(!s?[result('当前候选','等待','等待右邻有效','hold')]:[]));
        else emit(s,body,result('失真',data[2],formula),result('码率',num(data[3])),result('候选 J',num(data[4])));
      }
    }else if(is('19/1','19/13')){
      note='每组并行量化四项，每拍试一种非零保留组合，遍历完再锁存最小值。';
      if(r.trials){
        let best=Infinity;
        r.trials.forEach(({q,D,R,J},i)=>{
          best=Math.min(best,J);
          const body=pair(block('试算 '+(i+1)+' / '+r.trials.length,grid(q,2,j=>q[j]?1:0)),block('比较树',line('代价',D+' + 3×'+R+' = '+J)+line('当前最小 J',best)+visual.trial(r.trials,i)));
          emit(i===r.trials.length-1?s:s-1,body,result('掩码枚举',i,'仅枚举非零项的保留组合'),result('失真与码长',D+' / '+R,'按掩码重建再估费'),result('最小代价',best,i===r.trials.length-1?hw:'比较后保留较小值'));
        });
      }else if(label==='组提交'){
        commits.unshift(data[0]);
        emit(s,line('按组号从小到大排列','逆序提交')+cells(commits,i=>i?0:1)+line('累计代价',data[1]),result('标志表',data[0]),result('总代价',data[1]));
      }else emit(s,block(label+' 量化等级',grid(data,2,i=>data[i]?1:0)),result('四路量化',vec(data)));
    }else if(is('19/4','19/11','19/12','19/14','19/15','19/16')){
      note='行、列各占一拍，逆通路同步计长，候选代价按标签保存。';
      if(label==='粗排'||label==='截断'){
        if(!s)previous=data;
        emit(s,block('模式号按行从 0 到 15',grid(previous,4,i=>s&&data.includes(i)?2:0))+line(label,s?vec(data):'十六路 SAD'),result(s?'前二选择':'绝对差阵列',s?vec(data):'16 路'));
      }else if(label.endsWith(' 变换')||label.endsWith(' 逆变换')){
        const inverse=!!r.q;
        const [a,b,c,d]=inverse?r.q.map(x=>x*12):r.diff;
        const row=[a+b,a-b,c+d,c-d];
        const body=pair(block(inverse?'逆量化':'行输入',grid([a,b,c,d],2)),block('行蝶形',grid(row,2,()=>2)))+visual.butterfly([a,b,c,d],'行');
        emit(s-1,body,result('行蝶形',vec(row),'行内相加与相减，锁存到转置寄存器'),...(inverse?[result('码长器',vec(r.q),'并行统计等级符号和前缀')]:[]));
        emit(s,visual.butterfly(row,'列')+pair(block('转置读出',grid(row,2)),block(label,grid(data,2,()=>1)))+(inverse?line('预测值',vec(r.pred)):''),result('列蝶形',vec(data),formula));
      }else if(label.endsWith(' 计费')){
        charges.push(data[2]);selected.push(label.split(' 计费')[0]);
        emit(s,bars(charges,i=>selected[i])+line('本次 D / R / J',vec(data)),result('平方和',data[0]),result('码长汇总',data[1]),result('代价寄存器',data[2]));
      }else if(data.length===4){
        emit(s,block(label,grid(data,2,i=>data[i]?1:0))+line('四路',vec(data)),result(label.endsWith(' 残差')?'预测减法器':label.endsWith(' 量化')?'量化阵列':'快环参考',vec(data)));
      }else{
        if(label==='反馈')hold(s-1,'色度缓存','等同号亮度反馈','色度释放口',1);
        emit(s,bars(charges,i=>selected[i])+line(label,vec(data)),result('候选标签表',data[0],hw,label==='等待'?'hold':'work'),...(label==='等待'?[result('决选口','空档','等待同号色度','bubble')]:[]));
      }
    }else{
      // Context lookup and bypass length share the cost accumulator but issue different requests.
      if(r.lookup){
        const [state,bit,address,fee]=data;
        lookups.push(address);charges.push(fee);
        emit(s,pair(block('冻结状态 ⊕ 输入位',bits(binary(state,7),6)+line('XOR '+bit,'地址 '+address)),block('费用 ROM · Q15',bars(charges,i=>'槽 '+lookups[i]))),
          result('地址 XOR',address,formula),result('费用 ROM',fee));
      }else if(r.word){
        buffer=r.word;
        history.push(buffer.length);
        emit(s,pair(block(label,bits(buffer)),block('字段顺序 · 位数',cells(history,i=>i===history.length-1?1:0)))+line('当前字段',vec(data)),result('旁路打包',buffer),result('位数统计',buffer.length,'统计完整字段长度'));
      }else{
        const split=label==='造表'||label==='去重'||label==='选模型'||label==='拆状态'||label==='拆标志';
        if(split)previous=data;
        const body=pair(block(split?'并行输入':'已查费用 Q15',split?cells(data,()=>3):charges.length?bars(charges,i=>'槽 '+lookups[i]):cells(previous.length?previous:data)),
          block(label,cells(data,()=>1)+(buffer?line('旁路串',buffer):'')));
        emit(s,body,result(split?'输入选择':'费用累计',vec(data)));
      }
    }
    if(end){
      ticks.at(-1).events.push(result('结果锁存','有效',calc.result,'out'));
    }
  });
  return {...entropySignals(key,lanes,ticks,calc),lanes,ticks,note,paint:t=>visual.frame(t,steps[ticks[t].step][0],frames[t])};
}
if(typeof module!=='undefined')module.exports=replayEntropy;

// The recorder stores operands at the operation which consumes them. A write
// captures that operation's result, not every subsequent copy of the label.
function entropySignals(key,lanes,ticks,calc){
  const signals=[],covered=[],notes=[];
  const edge=ticks.map(({step,events})=>({
    op:calc.steps[step][0],data:calc.steps[step][3],r:calc.trace[step],
    ports:new Map(events.map(([i,value,,state])=>[lanes[i],{value,state}]))
  }));
  const bit=(name,get,phase='in',initial=0)=>signals.push({name,type:'bit',phase,initial,values:edge.map((x,t)=>+!!get(x,t))});
  const bus=(name,get,phase='in',initial=null)=>signals.push({name,type:'bus',phase,initial,values:edge.map(get)});
  const has=unit=>x=>x.ports.has(unit)&&['work','out'].includes(x.ports.get(unit).state);
  const hide=unit=>covered.push(lanes.indexOf(unit));
  hide('结果锁存');
  function capture(unit,name,enable=has(unit),initial=null){
    if(!lanes.includes(unit))return;
    hide(unit);
    bit(name+'写',enable);
    let q=initial;
    bus(name+'Q',(x,t)=>enable(x,t)?q=x.ports.get(unit).value:q,'q',initial);
  }
  function gate(unit,name){
    if(lanes.includes(unit))bit(name,has(unit));
  }
  if(key==='21/0'){
    const initial=edge[0].data[0];
    bus('拍初水位',x=>x.data[0]);
    bit('并写使能',x=>x.data[1]>0);
    bus('写入项数',x=>x.data[1]);
    bit('读许可',x=>x.data[2]);
    let peak=initial;
    bus('水位Q',x=>x.data[0]+x.data[1]-x.data[2],'q',initial);
    bus('峰值Q',x=>peak=Math.max(peak,x.data[3]),'q',initial);
    ['并写口','读指针','水位寄存器'].forEach(hide);
    notes.push('水位沿后值 = 拍初水位 + 写入项数 − 读许可。');
  }else if(lanes.includes('Low')){
    const initial=edge[0].r.width;
    const we=x=>x.op==='选段'||x.op==='归一化';
    bit('区间写',we);
    bit('左移',x=>x.op==='归一化');
    bus('输入位',x=>x.r.b??null);
    bus('LPS宽',x=>x.r.lps??null);
    let low=0,range=initial;
    bus('Low Q',x=>we(x)?low=x.data[0]:low,'q',0);
    bus('Range Q',x=>we(x)?range=x.data[1]:range,'q',initial);
    hide('Low');hide('Range');
    gate('输出字节','字节写');
    notes.push('选段后若宽度不足 256，下一拍下界和宽度同步左移。');
  }else if(lanes.includes('码值寄存器')){
    const we=x=>x.op==='重置相对量'||x.op==='补位';
    bit('比较使能',x=>x.r.cut!=null);
    bus('分割点',x=>x.r.cut??null);
    bit('补位使能',x=>x.op==='补位');
    for(const [i,name] of ['码值寄存器','范围寄存器'].entries())capture(name,i?'范围':'码值',we,edge[0].data[i]);
  }else if(lanes.includes('象限栈')){
    bit('压栈',x=>x.op.startsWith('定位')&&has('象限栈')(x));
    if(lanes.includes('路径栈'))bit('退栈',x=>x.ports.has('路径栈'));
    gate('叶请求 FIFO','发叶请求');
    capture('坐标加法器','坐标');
  }else if(lanes.includes('扫描 RAM')){
    gate('扫描 RAM','扫描读');
    gate('符号移位','符号移入');
    gate('余量写口','余量写');
    bus('扫描索引',x=>x.r.i);
  }else if(lanes.includes('参考窗有效位')){
    gate('DMA 写口','DMA写');
    bit('整窗有效',x=>x.ports.get('参考窗有效位').value==='1','q');
    hide('参考窗有效位');
  }else if(lanes.includes('连续 1 计数器')){
    gate('模型口','模型读');gate('旁路口','旁路读');gate('预测 RAM','预测读');
    capture('连续 1 计数器','前缀',x=>has('连续 1 计数器')(x)&&!has('预测 RAM')(x),0);
  }else if(lanes.includes('分量标志')){
    gate('符号恢复','非零读取');hide('读指针');bus('读指针Q',x=>x.r.cursor,'q',0);
    bus('分量号',x=>x.r.i??null);
  }else if(lanes.includes('阶数计数')){
    gate('旁路移位','移位使能');gate('基数加法器','基数加');
    bus('位索引',x=>x.r.pos??null);
    gate('阶数计数','前缀处理');bus('前缀长',x=>x.r.n);
  }else if(lanes.includes('状态转移')){
    gate('上下文读口','上下文读');gate('旁送 MUX','旁送');
    capture('状态转移','新状态');
  }else if(lanes.includes('进位线')){
    gate('进位线','拆分使能');
    bit('提交字节',x=>x.op==='向前修正');
    capture('低位通路','低位');
  }else if(lanes.includes('状态 RAM')){
    gate('状态 RAM','状态写');
    gate('乘移限幅','限幅使能');
    bus('初值字节',x=>x.r.z??null);
  }else if(lanes.includes('掩码枚举')){
    gate('掩码枚举','试算使能');
    capture('最小代价','最优');
    capture('总代价','组累计');
  }else if(lanes.includes('行蝶形')){
    gate('行蝶形','转置写');gate('列蝶形','转置读');gate('量化阵列','量化使能');
    gate('码长器','估码使能');capture('代价寄存器','代价');
  }else if(lanes.includes('候选 J')){
    gate('右邻写回','邻居写');gate('模板寻址','模板读');
    capture('候选 J','代价');
  }else if(lanes.includes('地址 XOR')||lanes.includes('旁路打包')){
    gate('费用 ROM','费用读');
    gate('旁路打包','旁路使能');
    if(lanes.includes('费用 ROM')){
      bus('状态',x=>x.r.lookup?x.data[0]:null);
      bus('输入位',x=>x.r.lookup?x.data[1]:null);
    }
    capture('费用累计','费用');
    capture('位数统计','字段长');
  }else{
    gate('Skip 解码','叶入口');gate('位移加法器','帧间使能');capture('方向寄存器','方向');
    gate('局部增量表','增量查表');capture('上下文地址加法器','地址');
    gate('有效位检测','空槽检测');capture('带符号乘移','缩放');
    gate('去重器','去重使能');capture('平方误差阵列','误差');
  }
  return {signals,covered,signalNote:notes.join('')};
}
