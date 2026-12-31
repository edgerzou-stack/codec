'use strict';
// The same operand snapshots feed the register trace and the selected drawing.
function replayCore(key,v,calc){
  const visual=(typeof module==='undefined'?algorithmDrawing:require('./algorithmDrawing.js'))();
  const [p,id]=key.split('/').map(Number),{steps,trace}=calc,ticks=[],drawings=[];
  const last=steps.length-1,values=k=>steps[k]?.[3]||[],n=(count,f)=>Array.from({length:count},(_,i)=>f(i));
  const sum=a=>a.reduce((s,x)=>s+x,0),join=a=>a.join(' · ');
  const cell=(x,on=false)=>'<span style="display:block;padding:5px 3px;text-align:center;border-radius:5px;min-width:0;overflow-wrap:anywhere;font:600 14px/1.5 system-ui;color:#153c48;background:'+(on?'#ffda9f':'#d9eee9')+'">'+esc(x??'·')+'</span>';
  const line=(a,active=()=>false,cols=a.length)=>'<section class="algCells" style="--grid-min:'+cols*Math.max(31,...a.map(x=>String(x??'·').length*8+9))+'px"><div style="display:grid;grid-template-columns:repeat('+cols+',minmax(0,1fr));gap:3px;margin:4px 0">'+a.map((x,i)=>cell(x,active(i))).join('')+'</div></section>';
  const grid=(title,a,cols,active)=>'<div style="min-width:0"><b>'+esc(title)+'</b>'+line(a,active,cols)+'</div>';
  const side=(...parts)=>'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(160px,100%),1fr));gap:12px;align-items:center">'+parts.join('')+'</div>';
  const bar=(title,num,max)=>'<div>'+esc(title)+'　<b>'+num+' / '+max+'</b><div style="height:12px;background:#dbe7eb;border-radius:5px;overflow:hidden;margin:4px 0 9px"><div style="height:100%;background:#14796f;width:'+100*Math.max(0,Math.min(1,num/max))+'%"></div></div></div>';
  const status=(a,b)=>'<div style="background:#163b49;color:white;border-radius:6px;padding:7px 12px;margin:7px 0;overflow-wrap:anywhere"><b>'+esc(a)+'</b>　'+esc(b)+'</div>';
  const event=(i,x,detail,state='work')=>[i,String(x),detail,state];
  const add=(step,events,draw)=>{
    ticks.push({step,events});
    drawings.push(draw);
  };
  const single=(k,i,x,fig,state,extra=[])=>add(k,[event(i,x,steps[k][2],state),...extra],fig);
  const finish=(lanes,note)=>{
    const signals=coreSignals(p,id,steps,trace,ticks,lanes);
    return {lanes,ticks,note,...signals,paint:t=>{
      const fig=drawings[t],k=ticks[t].step;
      return visual.frame(t,steps[k][0],typeof fig==='function'?fig():fig);
    }};
  };

  if(p===9){
    for(const [k,m] of trace.entries()){
      const {before,q,stack,x,z,reverse}=m;
      const slots=s=>line(n(5,i=>s[i]??'·'),i=>i===s.length-1);
      const stackView=stack?'<b>入口栈 · 栈顶在上</b>'+[...stack].reverse().map((s,j)=>line([...s],()=>j===0)).join(''):'';
      if(x){
        const hit=before.indexOf(x),compact=before.replace(x,'');
        add(k,[event(0,x,'从队首到队尾并行比较 '+x),event(1,hit<0?'未命中':'槽 '+hit,hit<0?'无须移动重复项':'标出重复项，准备压紧')],
          '旧表 · 左旧右新'+line([...before],i=>i===hit)+status('写入 '+x,hit<0?'没有重复项':'移除第 '+(hit+1)+' 槽'));
        single(k,2,q,visual.history(before,q,x)+'压紧后'+slots(compact)+status('追加 '+x,compact.length===5?'淘汰最旧项 '+compact[0]:'尾部仍有空间')+'新表'+slots(q),'out');
      }else if(before){
        single(k,3,before.at(-1),side(grid('读寄存器',[before.at(-1)],1),grid('旁路',[q.at(-1)],1,()=>true))+'工作表'+slots(q),'out',[event(2,q.at(-1),'转发工作表最新值')]);
      }else{
        single(k,stack?4:z?0:3,stack?'深度 '+stack.length:z?'z'+z:q.at(-1),
          (z?status('父区快照','z = '+z):'')+'当前版本'+slots(q)+stackView+(reverse?'试选顺序'+line([...reverse],i=>!i):''),reverse||steps[k][0]==='查询'||steps[k][0]==='恢复入口'?'out':'work');
      }
    }
    return finish(['索引 / 请求','命中向量','压紧写表','队尾读口','快照栈'],'每次入队先查重，下一拍压紧并追加。快照与旁路读取各用一拍。');
  }
  if(key==='8/1'){
    for(let k=0;k<4;k+=2){
      const {target,p:pred}=trace[k],diff=values(k);
      single(k,0,join(diff),side(grid('目标 MV',target,2),grid('减预测',pred,2),grid('MVD',diff,2,()=>true)));
      single(k+1,1,values(k+1)[0],line(diff.map(Math.abs))+status('绝对值相加',steps[k+1][1]));
    }
    single(last,2,Math.min(...values(last)),grid('两个预测器的费用',values(last),2,i=>i===values(last).indexOf(Math.min(...values(last)))),'out');
    return finish(['双路减法器','幅值加法器','最小值寄存器'],'两个预测器分时复用同一对减法器，费用齐备才比较。');
  }
  if(p===8&&[2,3].includes(id)){
    for(let k=0;k<steps.length-1;k+=3){
      const {row,base,start,src}=trace[k],data=values(k+1),diff=values(k+2);
      const bank=grid('参考行 y=7 · 列号与像素',row.map((x,i)=>(base+i)+' / '+x),5,i=>[start,start+1].includes(base+i));
      single(k,0,join(values(k)),bank+status('请求','列 '+start+'、'+(start+1)));
      single(k+1,1,join(data),bank+grid('缓存读出',data,2));
      single(k+2,2,sum(diff),side(grid('源',src,2),grid('参考',data,2),grid('绝对差',diff,2,()=>true))+status('SAD',sum(diff)),'out');
    }
    if(id===3)single(last,3,values(last)[1]-values(last)[0],grid('旧表 / 新表 SAD',values(last),2)+status('差值',steps[last][1]),'out');
    return finish(['地址加法','参考缓存','绝对差树','版本比较'],'地址发出后一拍缓存返回，再经一拍双路绝对差归并。');
  }
  if(key==='8/6'){
    const {values:a,visible,base}=trace[0];
    for(let t=0;t<=12;t++){
      const k=t<4?0:t<8?1:t<12?2:3,latest=visible.findLastIndex(x=>x<=t),write=visible.indexOf(t+1),cur=latest<0?base:a[latest];
      const ev=[event(0,cur,'拍初历史表可见值')];
      if(t%4===0)ev.push(event(1,cur,'CU'+t/4+' 采样入口',t>=8?'out':'work'));
      if(write>=0)ev.push(event(3,a[write],'拍末写入 CU'+write+'，下一拍可读','out'));
      if(t<10)ev.push(event(2,t<4?'CU0':t<6?'CU0、CU1':'CU1','细化与决选在途'));
      add(k,ev,bar('CU0 到可读',Math.min(t,7),7)+bar('CU1 到可读',Math.min(7,Math.max(0,t-4)),7)+status('拍初值',cur)+(write>=0?status('拍末改写',a[write]):''));
    }
    return finish(['历史表','采样','细化流水','写端口'],'每 4 拍查询，写入后次拍生效。显示拍初状态和拍末写入。');
  }

  // RD arithmetic is shared by motion, chroma and the budget experiments.
  if(p===8||p===10||[3,4,5,10,14].includes(id)){
    const names=['入口 / 档位','预留 / 等待','参考 / 残差','行列蝶形','等级寄存','逆变换','平方累加','码长','代价合并','提交表'];
    let profile,available,region='';
    for(const [k,m] of trace.entries()){
      const [label,formula,action,a]=steps[k];
      if(m.rd){
        const {rd:r,stage:s}=m,full=s>=5;
        const tile=(name,arr,hot=false)=>grid(name,arr,2,()=>hot);
        const pixels=side(tile('原块',r.src),tile('预测',r.pred),tile('残差',r.e,s===0));
        const transform=side(tile('行蝶形',r.h),tile('列蝶形',r.f,s===1),s>=2?tile('量化等级',r.q,s===2):'');
        const cost=side(tile('反量化',r.inv),tile('重建',r.recon,s===3),s>=4?tile('误差平方',r.sq,s===4):'');
        const rate=side(tile('等级码长',r.length),grid('D / R / J',[r.d,r.r,r.j],3,j=>j===2));
        const header=status('跟踪',r.label)+(region&&s===0?region:'');
        const detail=s===1?visual.butterfly(r.h,'列'):visual.rd(r.src,r.pred,r.e,r.f,r.q,r.recon,r.length,s,8);
        const fig=header+(s<=1?pixels:'')+(s>=1&&s<=3?transform:'')+(s>=3?cost:'')+(full?rate:'')+detail;
        if(s===1)single(k,3,join(r.h),header+pixels+visual.butterfly(r.e,'行')+tile('行和差写入转置寄存器',r.h,true));
        const other=[];
        if(s===3)other.push(event(7,r.r+' bit','等级并行查码长，等待重建失真'));
        if(s===4)other.push(event(7,r.r+' bit','码长寄存器保持同一候选标签','hold'));
        single(k,[2,3,4,5,6,8][s],full?'J '+r.j:s===4?'D '+r.d:join(a),fig,full?'out':'work',other);
      }else if(key==='8/0'){
        const {mv,win,write,read,request}=trace[last];
        const compare=grid('位移 (0,0) / (1,0) 的 J',a,2,i=>i===win);
        if(k===last)single(k,0,mv[win],compare+status('CU1 读取新队尾',mv[win]),'out');
        else{
          while(ticks.length<write){
            const t=ticks.length,ev=[event(8,join(a),'后端对齐候选代价，尚未发布')];
            if(t>=request)ev.push(event(1,'余 '+(read-t)+' 拍','CU1 等待新历史版本','hold'));
            add(k,ev,compare+bar('到写表',t,write)+(t>=request?status('CU1 等待','距可见还差 '+(read-t)+' 拍'):''));
          }
          single(k,9,mv[win],compare+status('T39 拍末写入',mv[win]),'out',[event(1,'余 1 拍','读口仍然阻塞','hold')]);
        }
      }else if(m.block){
        region=grid(label+' · 橙色为当前子块',m.block,4,i=>m.idx.includes(i));
        single(k,0,label,side(region,grid('读取的预测',a,m.axis?2:4)));
      }else if(m.window){
        profile=m;available=m.window-m.base;
        single(k,0,m.name,bar('基础占用',m.base,m.window)+status('申请总量',formula));
      }else if(label==='初始余额'||m.k!==undefined&&label!=='串行服务'){
        const {window:w,base:b,cost:c}=profile;
        available=a.at(-1);
        single(k,1,available+' 拍',bar('基线与已预留',w-available,w)+bar('剩余预算',available,w-b)+status('严格比较',m.admit===undefined?formula:formula+'，'+(m.admit?'准入':'旁路')+'（单次 '+c+' 拍）'),m.admit===undefined?'work':'out');
      }else if(label==='串行服务'){
        const count=a[0],reservedBalance=available;
        for(let j=1;j<=count;j++){
          const ev=[event(1,'余 '+(count-j),'候选 '+m.k+' 正在增强服务',j===count?'out':'work')];
          if(j<count)ev.push(event(8,'禁止比较','服务未完成，不能更新最低值','hold'));
          add(k,ev,()=>bar('候选 '+m.k+' 增强服务',j,count)+status('预留后余额',reservedBalance+' 拍'));
        }
      }else if(label==='共享口'){
        for(let j=0;j<48;j++){
          const i=Math.floor(j/16),tag=['Cb','Cr','Y'][i];
          single(k,0,tag+' '+(j%16+1),side(...['Cb','Cr','Y'].map((s,h)=>bar(s+' 读入点数',Math.min(64,Math.max(0,(j+1-16*h)*4)),64))));
        }
      }else if(label==='等色度'){
        for(let j=0;j<2;j++)add(k,[event(1,'余 '+(2-j),'色度缓存回读延迟','hold'),event(8,a[0],'保持亮度 J','hold')],
          status('亮度暂存',a[0])+bar('等待色度缓存返回',j,2));
      }else if(label==='划分'){
        single(k,0,m.vertical?'4×16':'16×4',grid('16×16 亮度四等分单元',n(16,i=>m.vertical?i%4:Math.floor(i/4)),4,i=>(m.vertical?i%4:Math.floor(i/4))===0));
      }else{
        const win=a.indexOf(Math.min(...a));
        single(k,9,join(a),grid(label,a,a.length,i=>i===win&&label.includes('决选'))+status('写寄存器',formula),'out');
      }
    }
    return finish(names,p===10&&id<4?'读取档位后扣除基线，逐项判定准入。各分量预算独立，未进入像素计分。':'代表块分时计分，正变换分行、列两拍，码长与重建并行。'+(p===10?'服务拍数单独累计，档位窗口不含教学计分步骤。':key==='8/0'?'后端保留到 T39 写表。':''));
  }

  if(id===6){
    const [ppc,col,len]=values(0),end=Math.max(3+col,4+len);
    for(let t=0;t<end;t++){
      const k=t<3?0:t===3?1:t===end-1?3:2;
      const w=Math.max(0,Math.min(t-2,col)),read=Math.max(0,Math.min(t-3,len));
      const ev=[event(0,ppc+' 点/拍','末列共 '+col+' 批')];
      if(t<4)ev.push(event(2,'等行 0','缺少末点，读取禁止','hold'));
      if(t>=3&&t<3+col)ev.push(event(1,'批 '+w,'列写第 '+(w-1)*ppc+'～'+(w*ppc-1)+' 行',w===col?'out':'work'));
      if(t>=4&&t<4+len)ev.push(event(2,'组 '+read,'读取行 0 的列 '+(read-1)*4+'～'+(4*read-1),'out'));
      add(k,ev,side(grid('行 0 · 四路读',n(16,i=>i===15&&!w?'空':i),4,i=>read>0&&i<4*read),grid('末列 · 写入批次',n(col,i=>i<w?'已写':'待写'),2,i=>i===w-1))+bar('行列实际重叠拍',Math.max(0,Math.min(read,w-1)),len));
    }
    return finish(['列批数','末列写口','行 0 读口'],'T3 末写齐行 0，T4 起行读和其余列写独立推进。');
  }
  if(id===11||id===12){
    const [start,c,gap,y]=values(0),count=start+c+gap+y;
    for(let t=0;t<count;t++){
      const j=t-start,k=j<0?0:j<c?1:j<c+gap?2:3;
      const tag=j<0?'未开始':j<4?'Cb':j<8?'Cr':j<8+gap?'空档':'Y',x=j<4?j:j<8?j-4:j-8-gap;
      const ev=[event(0,'T'+(t+(id===11?1:48)),'原图拍号减去起点得到局部时钟')];
      if(k===2||k===0)ev.push(event(1,tag,'没有有效传输','bubble'));
      else ev.push(event(1,tag+' #'+(x+1),'传输样本 '+4*x+'～'+(4*x+3),'out'));
      const plane=(name,first,rows)=>grid(name,n(rows*4,i=>i<4*(j-first+1)?i:'·'),4,i=>Math.floor(i/4)===j-first);
      add(k,ev,side(plane('Cb',0,4),plane('Cr',4,4),plane('Y',8+gap,8))+status('第 3 轨',tag+(k===2?' · 再等 '+(8+gap-j)+' 拍':'')));
    }
    return finish(['坐标换算','第 3 轨'],'一拍送四点，空档保留为空拍。校准只平移时标。');
  }
  if(id===13){
    const [keep,b]=values(0);
    for(let t=0;t<2*b+4;t++){
      const j=t-b,row=Math.floor(t*4/keep),col=Math.floor(j/4),q=Math.floor((j-4)/4);
      const k=t===0?0:t<b?1:j<b?2:3;
      const ev=[];
      if(t<b)ev.push(event(0,'行 '+row,'写低频 '+t*4%keep+'～'+(t*4%keep+3)));
      if(j>=0&&j<b)ev.push(event(1,'列 '+col,'取第 '+4*(j%4)+'～'+(4*(j%4)+3)+' 行'));
      if(j>=4)ev.push(event(2,'列 '+q,'量化并写出四项','out'));
      if(j>=0&&j<4)ev.push(event(2,'等整列','首列尚未读齐','bubble'));
      const fig=()=>{
        const cells=n(keep*16,i=>{
          const x=i%keep,y=Math.floor(i/keep),u=x*16+y;
          const color=u<4*(j-3)?'#108577':u<4*(j+1)?'#ecad51':i<4*(t+1)?'#6f98cd':'#dfebf0';
          return '<rect x="'+x+'" y="'+y+'" width=".93" height=".93" fill="'+color+'"/>';
        }).join('');
        return side('<svg width="100%" height="190" viewBox="0 0 '+keep+' 16">'+cells+'</svg>',
          '<div>'+bar('蓝 · 已行写',Math.min(b,t+1),b)+bar('橙 · 已列读',Math.min(b,Math.max(0,j+1)),b)+bar('绿 · 已量化',Math.max(0,j-3),b)+'</div>');
      };
      add(k,ev,fig);
    }
    return finish(['行写','列读','量化'],'首拍裁除高频并写四项。列读比量化早四拍，两者可以重叠。');
  }
  if(id===15){
    const input=values(0);
    for(let t=0;t<=last+2;t++){
      const k=Math.max(0,t-2),m=trace[k],ok=k&&values(k)[1],tag=k?values(k)[0]:input[0];
      const q=k?m.queue:input,done=k?m.done:[];
      const ev=t<2?[event(0,'准备 '+input[t],'源请求排队')]:t===2?[event(1,tag,'首项进入输出级')]:
        [event(1,tag,steps[k][2],ok?'out':'hold'),event(2,'ready '+ok,'valid × ready = '+ok)];
      add(k,ev,side(grid('拍末上游',t<2?input:[q[1]],1),grid('输出寄存器',[t<2?'·':q[0]],1,()=>!!k&&!ok),grid('已交付',[done[0],done[1]],2))+status('握手',t<3?'装载前后均未交付':'valid = 1，ready = '+ok+'，'+(ok?'交付 '+tag:'保持 '+tag)));
    }
    return finish(['输入队列','输出标签','接收端'],'T2 首次锁存。拍初采样握手，图上队列和寄存器为拍末状态。');
  }
  if(id===18){
    const at=[0,3,7,11,15];
    for(let t=0;t<=15;t++){
      const k=at.findLastIndex(x=>x<=t),x=values(k),newRow=t===at[k];
      const ev=[event(0,x.length+' 项','偶支路接收当前层')];
      if(newRow)ev.push(event(1,x[0],'并行加法结果写回','out'));
      else ev.push(event(2,'余 '+(at[k+1]-t),'反馈值尚不可用','hold'));
      const tree=n(k+1,j=>grid('第 '+j+' 层 · '+values(j).length+' 项',values(j),Math.min(8,values(j).length),()=>j===k)).join('');
      add(k,ev,tree+status('反馈口',newRow?'新一层已写入':'数据在途，下一层 T'+at[k+1]+' 可见'));
    }
    return finish(['偶支路','并行加法','反馈寄存'],'T0 已有镜像和，首次归并在 T3，此后每四拍写回一层。');
  }
  if(id===20){
    const ram=steps.slice(0,4).flatMap(s=>s[3]);
    for(let k=0;k<8;k++){
      const read=k>=4,index=k%4,vec=values(k);
      const fig=grid('4×4 转置存储',ram.map((x,i)=>i<4*(k+1)?x:'·'),4,i=>(read?i%4:Math.floor(i/4))===index)+grid(read?'列读出':'行输入',vec,4,()=>true);
      if(read)add(k,[event(1,join(vec),steps[k][2]),event(2,sum(vec),'列和寄存器锁存','out')],fig+status('列和',sum(vec)));
      else single(k,0,join(vec),fig);
    }
    return finish(['行写','列读','列和寄存器'],'每拍四点。按行连续写满，再按列跨行取数。');
  }
  if([22,24].includes(id)){
    const reg=Array(4).fill('·');
    for(const [k,[label,formula,action,a]] of steps.entries()){
      const pair=k===2||k===3;
      if(pair){reg[k-2]=a[0];reg[5-k]=a[1];}
      const operands=side(grid('偶项广播',values(0),1),grid('奇项翻转',k?values(1):['·'],2));
      const bank=grid('地址 0 → 3',reg,4,i=>pair?(i===k-2||i===5-k):i===k-4);
      single(k,k<2?k:pair?2:3,join(a),operands+bank+status(label,formula),pair||k>=4?'out':'work');
    }
    return finish(['偶部','奇部','双口写','重排读'],'外对写 0、3，内对写 1、2，行读按自然次序。');
  }
  if([2,25].includes(id)){
    const pieces=trace.filter(m=>m.width);
    for(const [k,[label,formula,action,a]] of steps.entries()){
      const active=trace[k].width?k:k-1,w=trace[active].width;
      const shape='<div style="display:flex;gap:3px;margin:8px 0">'+pieces.map(m=>'<div style="padding:30px 0;text-align:center;flex:'+(m.i===1?2:1)+';background:'+(m.i===trace[active].i?'#ffda9f':'#d9eee9')+'">'+w*(m.i===1?2:1)/4+'×32</div>').join('')+'</div>';
      const pos=values(active);
      single(k,k===active?0:1,k===active?'H'+pos[2]:join(a),shape+status(label,formula)+(k===active?'':grid('端点 '+pos[0]+' / '+pos[1],a,2,()=>true)),id===2||k!==active?'out':'work');
    }
    return finish(['核长地址','双端写回'],'分段从左到右送入，逆算时同拍写两个镜像端点。');
  }
  if(id===17){
    for(const [k,m] of trace.entries()){
      const [plus,minus]=values(k);
      const ev=[event(0,'地址 '+k+' / '+(31-k),'从行缓存两端向内读取'),event(1,plus,'偶支路求和','out'),event(2,minus,'奇支路求差','out')];
      add(k,ev,grid('行缓存 0～31',m.a,8,i=>i===k||i===31-k)+visual.butterfly([m.a[k],m.a[31-k]],'镜像对')+status('配对位置',steps[k][1]));
    }
    return finish(['镜像读','加法','减法'],'每拍取一个镜像对，加法和减法并行。');
  }
  if([0,1,7,8].includes(id)){
    const lanes=({0:['残差','行和','列和','量化'],1:['逆列','逆行','失真'],7:['行和','列和','反量化'],8:['反量化','逆列','逆行乘法','归一化']})[id];
    for(const [k,[label,formula,action,a]] of steps.entries()){
      const stage=k%lanes.length;
      let fig;
      if(id===0){
        const [src,pred,e]=values(0);
        fig=side(grid('原值',[src],1),grid('预测',[pred],1),grid('差',[e],1));
        if(k)fig+=grid('八个行直流',values(1),4,()=>k===1);
      }else if(id===1){
        fig=grid('逆列均分',Array(8).fill(values(k-stage)[1]),4);
        if(stage)fig+=grid('逆行均分 · 首行',Array(16).fill(values(k-stage+1)[0]),8);
      }else if(id===7){
        fig=grid('4×4 输入',values(k-stage).concat(Array(12).fill(0)),4,i=>i<4);
        if(stage)fig+=grid('转置直流列',[values(k-stage+1)[0],0,0,0],4);
      }else{
        fig=grid('四列逆量化',values(0),4);
        if(k>=1)fig+=grid('横频',values(1),4);
        if(k>=2)fig+=grid('权重乘积',values(2),4);
      }
      single(k,stage,join(a),fig+status(label,formula),stage===lanes.length-1?'out':'work');
    }
    return finish(lanes,'同级并行，顺序复用行列运算器。常量段以广播方式同时写入。');
  }
  if(id===9){
    const ram=Array(16).fill('·');
    for(const [k,[label,formula,action,a]] of steps.entries()){
      const slot=k%3,addr=Math.floor(k/3)*8+4*(slot-1);
      if(slot)ram.splice(addr,4,...a);
      single(k,slot?1:0,join(a),grid('两行 × 八个频点',ram,4,i=>slot&&i>=addr&&i<addr+4)+status(label,formula),slot?'out':'work');
    }
    return finish(['直流乘法','四路写口'],'每行的八个频点分两拍写回，首组携带直流。');
  }
  if(id===16||id===19||id===21){
    const names=({16:['配对相减','常数点积','直流移位'],19:['乘 87 与移位','差分','累加'],21:['和差','常数乘法','量化']})[id];
    for(let k=0;k<steps.length;k++){
      const s=k%3,m=trace[k-s];
      let fig;
      if(id===16){
        fig=grid('位置 0 / 1 / 2 / 3',m.a,4,i=>!i||i===3)+grid('外差 / 内差',values(k-s),2);
        if(s)fig+=grid('83×外差 / 36×内差 / AC1',values(k-s+1),3,i=>i===2);
      }else if(id===19){
        fig=grid('原值 / 87 倍 / 4 倍',values(k-s),3);
        if(s)fig+=grid('相减得 83 倍',values(k-s+1),1);
      }else{
        fig=side(grid('列输入',[m.a,m.b],1),...n(s+1,i=>grid(names[i],values(k-s+i),1,()=>i===s)))+visual.butterfly([m.a,m.b],'列输入');
      }
      single(k,s,join(values(k)),fig+status(steps[k][0],steps[k][1]),s===2?'out':'work');
    }
    return finish(names,'每轮三拍，左右两支在同一级并行，写回后启动下一轮。');
  }
  if(id===23){
    const slots=Array(4).fill('·');
    for(let k=0;k<4;k++){
      slots[k]=join(values(k));
      const ev=[event(0,'TU'+(4<<k),'按标签选择常数'),event(1,values(k)[0],'正端写回','out'),event(2,values(k)[1],'镜像端取反','out')];
      add(k,ev,grid('核长度',[4,8,16,32],4,i=>i===k)+grid('正端 · 镜像端',slots,2,i=>i===k)+status('首个奇频',steps[k][1]));
    }
    return finish(['核长译码','首端乘积','镜像反号'],'每拍一个长度标签，两个端点同时有效。');
  }
  if(id===26){
    for(const [k,[label,formula,action,a]] of steps.entries()){
      const [w,h]=values(k-k%2),m=trace[k-k%2];
      const rect='<div style="width:'+w*4+'px;height:'+h*4+'px;display:grid;place-items:center;margin:8px auto;background:#c6eddf">'+w+'×'+h+'</div>';
      const fig=side(rect,grid('标签 '+m.t+' · 列 / 行并行度',k%2?a:['·','·'],2));
      single(k,k%2,join(a),fig+status(label,formula),k%2?'out':'work');
    }
    return finish(['宽高译码','通道选择'],'一拍锁存宽高，下一拍并行查两个核长。');
  }
  if(id===27){
    for(const [k,[label,formula,action,a]] of steps.entries()){
      const i=Math.min(k-k%2,2),m=trace[i];
      const fig=grid('镜像地址',n(8,j=>j===m.j?m.x:'·'),8,j=>j===m.j)+grid('乘积地址 / 余数 / 折回 / 索引 / 权重',values(i),5,j=>j===4);
      single(k,k===4?2:k%2,k===4?sum(a):join(a),fig+status(label,formula),k===4?'out':'work');
    }
    return finish(['折叠查表','乘法','求和'],'每组先取常数再相乘，末拍合并两项。');
  }
  throw Error('缺少硬件路径 '+key);
}
if(typeof module!=='undefined')module.exports=replayCore;

// Synchronous teaching datapaths. Decode the operation which actually ran,
// then commit only enabled registers. No token is inferred from the last tick.
function coreSignals(page,id,steps,trace,ticks,lanes){
  const signals=[],covered=[],frames=ticks.map(({step:k,events},t)=>({
    k,t,m:trace[k],a:steps[k][3]||[],label:steps[k][0],
    on:i=>events.some(e=>e[0]===i&&e[3]!=='hold'&&e[3]!=='bubble'),
    at:i=>events.find(e=>e[0]===i)?.[1]
  }));
  const bus=(name,fn,phase='in',initial=null)=>{
    const values=frames.map(f=>fn(f)??null);
    if(values.some(v=>v!=null))signals.push({name,type:'bus',phase,initial,values});
  };
  const bit=(name,fn,phase='in')=>signals.push({name,type:'bit',phase,initial:0,values:frames.map(f=>Number(!!fn(f)))});
  const reg=(name,read,initial=null)=>{
    let q=initial;
    bus(name,f=>q=read(f)??q,'q',initial);
  };
  const vec=a=>a?.join(',');
  const sum=a=>a.reduce((x,y)=>x+y,0);
  let signalNote='写使能按沿前操作译出，Q 在沿后更新，未写时保持。';
  const rd=trace.some(m=>m.rd);
  if(page===10){
    let profile,balance=null;
    for(const f of frames){
      if(f.m.window)profile=f.m;
      f.profile=profile;
      f.init=f.label==='初始余额';
      f.cmp=f.m.admit!==undefined;
      f.pre=balance;
      f.pass=f.cmp&&balance>profile.cost;
      if(f.init)balance=profile.window-profile.base;
      if(f.pass)balance-=profile.cost;
      if(f.cmp&&(f.pass!==f.m.admit||balance!==f.a[1]))throw Error('预算与计算不符 T'+f.t);
      f.post=balance;
    }
    covered.push(0,1);
    bit('档位载入',f=>f.m.window);
    for(const [name,key] of [['窗口','window'],['基线','base'],['单项开销','cost']])bus(name,f=>f.profile[key]);
    bit('初始化',f=>f.init);
    bit('比较使能',f=>f.cmp);
    bus('申请编号',f=>f.cmp?f.m.k:null);
    bus('比较左值',f=>f.cmp?f.pre:null);
    bit('准入',f=>f.pass);
    bit('旁路',f=>f.cmp&&!f.pass);
    bit('余额写使能',f=>f.init||f.pass);
    bus('余额Q',f=>f.post,'q');
    bit('判定有效',f=>f.cmp,'q');
    signalNote+=' 余额先取窗口减基线，申请时严格大于单项开销才扣费。判定有效只表示本次比较已完成。';
    if(id===3)bus('当前分量',f=>f.profile.name.split(' ').at(-1));
    if(rd){
      bit('服务占用',f=>f.label==='串行服务');
      bus('服务剩余',f=>f.label==='串行服务'?f.at(1).slice(2):null,'q');
      bit('最优更新',f=>f.m.update);
      reg('最优J寄存',f=>f.m.update?f.a[1]:null);
      reg('胜者寄存',f=>f.m.update?f.m.winner:null);
    }
  }
  if(rd){
    const stage=s=>f=>f.m.stage===s;
    const row=f=>f.m.stage===1&&f.k===frames[f.t+1]?.k;
    const col=f=>f.m.stage===1&&!row(f);
    bit('块取样',stage(0));
    bus('原块',f=>stage(0)(f)?vec(f.m.rd.src):null);
    bus('预测块',f=>stage(0)(f)?vec(f.m.rd.pred):null);
    bit('转置写',row);
    reg('转置Q',f=>row(f)?vec(f.m.rd.h):null);
    bit('列核启用',col);
    bit('等级写',stage(2));
    bit('码长写',stage(3));
    reg('码长Q',f=>stage(3)(f)?f.m.rd.r:null);
    bit('失真写',stage(4));
    reg('失真Q',f=>stage(4)(f)?f.m.rd.d:null);
    bit('代价写',stage(5));
    reg('代价Q',f=>stage(5)(f)?f.m.rd.j:null);
    covered.push(6,7);
    if(page===8&&id===0){
      const {request,write,read,mv,win}=trace.at(-1);
      bit('查询待决',f=>f.t>=request&&f.t<read);
      bit('历史写',f=>f.t===write);
      reg('队尾Q',f=>f.t===write?mv[win]:null);
      bit('查询采样',f=>f.t===read);
    }else if(page===8){
      bit('副本写',f=>f.label==='本地提交');
      reg('局部和Q',f=>f.label==='本地提交'?f.a[0]:null);
      bus('发布方向',f=>f.label==='分支决选'?(f.a[0]<=f.a[1]?'横':'竖'):null,'q');
    }else if(page===20){
      bit('色度写',f=>f.label==='缓存色度');
      reg('色度Q',f=>f.label==='缓存色度'?f.a[0]:null);
      bit('合并使能',f=>f.label.startsWith('合并 '));
      reg('亮色和Q',f=>f.label.startsWith('合并 ')?f.a[2]:null);
      if(id===10)bit('等色度',f=>f.label==='等色度');
      if([3,14].includes(id))bit('共享口读',f=>f.label==='共享口');
    }
    signalNote+=' 每块按行、列两次复用蝶形。码长与重建并行，失真就绪后写 J。';
  }else if(page===9){
    const lookup=f=>f.m.x&&f.on(0);
    const write=f=>f.m.x&&f.on(2);
    const restore=f=>f.label.startsWith('父区')||f.label==='恢复入口'||f.label==='撤销 NS';
    bit('查重使能',lookup);
    bus('五槽命中',f=>lookup(f)?Array.from({length:5},(_,i)=>+(f.m.before[i]===f.m.x)).join(''):null);
    bit('淘汰队首',f=>write(f)&&f.m.before.length===5&&!f.m.before.includes(f.m.x));
    bit('工作表写',f=>write(f)||restore(f));
    reg('工作表Q',f=>write(f)||restore(f)?f.m.q:null,trace[0].before??trace[0].q);
    if(id===1)bit('快照读取',f=>f.label==='查询');
    if(id===2){
      bit('快照压栈',f=>f.label==='压栈');
      bit('快照弹栈',restore);
      reg('栈深Q',f=>f.m.stack?.length,1);
    }
    if(id===3)bit('转发选择',f=>f.label==='旁路');
    if(id===4)bit('根恢复',restore);
    covered.push(1);
    signalNote+=' 五位命中从左到右对应旧表槽 0～4。';
  }else if(page===8){
    if(id===1){
      bit('差分使能',f=>f.on(0));
      bus('目标向量',f=>vec(f.m.target));
      bus('预测向量',f=>vec(f.m.p));
      reg('费用Q',f=>f.on(1)?f.a[0]:null);
      bit('决选写',f=>f.on(2));
      bus('胜者索引',f=>f.on(2)?f.a.indexOf(Math.min(...f.a)):null,'q');
    }else if(id===6){
      bit('查询使能',f=>f.on(1));
      bit('历史写',f=>f.on(3));
      reg('历史Q',f=>f.at(3),trace[0].base);
    }else{
      bit('缓存读',f=>f.on(0));
      bit('返回有效',f=>f.on(1));
      bus('源像素',f=>vec(f.m.src));
      bit('归并写',f=>f.on(2));
      reg('SAD寄存',f=>f.on(2)?sum(f.a):null);
      if(id===3)bit('换表比较',f=>f.on(3));
    }
  }else if(page===20){
    if(id===15){
      const valid=f=>f.t>=3;
      const ready=f=>valid(f)&&f.a[1];
      const fire=f=>valid(f)&&ready(f);
      bit('valid',valid);
      bus('标签D',f=>valid(f)?f.a[0]:null);
      bit('ready',ready);
      bit('fire',fire);
      bit('反压',f=>valid(f)&&!ready(f));
      bit('换入使能',f=>f.t===2||fire(f)&&f.m.queue.length);
      bit('占用Q',f=>f.t===2||valid(f)&&f.m.queue.length,'q');
      bus('标签Q',f=>f.t===2?f.a[0]:f.m.queue?.[0],'q');
      covered.push(1,2);
      signalNote='T2 末装载。仅在 valid 为 1 时采样 ready，之前示意为低。fire = valid ∧ ready，反压时保持，交付可与换入同拍。';
    }else if(id===6){
      bit('末列写',f=>f.on(1));
      bit('行就绪Q',f=>f.t>=3,'q');
      bit('行读使能',f=>f.on(2));
      bit('并行读写',f=>f.on(1)&&f.on(2));
    }else if(id===11||id===12){
      bit('传输有效',f=>f.on(1));
      bit('轨道空档',f=>f.k===2);
      reg('累计点Q',f=>f.on(1)?4*(f.t-steps[0][3][0]+1-(f.k===3?steps[0][3][2]:0)):null,0);
    }else if(id===13){
      bit('行写使能',f=>f.on(0));
      bit('列读使能',f=>f.on(1));
      bit('量化写',f=>f.on(2));
      reg('写出点Q',f=>f.on(2)?4*(f.t-steps[0][3][1]-3):null,0);
    }else if(id===18){
      bit('反馈写',f=>f.on(1));
      bit('等待归并',f=>f.at(2)!=null);
      reg('首项Q',f=>f.on(1)?f.a[0]:null);
    }else{
      for(const [i,lane] of lanes.entries()){
        if(!frames.some(f=>f.on(i)))continue;
        if(!frames.every(f=>f.on(i)))bit(lane.replaceAll(' ','').slice(0,4)+'使能',f=>f.on(i));
      }
      const output=(name,select,read)=>reg(name,f=>select(f)?read(f):null);
      const lane=i=>f=>f.on(i);
      const end=lane(lanes.length-1);
      const first=f=>f.a[0],last=f=>f.a.at(-1);
      if(id===0)output('等级Q',end,first);
      if(id===1)output('误差Q',end,first);
      if(id===2||id===25){
        bit('核长写',lane(0));
        output('核长Q',lane(0),last);
        bus('首列',f=>f.on(0)?f.a[0]:null);
        bus('末列',f=>f.on(0)?f.a[1]:null);
        if(id===25)output('端点Q',end,first);
      }
      if(id===7)output('逆量化Q',end,last);
      if(id===8){
        bus('首项',first);
        output('逆行首点Q',end,first);
      }
      if(id===9){
        bus('写基址',f=>end(f)?8*Math.floor(f.k/3)+4*(f.k%3-1):null);
        output('直流Q',lane(0),last);
      }
      if(id===16)output('奇频Q',lane(1),last);
      if(id===17){
        bit('和差写',f=>f.on(1)&&f.on(2));
        bus('首端',f=>f.m.a[f.k]);
        bus('镜像端',f=>f.m.a[31-f.k]);
        bus('和差Q',f=>vec(f.a),'q');
      }
      if(id===19)output('点积Q',end,last);
      if(id===20){
        bus('行基址',f=>f.k<4?4*f.k:null);
        bus('列地址',f=>f.k>=4?vec([0,4,8,12].map(a=>a+f.k-4)):null);
        output('列和Q',end,f=>sum(f.a));
      }
      if(id===21)output('双等级Q',end,f=>vec(f.a));
      if(id===22||id===24)bus('双口地址',f=>f.k===2?'0,3':f.k===3?'1,2':null);
      if(id===23){
        bit('双端写',f=>f.on(1)&&f.on(2));
        bus('双端Q',f=>vec(f.a),'q');
      }
      if(id===26)reg('标签Q',f=>f.m.t);
      if(id===27)output('点积和Q',end,f=>sum(f.a));
    }
  }
  return {signals,covered,signalNote};
}
