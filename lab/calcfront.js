'use strict';
// Local, independent data paths. Each pushes the values actually used by its next stage.
function calcFront(key,v){
  const steps=[], put=(stage,expr,hw,values)=>steps.push(values?[stage,expr,hw,values]:[stage,expr,hw]);
  const data={};
  const show=(title,input,rule,result)=>({title,input,rule,steps,result:String(result),data});
  const list=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const sum=a=>a.reduce((p,q)=>p+q,0), mean=a=>sum(a)/a.length;
  const {abs,round,floor,ceil,max,min,log2,sqrt}=Math;
  const clip=(x,a,b)=>max(a,min(b,x)), win=a=>a.indexOf(min(...a));
  const fmt=x=>Number(x.toFixed(4)), bits=x=>1+2*floor(log2(1+(x<=0?-2*x:2*x-1)));
  const h=([a,b,c,d])=>[a+b+c+d,a-b+c-d,a+b-c-d,a-b-c+d];
  const diff=(a,b)=>a.map((x,i)=>x-b[i]), squares=a=>sum(a.map(x=>x*x));
  const costKeys=['3/0','3/6','4/5','4/6','6/0','6/1','6/10','7/7'];
  if(costKeys.includes(key)){
    const mv=key.startsWith('3'),chroma=key.startsWith('6')&&key!=='6/10';
    const src=v?[86,112,89,117]:[89,94,116,120];
    const left=[90,118],top=[87,114],q=16,lambda=3;
    const preds=[left.flatMap(x=>[x,x]),top.concat(top)];
    const labels=mv?['位移 +1','位移 +4']:['水平','垂直'];
    const meta=mv?[bits(1),bits(4)]:[1,1];
    if(key==='6/1'){preds.push([100,100,100,100]);meta.push(2);labels.push('均值');}
    const inputs='2×2 原块 '+src+'。'+(mv?'两处参考窗 '+preds.join(' 与 '):'左邻 '+left+'，上邻 '+top)+(key==='6/1'?'，DC 设 100':'')+'。步长 16，λ=3。';
    const rule='二维和差变换 H，逆变换 H/4，半格远离零。等级用有符号指数哥伦布码，映射 0,+1,−1,… 至 0,1,2,…，码长 1+2⌊log₂(映射值+1)⌋。'+(mv?'位移同码。':'两方向各 1 bit。')+(key==='6/1'?'独立色度另计 DC，示意估价。':'');
    data.scores=[];
    const score=(a,p,i,tag)=>{
      const r=diff(a,p),t=h(r),l=t.map(x=>Math.sign(x)*round(abs(x)/q)),z=h(l.map(x=>q*x));
      const rec=z.map((x,j)=>clip(p[j]+round(x/4),0,255)),d=squares(diff(a,rec)),cb=l.map(bits);
      const rate=sum(cb)+meta[i],j=d+lambda*rate;
      data.scores.push({start:steps.length,tag,a,p,r,t,l,rec,d,cb,rate,j,header:meta[i]});
      put(tag+' 预测','P=['+p+']，原值减 P 得 '+r,'锁存预测和候选标签',r);
      put('蝶形','行先求和差，列再求和差，H(r)='+t,'行列加减阵列',t);
      put('量化','系数÷16 取最近整数 → '+l,'等级送逆量化和码长两支',l);
      put('重建','P+H(16×等级)/4 → '+rec,'加预测，裁至 8 位',rec);
      put('失真','误差 '+diff(a,rec)+'，平方和 D='+d,key==='4/5'?'失真寄存器保持，等同号码率':'平方累加器等待码长');
      put('码率','模式或位移 '+meta[i]+' 加等级码长 '+cb.join('+')+' 得 R='+rate,'按标签配对',cb);
      put('比较输入',d+'+3×'+rate+'='+j,'写入 '+tag+' 代价槽');
      return {j,rate,d};
    };
    const rough=preds.map(p=>sum(diff(src,p).map(abs)));
    if(key==='6/10')put('粗选','两路 SAD 为 '+rough+'，先看 '+labels[win(rough)],'保留两项给后端',rough);
    if(key==='3/6')put('暂存','首项位移 +1 进入暂存表','提交表仍不可读');
    if(key==='4/6'||key==='3/6') put('语法分流','候选头部码长 '+meta+' bit','候选编号随位移或方向并行传送',meta);
    const ys=preds.map((p,i)=>score(src,p,i,(chroma?'亮度 ':'')+labels[i]));
    const ids=ys.map(x=>x.j),a=win(ids);
    put('决选','min('+ids+')='+ids[a]+'，选 '+labels[a],'同分优先较小序号',ids);
    let out=labels[a]+'，J='+ids[a]+'，R='+ys[a].rate;
    if(chroma){
      const c=src.map(x=>floor(x/2)+60);
      const cp=preds.map(p=>p.map(x=>floor(x/2)+60));
      const candidates=key==='6/0'?[a]:[0,1,2];
      put('派生色度','教学映射 ⌊Y/2⌋+60 得 '+c,key==='6/0'?'DM 只启用亮度胜出方向':'独立枚举，不受亮度方向限制',c);
      const cs=candidates.map(i=>score(c,cp[i],i,'色度 '+labels[i]).j);
      out+='，色度 '+labels[candidates[win(cs)]]+' J='+min(...cs);
      put('色度提交','最小代价 '+min(...cs),'色度表单独提交',cs);
    }
    if(key==='3/6'){
      put('写回','消费端目标位移 6，差分 6−'+[1,4][a]+'='+(6-[1,4][a]),'提交确认后才允许读表');
      out+='，差分 '+(6-[1,4][a]);
    }
    if(key==='7/7'){
      const n=ys[a].rate,pad=ceil(n/8)*8;
      put('实发','教学包独立字节对齐，⌈'+n+'/8⌉×8='+pad+' bit','帧计数器以实际发送为准');
      out+='，发送 '+pad+' bit';
    }
    Object.assign(data,{src,preds,ids,labels,rough,meta});
    return show(['两窗运动补偿','提交表覆写','等待同号码率','语法与像素合流','亮度方向派生','独立色度搜索','粗选与重建决选','估计与实际发送'][costKeys.indexOf(key)],inputs,rule,out);
  }
  switch(key){
    case '2/0':{
      const w=v?198:147,k=floor((w-1)/64),n=w-64*k,b=ceil(n/4);
      put('定位','⌊('+w+'−1)/64⌋='+k+'，首列 '+64*k,'末块地址寄存器');
      put('掩码','余 '+n+' 点，禁止 '+(64-n)+' 点','屏蔽图外写入');
      put('等待','左条带先占 2 拍','保持队首数据');
      for(let j=0;j<b;j++) put('写 '+j,'列 '+(64*k+4*j)+'～'+min(w-1,64*k+4*j+3),'四路写使能',list(4,i=>Number(4*j+i<n)));
      Object.assign(data,{w,k,n,b});
      return show('末列写掩码','行宽 '+w+'，块宽 64，左侧还需两拍。','每拍至多写四点，不足一组也占一拍。',n+' 点，用时 '+(2+b)+' 拍');
    }
    case '2/1':{
      const x=4+v,y=7-v,i=y*16+x,coeff=[0,0,v,0],bs=Number(coeff.some(Boolean));
      put('地址',y+'×16+'+x+'='+i,'行列地址合并');
      put('竖边','帧间系数 '+coeff+'，非零标志 '+bs,'写槽 '+i,coeff);
      put('横边','帧内边取 2，地址 256+'+i+'='+(256+i),'方向位选择第二分区');
      Object.assign(data,{x,y,i,coeff,bs});
      return show('强度双分区','坐标 ('+x+','+y+')，竖边系数 '+coeff+'，横边帧内。','同参考同运动的帧间边看残差。每方向 16×16 个槽。','槽 '+i+' 写 '+bs+'，槽 '+(256+i)+' 写 2');
    }
    case '2/2':case '2/3':{
      const p=[96,97,102],q=v?[121,120,139]:[108,107,111];
      const g=a=>abs(a[2]-2*a[1]+a[0]),d=g(p)+g(q),u=(9*(q[0]-p[0])-3*(q[1]-p[1])+8)>>4;
      const delta=(key==='2/3'||d<24)&&abs(u)<30?clip(u,-3,3):0;
      const extra=clip(((((p[0]+p[2]+1)>>1)-p[1])+delta)>>1,-1,1);
      const result=[p[1]+(key==='2/3'?extra:0),p[0]+delta,q[0]-delta,q[1]];
      put('梯度','|p₂−2p₁+p₀|+|q₂−2q₁+q₀|='+g(p)+'+'+g(q)+'='+d,'旧窗口锁存');
      put('改量','[9×'+(q[0]-p[0])+'−3×'+(q[1]-p[1])+'+8]>>4='+u,'加权求差');
      put('判决','|u|<30 且梯度许可时限到 ±3，δ='+delta,'p₀ 加、q₀ 减');
      if(key==='2/3')put('次邻','[((p₀+p₂+1)>>1)−p₁+δ]>>1 限到 ±1 得 '+extra,'只开 P 侧次邻');
      put('回写','依次为 p₁、p₀、q₀、q₁','同拍提交',result);
      Object.assign(data,{p,q,d,u,delta,extra,result});
      return show(key==='2/2'?'二阶差分门控':'双重限幅','由近到远 P='+p+'，Q='+q+'。','tC=3。'+(key==='2/2'?'梯度须小于 β=24，只更新主邻。':'单测弱滤波，假设梯度已放行。'),result.join('、'));
    }
    case '2/4':{
      const p=90+v*8,q=108,w=[[5,3],[3,1],[7,1]];
      put('旧样本','左右常量 '+p+' 和 '+q,'两侧独立锁存');
      const side=(x,y)=>w.map(([a,b])=>round((a*x+b*y)/(a+b)));
      const a=side(p,q),b=side(q,p);
      put('P 侧','近点 (5×'+p+'+3×'+q+')/8 取整得 '+a[0],'三路并行',a);
      put('Q 侧','交换输入再加权，近点得 '+b[0],'不使用已经更新的 P',b);
      Object.assign(data,{p,q,w,a,b});
      return show('强滤波镜像权重','P 侧均 '+p+'，Q 侧均 '+q+'。','强滤波已放行，由近至远权重 5∶3、3∶1、7∶1，除权重和后四舍五入。','P '+a+'，Q '+b);
    }
    case '2/5':{
      const p=78,q=85+v*9,u=(4*(q-p)+p-q+4)>>3,a=clip(u,-2,2),out=[p+a,q-a];
      put('横滤','[4×'+(q-p)+'+'+p+'−'+q+'+4]>>3='+u,'等竖滤完成再取窗');
      put('对称修改','限幅 ±2 得 '+a+'，左右分别加减','双路回写',out);
      put('转带号','更新值右移 3 得 '+out.map(x=>x>>3),'交给 SAO');
      Object.assign(data,{p,q,u,a,out});
      return show('色度跨边提交','BS=2，竖滤后 P 均 '+p+'、Q 均 '+q+'。','两侧成对更新，8 位值每带 8 级。','输出 '+out);
    }
    case '3/1':{
      const x=38+v*39,res=[0,2,4,6].map(s=>{
        const a=x>>s<<s; put('移位 '+s,'('+x+'>>'+s+')<<'+s+'='+a+'，32+'+a+'/16='+(32+a/16),'清低位后换算参考坐标');return 32+a/16;
      });
      Object.assign(data,{x,res});
      return show('运动精度切换','起点 32，正位移 '+x+' 个 1/16 像素。','四档分别去掉低 0、2、4、6 位。','坐标 '+res);
    }
    case '3/2':{
      const s=8+8*v,x=2*128/s+1,y=2*64/s+1;
      put('横向','2×128/'+s+'+1='+x,'横向展开并行');
      put('纵向','2×64/'+s+'+1='+y,'逐行换地址');
      put('统计',x+'×'+y+'='+x*y+' 次比较','首行等 3 拍，其后每拍一行');
      Object.assign(data,{s,x,y});
      return show('双端包含的粗搜网格','半径 (128,64)，步距 '+s+'。','中心对齐，两端都可查。行缓存首次缺失 3 拍。',x*y+' 个中心，'+(3+y)+' 拍');
    }
    case '3/3':{
      const valid=[1,v,1,0,1],mv=[3,-2,5,4,0],a=[];
      valid.forEach((x,i)=>{if(x)a.push(mv[i]);put('邻居 '+i,'运动 '+mv[i]+'，帧间有效位 '+x+'，指针变为 '+a.length,x?'写入连续槽':'跳过，本拍不写',a.slice());});
      Object.assign(data,{valid,mv,a});
      return show('邻居压缩','五处向量 '+mv+'，有效位 '+valid+'。','按扫描顺序保留有效项。','压缩后 '+a);
    }
    case '3/4':{
      const t=8+2*v,d=t-6,m=[12,-8],a=m.map(x=>x*d/4);
      put('时间差','当前 '+t+'−6='+d+'，同位 14−10=4','分离时间戳');
      put('横向','12×'+d+'/4='+a[0],'比例乘法');
      put('纵向','−8×'+d+'/4='+a[1],'保留符号',a);
      Object.assign(data,{t,d,m,a});
      return show('同位向量投影','当前帧 '+t+' 参考 6，同位帧 14 参考 10，向量 '+m+'。','短期帧，匀速模型，结果可整除。','缩放运动 '+a);
    }
    case '3/5':{
      const a=6+v*4,t=3+v*3,start=max(t,5);
      put('预约','T0 预约写表，准备块 8 的运动 '+a,'发射后等待写回');
      put('写入','块 8 的运动 '+a+' 在 [3,5) 写表','禁止同址前递');
      put('读请求','T'+t+' 请求，等待 '+(start-t)+' 拍','就绪后取左邻');
      put('差分','目标 9−预测 '+a+'='+(9-a),'差分寄存器');
      Object.assign(data,{a,t,start});
      return show('相邻块早期表','块 8 向量 '+a+'，块 9 向量 9，读请求 T'+t+'。','写表 T3 开始占两拍，结束边界即可读。','T'+start+' 读，差分 '+(9-a));
    }
    case '3/7':{
      const src=v?[109,116,113,119]:[94,102,98,106],cost=[];
      for(let i=0;i<9;i++){
        const x=i%3-1,y=floor(i/3)-1,p=list(4,j=>100+8*x+4*y+7*(j%2)+3*floor(j/2));
        const t=h(diff(src,p)),d=sum(t.map(abs))/2,r=bits(x)+bits(y);
        cost.push(d+2*r);put('半像素 ('+x+','+y+')','预测 '+p+'，Σ|H|/2='+d+'，码长 '+r+'，J='+cost[i],'蝶形输出，同分保留先到项',t);
      }
      Object.assign(data,{src,cost});
      return show('九点精搜','原块 '+src+'，参考面 100+8x+4y+7列+3行。','半像素索引均取 −1、0、1。两维位移分别 0 码长 1，±1 码长 3。代价 SATD+2R。','优胜索引 '+win(cost)+'，J='+min(...cost));
    }
    case '3/8':{
      const n=v?32:64,b=n*n*3/2,k=b/32;
      put('亮度',n+'²='+n*n+' B','亮度端口');
      put('色度','两平面各 '+(n*n/4)+' B，总计 '+b+' B','色度拼接');
      put('写缓存',b+'÷32='+k+' 拍','末笔后等一拍授权');
      put('重建','T'+(k+1)+' 起占 4 拍','重建完成后放行');
      Object.assign(data,{n,b,k});
      return show('预测缓存占用','8 位 4∶2∶0，边长 '+n+'。','写口 32 B/拍，头独立发送。','T'+(k+5)+' 完成');
    }
    case '3/9':{
      const a=[2,6,8+v*8,4],out=[mean(a),mean(a.slice(0,2)),mean(a.slice(2))];
      put('整块','('+a.join('+')+')÷4='+out[0],'四区相加');
      put('上半','('+a[0]+'+'+a[1]+')÷2='+out[1],'复读前两区');
      put('下半','('+a[2]+'+'+a[3]+')÷2='+out[2],'复读后两区',out);
      Object.assign(data,{a,out});
      return show('分区运动均值','四区水平位移按行优先 '+a+'。','等面积加权，保留小数。','整、上、下 '+out);
    }
    case '4/0':{
      const a=100+v*12,l=94,t=112;
      put('左投影',a+'−'+l+'='+(a-l),'水平复制左邻');
      put('上投影',a+'−'+t+'='+(a-t),'垂直复制上邻');
      put('比较','绝对误差 '+abs(a-l)+' 与 '+abs(a-t),'同一原点两次读参考');
      Object.assign(data,{a,l,t});
      return show('双轴投影','原点 '+a+'，左 '+l+'，上 '+t+'。','省略平滑，以绝对误差粗选。',abs(a-l)<abs(a-t)?'水平':'垂直');
    }
    case '4/1':{
      const a=[86,90,97,102,108+v*24,114,121,124],w=[-1,4,-11,40,40,-11,4,-1],m=w.map((c,i)=>c*a[i]);
      put('缺行','参考未齐，保持六拍。','保持乘法器无效');
      put('取窗','获得八个样本 '+a,'行缓存同时送出八点',a);
      put('点乘','各点乘以对应权重得 '+m,'并行乘法器',m);
      put('归一化','('+sum(m)+'+32)>>6='+((sum(m)+32)>>6),'加法树加舍入项');
      Object.assign(data,{a,w,m});
      return show('半像素插值','八点 '+a+'，原值 110。','权重 '+w+'，加 32 后右移 6。','残差 '+(110-((sum(m)+32)>>6)));
    }
    case '4/2':{
      const n=v?8:16,a=n*n/8;
      put('行切分',n+'÷8='+n/8+' 组/行','八路读口');
      put('阵列 A',n+'×'+n/8+'='+a+' 拍','B 保持等待');
      put('阵列 B','T'+a+' 起再占 '+a+' 拍','A 释放后切换权重');
      Object.assign(data,{n,a});
      return show('二维共用乘加','方块边长 '+n+'，8 点/拍。','两次全块扫描，忽略切换开销。','占用 '+2*a+' 拍');
    }
    case '4/3':{
      const a=[92,101,106+v*16,112],rows=[a.slice(0,2),a.slice(2)],out=[];
      rows.forEach((r,i)=>{
        const y=round(mean(r)),z=round((r[0]+y)/2);
        put('行 '+i+' A','('+r.join('+')+')÷2 取整得 '+y,'写行缓存，地址 '+2*i);
        put('行 '+i+' B','('+r[0]+'+'+y+')÷2 取整得 '+z,'读回本行 A', [r[0],y,z]);
        out.push(z);
      });
      Object.assign(data,{a,rows,out});
      return show('行缓存前递','两行各两点 '+a+'。','A 平均一行，B 平均首点与 A。每个中间值占 2 B。','输出 '+out);
    }
    case '4/4':{
      const t=[2,4,3,5+v*3];
      for(let k=0;k<=max(...t);k++){
        const b=t.map(x=>Number(x<=k));
        put('T'+k,'各路到达位 '+b.slice().reverse().join(''),b.every(Boolean)?'全部齐备，开门':'保持已到数据',b);
      }
      Object.assign(data,{t});
      return show('四路同步','槽 0 至 3 在 T'+t+' 就绪。','最低位对应槽 0，四路都到才能转交。','T'+max(...t)+' 可发');
    }
    case '6/2':{
      const left=10+v*8,top=26,a=[left,top,0,1,left-1,left+1];
      put('读取','左 '+left+'，上 '+top,'锁存邻居快照',[left,top]);
      put('补固定模式','追加平面 0 与 DC 1','固定表复用',a.slice(0,4));
      put('补方向','加入 '+left+'±1','六路写候选表',a);
      Object.assign(data,{left,top,a});
      return show('邻域候选','左模式 '+left+'、上模式 '+top+'。','教学顺序，无重复时顺次填槽。','列表 '+a);
    }
    case '6/3':case '6/4':{
      const p=[89,96,107,112+16*v],r=[2,-1,-4,3],a=p.map((x,i)=>x+r[i]);
      const y=key==='6/3'?102+v*12:mean(a),s=(114-88)/(130-78),b=88-78*s,c=s*y+b;
      if(key==='6/4'){
        put('重建','预测 + 逆残差 = '+a,'四点相加',a);
        put('下采样',sum(a)+'/4='+y,'保留平均值');
      }
      put('斜率','(114−88)/(130−78)='+s,'差分除法');
      put('截距','88−78×'+s+'='+b,'参数锁存');
      put('预测',s+'×'+y+'+'+b+'='+c,'保留实数计算色度残差');
      Object.assign(data,{a,s,b,y,c});
      return show(key==='6/3'?'两点拟合':'亮度下采样','邻居 (78,88)、(130,114)，原色度 106。'+(key==='6/3'?'Y='+y:'亮度预测 '+p+'，逆残差 '+r),'线性模型 C=aY+b，不取整。','预测 '+c+'，残差 '+(106-c));
    }
    case '6/5':case '6/8':{
      const y=[103+v*8,117,123],q=4,d=y[0]-96,l=floor(d/q),p=96+l*q,r=[y[1]-p,y[2]-p],t=[sum(r),r[0]-r[1]];
      put('首段','('+y[0]+'−96)/4 向下取整得 '+l,'量化首点');
      put('反馈','96+4×'+l+'='+p,'旁路忙一拍，锁住重建边');
      put('第二段','两点减去新参考 '+p+' 得 '+r,'重建值前递',r);
      put('和差变换','和 '+t[0]+'，差 '+t[1],'蝶形并行',t);
      Object.assign(data,{y,q,d,l,p,r,t});
      return show(key==='6/5'?'ISP 条带依赖':'重建边替换','初始参考 96，首段末点和后段两点 '+y+'。','首段恒等变换，步长 4。后段复制重建边。','重建边 '+p+'，系数 '+t);
    }
    case '6/6':{
      const y=12+v,x=6,a=[1,3].map(i=>(y-i)*128+2*x);
      put('列偏移','6×2=12 B','列地址');
      put('近行','('+y+'−1)×128+12='+a[0],'读口发第一笔');
      put('远行','('+y+'−3)×128+12='+a[1],'第二笔发射，近行返回');
      Object.assign(data,{a,y,x});
      return show('多参考行寻址','当前行 '+y+'，第 6 列。','跨度 128 B，点宽 2 B，上距 1 与 3 行，读取延迟一拍。','地址 '+a);
    }
    case '6/7':{
      const a=v?[96,106,99,111]:[96,98,110,112],p=[[95,95,112,112],[96,110,96,110]],sad=p.map((x,i)=>{
        const e=diff(a,x).map(abs);
        put(i?'垂直':'水平','绝对差 '+e+'，求和得 '+sum(e),'四点并行作差再归约',e);
        return sum(e);
      });
      put('排序','min('+sad+')='+min(...sad),'低代价优先入队',sad);
      Object.assign(data,{a,p,sad});
      return show('四点粗选','2×2 块 '+a+'，左 95、112，上 96、110。','水平复制左边，垂直复制上边。',win(sad)?'垂直优先':'水平优先');
    }
    case '6/9':{
      const y=106+v*3,p=100,l=round((y-p)/4),a=p+l*4;
      put('残差',y+'−100='+(y-p),'恒等变换');
      put('量化','残差÷4 就近取整得 '+l,'等级锁存');
      put('重建','100+4×'+l+'='+a,'预测相加');
      Object.assign(data,{y,p,l,a});
      return show('标量重建','原值 '+y+'，预测 100，步长 4。','正半格向上，按原值计算平方误差。','误差平方 '+(y-a)**2);
    }
    case '6/11':{
      const w=v?48:32,n=[16,32,16].map(d=>d*w);
      n.forEach((x,i)=>put('段 '+i,w+'×'+[16,32,16][i]+'='+x+' 点','发水平、垂直两路任务描述符'));
      Object.assign(data,{n,w});
      return show('三分裁宽','64×64 区域保留左 '+w+' 列。','按 1∶2∶1 水平分段，两方向复用原像素。','原点 '+sum(n)+'，比较 '+sum(n)*2+' 点次');
    }
    case '7/0':{
      const x=60+40*v,send=200+x-80,dec=120+80-x;
      put('编码','200+'+x+'='+(200+x),'发送队列入队');
      put('传输','送出 80，余 '+send,'同一批比特到接收端');
      put('解码','120+80−'+x+'='+dec,'按帧移除');
      Object.assign(data,{x,send,dec});
      return show('双端缓冲','初始发送 200、接收 120，帧长 '+x+'，信道 80，单位 kbit。','接收端本时隙解码同等大小的一帧。','发送 '+send+'，接收 '+dec+' kbit');
    }
    case '7/1':{
      const b=v?11:19,h=55-b,q=h<45?26:25,d=b*2**((25-q)/6);
      put('首次抽取','50+5−'+b+'='+h+'%','水位锁存');
      put('反馈','水位低于 45% 时加一，QP='+q,'下一拍生效');
      put('再次抽取',b+'×2^((25−'+q+')/6)≈'+fmt(d),'更新解码余量');
      Object.assign(data,{b,h,q,d});
      return show('突发两步反馈','初始 50%，QP25，基数 '+b+'，每轮补 5 个百分点。','每增加 6 级，消耗减半。','余量约 '+fmt(h+5-d)+'%');
    }
    case '7/2':{
      const bytes=list(16,i=>210+13*i+(i>7?90*v:0)),b=sum(bytes)*8,h=65-b/9000;
      put('本轮','(100−65)×800+10000=38000 bit','目标寄存器');
      put('块计数','前八块 '+sum(bytes.slice(0,8))*8+' bit','收字节并换算',bytes.slice(0,8));
      put('后八块','总字节 '+sum(bytes)+'，共 '+b+' bit','等待最后一块确认',bytes.slice(8));
      put('水位','65−'+b+'/9000+5≈'+fmt(h+5)+'%','用未舍入值分配');
      Object.assign(data,{bytes,b,h});
      return show('十六块反馈','补充后水位 65%，第 i 块字节 210+13i，i=0…15。后八块各加 '+90*v+' B。','每 9000 bit 扣一个百分点，每轮补 5 个百分点，目标为 ⌊(100−水位)×800+10000⌋。','下轮 '+floor((95-h)*800+10000)+' bit');
    }
    case '7/3':{
      const last=220000+v*120000,d=(last-80000)/20;
      put('均分','2000000/25=80000 bit','帧率换算');
      put('分摊','('+last+'−80000)/20='+d,'摊前帧超支');
      put('扣积压','(2600000−2000000)/20=30000','预算扣减并保底');
      Object.assign(data,{last,d});
      return show('目标修正','2 Mbit/s，25 帧/s，上一帧 '+last+' bit，积压 2600000 bit。','积压目标 2000000，两个差额各摊 20 帧，下限 10000。','预算 '+max(10000,80000-d-30000)+' bit');
    }
    case '7/4':{
      const c=165000+v*55000,b=[42000,90000,13000],q=b.map(x=>{
        const a=12+6*log2(c/x),y=clip(round(a),10,51);
        put('预算 '+x,'12+6log₂('+c+'/'+x+')≈'+fmt(a)+' → '+y,'取整后限幅');return y;
      });
      Object.assign(data,{c,b,q});
      return show('预算映射','系数 '+c+'，三档预算 '+b+' bit。','QP 限制到 10～51。','QP '+q);
    }
    case '7/5':case '7/6':{
      const a=[[112,120+v*8],[69,179]],ref=key==='7/5'?128:120+(184-120)/8;
      if(key==='7/6')put('更新参考','120+(184−120)/8='+ref,'帧内冻结');
      const q=a.map(([x,y],i)=>{
        const s=(x+y)*128,b=(x*x+y*y)*128,d=b/256-(s/256)**2,z=round(25+2*log2(d/ref));
        put('块 '+i+' 统计','Σx='+s+'，Σx²='+b,'同一批 16 点并行更新两个累加器');
        put('方差',b+'/256−('+s+'/256)²='+d,'除法与平方');
        put('偏移','25+2log₂('+d+'/'+ref+') 取整为 '+z,'写局部 QP');return z;
      });
      Object.assign(data,{a,ref,q});
      return show(key==='7/5'?'一次遍历统计':'帧内共用基准','两块像素对 '+a.join(' 与 ')+'，每值各 128 点。'+(key==='7/6'?'历史 120，上帧 184。':'参考方差 128。'),'基准 QP25，增益 2。','局部 QP '+q);
    }
    case '7/8':{
      const a=[7,15,-9,-25],q=v?16:8,l=a.map(x=>Math.trunc(x/q)),r=l.map(bits);
      put('量化','系数÷'+q+' 向零截断得 '+l,'四路量化',l);
      put('编码','码长 '+r+'，合计 '+sum(r)+' bit','变长码拼接',r);
      put('排空','向上对齐到 '+ceil(sum(r)/8)*8+' bit','等两拍清空字节缓存');
      Object.assign(data,{a,q,l,r});
      return show('量化到字节','系数 '+a+'，步长 '+q+'。','有符号指数哥伦布，0,+1,−1,… 映射 0,1,2,…，码长 1+2⌊log₂(映射值+1)⌋。','发送 '+ceil(sum(r)/8)+' B，净荷 '+sum(r)+' bit');
    }
    case '7/9':{
      const a=200000+v*100000,b=50000,q=(a*22+b*10)/(a+b),s=round(100*2**((q-12)/6))/100,k=round((7*170620+s*(a+b))/8);
      put('加权','('+a+'×22+50000×10)/'+(a+b)+'≈'+fmt(q),'按实际长度加权');
      put('反推','2^((QP−12)/6) 保留两位为 '+s,'标度寄存器');
      put('更新','(7×170620+'+s+'×'+(a+b)+')/8 取整为 '+k,'锁存下帧系数');
      Object.assign(data,{a,b,q,s,k});
      return show('按实发更新模型','两段 QP22、10，各 '+a+'、50000 bit。','旧系数 170620，新观测占 1/8。','新系数 '+k);
    }
    case '7/10':{
      const b=200000+v*64000,w=[12,5,3,3],a=w.map(x=>floor(b*x/sum(w)));
      put('归一','12+5+3+3='+sum(w),'权重相加');
      put('分帧','各帧取 ⌊'+b+'×权重/23⌋','四路独立截断',a);
      put('结余',b+'−'+sum(a)+'='+(b-sum(a)),'结余暂存不重复分配');
      Object.assign(data,{a,b,w});
      return show('四帧 GOP','总量 '+b+' bit，权重 '+w+'。','先乘再除，向下取整。','预算 '+a+' bit');
    }
    case '7/11':{
      const r=[7,16,-23,48+v*89],t=h(r),d=sum(t.map(abs))/2,f=(100+d)/2,s=f**0.4/2;
      put('蝶形','H(r)='+t+'，绝对值和÷2='+d,'四路和差',t);
      put('平滑','(200/2+'+d+')/(2/2+1)='+f,'分子分母同步更新');
      put('幂映射',f+'^0.4/2≈'+fmt(s),'对数转 QP');
      Object.assign(data,{r,t,d,f,s});
      return show('复杂度突变','2×2 残差 '+r+'，历史分子 200、权重 2。','旧统计减半，QP 为 12+6log₂标度，取最近整数。','平滑值 '+f+'，QP '+round(12+6*log2(s)));
    }
    case '7/12':{
      const b=785+v*16,s=b<800?0:800;
      put('比较','差额 '+(b-800)+' bit','余额比较器');
      put('决策','本帧花费 '+s+' bit',s?'允许编码':'禁止发射');
      put('结算',b+'−'+s+'+500='+(b-s+500),'同拍补充信道预算');
      Object.assign(data,{b,s});
      return show('跳帧判定','余额 '+b+' bit，最低开销 800 bit。','够用则发 800 bit，每轮补充 500 bit。',(s?'编码':'跳过')+'，余 '+(b-s+500)+' bit');
    }
  }
  const eo=([l,c,r])=>[1,2,0,3,4][2+Math.sign(c-l)+Math.sign(c-r)];
  function offset(errors,choices,fee){
    const scores=choices.map(a=>sum(errors.map(e=>(e-a)**2-e**2))+fee(a));
    const i=win(scores);
    return {value:choices[i],j:scores[i],scores};
  }
  switch(key){
    case '22/0':case '22/4':{
      const x=[137,139,140,141,142,143],y=v?[139,141,141,144,144,144]:[142,143,144,146,145,147],errors=diff(y,x);
      const choices=key==='22/4'?[0,1,2,3,4]:[0,1,2,3,4,5,6,7],a=offset(errors,choices,k=>10*abs(k));
      put('带号','各点右移三位为 '+x.map(z=>z>>3),'合并同桶计数',x);
      put('统计','原图减重建得 '+errors+'，S='+sum(errors),'累加误差与计数',errors);
      choices.forEach((k,i)=>put('偏移 '+k,'6×'+k+'²−2×'+sum(errors)+'×'+k+'+10×'+k+'='+a.scores[i],'保留最小值，平局取小幅度'));
      put('应用','每点加 '+a.value,'写入补偿域',x.map(z=>z+a.value));
      Object.assign(data,{x,y,errors,choices,a});
      return show(key==='22/0'?'从原图到带补偿':'逐个评估带偏移','重建 '+x+'，原图 '+y+'。','只试正向与关闭。平方误差变化加 10×幅度，越小越好。','偏移 '+a.value+'，净代价 '+a.j);
    }
    case '22/1':{
      const p=138+v*5,c=141,r=145,a=eo([p,c,r]);
      put('先备份','上块边界 '+p+'，补偿后 '+(p+4),'行缓存仅留原边');
      put('读许可','先等 2 拍，再取 '+p+'、141、145','邻域对齐');
      put('分类','sgn(141−'+p+')+sgn(141−145)='+(Math.sign(c-p)-1),'查 EO 类别');
      Object.assign(data,{p,c,r,a});
      return show('旧边供下块读取','上边 '+p+'，上块加 4，中心 141，下邻 145。','比较补偿前域，符号和 −2、−1、0、1、2 对应 1、2、0、3、4。','类别 '+a);
    }
    case '22/2':{
      const a=[219,227,248+v*6],w=[2,-3,4,5],b=a.map(x=>{
        const i=(x>>3)-28,d=i<0?0:w[i],y=clip(x+d,0,255);
        put('输入 '+x,'带号 '+(x>>3)+'，偏移 '+d+'，扩位值 '+(x+d)+'，裁成 '+y,i<0?'旁路':'带表寻址再限幅');return y;
      });
      Object.assign(data,{a,w,b});
      return show('带窗与饱和','像素 '+a+'，起带 28，偏移 '+w+'。','带号为像素右移 3，只有 28～31 生效。','输出 '+b);
    }
    case '22/3':{
      const a=[97,100+v*6],b=[101,103],e=diff(b,a),ix=a.map(x=>x>>3);
      put('取桶','右移三位得 '+ix,'两路并行',ix);
      put('取增量','原图减重建得 '+e,'两个减法器',e);
      const merged=ix[0]===ix[1];
      put('写入',merged?'同桶增加 2 点，误差加 '+sum(e):'各桶加一点，误差分别加 '+e,merged?'归并为一笔写':'不同桶分开写');
      Object.assign(data,{a,b,e,ix});
      return show('同桶写冲突','重建 '+a+'，原图 '+b+'。','一个桶每拍只接受一次更新。',merged?'桶 12 计数 2，S='+sum(e):'桶 '+ix+' 各 1 点');
    }
    case '22/5':{
      const x=list(6,i=>129+i*8),y=v?[131,141,144,155,171,178]:[137,144,151,155,163,171];
      const j=x.map((a,i)=>{
        const e=y[i]-a,b=offset([e],[0,1,2,3,4,5,6,7],abs);
        put('带 '+(a>>3),'原图差 '+e+'，偏移 '+b.value+' 给出最小代价 '+b.j,'枚举 0 至 7',b.scores);
        return b.j;
      });
      const w=[sum(j.slice(0,4))+5];
      put('首窗','前四带和加位置 5 得 '+w[0],'锁存初值');
      for(let i=1;i<=2;i++){
        w.push(w[i-1]-j[i-1]+j[i+3]);
        put('起带 '+(16+i),'移出 '+j[i-1]+'，移入 '+j[i+3]+'，得 '+w[i],'滑动累加');
      }
      Object.assign(data,{x,y,j,w});
      return show('四带滑窗','重建 '+x+'，原图 '+y+'。','每带一点，试正偏移 a 及关闭。代价 a²−2ea+a，窗另加 5。','起带 '+(16+win(w))+'，J='+min(...w));
    }
    case '22/6':case '22/7':{
      const rows=key==='22/6'?[[92,100,94,94,99,96,89+v*12]]:list(6,i=>list(6,j=>90+(i*7+j*j*(v+1))%15));
      const hist=[0,0,0,0,0];
      rows.forEach((row,y)=>{
        const c=list(row.length-2,i=>eo(row.slice(i,i+3)));
        c.forEach(k=>hist[k]++);
        if(rows.length===1)data.classes=c;
        if(rows.length===1)c.forEach((k,i)=>put('中心 '+row[i+1],'邻域 '+row.slice(i,i+3)+' → 类 '+k,'三点滑窗'));
        else put('行 '+y,'窗口 '+row+' → 类 '+c,'四个中心并行归并',c);
      });
      put('合计',hist.join('+')+'='+sum(hist),'写分类直方图',hist);
      Object.assign(data,{rows,hist});
      return show(key==='22/6'?'三点边缘分类':'六行水平统计',rows.length===1?'重建行 '+rows[0]:'6×6 重建，行列从 0 起，点值 90+(7行+'+(v+1)+'列²) mod 15。','去首尾。中心减左右的符号相加，−2、−1、0、1、2 映为 1、2、0、3、4。','类别 0 至 4 计数 '+hist);
    }
    case '22/8':case '22/9':{
      const x=[128,103,102,122,124,105,115,119,98,120],y=v?[109,111,123,124,107,115,119,105]:[101,103,124,127,104,116,122,97];
      const c=y.map((_,i)=>eo(x.slice(i,i+3))),e=diff(y,x.slice(1,-1)),off=[0];
      put('归类','八个中心类别 '+c,'两端只做邻居',c);
      put('误差','原图减重建 '+e,'分桶累加',e);
      const fee=k=>k?2*(abs(k)+1):0;
      for(let i=1;i<5;i++){
        const g=e.filter((_,j)=>c[j]===i),a=offset(g,[0,1,2,3,4,5,6,7].map(z=>i>2?-z:z),fee);
        off.push(a.value);
        put('EO 类 '+i,'n='+g.length+'，S='+sum(g)+'，优选偏移 '+a.value+'，净变化 '+a.j,'按幅度 0 至 7 试算',a.scores);
      }
      const ed=squares(e.map((d,i)=>d-off[c[i]])),ej=ed+sum(off.map(fee))+4;
      put('EO 合计','SSE '+ed+' 加偏移费 '+sum(off.map(fee))+' 和方向费 4 得 '+ej,'水平结果锁存',off);
      Object.assign(data,{x,y,c,e,off,ed,ej});
      if(key==='22/8')return show('按类决定偏移','重建 '+x+'，内部八点原图 '+y+'。','中心减两邻的符号和 −2…2 映为类 1、2、0、3、4。类 1/2 加，3/4 减。ΔJ=na²−2Sa+2(|a|+1)，零偏移免单类费，方向另付 4。','EO 代价 '+ej);
      const bands=y.map((_,i)=>x[i+1]>>3),b=[12,13,14,15].map(n=>offset(e.filter((_,j)=>bands[j]===n),list(15,i=>i-7),fee).value);
      const bj=squares(e.map((d,i)=>d-b[bands[i]-12]))+sum(b.map(fee))+10;
      put('BO 合计','带 12～15 选 '+b+'，含位置费 10 的 J='+bj,'各带枚举 −7 至 7',b);
      const js=[squares(e)+2,squares(e.map(z=>z-1))+2,squares(e.map(z=>z+1))+2,bj,ej];
      put('决选','关、左、上、BO、EO 的代价 '+js,'统一重建 SSE 口径后比较',js);
      Object.assign(data,{bands,b,bj,js});
      return show('五种补偿决选','重建 '+x+'，内部原图 '+y+'。左、上合并模型各点加 1、减 1。','教学 J=SSE+2R。关和合并各 1 bit，BO 位置 5、EO 方向 2。非零偏移 |a|+1 bit。EO 凹点加凸点减，平坦不变。',['关','左','上','BO','EO'][win(js)]+'，J='+min(...js));
    }
    default:throw Error('unknown front case '+key);
  }
}
if(typeof module!=='undefined')module.exports=calcFront;
