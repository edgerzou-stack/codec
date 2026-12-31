'use strict';
// Schedules consume the actual operands and intermediates captured by calcFront.
function replayFront(key,v,calc){
  const visual=(typeof module==='undefined'?algorithmDrawing:require('./algorithmDrawing.js'))();
  const {data:d,steps:s}=calc,last=s.length-1,ticks=[];
  const [chapter,id]=key.split('/').map(Number);
  const sum=a=>a.reduce((p,q)=>p+q,0),fmt=x=>+x.toFixed(3);
  const choose=a=>a.indexOf(Math.min(...a));
  const ports={
    2:['列地址/掩码/仲裁器/四路写回','索引/竖边 RAM/横边 RAM','梯度/加权差/限幅/PQ 写口','梯度/加权差/主限幅/次限幅/PQ 写口','边界快照/P 乘加/Q 乘加','色度窗口/限幅/带号'],
    3:['','精度选择/移位器','行缓存/行地址/SAD 阵列','邻居口/有效位/压紧表','时间戳/横向缩放/纵向缩放','运动核/写口/左邻读口/差分','', '候选地址/蝶形/最优值','Y 面/CbCr 面/写口/重建核','四区累加/上半寄存器/下半寄存器'],
    4:['左参考/上参考/绝对差比较','缺行检测/窗口/八路乘法/加法树','读地址/阵列 A/阵列 B','均值/行缓存/前递','到达位/拼接门'],
    6:['','','邻居口/固定表/扩展方向','斜率/截距/色度乘加','重建加法/四点平均/斜率/截距/色度乘加','首段量化/重建边/预测差/和差蝶形','列地址/近行/远行/返回','水平差/垂直差/排序','首段量化/重建边/预测差/和差蝶形','残差/量化/重建','', '裁剪尺寸/双路发射'],
    7:['发送 FIFO/信道/接收 FIFO','余额/反馈/预测消耗','目标/前八块/后八块/水位','目标/超支/积压','预算口/对数单元/QP','双累加/方差/QP','基准/双累加/方差/QP','','量化/码字/打包','加权/标度/低通','权重/四路除法/余额','蝶形/平滑/幂映射','比较/发射/余额'],
    22:['带号/误差/偏移代价/补偿','旧边备份/邻域/分类','带地址/裁剪','索引/差分/桶写口','带号/误差/偏移代价/补偿','带内最优/窗累加','移位窗/分类直方图','行缓存/四路分类/直方图','分类/差分/类内比较/EO 汇总','分类/差分/类内比较/EO 汇总/BO 汇总/五选一']
  };
  const lanes=d.scores?['参考/标签','变换','量化','重建','SSE','码长','合并/决选']:ports[chapter][id].split('/');
  const ev=(lane,x,detail,state='work')=>[lane,String(x),detail,state];
  const tick=(step,...events)=>ticks.push({step,events});
  const idle=(n,why)=>ev(n,'空',why,'bubble');
  const hold=(n,x,why)=>ev(n,x,why,'hold');
  const end=(n,x,detail)=>ev(n,x,detail,'out');
  let note='教学流水，按图示数据依赖推进。并行运算在同一拍内完成，寄存器在拍末提交。';
  for(let i=0;i<s.length;i++){
    const [name,expr,action,values]=s[i];
    const current=(n,x,detail)=>ev(n,x??name,detail||action+'。'+expr,i===last?'out':'work');
    if(d.scores){
      const g=d.scores.find(r=>i>=r.start&&i<r.start+7);
      if(!g){tick(i,current(/暂存|分流|派生/.test(name)?0:6,name));continue}
      const j=i-g.start;
      const a=current(j,[g.tag,'H',g.l.join(','),'像素',g.d,g.rate,g.j][j]);
      if(j===3)tick(i,a,ev(5,'长度表','量化等级并行查各自码长，候选 '+g.tag));
      else if(j===4)tick(i,a,ev(5,'求和','码字长度 '+g.cb+' 归约至同一候选'));
      else if(j===5)tick(i,a,hold(4,g.d,'已得失真，保持至码率到达'));
      else tick(i,a);
      continue;
    }
    switch(key){
      case '2/0':
        if(i===2)for(let j=0;j<2;j++)tick(i,hold(2,2-j,'左条带占写口'),idle(3,'屏蔽中心写使能'));
        else tick(i,current(Math.min(i,3),i<2?[64*d.k,d.n][i]:values.join('')));
        break;
      case '3/1':tick(i,ev(0,2*i,'屏蔽低位数量'),current(1,d.res[i]));break;
      case '3/2':
        if(i<2)tick(i,hold(0,3-i,'首次行缓存缺失'),current(i+1,i?d.y:d.x));
        else{
          tick(i,hold(0,1,'末拍等待'),idle(2,'参考行尚未齐备'));
          for(let y=0;y<d.y;y++)tick(i,ev(1,y,'取第 '+y+' 行'),ev(2,(y+1)*d.x,'并行 '+d.x+' 个中心，已比较 '+(y+1)*d.x,y===d.y-1?'out':'work'));
        }
        break;
      case '3/3':
        tick(i,ev(0,d.mv[i],'邻居 '+i),ev(1,d.valid[i],action),d.valid[i]?current(2,values.length):idle(2,'指针不增'));
        break;
      case '3/5':
        if(!i)for(let j=0;j<3;j++)tick(i,ev(0,j+1,'块 8 计算中'));
        if(i===1)tick(i,ev(1,d.a,'写表首拍'),...(d.t===3?[hold(2,'等2','同址请求不可读')]:[]));
        if(i===2){
          if(d.t===3)tick(i,ev(1,d.a,'写表末拍'),hold(2,'等1','尚未释放'));
          else {tick(1,ev(1,d.a,'写表末拍'));tick(1,idle(2,'请求要到 T6 才发出'));}
          tick(i,ev(2,d.a,'读取已提交运动值'));
        }
        if(i===3)tick(i,current(3,9-d.a));
        break;
      case '3/7':tick(i,ev(0,i,name),ev(1,d.cost[i],expr),current(2,choose(d.cost.slice(0,i+1)),'最优索引，同分取最早'));break;
      case '3/8':
        if(i<2)tick(i,current(i,i?'CbCr':'Y'),ev(2,32*(i+1),'累计写入字节'));
        if(i===2){
          for(let j=2;j<d.k;j++)tick(i,ev(2,32*(j+1),'已写 '+(j+1)+' / '+d.k+' 组'));
          tick(i,hold(3,'授权','写完后等待一拍'));
        }
        if(i===3)for(let j=1;j<=4;j++)tick(i,ev(3,j+'/4','重建核心占用',j===4?'out':'work'));
        break;
      case '4/1':
        if(i)tick(i,current(i,name));
        else for(let j=6;j;j--)tick(i,hold(0,j,'等待补行'),idle(2,'乘法器无效'));
        break;
      case '4/2':
        if(i===0)tick(0,ev(0,0,expr),ev(1,'1/'+d.a,'阵列 A 接收首组'),hold(2,'等','共用乘加器'));
        else for(let j=i===1?1:0;j<d.a;j++)tick(i,ev(0,j*8,'块内起始点'),ev(i,(j+1)+'/'+d.a,'阵列 '+(i===1?'A':'B')+' 处理第 '+(j+1)+' 组',i===2&&j===d.a-1?'out':'work'),...(i===1?[hold(2,'等','共用乘加器')]:[]));
        break;
      case '4/3':tick(i,current(i%2?2:0,i%2?d.out[i>>1]:'均值'),ev(1,2*(i>>1),i%2?'读回中间值':'写入行缓存'));break;
      case '4/4':tick(i,ev(0,values.slice().reverse().join(''),expr),i===last?end(1,'开门',action):hold(1,4-sum(values),'还缺通道数'));break;
      case '6/5':case '6/8':
        tick(i,current(i,[d.l,d.p,d.r.join(','),d.t.join(',')][i]));
        if(i===1)tick(i,hold(1,d.p,'旁路忙，保留重建参考'),idle(2,'暂停读参考'));
        break;
      case '6/6':
        if(i<2)tick(i,current(i,i?d.a[0]:12));
        else {tick(i,ev(2,d.a[1],action),ev(3,d.a[0],'近行到达'));tick(i,end(3,d.a[1],'远行到达'))}
        break;
      case '6/11':tick(i,ev(0,d.n[i],expr),current(1,d.n[i]*2));break;
      case '7/2':
        if(i===1||i===2)values.forEach((x,j)=>tick(i,ev(i,x+'B','第 '+((i-1)*8+j+1)+' 块，累计 '+sum(d.bytes.slice(0,(i-1)*8+j+1))*8+' bit')));
        else tick(i,current(i));break;
      case '7/4':tick(i,ev(0,d.b[i],'输入预算'),ev(1,d.c,'对数映射'),current(2,d.q[i]));break;
      case '7/5':case '7/6':{
        const a=key==='7/6'?1:0,j=i-a;
        if(j<0)tick(i,current(0,d.ref));
        else if(j%3===0){
          const [x,y]=d.a[j/3];
          for(let k=1;k<=16;k++)tick(i,ev(a,k+'/16','累计 Σx='+8*k*(x+y)+'，Σx²='+8*k*(x*x+y*y)),hold(a+1,'等','等待 256 个像素'));
        }else tick(i,current(a+j%3));
        break;
      }
      case '7/8':
        if(i<2)tick(i,current(i));
        else {tick(i,hold(2,'对齐','补到整字节'));tick(i,end(2,Math.ceil(sum(d.r)/8)+'B','字节缓存排空'))}
        break;
      case '22/0':case '22/4':tick(i,current(i<2?i:i===last?3:2,i>=2&&i<last?d.a.scores[i-2]:name));break;
      case '22/1':
        if(i===1)for(let j=2;j;j--)tick(i,hold(1,j,'邻域尚未对齐'),idle(2,'等待旧边'));
        tick(i,current(i,[d.p,d.c,d.a][i]));break;
      case '22/2':tick(i,ev(0,d.a[i]>>3,'带号'),current(1,d.b[i]));break;
      case '22/5':tick(i,current(i<6?0:1,i<6?d.j[i]:d.w[i-6]));break;
      case '22/6':tick(i,current(i===last?1:0));break;
      case '22/7':if(i===last)tick(i,current(2));else tick(i,ev(0,i,'取行 '+i),current(1,values.join('')));break;
      case '22/8':case '22/9':tick(i,current(i<2?i:i<6?2:i-3));break;
      default:tick(i,current(i,values?.length<=3?values.join(','):name));
    }
  }
  const ink='#164654',teal='#087864',rust='#ac4a0a',cold='#e7f0f3',hot='#ffe2a8',ok='#bce9d9';
  const text=(x,y,s,c=ink,size=16)=>'<text text-anchor="middle" x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+c+'">'+esc(String(s))+'</text>';
  const box=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="3" fill="'+c+'"/>';
  const line=(x,y,X,Y,c=teal,w=2)=>'<path d="M'+x+' '+y+' L'+X+' '+Y+'" stroke="'+c+'" stroke-width="'+w+'"/>';
  const dot=(x,y,c=rust)=>'<circle cx="'+x+'" cy="'+y+'" r="6" fill="'+c+'"/>';
  const series=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const cells=(x,y,w,a,n,focus=-1,h=34)=>a.map((z,j)=>{
    const l=x+j%n*w,b=y+Math.floor(j/n)*h;
    return box(l,b,w-3,h-3,typeof focus==='function'?focus(j):j===focus?hot:cold)+text(l+(w-3)/2,b+h/2+4,z);
  }).join('');
  const axis=(a,y,focus=-1)=>cells(24,y,552/a.length,a,a.length,focus);
  const bars=(a,focus=-1,labels=null)=>{
    const width=552/a.length,max=Math.max(...a.map(Math.abs),1),neg=a.some(x=>x<0),zero=neg?106:160;
    return line(22,zero,578,zero,ink)+a.map((x,j)=>{
      const h=(neg?49:98)*Math.abs(x)/max,b=24+width*j,mid=b+width/2;
      return box(b+6,x>=0?zero-h:zero,width-12,Math.max(h,1),j===focus?hot:x<0?'#fac7ac':ok)+
        text(mid,x>=0?zero-h-6:zero+h+16,fmt(x),j===focus?rust:ink,14)+text(mid,195,labels?.[j]??j,teal,14);
    }).join('');
  };
  const num=(x,y,z)=>text(x,y,fmt(z),rust,22);
  function draw(t,i){
    const [name,expr,action,values]=s[i];
    switch(key){
      case '2/0':{
        const count=Math.max(0,i-2);
        return text(300,20,'从列 '+d.k*64+' 开始　·　每个格子表示一点')+
          series(64,j=>box(40+j%16*33,34+Math.floor(j/16)*24,29,20,j>=d.n?cold:j>=count*4?hot:ok))+
          text(300,155,i<2?'末块有效 '+d.n+' 列':i===2?'左侧优先，还需 '+(4-t)+' 拍':'已写 '+Math.min(d.n,count*4)+' / '+d.n)+
          cells(176,166,62,values||['—','—','—','—'],4,k=>values?.[k]?ok:cold);
      }
      case '2/1':return [0,256].map((base,k)=>text(150+k*300,22,(k?'横':'竖')+'边　'+(base+d.i))+
        series(256,j=>box(62+300*k+j%16*11,32+Math.floor(j/16)*11,10,10,j===d.i?(i>k?teal:rust):cold))+
        text(258+300*k,45+11*d.y,i>k?(k?2:d.bs):'待写')).join('');
      case '2/2':case '2/3':case '2/4':case '2/5':{
        const p=Array.isArray(d.p)?d.p:[d.p,d.p,d.p],q=Array.isArray(d.q)?d.q:[d.q,d.q,d.q];
        const result=id===4?[...d.a.slice().reverse(),...d.b]:id===5?d.out:d.result;
        const n=result.length;
        return axis(['p₂','p₁','p₀','q₀','q₁','q₂'],10)+axis([...p.slice().reverse(),...q],49,j=>[2,3].includes(j)?hot:cold)+
          line(299,4,299,87,rust,3)+text(300,112,id===4?'两侧共用同一份旧窗口':id===5?'改量 '+d.a:i===0?'梯度 '+d.d:'加权差 '+d.u+(i>=2?'　限幅 '+d.delta:''))+
          cells(300-46*n,128,92,result.map((x,k)=>i===last||id===4&&i===1&&k<3||id===5&&i>0?x:'·'),n,()=>i===last?ok:cold)+
          text(300,194,id===5&&i===2?'SAO 带号 '+d.out.map(x=>x>>3):action,teal);
      }
      case '3/1':return series(4,k=>{
        const x=90+(d.res[k]-32)*80;
        return text(42,33+k*46,'>>'+2*k)+line(90,28+k*46,495,28+k*46)+
          (k<=i?dot(x,28+k*46,k===i?rust:teal)+text(547,33+k*46,d.res[k]):'');
      });
      case '3/2':{
        const ready=Math.max(0,t-2),w=510/d.x,h=140/d.y;
        return text(300,21,d.x+' 列 × '+d.y+' 行　·　步距 '+d.s)+
          series(d.x*d.y,j=>box(46+(j%d.x)*w,34+Math.floor(j/d.x)*h,w-2,h-1,j<ready*d.x?j<(ready-1)*d.x?ok:hot:cold))+
          text(300,201,ready?'比较数 '+ready*d.x:'缺行，再等 '+(3-t)+' 拍',rust);
      }
      case '3/3':return axis(d.mv,18,i)+axis(d.valid,64,j=>d.valid[j]?ok:cold)+
        d.valid.map((x,j)=>x&&j<=i?line(79+110*j,99,79+110*sum(d.valid.slice(0,j)),152):'').join('')+
        axis(values.concat(Array(5-values.length).fill('·')),154,()=>ok);
      case '3/4':return text(300,24,'同位时差 4，当前时差 '+d.d)+line(75,180,535,180,ink)+line(75,180,75,30,ink)+
        line(75,180,411,68,'#96acbc',6)+text(465,68,'(12,−8)')+
        (i?line(75,180,75+d.a[0]*28,i===2?180+d.a[1]*14:180,rust,3):'')+text(310,205,i?values?'位移 '+values:'横移 '+d.a[0]:'等待缩放');
      case '3/5':return text(300,24,'块 8 的表项　·　写完后才能查')+
        axis(Array.from({length:d.start+2},(_,j)=>'T'+j),43,t)+
        axis(Array.from({length:d.start+2},(_,j)=>j>t?'·':j<3?'算':j<5?'写':j===d.start?'读':j>d.start?'差':'空'),86,j=>j===t?hot:j<t?ok:cold)+
        text(300,163,t<5?'未提交':t===5&&d.t>5?'已写 '+d.a+'，等请求':i===last?calc.result:'读出 '+d.a,rust,21);
      case '3/7':{
        const valid=d.cost.slice(0,i+1);
        return cells(30,30,94,d.cost.map((x,k)=>k<=i?x:'·'),3,k=>k===choose(valid)?ok:k===i?hot:cold,51)+
          text(453,30,'当前 H 系数')+cells(376,48,80,values,2)+text(453,161,'已查 '+(i+1)+' / 9')+text(453,190,'最优 '+Math.min(...valid),teal);
      }
      case '3/8':{
        const b=Math.min(t+1,d.k)*32;
        return text(300,24,d.n+'×'+d.n+'　4∶2∶0　32 B/拍')+series(3,j=>{
          const base=[0,4,5][j]*d.b/6,width=[4,1,1][j]*d.b/6;
          return box(30+540*base/d.b,53,540*width/d.b-2,62,cold)+box(30+540*base/d.b,53,Math.max(0,540*Math.min(width,b-base)/d.b-2),62,ok)+text(30+540*(base+width/2)/d.b,90,['Y','Cb','Cr'][j]);
        })+text(300,150,b+' / '+d.b+' B')+text(300,188,t<d.k?'写入缓存':t===d.k?'等待授权':'重建第 '+(t-d.k)+' 拍',rust);
      }
      case '3/9':return cells(52,37,96,d.a,2,j=>!i||j>>1===i-1?hot:cold,64)+
        series(3,k=>text(402,55+50*k,['整块','上半','下半'][k]+'　'+(i>=k?d.out[k]:'待算'),k===i?rust:ink));
      case '4/0':return cells(200,14,106,[d.t],1,i===1?0:-1)+cells(94,70,106,[d.l,d.a],2,i===0?0:-1)+
        text(300,143,'水平差 '+(d.a-d.l)+(i?'　垂直差 '+(d.a-d.t):''))+text(300,188,i===2?'选 '+calc.result:'当前取 '+(i?'上':'左')+'邻',teal,20);
      case '4/1':return axis(i?d.a:Array(8).fill('·'),10)+axis(d.w,51)+series(8,j=>line(57+69*j,86,57+69*j,106))+
        axis(i>=2?d.m:Array(8).fill('·'),108,()=>i>=2?ok:cold)+
        text(300,185,i===0?'行缓存等待 '+(6-t)+' 拍':i===3?'加法树 '+sum(d.m)+' → '+calc.result:action);
      case '4/2':return series(2,j=>text(150+300*j,23,'阵列 '+(j?'B':'A'))+
        series(d.a,k=>box(42+300*j+k%(d.n/8)*216/(d.n/8),34+Math.floor(k/(d.n/8))*163/d.n,216/(d.n/8)-3,163/d.n-2,t===k+d.a*j?hot:t>k+d.a*j?ok:cold)));
      case '4/3':return series(2,j=>cells(41,40+j*90,70,d.rows[j],2,i>>1===j?0:-1)+line(183,57+j*90,245,57+j*90)+
        cells(245,40+j*90,106,[i>=2*j?Math.round(sum(d.rows[j])/2):'·'],1)+line(352,57+j*90,421,57+j*90)+
        cells(421,40+j*90,105,[i>2*j?d.out[j]:'·'],1,()=>i>2*j?ok:cold))+text(300,22,'行缓存')+text(472,22,'前递输出');
      case '4/4':return series(4,k=>text(48,38+46*k,'槽 '+k)+line(95,33+46*k,411,33+46*k,cold,8)+
        line(95,33+46*k,95+316*Math.min(1,t/d.t[k]),33+46*k,values[k]?teal:rust,6)+text(448,38+46*k,'T'+d.t[k]))+
        box(488,16,85,177,i===last?ok:hot)+text(530,101,i===last?'交付':'等待')+text(530,129,values.slice().reverse().join(''));
      case '6/2':return text(300,30,'左 '+d.left+'　上 '+d.top)+line(210,46,73,98)+line(388,46,161,98)+
        axis(d.a.map((x,k)=>k<values.length?x:'·'),99,k=>k<values.length?ok:cold)+text(300,176,action);
      case '6/3':case '6/4':{
        const x=a=>72+(a-70)*7,y=a=>188-(a-80)*4;
        return line(72,188,550,188,ink)+line(72,188,72,15,ink)+dot(x(78),y(88))+dot(x(130),y(114))+
          text(131,137,'78,88')+text(493,38,'130,114')+
          (i>=last-1?line(x(78),y(88),x(130),y(114)):'')+
          (i===last?dot(x(d.y),y(d.c),teal)+text(x(d.y),y(d.c)-16,d.y+' → '+d.c):text(288,34,values?.join(' ')??action))+
          text(301,207,'亮度 Y → 色度 C',teal);
      }
      case '6/5':case '6/8':return text(300,29,'第一段末点　　第二段参考')+cells(88,48,140,d.y,3,i? -1:0)+
        line(155,83,155,128)+line(155,128,448,128)+line(297,128,297,83)+line(448,128,448,83)+
        text(301,115,i?'重建边 '+d.p:'量化等级 '+d.l,teal)+
        text(301,177,t===2?'旁路占用，冻结一拍':i===2?'后段残差 '+d.r:i===3?'和差 '+d.t:'初始参考 96',rust,19);
      case '6/6':return series(4,j=>text(45,39+j*45,'行 '+(d.y-3+j))+box(90,14+j*45,470,34,cold)+
        box(136,14+j*45,15,34, j===3?hot:j===2&&t>=1||j===0&&t>=2?ok:cold)+
        text(320,37+j*45,j===3?'当前参考列偏移 12 B':j===2&&t>=1?d.a[0]+(t>=2?' 返回':' 请求'):j===0&&t>=2?d.a[1]+(t>=3?' 返回':' 请求'):''));
      case '6/7':return cells(23,60,76,d.a,2)+text(98,43,'原值')+series(2,k=>text(295+189*k,43,k?'垂直':'水平')+
        cells(218+k*189,60,76,d.p[k],2,()=>k===i?hot:cold)+text(295+189*k,170,i>=k?'SAD '+d.sad[k]:'待比较',teal));
      case '6/9':return series(5,k=>box(42+k*105,80,103,41,k===d.l&&i?ok:cold)+text(93+k*105,106,100+4*k))+
        dot(93+(d.y-100)*105/4,61)+text(93+(d.y-100)*105/4,39,'原值 '+d.y)+text(300,169,i===0?'残差 '+(d.y-100):i===1?'等级 '+d.l:'恢复为 '+d.a+'，'+calc.result);
      case '6/11':return box(122,11,184,184,cold)+series(3,k=>{
        const y=11+[0,46,138][k],h=[46,92,46][k];
        return box(122,y,184*d.w/64,h-2,k===i?hot:k<i?ok:'#d1dcdd')+text(423,y+h/2+5,k<=i?d.n[k]+' 点 × 两方向':'待发');
      })+text(214,210,'保留 '+d.w+' / 64 列');
      case '7/0':case '7/1':case '7/2':case '7/12':{
        if(id===2&&(i===1||i===2))return bars(d.bytes.map((x,j)=>j<t?x:0),t-1);
        const water=id===0?[i?d.send:200+d.x,i===0?120:i===1?200:d.dec]:
          id===1?[50,d.h,...(i===2?[d.h+5-d.d]:[])]:
          id===2?[65,...(i===3?[d.h+5]:[])]:[d.b,...(i?[d.b-d.s]:[]),...(i===2?[d.b-d.s+500]:[])];
        const cap=id===0?320:id===12?1500:100;
        return series(water.length,k=>{
          const x=50+k*530/water.length,h=145*water[k]/cap;
          return box(x,21,130,145,cold)+box(x,166-h,130,h,ok)+num(x+65,108,water[k])+text(x+65,193,id===0?['发送','接收'][k]:(id===1?['初始','首轮','反馈后']:id===2?['初始','下轮']:['初始','扣减','补充后'])[k]);
        })+text(530,101,id===0?'kbit':id===12?'bit':'%',teal);
      }
      case '7/3':return bars([80000,...(i?[-d.d]:[]),...(i===2?[-30000,80000-d.d-30000]:[])],i,['目标','超支','积压','预算']);
      case '7/4':return bars(d.q.map((x,j)=>i>=j?x:0),i,d.b.map(x=>x+' bit'));
      case '7/5':case '7/6':{
        const k=i-(id===6?1:0),n=Math.floor(k/3);
        if(k<0)return text(300,99,'帧参考　120 + (184 − 120) / 8 = '+d.ref,teal,22);
        const [x,y]=d.a[n],m=k%3?16:(t-(id===6?1:0)-18*n)+1;
        return text(300,22,'块 '+n+'　每列 8 个 '+x+' 与 8 个 '+y)+series(16,j=>box(29+j*34,33,31,84,j<m?ok:cold))+
          text(300,148,'Σx = '+8*m*(x+y)+'　　Σx² = '+8*m*(x*x+y*y))+
          text(300,187,k%3===2?'局部 QP '+d.q[n]:m===16?'方差 '+((x-y)**2/4):'已收 '+m*16+' / 256 点',teal);
      }
      case '7/8':return axis(d.a,16)+axis(d.l,61,()=>hot)+(i?axis(d.r.map(x=>x+' bit'),108,()=>ok):'')+
        (i===2?series(Math.ceil(sum(d.r)/8)*8,j=>box(25+j*22+5*Math.floor(j/8),165,18,29,j<sum(d.r)?teal:hot)):'');
      case '7/9':return bars([d.a,d.b,...(i?[d.s*(d.a+d.b)]:[]),...(i===2?[d.k]:[])],i?i+1:0,['QP22 实发','QP10 实发','观测','新系数']);
      case '7/10':return text(300,25,d.b+' bit')+series(4,k=>{
        const w=550*d.w[k]/sum(d.w),x=25+550*sum(d.w.slice(0,k))/sum(d.w);
        return box(x,45,w-3,94,k===0?ok:cold)+text(x+w/2,77,'权 '+d.w[k])+text(x+w/2,114,i?d.a[k]:'·');
      })+text(300,184,i===2?'余 '+(d.b-sum(d.a))+' bit':'分母 '+sum(d.w));
      case '7/11':return text(114,38,'残差')+cells(38,61,76,d.r,2)+text(229,98,'H →')+cells(281,61,76,d.t,2,()=>hot)+
        text(505,99,'SATD '+d.d)+text(300,180,i===0?'绝对值和 ÷ 2':i===1?'平滑 '+d.f:'标度 '+fmt(d.s));
      case '22/0':case '22/4':
        if(i<2||i===last)return axis(d.x,18)+axis(d.y,70)+text(300,138,i===0?'同属带 '+(d.x[0]>>3):i===1?'原图减重建':'补偿后')+(i?axis(values,155,()=>ok):'');
        return bars(d.a.scores.slice(0,i-1),choose(d.a.scores.slice(0,i-1)));
      case '22/1':return text(146,30,'上块　备份')+cells(71,54,150,[d.p,d.c,d.r],1,i===2?1:0,44)+
        text(405,69,'补偿域 '+(d.p+4)+' 不回灌')+text(405,124,i===2?calc.result:t>0&&t<3?'等待对齐':'分类域 '+d.p,rust);
      case '22/2':return axis(d.w.map((x,j)=>(28+j)+' 带 '+(x>0?'+':'')+x),24,(d.a[i]>>3)-28)+axis(d.a,83,i)+
        axis(d.b.map((x,j)=>j<=i?x:'·'),145,()=>ok);
      case '22/3':return axis(d.a,12)+axis(d.ix,55)+series(2,j=>line(162+j*276,90,162+276*(d.ix[j]-12),144))+
        axis([12,13].map(k=>'桶 '+k+'　'+(i===2?'S='+sum(d.e.filter((x,j)=>d.ix[j]===k)):'待写')),144);
      case '22/5':return i<6?bars(values,choose(values)):text(300,24,'滑窗起带 '+(16+i-6))+
        axis(d.j,48,k=>k>=i-6&&k<i-2?hot:cold)+axis(d.w.map((x,j)=>j<=i-6?x:'·'),140,i-6);
      case '22/6':case '22/7':{
        const count=[0,0,0,0,0];
        for(let j=0;j<=Math.min(i,last-1);j++){
          const bins=id===6?[d.classes[j]]:s[j][3];bins.forEach(k=>count[k]++);
        }
        return axis(d.rows[id===6?0:Math.min(last-1,i)],22,k=>i<last&&(id===6?k>=i&&k<i+3:k>=1&&k<=4)?hot:cold)+
          text(300,91,'类别 0～4 拍末累计')+axis(count,115,()=>ok)+text(300,187,'已分类 '+sum(count)+' 点');
      }
      case '22/8':case '22/9':
        if(i<2)return axis(d.c,40)+text(300,111,i?'按类别累加原图差':'中心减左右邻，比较符号')+(i?axis(d.e,133):'');
        if(i<6)return bars(values,choose(values),values.map((_,k)=>i>3?-k:k));
        return i===6?bars(d.off,0,['平','谷','浅谷','浅峰','峰']):i===7?bars(d.b,0,[12,13,14,15]):bars(d.js,choose(d.js),['关','左','上','BO','EO']);
      default:throw Error('Missing diagram '+key);
    }
  }
  // Keep the original and the selected candidate together even on narrow screens.
  function scoreView(i){
    const [name,,,values]=s[i];
    const matrix=(label,a,state='')=>'<div class="pixelSet '+state+'"><b>'+esc(label)+'</b><div>'+
      a.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div></div>';
    const group=body=>'<div class="pixelGroups">'+body+'</div>';
    const g=d.scores.find(x=>i>=x.start&&i<x.start+7);
    if(g){
      const j=i-g.start,accent=n=>n===j?'updating':'';
      const tile=(label,a,n)=>matrix(label,j<n?['·','·','·','·']:a,j<n?'pending':accent(n));
      const explain=visual.rd(g.a,g.p,g.r,g.t,g.l,g.rec,g.cb,j,16);
      return '<b>'+esc(g.tag)+' · 2×2</b>'+group(matrix('原块',g.a)+tile('预测',g.p,0)+tile('残差',g.r,0)+
        tile('蝶形系数',g.t,1)+tile('量化等级',g.l,2)+tile('重建',g.rec,3)+
        tile('误差平方',g.rec.map((x,k)=>(g.a[k]-x)**2),4)+tile('等级码长',g.cb,4))+
        '<div class="pixelCost"><b>D = '+(j>=4?g.d:'待重建')+'</b><b>R = '+(j>=5?g.rate+' bit':'待汇总')+
        '</b><b>J = '+(j>=6?g.d+' + 3×'+g.rate+' = '+g.j:'待合并')+'</b></div>'+explain;
    }
    if(i<d.scores[0].start)return group(matrix('原块',d.src)+d.preds.map((p,k)=>matrix(d.labels[k],p)).join(''));
    if(name==='派生色度')return group(matrix('原亮度',d.src)+matrix('色度',values,'updating'));
    const scores=d.scores.filter(x=>x.start+6<=i&&x.tag.startsWith('色度')===(name==='色度提交'));
    const winner=choose(scores.map(x=>x.j));
    return '<b>比较 J = D + 3R</b>'+scores.map((x,j)=>'<div class="costOption"><b>'+esc(x.tag)+'</b>　'+
      x.d+' + 3×'+x.rate+' = '+x.j+(winner===j?'　✓ 最小':'')+
      '<progress value="'+x.j+'" max="'+Math.max(1,...scores.map(y=>y.j))+'"></progress></div>').join('');
  }
  function paint(t){
    const {step,events}=ticks[t];
    return visual.frame(t,s[step][0],(d.scores?scoreView(step):'<section class="algWide"><svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="'+esc(calc.title)+'" viewBox="0 0 600 220" style="display:block;width:100%;max-width:740px;margin:auto;background:#fff;border-radius:10px">'+draw(t,step)+'</svg></section>')+
      '<div style="display:flex;gap:5px;flex-wrap:wrap;padding:6px 0">'+events.map(([index,value,,state])=>'<span style="padding:4px 8px;border-radius:4px;color:'+ink+';background:'+(state==='hold'?hot:state==='out'?ok:cold)+'">'+esc(lanes[index])+' · '+esc(value)+'</span>').join('')+'</div>');
  }
  return {lanes,ticks,paint,note,signals:frontSignals(key,calc,ticks),
    covered:lanes.map((_,i)=>i),
    signalNote:'按本例运算次序建模。组合输入和使能在采样沿前有效，Q 为沿后值，无写入则保持。灰色表示该数据尚无有效值。'};
}
if(typeof module!=='undefined')module.exports=replayFront;

// The replay schedule supplies the edge index. Data values come from the
// calculator, never the abbreviated strings drawn in the operation cards.
function frontSignals(key,{data:d,steps},ticks){
  const rows=new Map(),last=steps.length-1;
  const sum=a=>a.reduce((v,x)=>v+x,0);
  const minIndex=a=>a.indexOf(Math.min(...a));
  const approx=x=>+x.toFixed(4);
  function write(name,type,phase,t,x){
    if(!rows.has(name))rows.set(name,{name,type,phase,initial:type==='bit'?0:null,values:Array(ticks.length).fill(type==='bit'?0:null)});
    if(x==null||typeof x==='number'&&!Number.isFinite(x))throw Error('bad operand '+key+' '+name+' T'+t);
    rows.get(name).values[t]=Array.isArray(x)?x.join(','):x;
  }
  const hist=[0,0,0,0,0];
  ticks.forEach(({step:i},t)=>{
    const [label,,,values]=steps[i];
    const pin=(name,value)=>write(name,'bus','in',t,value);
    const bit=(name,on)=>write(name,'bit','in',t,+!!on);
    const q=(name,value)=>write(name+' Q','bus','q',t,value);
    const latch=(name,on,x)=>{bit(name+'写',on);if(on)q(name,x)};
    if(d.scores){
      const g=d.scores.find(r=>r.start<=i&&i<r.start+7);
      if(g){
        const j=i-g.start;
        bit('块锁存',j===0);
        if(j===0){pin('原块',g.a);pin('预测',g.p);q('标签',g.tag);q('残差',g.r)}
        if(j===1)q('蝶形',g.t);
        if(j===2)q('等级',g.l);
        if(j===3){q('重建',g.rec);q('码长表',g.cb)}
        bit('失真写',j===4);
        if(j===4){pin('误差平方',g.a.map((x,k)=>(x-g.rec[k])**2));q('D',g.d)}
        bit('等码率',j===5);
        if(j===5){pin('头比特',g.header);q('R',g.rate)}
        bit('代价写',j===6);
        if(j===6){pin('三倍码率',3*g.rate);q('J',g.j)}
      }else if(label==='粗选')q('粗选SAD',d.rough);
      else if(label==='暂存')q('暂存MV',1);
      else if(label==='语法分流')q('头长度',d.meta);
      else if(label==='派生色度'){bit(key==='6/0'?'派生使能':'独立搜索',true);q('色度块',values)}
      else if(label==='写回')q('差分',6-[1,4][minIndex(d.ids)]);
      else if(label==='实发')q('实发位',8*Math.ceil(d.scores[minIndex(d.ids)].rate/8));
      else if(label==='决选'||label==='色度提交'){
        pin('可比代价',values);
        bit('优胜写',true);
        const options=d.scores.filter(r=>r.tag.startsWith('色度')===(label==='色度提交'));
        q('胜者',options[minIndex(values)].tag);q('最小J',Math.min(...values));
      }
      return;
    }
    switch(key){
      case '2/0':
        if(!i)q('首列',64*d.k);
        if(i===1)q('有效宽',d.n);
        bit('左占口',i===2);bit('中心写',i>=3);
        if(i>=3){pin('列地址',64*d.k+4*(i-3));pin('四路掩码',values.join(''));q('累计点',Math.min(d.n,4*(i-2)))}
        break;
      case '2/1':
        if(!i)q('槽号',d.i);
        bit('竖写',i===1);bit('横写',i===2);
        if(i){pin('地址',d.i+256*(i-1));pin('边强度',i===1?d.bs:2);q('边强度',i===1?d.bs:2)}
        break;
      case '2/2':case '2/3':
        if(!i){pin('旧P',d.p);pin('旧Q',d.q);q('梯度',d.d)}
        if(i===1)q('改量',d.u);
        bit('主限幅',i===2&&(key==='2/3'||d.d<24)&&Math.abs(d.u)<30);
        if(i===2)q('主差',d.delta);
        if(key==='2/3')latch('次差',i===3,d.extra);
        latch('PQ',i===last,d.result);
        break;
      case '2/4':
        if(!i){q('旧P',d.p);q('旧Q',d.q)}
        latch('P侧',i===1,d.a);latch('Q侧',i===2,d.b);break;
      case '2/5':
        if(!i){pin('旧PQ',[d.p,d.q]);q('改量',d.u)}
        if(i===1)pin('限幅值',d.a);
        latch('双路',i===1,d.out);latch('带号',i===2,d.out.map(x=>x>>3));break;
      case '3/1':
        pin('原MV',d.x);bit('移位使能',i!==0);pin('清位数',2*i);pin('移位值',(d.x>>(2*i))<<(2*i));q('坐标',d.res[i]);break;
      case '3/2':
        pin('步距',d.s);bit('缺行',t<3);bit('阵列使能',t>=3);
        if(t>=3){pin('行号',t-3);pin('并行数',d.x);q('累计数',(t-2)*d.x)}
        break;
      case '3/3':
        pin('运动',d.mv[i]);bit('邻居有效',d.valid[i]);
        if(d.valid[i])pin('槽号',values.length-1);
        latch('压紧表',d.valid[i],values);q('指针',values.length);break;
      case '3/4':
        if(!i)q('时间差',d.d);
        if(i)pin('分量',i===1?12:-8);
        latch('横MV',i===1,d.a[0]);latch('纵MV',i===2,d.a[1]);break;
      case '3/5':{
        const req=t>=d.t&&t<=d.start,busy=t>=3&&t<5;
        bit('表写忙',busy);bit('读请求',req);bit('同址阻塞',req&&busy);
        if(busy)pin('写数据',d.a);
        latch('表项',t===4,d.a);latch('左邻',req&&!busy,d.a);latch('差分',i===3,9-d.a);
        break;
      }
      case '3/7':{
        const k=minIndex(d.cost.slice(0,i+1));
        pin('序号',i);pin('蝶形',values);pin('代价',d.cost[i]);
        latch('最优',k===i,k);if(k===i)q('最低J',d.cost[i]);break;
      }
      case '3/8':
        bit('缓存写',t<d.k);bit('待授权',t===d.k);bit('重建忙',t>d.k);
        if(t<d.k){pin('字节址',32*t);q('已写B',32*(t+1))}
        else if(t>d.k)q('重建拍',t-d.k);
        break;
      case '3/9':
        pin('分区',i);pin('加数',i?d.a.slice(2*(i-1),2*i):d.a);pin('除数',i?2:4);
        q('均值',d.out[i]);bit('半块写',i>0);break;
      case '4/0':
        pin('原点',d.a);
        if(i<2){pin('参考',i?d.t:d.l);q(i?'上差':'左差',d.a-(i?d.t:d.l))}
        latch('最小差',i===2,Math.min(Math.abs(d.a-d.l),Math.abs(d.a-d.t)));break;
      case '4/1':
        bit('缺行',i===0);latch('窗口',i===1,d.a);latch('乘积',i===2,d.m);
        if(i===2)pin('权重',d.w);
        if(i===3){pin('树和',sum(d.m));q('归一值',(sum(d.m)+32)>>6)}
        break;
      case '4/2':
        pin('点地址',8*(t%d.a));bit('A使能',t<d.a);bit('B等核',t<d.a);bit('B使能',t>=d.a);
        q(t<d.a?'A计数':'B计数',1+t%d.a);break;
      case '4/3':{
        const r=i>>1;pin('字节址',2*r);
        if(!(i%2))pin('两点',d.rows[r]);
        latch('行缓存',!(i%2),Math.round(sum(d.rows[r])/2));latch('前递',i%2,d.out[r]);break;
      }
      case '4/4':
        pin('到达脉冲',d.t.map(x=>+(x===t)).reverse().join(''));
        q('已到位',values.slice().reverse().join(''));
        bit('等待',!values.every(Boolean));bit('拼接使能',values.every(Boolean));break;
      case '6/2':
        if(!i)pin('左和上',[d.left,d.top]);
        bit('固定读',i===1);bit('扩展算',i===2);q('模式表',values);break;
      case '6/3':case '6/4':
        if(key==='6/4'){latch('重建',i===0,d.a);latch('均值',i===1,d.y)}
        latch('斜率',i===last-2,d.s);latch('截距',i===last-1,d.b);
        if(i===last){pin('亮度',d.y);q('色度',d.c);q('色度差',106-d.c)}
        break;
      case '6/5':case '6/8':
        if(!i){pin('首点',d.y[0]);q('等级',d.l)}
        latch('重建边',t===1,d.p);bit('旁路忙',t===2);
        if(i===2)pin('续点',d.y.slice(1));
        latch('残差',i===2,d.r);latch('和差',i===3,d.t);break;
      case '6/6':
        if(!i)q('字节偏移',12);
        bit('读请求',t===1||t===2);if(t===1||t===2)pin('地址',d.a[t-1]);
        latch('返回址',t>=2,d.a[t-2]);break;
      case '6/7':
        if(i<2){pin('预测',d.p[i]);pin('绝对差',values);q(i?'垂直和':'水平和',d.sad[i])}
        latch('胜者',i===2,minIndex(d.sad)?'垂直':'水平');break;
      case '6/9':
        if(!i){pin('原值',d.y);q('残差',d.y-d.p)}
        latch('等级',i===1,d.l);latch('重建',i===2,d.a);if(i===2)q('平方差',(d.y-d.a)**2);break;
      case '6/11':
        pin('宽度',d.w);pin('行数',[16,32,16][i]);q('段点数',d.n[i]);q('双向点',2*d.n[i]);bit('末段',i===2);q('累计点次',2*sum(d.n.slice(0,i+1)));break;
      case '7/0':
        bit('传输',i===1);
        pin('流量',i===1?80:d.x);
        if(i<2)q('发送量',i===0?200+d.x:d.send);
        q('接收量',[120,200,d.dec][i]);break;
      case '7/1':
        if(!i){pin('抽取',d.b);q('水位',d.h)}
        bit('低水位',i===1&&d.h<45);latch('QP',i===1,d.q);
        if(i===2){pin('抽取',approx(d.d));q('水位',approx(d.h+5-d.d))}
        break;
      case '7/2':
        if(!i)q('目标位',38000);
        bit('计数使能',i===1||i===2);
        if(i===1||i===2){pin('块号',t-1);pin('字节数',d.bytes[t-1]);q('累计位',8*sum(d.bytes.slice(0,t)))}
        if(i===3){pin('新水位',approx(d.h+5));q('目标位',Math.floor((95-d.h)*800+10000))}
        break;
      case '7/3':
        if(!i)q('目标',80000);
        if(i===1){pin('上帧',d.last);q('超支摊',d.d)}
        if(i===2)pin('积压摊',30000);
        latch('预算',i===2,Math.max(10000,80000-d.d-30000));break;
      case '7/4':
        pin('系数',d.c);pin('预算',d.b[i]);pin('映射值',approx(12+6*Math.log2(d.c/d.b[i])));
        bit('限幅触发',Math.round(12+6*Math.log2(d.c/d.b[i]))!==d.q[i]);q('QP',d.q[i]);break;
      case '7/5':case '7/6':{
        const start=+(key==='7/6'),j=i-start;
        if(j<0){q('参考',d.ref);break}
        const n=Math.floor(j/3),k=t-start-18*n+1,[x,y]=d.a[n];
        bit('清后累加',k===1);bit('统计使能',k<=16);bit('等统计',k<=16);
        if(k<=16){
          pin('像素对',[x,y]);pin('列号',k-1);
          q('总和',8*k*(x+y));q('平方和',8*k*(x*x+y*y));
        }
        latch('方差',k===17,(x-y)**2/4);latch('QP',k===18,d.q[n]);break;
      }
      case '7/8':
        if(!i){pin('系数',d.a);pin('步长',d.q);q('等级',d.l)}
        if(i===1){pin('各码长',d.r);q('位数',sum(d.r))}
        bit('待对齐',t===2);latch('字节',t===3,Math.ceil(sum(d.r)/8));break;
      case '7/9':
        if(!i){pin('实发',[d.a,d.b]);q('加权QP',approx(d.q))}
        latch('标度',i===1,d.s);latch('系数',i===2,d.k);break;
      case '7/10':
        if(!i){pin('权重',d.w);q('分母',sum(d.w))}
        if(i===1)pin('预算',d.b);
        latch('分配',i===1,d.a);latch('结余',i===2,d.b-sum(d.a));break;
      case '7/11':
        if(!i){pin('残差',d.r);pin('蝶形',d.t);q('SATD',d.d)}
        latch('平滑',i===1,d.f);
        if(i===2)pin('标度',approx(d.s));
        latch('QP',i===2,Math.round(12+6*Math.log2(d.s)));break;
      case '7/12':
        if(!i){pin('余额',d.b);q('差额',d.b-800)}
        bit('允许发射',i===1&&d.b>=800);bit('跳帧',i===1&&d.b<800);
        if(i===1)q('实际花费',d.s);
        latch('新余额',i===2,d.b-d.s+500);break;
      case '22/0':case '22/4':{
        if(!i){pin('重建',d.x);q('带号',d.x[0]>>3)}
        if(i===1){pin('原图差',d.errors);q('误差和',sum(d.errors))}
        if(i>=2&&i<last){
          const k=i-2,win=minIndex(d.a.scores.slice(0,k+1))===k;
          pin('偏移',d.choices[k]);pin('净代价',d.a.scores[k]);
          latch('优选',win,d.choices[k]);if(win)q('最低值',d.a.scores[k]);
        }
        latch('补偿',i===last,values);break;
      }
      case '22/1':
        latch('旧边',t===0,d.p);bit('待邻域',t===1||t===2);bit('读允许',t===3);
        if(t===3)q('邻域',[d.p,d.c,d.r]);latch('分类',t===4,d.a);break;
      case '22/2':{
        const x=d.a[i],band=x>>3,k=band<28?0:d.w[band-28];
        pin('输入',x);pin('带号',band);bit('表读',band>=28);pin('偏移',k);bit('饱和',x+k>255);q('裁剪',d.b[i]);break;
      }
      case '22/3':{
        const same=d.ix[0]===d.ix[1];
        if(!i){pin('重建',d.a);q('桶号',d.ix)}
        if(i===1)q('差分',d.e);
        bit('同桶合并',i===2&&same);bit('双写',i===2&&!same);
        latch('增量',i===2,same?sum(d.e):d.e);break;
      }
      case '22/5':
        if(i<6){pin('带号',16+i);pin('各代价',values);q('带最优',d.j[i])}
        if(i>6){pin('移出',d.j[i-7]);pin('移入',d.j[i-3])}
        latch('窗和',i>=6,d.w[i-6]);break;
      case '22/6':case '22/7':
        bit('归并使能',i<last);
        if(i<last){
          const bins=d.classes?[d.classes[i]]:values;
          pin('窗口',d.classes?d.rows[0].slice(i,i+3):d.rows[i]);pin('类别',bins);
          bins.forEach(k=>hist[k]++);q('直方图',hist);
        }
        latch('总数',i===last,sum(hist));break;
      case '22/8':case '22/9':
        if(!i)q('类别',d.c);
        if(i===1)q('误差',d.e);
        if(i>=2&&i<6){
          const a=d.e.filter((_,j)=>d.c[j]===i-1);
          pin('类号',i-1);pin('点数',a.length);pin('差和',sum(a));q('偏移',d.off[i-1]);
        }
        latch('EO',i===6,d.ej);
        if(key==='22/9'){
          if(i===7)pin('带偏移',d.b);
          latch('BO',i===7,d.bj);
          if(i===8){pin('五路J',d.js);q('胜者',['关','左','上','BO','EO'][minIndex(d.js)])}
        }
        break;
      default:throw Error('Missing front timing '+key);
    }
  });
  for(const row of rows.values()){
    if(row.phase==='q')for(let t=1;t<ticks.length;t++)row.values[t]??=row.values[t-1];
  }
  return [...rows.values()];
}
