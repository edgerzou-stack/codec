'use strict';
// Compute from the chosen input first. Seeking through a trace has no side effects.
function calcEntropy(key,v){
  const steps=[],trace=[];
  function tick(name,formula,action,values,registers={}){
    trace.push(registers);
    steps.push(values ? [name,formula,action,values.slice()] : [name,formula,action]);
  }
  const done=(title,input,rule,result)=>({title,input,rule,steps,result,trace});
  const bin=(x,n)=>x.toString(2).padStart(n,'0');
  const hex=x=>'0x'+x.toString(16).toUpperCase().padStart(2,'0');
  const sum=a=>a.reduce((s,x)=>s+x,0);
  const bits=x=>(x/32768).toFixed(3)+' 位';
  const unary=(i,max=4)=>'1'.repeat(i)+(i===max?'':'0');
  const nearest=x=>Math.sign(x)*Math.round(Math.abs(x));
  const sq=x=>x*x;
  function eg1(x){
    let k=1,prefix='';
    while(x>=2**k){prefix+='1';x-=2**k;k++;}
    return prefix+'0'+bin(x,k);
  }
  if(['1/0','1/2','21/1'].includes(key)){
    const first=key==='1/0'?(v?'1':'0'):key==='1/2'?(v?'203':'113'):(v?'132':'232');
    let path=first;
    const leaves=[];
    for(let j=0;j<(key==='21/1'?3:2);j++){
      if(j){
        const parent=path.replace(/3+$/,'');
        const next=parent.slice(0,-1)+(Number(parent.slice(-1))+1);
        path=next+(key==='1/0'?'0':'');
        tick('树游标','去掉末尾的 3，末位进一 → '+next+(key==='1/0'?'，再下探到 '+path:''),'退栈后装入新路径',null,{path});
      }
      let x=0,y=0,w=64;
      for(const digit of path){
        w/=2;
        const dx=(digit&1)*w,dy=(digit>>1)*w;
        tick('定位象限 '+digit,'('+x+','+y+') + ('+dx+','+dy+') → 边长 '+w,'边长右移一位，横纵地址并行加偏移',[x+dx,y+dy,w],{path});
        x+=dx;y+=dy;
      }
      leaves.push(path+' → ('+x+','+y+')');
      tick('发叶子 '+path,'读起点 ('+x+','+y+')，共 '+w+'²='+w*w+' 点',
        key==='1/0'?(j?'帧内叶转方向解析':'Skip 叶转合并索引'):'深度与坐标一起写入请求队列',[x,y,w],{path});
    }
    return done(key==='1/0'?'两叶分流':key==='1/2'?'越过末象限':'跨层连续取叶',
      '根块 64×64，首叶 '+first+(key==='1/0'?' 为 Skip，下一兄弟再分一层，首子为帧内叶。':'，后继兄弟均为叶。'),
      '象限 0、1、2、3 分别为左上、右上、左下、右下，按深度优先顺序访问。',leaves.join('，'));
  }
  if(['1/3','21/2','21/5'].includes(key)){
    const codes=key==='21/2'?(v?['10','110']:['0','1111']):[v?'1110':'10'];
    const found=[];
    for(const code of codes){
      let index=0;
      tick('读 Skip','Skip=1，表长 5，索引上限 5−1=4','清空连续 1 计数器',[0],{code});
      for(const bit of code){
        const was=index;
        index+=Number(bit);
        tick(was?'旁路读':'模型读',was+'+'+bit+'='+index,bit==='0'||index===4?'到终止条件，关闭位请求':'尚未到上限，继续请求旁路位',[index],{code,pos:was,bit});
        if(bit==='0'||index===4)break;
      }
      found.push(index);
      tick('取预测','索引 '+index+' 对应列表第 '+(index+1)+' 项','读取候选 RAM，关闭残差读取',[index],{code,pos:code.length});
    }
    return done(key==='21/5'?'普通位切到旁路':key==='21/2'?'连续 Skip 索引':'叶子合并选择',
      'Skip 叶索引串 '+codes.join('、'),'首位查模型，其后旁路。连续 1 到达上限时不再取终止零。','索引 '+found.join('、'));
  }
  if(key==='1/4'||key==='21/4'){
    const planes=['Y','Cb','Cr'],levels=v?[0,3,-1]:[5,0,-4];
    const flags=levels.map(x=>Number(x!==0)),fifo=levels.filter(Boolean);
    let cursor=0;
    tick('根残差','至少一个分量有非零项，根标志 '+Number(flags.some(Boolean)),'开启变换树读取，分量宽度为 16、8、8',flags,{flags,fifo,cursor});
    const out=flags.map((f,i)=>{
      if(!f){tick('跳过 '+planes[i],'CBF=0，指针保持 '+cursor,'关读使能，输出零',[0],{flags,fifo,cursor,i});return 0;}
      const q=fifo[cursor++],sign=Number(q<0),m=Math.abs(q);
      tick('恢复 '+planes[i],'(−1)^'+sign+' × '+m+' = '+q,'取等级与符号，读指针推进到 '+cursor,[q],{flags,fifo,cursor,i});
      return (-1)**sign*m;
    });
    return done(key==='1/4'?'分量门控':'有符号等级回读','4∶2∶0 亮度 16×16，标志 '+flags.join('')+'，非零流 '+fifo.join('、'),
      '按 Y、Cb、Cr 读取，每个分量只示范一个位置。','恢复分量 ['+out+']，读取 '+cursor+' 项');
  }
  if(key==='1/5'||key==='21/6'){
    const encode=key==='1/5',x=v?18:8,code=encode?eg1(x):(v?'11100011':'110010');
    const n=code.indexOf('0'),k=n+1,base=2*(2**n-1);
    if(encode){
      let left=x;
      for(let j=1;j<=n;j++){
        tick('试减',left+'−'+2**j+'='+(left-2**j),'前缀写 1，提升一阶',[left-2**j],{code:code.slice(0,j),n:j});
        left-=2**j;
      }
      tick('结束前缀',left+'<'+2**k+'，后缀写 '+bin(left,k),'拼接终止零和定长后缀',[left],{code,n});
    }
    tick('数前缀',code+'，终止零前有 '+n+' 个 1','旁路计数器决定后缀长 '+k,[n,k],{code,n});
    let suffix=0;
    for(const [j,b] of [...code.slice(n+1)].entries()){
      tick('移入后缀',suffix+'×2+'+b+'='+(2*suffix+Number(b)),'移位后补最低位',[2*suffix+Number(b)],{code,n,pos:j+n+1});
      suffix=2*suffix+Number(b);
    }
    tick('加回基数','2×(2^'+n+'−1)+'+suffix+'='+(base+suffix),'恢复余量，提交给等级解析器',[base+suffix],{code,n});
    return done(encode?'EG1 编码与回读':'旁路余量解码',encode?'余量 '+x:'位串 '+code,'初始阶数 1，每个前缀 1 跳过当前阶的整段取值。',code+' ↔ '+(base+suffix));
  }
  if(['1/1','1/6','21/7'].includes(key)){
    const gate=key==='1/1',motion=key==='1/6';
    const samples=v?[0,-2]:[2,0],mvd=v?0:1;
    const b=gate?Number(samples[0]!==0):motion?Number(mvd!==0):1;
    let width=gate?510:500,low=0;
    const prob=motion?20:v?10:20,lps=gate?240:width*prob/100;
    if(gate){
      tick('等待 CBF','缓存等级 ['+samples+']，暂不取显著位','锁住队头，禁止区间更新',samples,{width});
      tick('释放','CBF='+Number(samples.some(Boolean))+'，首项非零标志 '+b,'释放系数槽，送显著位',[b],{width,b});
    }
    if(motion)tick('运动差首位','|'+mvd+'|>0 → '+b,'幅值比较器送首位',[b],{width,b});
    tick('范围划分',width+'−'+lps+'='+(width-lps),'低段给常见位 0，上段给罕见位 1',[width-lps,lps],{width,lps,b});
    low=b?width-lps:0;width=b?lps:width-lps;
    tick('选段','位 '+b+' → ['+low+','+(low+width)+')','锁存下界与宽度',[low,width]);
    while(width<256){
      tick('归一化','('+low+','+width+')×2 → ('+low*2+','+width*2+')','两路移位器同步左移',[low*2,width*2]);
      low*=2;width*=2;
    }
    if(key==='21/7')tick('进位确认','后级确认进位为 0，缓存 '+hex(32)+'+0='+hex(32),'释放旧字节，下界留在编码级',[low,width],{byte:32});
    return done(gate?'等 CBF 再更新区间':motion?'运动差首位编码':'归一化和字节交付',
      gate?'两项等级 ['+samples+']，初宽 510，罕见宽 240。':(motion?'运动差 '+mvd:'输入位 1，待定字节 0x20')+'，初宽 500，罕见概率 '+prob+'%。',
      '教学区间不截位，宽度达到 256 即停。','下界 '+low+'，宽度 '+width);
  }
  if(key==='1/7'){
    const byte=0x42,a=0xa1,b=v?0x72:0x1e,x=a+b,c=x>>8;
    tick('延后写出',hex(byte)+' 暂存，后续加法 '+a+'+'+b+'='+x,'锁住待定字节',[byte,x]);
    tick('拆分',x+'='+c+'×256+'+(x&255),'最高位进反馈线，低八位进入下个槽',[c,x&255]);
    tick('向前修正',hex(byte)+'+'+c+'='+hex(byte+c),'写出前一个字节，当前字节仍待确认',[byte+c,x&255]);
    return done('字节延迟提交','旧字节 '+hex(byte)+'，待加数 '+a+'、'+b,'按低八位和进位拆分，无连续 FF。','交付 '+hex(byte+c)+'，暂存 '+hex(x&255));
  }
  if(key==='1/8'||key==='21/8'||key==='21/9'){
    const signs=key==='21/9',arr=v?[0,-1,0,1,-6,3,-9]:[1,0,1,0,3,-2,7];
    const out=[];let first=true;
    arr.forEach((q,i)=>{
      const a=Math.abs(q);
      if(!a){tick('地址 '+i,'等级为零，跳过','不递增字段写指针',out,{arr,i});return;}
      if(signs){
        out.push(Number(q<0));
        tick('符号位',q+'<0 → '+out.at(-1)+'，已拼 '+out.join(''),'向符号寄存器移入一位',out,{arr,i});
      }else if(a===1)tick('地址 '+i,'|'+q+'|=1，标志已足够','不发送余量',out,{arr,i});
      else{
        const base=first&&a>2?3:2;
        if(a>2)first=false;
        out.push(a-base);
        tick('地址 '+i,'|'+q+'|−'+base+'='+(a-base),'余量队列写第 '+out.length+' 项，数值零也要占槽',out,{arr,i});
      }
    });
    return done(signs?'非零符号打包':key==='1/8'?'余量和基数':'扫描后发余量','扫描序列 ['+arr+']',
      signs?'不隐藏符号，非零才追加一位。':'本组前两项非零幅值为 1。首个大于 2 的幅值减 3，后续幅值至少为 2 时减 2。',
      (signs?'符号串 ':'余量 ')+out.join(signs?'':'、'));
  }
  if(key==='1/10'||key==='11/3'){
    const stream=key==='1/10'?(v?[1,0]:[1,1]):(v?[0,1]:[0,0]);
    let level=0,mps=0;
    const states=[0];
    for(const bit of stream){
      tick('读上下文','状态 '+(2*level+mps)+' → 概率级 '+level+'、常见位 '+mps,
        !states[1]?'读状态 RAM':key==='1/10'?'等前一笔写回后再读':'从前一笔旁送',[2*level+mps],{bit});
      if(bit===mps)level++;else if(level===0)mps^=1;else level--;
      states.push(2*level+mps);
      tick('状态转移','输入 '+bit+' → 2×'+level+'+'+mps+'='+states.at(-1),'更新同一地址，后一笔依赖新值',[states.at(-1)],{bit});
    }
    return done(key==='1/10'?'同址写后再读':'同址旁送','初始状态 0，输入 '+stream.join('、'),
      '仅覆盖低级转移。命中升一级，一级失配退一级，零级失配翻转常见位。','状态轨迹 '+states.join(' → '));
  }
  if(key==='1/11'||key==='21/10'){
    const split=key==='21/10',start=split?(v?430:300):(v?185:100),refill=v?1:0;
    let width=510,value=start;
    const flags=[];
    for(const lps of [240,split?240:128]){
      const cut=width-lps,b=Number(value>=cut);
      const field=flags.length?(flags[0]?'子节点 split':'Skip'):'根 split';
      tick(field,width+'−'+lps+'='+cut+'，码值 '+value+(b?'≥':'<')+cut+' → '+b,'区间比较器决定下一条语法请求',[value,width],{cut,b});
      flags.push(b);
      width=b?lps:cut;value-=b*cut;
      tick('重置相对量','相对码值 '+value+'，宽度 '+width,'减去所选区间的下界',[value,width]);
      while(width<256){
        tick('补位',value+'×2+'+refill+'='+(2*value+refill)+'，宽 '+width*2,'补码值一位，区间同步翻倍',[2*value+refill,width*2]);
        width*=2;value=value*2+refill;
      }
    }
    return done(split?'父子节点分支':'叶子字段切换','初始码值 '+start+'，宽 510，罕见宽 240、'+(split?240:128)+'，补位全 '+refill,
      '两个模型常见位均为 0，宽度小于 256 则归一化。','恢复 '+flags.join('、')+'，相对码值 '+value);
  }
  if(key==='21/0'){
    const writes=v?[2,1,3]:[3,2,0],reads=[1,0,1];
    let used=2,peak=used;
    writes.forEach((w,j)=>{
      const next=used+w-reads[j];
      tick('时隙 '+j,used+'+'+w+'−'+reads[j]+'='+next,reads[j]?'读写指针各自前进':'读口暂停，保留现有记录',[used,w,reads[j],next]);
      used=next;peak=Math.max(peak,used);
    });
    return done('队列峰值','初始 2 项，并写 ['+writes+']，读许可 ['+reads+']','同拍净增，许可读的项只扣一次。','峰值 '+peak+' 槽，剩余 '+used+' 项');
  }
  if(key==='21/3'){
    const pred=4,mvd=v?-3:2,angle=v?10:26;
    tick('非跳过','两次 Skip 均为 0，按预测类型分流','打开帧内与帧间路径',[0,0]);
    tick('帧内','方向 '+angle+'，根标志 1','方向寄存器锁存，请求残差',[angle,1]);
    tick('帧间','MV='+pred+'+('+mvd+')='+(pred+mvd),'位移加法器写回，根标志 0，关闭残差读口',[pred+mvd,0]);
    return done('两类预测的去向','帧内模式 '+angle+'，帧间预测 '+pred+'、差值 '+mvd+'，根标志 1、0。','位移单位一致，直接读取模式。','方向 '+angle+'，帧间位移 '+(pred+mvd));
  }
  const fee={0:32768,1:32768,3:35232,4:28306,5:37696,14:20159,15:50010,18:17734,35:74653,42:8658,44:8178,48:7303,49:91900,64:4684,65:111610,78:3202,79:128857};
  const q15='本节查表单位 Q15，32768 对应 1 位。';
  function charge(state,bit,label){
    const addr=state^bit,f=fee[addr];
    tick(label,state+' ⊕ '+bit+' = '+addr+'，查表 '+f,'冻结上下文，读费用 ROM',[state,bit,addr,f],{lookup:true});
    return f;
  }
  if(key==='1/9'||key==='19/10'){
    const state=key==='1/9'?(v?65:48):(v?48:15);
    tick('拆状态',state+'=2×'+(state>>1)+'+'+(state&1),'同一状态广播到两路',[state>>1,state&1]);
    const f=[0,1].map(bit=>charge(state,bit,'假设 '+bit));
    tick('折算位数','0 需 '+bits(f[0])+'，1 需 '+bits(f[1]),'按同一尺度比较，试算不写状态',f);
    return done(key==='1/9'?'上下文两路查询':'显著性标志试写','冻结状态 '+state,q15+' 采用本节示例表，地址 15 取近似值。','选 '+Number(f[1]<f[0])+'，差 '+bits(Math.abs(f[1]-f[0])));
  }
  if(key==='11/0'){
    const code=v?'01':'00';
    tick('方向判定','首位 '+code[0]+'，继续读单向列表号','深度一模型使能',[+code[0]]);
    const a=charge(18,+code[0],'深度模型'),b=charge(78,+code[1],'列表模型');
    tick('合计',a+'+'+b+'='+(a+b),'加法器累计两个上下文的费用',[a,b,a+b]);
    return done('方向标志计费','L'+code[1]+' 编码 '+code+'，冻结状态 18、78。',q15,'方向费用 '+bits(a+b));
  }
  if(key==='11/1'){
    const rem=v?6:1,mode=v?7:19,words=[String(v),eg1(rem),bin(mode,5)];
    words.forEach((word,j)=>tick(['符号','余量 EG1','剩余模式'][j],word+' 共 '+word.length+' 位，计 '+word.length*32768,'旁路位数左移 15，写独立费用槽',[word.length*32768],{word}));
    return done('三种旁路串','符号位 '+v+'，余量 '+rem+'，32 选一的编号 '+mode,q15+' 每个旁路位固定收一位。','各收 '+words.map(s=>s.length).join('、')+' 位');
  }
  if(['11/2','11/12','19/9'].includes(key)){
    const qp=v?37:26,init=key==='11/2'?[201,137,154]:key==='11/12'?[169,140]:[184];
    const packed=init.map(z=>{
      const h=z>>4,l=z&15,m=5*h-45,n=8*l-16,u=Math.max(1,Math.min(126,(m*qp>>4)+n));
      const state=u>=64?2*(u-64)+1:2*(63-u);
      tick('拆 '+z,'5×'+h+'−45='+m+'，8×'+l+'−16='+n,'表字节高低四位分送两路',[h,l,m,n],{z,qp});
      tick('预状态','('+m+'×'+qp+' >> 4) + '+n+' = '+u,'有符号移位后限幅到 1～126',[u],{z,qp});
      tick('打包',u>=64?'2×('+u+'−64)+1='+state:'2×(63−'+u+')='+state,'写上下文 RAM',[state],{z,qp});
      return state;
    });
    if(key==='19/9')tick('试写显著位',packed[0]+' ⊕ 1 = '+(packed[0]^1),'送费用地址',[packed[0]^1]);
    return done(key==='11/2'?'三项上下文初始化':key==='11/12'?'B 片与 P 片分表':'生成显著位地址','QP='+qp+'，初始化字节 ['+init+']。','预状态达到 64 时常见位为 1，低位保存常见位。','打包字 ['+packed+']');
  }
  if(key==='11/4'||key==='11/5'){
    const m=v?24:10,list=[m,m-1,m+1],full=key==='11/4';
    const modes=full?[m+(v?1:0),m+4]:[m,m-1,m+1,m+5];
    tick('造表','同方向 '+m+' 和相邻方向组成 ['+list+']','左上邻居送候选生成器',list);
    const charges=modes.map(x=>{
      const i=list.indexOf(x),d=x-list.filter(y=>y<x).length;
      const word=i<0?bin(d,5):unary(i,2);
      const base=full?charge(65,Number(i>=0),'命中位'):0;
      tick('模式 '+x,(i<0?'排除三个候选后编号 '+d:'索引 '+i)+' → '+word,'表内截断一元码，表外五位旁路',[x,i],{word});
      tick('计长',base+'+'+word.length+'×32768='+(base+word.length*32768),'保存模式号及费用',[base,word.length*32768,base+word.length*32768]);
      return base+word.length*32768;
    });
    return done(full?'方向命中与未命中':'候选索引和重编号','左、上均为 '+m+'，试 ['+modes+']。',q15+(full?'命中状态 65。':'只计旁路。'),'模式 '+modes.join('、')+' 的费用 '+charges.join('、'));
  }
  if(key==='11/6'||key==='11/9'){
    const spatial=key==='11/6',mv=[3,v?6:3,8],list=[...new Set(mv)];
    const indices=spatial?[list.indexOf(mv[2])]:(v?[2,4]:[1,3]);
    if(spatial)tick('去重','['+mv+'] → ['+list+']','同参考帧，只保留最早的同位移项',list);
    const costs=indices.map(i=>{
      const code=unary(i),f=charge(34,+code[0],'索引 '+i+' 编成 '+code);
      tick('旁路',(code.length-1)+' 位 × 32768 = '+(code.length-1)*32768,'首位已查表，不重复收费',[(code.length-1)*32768],{word:code});
      tick('合计',f+'+'+(code.length-1)*32768+'='+(f+(code.length-1)*32768),'累计索引费用',[f+(code.length-1)*32768]);
      return f+(code.length-1)*32768;
    });
    return done(spatial?'空间去重再计费':'合并索引计长',spatial?'A1、B1、B0 位移 ['+mv+']，选 B0。':'分别试索引 '+indices,q15+' 五个槽，首位状态 34，索引 4 不写终止零。','索引 '+indices+' 费用 '+costs);
  }
  if(key==='11/7'){
    const dist=v?6:2,vec=[8,-6];
    tick('找空槽','已有 4 项，下一索引为 4','检测候选有效掩码',[1,1,1,1,0]);
    const scaled=vec.map(x=>{tick('距离缩放',x+'×'+dist+'÷4='+x*dist/4,'乘法器保留符号，送独立块槽 4',[x,x*dist/4]);return x*dist/4;});
    return done('时间候选缩放','两个块的同位移 ['+vec+']，原距离 4，目标距离 '+dist,'整除，忽略裁剪。','两块位移 '+scaled);
  }
  if(key==='11/8'){
    const ctx=1+v,s=[0,43,45][ctx];
    tick('选模型','1+'+v+'='+ctx,'邻居标志相加，选 RAM 行',[1,v,ctx]);
    const f=charge(s,1,'试 Skip');
    tick('折算',f+'÷32768≈'+bits(f),'写跳过费，不含合并索引',[f]);
    return done('邻居驱动 Skip 费用','左 1，上 '+v+'，当前 Skip=1。模型 1、2 冻结为 43、45。',q15,'Skip 费用 '+bits(f));
  }
  if(key==='11/10'){
    const x=v?-9:3,code=eg1(Math.abs(x)-2)+Number(x<0);
    const fees=[charge(5,1,'水平非零'),charge(5,0,'垂直为零'),charge(2,1,'水平大于一')];
    tick('余量与符号','|'+x+'|−2='+ (Math.abs(x)-2)+'，EG1 后拼符号得 '+code,'余量和符号走旁路',[code.length],{word:code});
    const total=sum(fees)+code.length*32768;
    tick('结算',sum(fees)+'+'+code.length+'×32768='+total,'将门限费用与旁路费用相加',[sum(fees),code.length*32768,total]);
    return done('运动差门限费','运动差 ('+x+',0)，门限状态 5、2。',q15+' 仅计运动差。','运动差 '+bits(total));
  }
  if(key==='11/11'){
    const n=v?128:96,batch=4096,rows=Math.floor(batch/n),trips=Math.ceil(n/rows);
    tick('容量',n+'×'+n+'×1='+n*n+' 字节','索引选择 L0 参考帧',[n*n],{n});
    tick('每批行数','⌊4096÷'+n+'⌋='+rows,'以整行为单位产生读请求',[rows],{n,rows});
    for(let j=1;j<=trips;j++)tick('写批次 '+j,'写入第 '+((j-1)*rows)+'～'+(Math.min(n,j*rows)-1)+' 行',j===trips?'置整窗有效位':'写地址推进，暂不交付',[(j-1)*rows,Math.min(n,j*rows)-1],{n,rows,j});
    return done('参考窗分批写入','L0 索引 2，8 位亮度 '+n+'×'+n+'，每批至多 4096 字节。','行号从 0 开始，不跨批拆行。','共 '+trips+' 批，末批 '+(n-(trips-1)*rows)+' 行');
  }
  if(key==='19/5'){
    const x=v?-3:1,sig=Number(x!==0),gt=Number(Math.abs(x)>1);
    tick('拆标志','|'+x+'|='+Math.abs(x)+'，显著 '+sig+'，大于一 '+gt,'送两个冻结上下文',[sig,gt]);
    const a=charge(15,sig,'显著费'),b=charge(0,gt,'幅值标志费');
    tick('两笔合计',a+'+'+b+'='+(a+b),'累加后交给等级比较器',[a,b,a+b]);
    return done('等级标志费用','等级 '+x+'，状态 15、0。',q15+' 仅计两个标志。','标志 Q15 合计 '+(a+b)+'，大于一标志 '+gt);
  }
  if(key==='19/6'){
    const levels=v?[4,7,-8]:[3,-5,6];
    const codes=levels.map(x=>{
      const r=Math.abs(x)-3,w='1'.repeat(r>>1)+'0'+(r&1);
      tick('余量 '+r,r+'=2×'+(r>>1)+'+'+(r&1)+'，得 '+w,'前缀后接一位余数和独立符号',[x,r],{word:w+Number(x<0)});
      return w+Number(x<0);
    });
    return done('Rice 余量和符号','等级 ['+levels+']，基数 3，参数 1。','每项独立，商个 1 后接零，末位为符号。','含符号码字 '+codes.join('、')+'，共 '+sum(codes.map(s=>s.length))+' 位');
  }
  if(key==='19/7'||key==='19/8'){
    const mode=key==='19/7',coords=mode?[[5,5+v,26],[5,5+v,10],[5,5+v,0]]:[[4+v,4,0],[5+v,5,0],[6,6,0]];
    const indices=coords.map(([x,y,m])=>{
      const base=m>=22&&m<=30||m>=6&&m<=14?15:9,d=x%4+y%4,inc=d===0?2:d<=2?1:0;
      tick('模式 '+m,'('+x+' mod 4)+('+y+' mod 4)='+d+'，增量 '+inc,'模式选择基址，局部坐标查增量',[base,inc],{x,y,m});
      tick('地址求和',base+'+3+'+inc+'='+(base+3+inc),'显著性上下文地址送读口',[base+3+inc],{x,y,m});
      return base+3+inc;
    });
    return done(mode?'扫描方向和基址':'局部位置分档','8×8 亮度，(x,y,模式) '+coords.map(c=>'('+c+')').join('、'),
      '右下组，组外偏移 3。对角基址 9，非对角 15。坐标和 0、1～2、≥3 分别加 2、1、0。','地址 '+indices);
  }
  if(key==='19/0'){
    const orig=v?[103,117,90]:[111,106,97],pred=102,step=8;
    const sets=orig.map(x=>{
      const c=x-pred,q=nearest(c/step),opts=[...new Set([q,q-Math.sign(q),0])];
      tick('量化','('+x+'−'+pred+')÷'+step+' → '+q,'单位变换，舍入后产生相邻等级，去重',opts);
      const err=opts.map(k=>sq(x-(pred+k*step)));
      tick('反量化','试等级 ['+opts+']，误差平方 ['+err+']','并行重建，暂不加码率项',err);
      return '['+opts+']';
    });
    return done('相邻等级试算','原样本 ['+orig+']，预测 '+pred+'，步长 '+step,'仅演示一维单位变换，最近等级、向零退一级和零参与。','去重候选 '+sets.join('、'));
  }
  if(key==='19/2'||key==='19/3'){
    const group=key==='19/3',x=v?114:108,pred=104,q=6,lambda=8;
    const neighbor=v?109:105;
    const right=nearest((neighbor-pred)/q),ctx=Number(right!==0)+Number(group);
    tick('等邻居','右邻 ('+neighbor+'−'+pred+')÷'+q+' → '+right,'右邻提交后才更新模板',[right]);
    tick('求模式','右邻是否非零 + 下邻标志 = '+ctx,'上下文寻址，禁止使用旧有效位',[ctx]);
    const level=nearest((x-pred)/q),p=[0.125,0.5,0.75][ctx];
    const costs=[0,level].map(l=>{
      const rec=pred+q*l,d=sq(x-rec),r=-Math.log2(l?p:1-p)+(l?Math.abs(l)+1:0);
      tick(l?'试保留':'试清零','重建 '+rec+'，D='+d+'，R≈'+r.toFixed(3)+'，J≈'+(d+lambda*r).toFixed(2),'标志估费与重建失真相加，暂存备选',[l,rec,d,r,d+lambda*r]);
      return d+lambda*r;
    });
    return done(group?'右组确认后更新组标志':'五点模板依赖','原值 '+x+'，右邻 '+neighbor+'，共同预测 104，步长 6，'+(group?'下组有效，当前组只看一个点。':'其他四邻均为零。'),
      '单位变换。上下文 0/1/2 对应非零概率 1/8、1/2、3/4。标志按 −log₂P 估费，非零再收幅值加一位，λ=8。',
      '选等级 '+(costs[1]<costs[0]?level:0)+'，最小 J≈'+Math.min(...costs).toFixed(2));
  }

  // Reversible unscaled 2×2 butterflies. No target distortion or rate is supplied.
  const had=([a,b,c,d])=>[a+b+c+d,a-b+c-d,a+b-c-d,a-b-c+d];
  const Q=12,lambda=3;
  const quant=c=>nearest(c/Q);
  function score(src,pred,levels){
    const inv=had(levels.map(q=>q*Q)).map(x=>x/4);
    const rec=pred.map((p,i)=>Math.max(0,Math.min(255,p+inv[i])));
    const D=sum(rec.map((x,i)=>sq(x-src[i])));
    // sig for every coefficient, then sign and order-0 Exp-Golomb of |q|-1.
    const R=sum(levels.map(q=>1+(q?2+2*Math.floor(Math.log2(Math.abs(q))):0)));
    return {rec,D,R,J:D+lambda*R};
  }
  function encode(src,pred,tag,compare=false){
    const diff=src.map((x,i)=>x-pred[i]),coeff=had(diff),levels=coeff.map(quant);
    tick(tag+' 残差','['+src+'] − ['+pred+'] → ['+diff+']','四个像素同时相减',diff);
    tick(tag+' 变换','行列和差得 ['+coeff+']，首项为残差之和 '+sum(diff),'两级蝶形，中间值寄存',coeff,{diff});
    tick(tag+' 量化','各项 ÷12 取最近整数 → ['+levels+']','量化等级旁送码长计数和逆通路',levels);
    const choices=[levels];
    if(compare&&levels.some(Boolean))choices.push(levels.map(()=>0));
    const results=choices.map(q=>{
      const row=score(src,pred,q);
      tick(tag+' 逆变换','['+q+'] ×12，经相同蝶形 ÷4 加预测 → ['+row.rec+']','重建缓冲暂存，不提前覆盖参考',row.rec,{q,pred});
      tick(tag+' 计费','D='+row.D+'，R='+row.R+'，J='+row.D+'+3×'+row.R+'='+row.J,'平方和与码长汇合，比较同标签代价',[row.D,row.R,row.J]);
      return {...row,levels:q};
    });
    return results.reduce((a,b)=>a.J<=b.J?a:b);
  }
  const rules='按行取 2×2，行列分别求和差，量化步长 12，逆蝶形除 4。D 为重建误差平方和。每项 1 位显著标志，非零再计符号及 |q|−1 的零阶指数哥伦布码，J=D+3R。';
  const src=v?[92,108,94,109]:[98,100,102,104],flat=[100,100,100,100];
  const report=r=>'D='+r.D+'，R='+r.R+' 位，J='+r.J;
  if(key==='19/1'||key==='19/13'){
    const groups=key==='19/1'?4:1,flags=[],costs=[];
    for(let i=groups-1;i>=0;i--){
      const block=src.map(x=>x+i);
      const diff=block.map(x=>x-100),levels=had(diff).map(quant);
      tick('组 '+i,'原值 ['+block+']，量化等级 ['+levels+']','四路并试，零等级不重复计算',levels);
      const num=levels.filter(Boolean).length;
      let best=null;const trials=[];
      for(let mask=0;mask<2**num;mask++){
        let bit=0;
        const q=levels.map(x=>x&&(mask&(1<<bit++))?x:0);
        const row=score(block,flat,q);trials.push({q,...row});
        if(!best||row.J<best.J)best={...row,q};
      }
      tick('组内判决','试 '+2**num+' 种保留组合，选 ['+best.q+']，'+report(best),'按同一组索引归并失真与码长',best.q,{trials});
      flags.push(Number(best.q.some(Boolean)));costs.push(best.J);
      tick('组提交','有效位 '+flags.at(-1)+'，累计 J='+sum(costs),'非零位归约后写回标志表',[flags.at(-1),sum(costs)]);
    }
    return done(groups===4?'逆序扫描四个小组':'四路等级联合判决','基块 ['+src+']，组号 i='+ (groups-1)+' 至 0，组内原值均加 i，预测 100。',
      rules+' 缩小为每组四项，不另计组标志费。','按扫描顺序的组标志 '+flags.join('')+'，块有效 '+Number(flags.some(Boolean))+'，总 J='+sum(costs));
  }
  if(key==='19/14'){
    const source=v?[90,97,104,110]:[99,101,102,100];
    const left=[98,104],up=[92,110];
    const candidates=Array.from({length:16},(_,id)=>{
      const pred=source.map((_,i)=>Math.round((left[i>>1]*(15-id)+up[i%2]*id)/15));
      return {id,pred,sad:sum(pred.map((x,i)=>Math.abs(x-source[i])))};
    });
    tick('粗排','16 个模式的 SAD 依编号为 ['+candidates.map(c=>c.sad)+']','并行绝对差树保留模式标签',candidates.map(c=>c.sad));
    const top=candidates.sort((a,b)=>a.sad-b.sad||a.id-b.id).slice(0,2);
    tick('截断','仅保留模式 '+top.map(c=>c.id),'关闭其余 14 路变换请求',top.map(c=>c.id));
    const fine=top.map(c=>({...encode(source,c.pred,'模式 '+c.id),id:c.id})).sort((a,b)=>a.J-b.J);
    return done('粗排后变换精评','原块 ['+source+']，左边 ['+left+']，上边 ['+up+']。',
      '模式 i 按 (15−i):i 混合同行左值和同列上值，四舍五入。'+rules,'模式 '+fine[0].id+' 胜出，'+report(fine[0]));
  }
  if(key==='19/15'||key==='19/16'){
    const both=key==='19/16',channels=[src,src.map(x=>Math.round(x/2)+48),src.map(x=>150-Math.round(x/2))];
    const rows=(both?[3,4]:[3]).map(id=>{
      const pred=id===3?flat:[96,104,96,104];
      const parts=(both?[0,1,2]:[1,2]).map(k=>encode(channels[k],pred,id+'号'+['Y','Cb','Cr'][k]));
      const J=sum(parts.map(r=>r.J));
      tick('标签 '+id,parts.map(r=>r.J).join('+')+'='+J,both?'三分量标签一致才使能总和':'锁存色度，等待亮度反馈',[J]);
      return {id,J};
    });
    if(!both)tick('反馈','色度 J='+rows[0].J+'，等两拍后消费','确认同号亮度到达才释放色度槽',[rows[0].J]);
    const best=rows.sort((a,b)=>a.J-b.J)[0];
    return done(both?'按标签合并亮色代价':'色度回传','Y=['+channels[0]+']，Cb=['+channels[1]+']，Cr=['+channels[2]+']。3 号预测 100。'+(both?'4 号每行预测 96、104。':''),rules+' 分量等权。','候选 '+best.id+' 的'+(both?'联合':'色度')+' J='+best.J);
  }
  if(['19/4','19/11','19/12'].includes(key)){
    const fast=key==='19/11',join=key==='19/12';
    const row=encode(src,flat,'亮度',!fast);
    if(fast)tick('快环反馈','暂存 ['+row.rec+']','重建可供后级试读，不提交最终模式',row.rec);
    if(join){
      tick('先锁存','亮度 J='+row.J+'，色度晚两拍','锁定候选标签',[row.J]);
      tick('等待','尚缺一份色度结果','暂停提交，不能重复计入亮度',[row.J]);
      tick('同号汇合','色度已就绪，输出亮度 '+report(row),'放行亮度选择结果，色度另计',[row.J]);
    }
    return done(fast?'快环临时重建':join?'量化决选等待色度':'舍零与保留的代价','原块 ['+src+']，预测均为 100。',rules+(fast?'只走最近等级。':'比较最近等级与全零方案。'),'等级 ['+row.levels+']，重建 ['+row.rec+']，'+report(row));
  }
  throw Error('未知熵编码算例 '+key);
}
if(typeof module!=='undefined')module.exports=calcEntropy;
