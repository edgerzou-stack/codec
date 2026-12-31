// Local mathematical pictures, addressed by the source chapter and case number.
function coreViews(container,key,model,view,playerAt){
  const [chapter,k]=key.split('/').map(Number);
  if(![8,9,10,20].includes(chapter)||['8/4','8/5','9/0','10/2','20/2','20/20'].includes(key))return;
  container.className='algorithm';
  const ink='#173f50',blue='#275f92',teal='#006859',rust='#9a4415';
  const palette=['#edf2f3','#cde5fc','#a9ebd6','#ffdbac','#ffe2dc'];
  const each=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const box=(x,y,w,h,s=0,r=4)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+palette[s]+'"/>';
  const text=(x,y,v,c=ink,z=16)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" dominant-baseline="central" font-size="'+z+'" fill="'+c+'" font-weight="600">'+esc(v)+'</text>';
  const line=(x,y,u,v,c=blue,w=2)=>'<path d="M'+x+' '+y+'L'+u+' '+v+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>';
  const chip=(x,y,w,h,v,s=0)=>box(x,y,w,h,s)+text(x+w/2,y+h/2,v);
  const row=(x,y,w,h,list,f)=>list.map((v,i)=>chip(x+i*w,y,w-3,h,v,f(i))).join('');
  const matrix=(x,y,w,h,n,m,color)=>each(n*m,i=>box(x+i%n*w/n,y+Math.floor(i/n)*h/m,w/n-1,h/m-1,color(i%n,Math.floor(i/n)),1));
  const dot=(x,y,c=teal)=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+c+'"/>';
  const path=(d,c=blue)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="2"/>';
  const foot=v=>box(4,157,552,36,1)+text(280,175,v,ink,16);
  const queue=(x,y,s)=>row(x,y,48,32,s.padStart(5,'·').split(''),i=>s&&i===4?2:0);
  const pair=(x,y,a,b,on)=>text(x,y,a)+text(x,y+44,b)+line(x+38,y,x+100,y,on?teal:blue)+line(x+38,y+44,x+100,y+44,on?rust:blue)+line(x+38,y,x+100,y+44,on?teal:blue)+line(x+38,y+44,x+100,y,on?teal:blue)+text(x+115,y,'Σ',teal)+text(x+115,y+44,'Δ',rust);
  const pictures={
    '8/0':t=>text(100,20,'CU0 代价决选')+row(10,42,92,38,[83,71],j=>t>=1?(j?2:4):0)+
      path('M148 82V116H248')+chip(248,93,125,46,t>=40?'(4,1)':t===39?'写 (4,1)':'旧队尾',t>=40?2:3)+
      text(310,65,'历史寄存器')+line(373,116,410,116)+chip(410,93,137,46,t<16?'CU1 未发':t<40?'等 '+(40-t)+' 拍':'CU1 读表',t<16?0:t<40?4:2)+
      foot(t<1?'输入两个候选':t<16?'比较进行中，等 T39 写回':t<40?'读口缺少新版本，CU0 将在 T39 写入':'T40 读新队尾，实际等了 24 拍'),
    '8/1':t=>each(6,i=>line(70+i*78,30,70+i*78,113,'#d3e1e1')+text(70+i*78,132,7+i))+
      text(27,32,'−3')+text(27,102,'−2')+dot(460,32)+text(510,32,'目标')+
      each(2,i=>t<i?'':dot(i?70:304,102,blue)+path('M'+(i?70:304)+' 102L460 32',i?rust:teal)+text(i?145:270,109,i?'MVP1':'MVP0'))+
      foot(t<2?'固定终点 (12,−3)，改变预测向量':t===2?'第一路差分 (2,−1)':t===3?'第一路 2+1=3，第二路差分 (5,−1)':'3 < 6，选第一个预测器'),
    '8/2':t=>text(109,21,'原坐标 (20,10)')+row(26,49,83,46,[40,60],i=>t===i?1:0)+
      line(193,70,350,46)+text(268,31,'+(12,−3)')+text(442,21,'参考行 y=7')+
      row(358,49,83,46,[38,61],i=>t>=2+i?2:0)+each(2,i=>text(398+83*i,116,'x='+(32+i)))+
      foot(t<3?'地址加法器定位参考点':t===3?'SAD 寄存器 ← |40−38| = 2':'SAD 寄存器 ← 2 + |60−61| = 3'),
    '8/3':t=>text(280,18,'同一索引 0，改变参考列')+row(28,42,72,38,['·','·',38,61,'·',32,64],i=>i===2||i===3?(t>=3?1:0):i>4&&t>=4?2:0)+
      each(7,i=>text(63+i*72,102,20+i))+text(205,134,t>=2?'旧 MV +2':'',blue)+text(437,134,t>=3?'新 MV +5':'',teal)+
      foot(t<4?'原样本为 40、60':t===4?'取第 22、23 列，SAD = 2 + 1 = 3':'取第 25、26 列，SAD = 8 + 4 = 12'),
    '8/6':t=>each(2,i=>text(87,37+i*68,'CU'+i+' · 基准 6')+chip(171,17+i*68,104,40,t>=1+i*4?(i?'−1 → 5':'+2 → 8'):'待细化',t>=1+i*4?1:0)+
      line(275,37+i*68,336,72)+text(294,21+i*108,'T'+(6+4*i)+' 写',blue,14))+
      chip(336,53,95,38,t<7?'旧值':t<11?'尾 8':'尾 5',t===6||t===10?3:2)+
      text(492,44,t>=8?'CU2 读8':'CU2')+text(492,100,t>=12?'CU3 读5':'CU3')+
      foot(t===6||t===10?'当前拍提交，下一拍才能读到':'每 4 拍发射一次，读口只取已提交的运动'),
    '9/1':t=>each(4,i=>chip(40+i%2*92,10+Math.floor(i/2)*68,89,65,'父 '+i,i===1&&t<2||i===3&&t>=2?2:0))+
      text(387,23,'z5  ←  父 1',blue)+queue(270,40,t>=2?'012A':'')+text(387,96,'z13  ←  父 3',teal)+queue(270,112,t>=3?'12ABC':'')+
      foot(t<2?'首个子块编号 = 4 × 父编号 + 1':t<4?'先前提交的区域不同，队列内容不同':'首读分别是 A 和 C'),
    '9/2':t=>each(3,i=>text(80,32+i*44,['G','H','根'][i])+queue(125,16+i*44,t>=3-i&&t<6+i?['BCDEF','12ABC','012'][i]:'')+
      text(460,32+i*44,t>=6+i?'读 '+['F','C','2'][i]:t===5+i?'出栈 ↑':'',teal))+
      foot(t<4?'先存根，再保存 H 和 G 的入口':t===4?'末子尚未释放，恢复口停一拍':'先恢复 G，最后恢复根'),
    '9/3':t=>each(4,i=>chip(18+i%2*71,8+Math.floor(i/2)*71,68,68,'abcd'[i],t>i?2:t===i?3:0))+
      text(364,37,'子树工作表 · 左旧右新')+queue(244,64,'BCDEFabcd'.slice(Math.min(4,t),Math.min(4,t)+5))+
      text(364,125,t<4?'决选 '+('abcd'[t]):'四个叶子完成',teal)+foot(t<2?'每次追加都淘汰最旧项':t===3?'d 旁路看到 c，读出端仍为 b':'读出端最新可见 '+('abcd'[Math.min(3,t-2)])),
    '9/4':t=>text(280,16,'根选择 QT · 胜者重放')+row(36,34,70,32,[...'ABCDEFG'],i=>t===i+1?3:t>i+1?2:0)+
      queue(20,97,'012ABCDEFG'.slice(0,3+Math.max(0,t-1)).slice(-5))+text(282,113,t<9?'×':'→',rust)+queue(310,97,t<9?'012':'CDEFG')+
      foot(t<9?'左侧本地累积，右侧已提交表仍冻结':'发布 CDEFG，下一树从 G 试选'),
    '10/0':t=>gauge(t,128,126,25,'亮度双路 · 每路 8 点'),
    '10/1':t=>gauge(t,136,61,8,'色度独立端口 · 每拍 4 点'),
    '10/3':t=>each(2,i=>text(87,42+70*i,i?'色度 · 431':'亮度 · 107')+
      row(177,22+i*70,90,39,[0,1,2,3].map(j=>t<i+2?'#'+j:i?'−93':'拒绝'),()=>t<i+2?0:i?2:4))+
      foot(t<2?'窗口均为 2048 拍，基线分别扣去 1941 与 1617':t===2?'107 < 304，亮度只能走基础路径':'431 − 4 × 93 = 59，色度全部准入'),
    '10/4':t=>{
      const done=Math.max(0,Math.min(4,Math.floor((t-1)/1216)));
      const reserved=Math.min(4,1+Math.floor(t/1216));
      const costs=[923,891,909,880];
      return each(4,i=>chip(19+i*134,20,122,40,done>i?costs[i]:'#'+i,done>i?2:done===i?3:0))+
        text(280,87,'共享引擎 · '+(done<4?'候选 '+done+' 已服务 '+Math.max(0,t-1216*done)+' / 1216':'全部完成'))+
        box(30,118,500,16)+box(30,118,500*Math.min(4864,t)/5547,16,2)+
        foot('最小代价 '+(done?Math.min(...costs.slice(0,done)):'待返回')+'　｜　已预留 '+reserved+' 项，余 '+(5547-1216*reserved));
    },
    '10/5':t=>chip(25,27,127,40,t<1?'待旁路':t<2?'417':'396',1)+chip(214,16,130,45,'增强 93 拍',4)+text(279,83,'× 只余 14 拍',rust)+
      path('M90 67V123H471V81',teal)+text(267,139,'基础代价旁送',teal)+chip(402,38,140,43,'min = '+(t<3?410:396),2)+
      foot(t<2?'增强未获准，基础项仍然有效':t===2?'417 > 410，维持记录':t===3?'输出 410，同时 396 < 410，更新记录':'输出最终胜者 396'),
    '20/0':t=>matrix(22,5,243,144,16,8,(x,y)=>y<t?1:t===y?3:0)+each(8,i=>text(330,14+i*18,i+1<=t?'16':'·',i+2<=t?teal:blue))+
      text(450,54,'已存 '+Math.max(0,Math.min(8,t-1))+'/8')+text(450,101,t>=10?'Σ = 128':'等行和',rust)+foot(t>=11?'量化器输出 128 ÷ 8 = 16':'16 点行和写入直流列，满列才发射'),
    '20/1':t=>each(2,i=>matrix(24+i*274,32,234,112,16,8,()=>t>=i+3?(i?3:2):0)+
      text(143+i*274,15,'直流 '+(i+1)*128+(t>=i+1?' ÷8 → '+(i+1)*16:'')))+
      foot(t<3?'逆列先恢复横向直流':t<5?'每行除以 16，重建常量块':'原值 1，两个重建块 SSE 分别为 0、128'),
    '20/3':t=>planes(t,[[8,2,4,7],[8,2,4,8],[16,4,16,41]],56),
    '20/4':t=>text(118,27,'色度锁存器')+chip(45,56,148,44,t?'26':'7 + 19',t===4?2:1)+
      path('M193 78H231V27H364')+path('M231 78V124H364')+text(295,15,t>=2?'门控 0':'内层',rust)+text(295,103,t>=4?'放行 26':'锁定',teal)+
      chip(365,9,155,37,t>=3?'亮度 42':'内层比较',1)+chip(365,105,155,37,t>=5?'总和 68':'外层比较',t>=5?2:0)+foot('内层只计亮度，外层再引入一次色度'),
    '20/5':t=>chip(18,53,145,42,'色度 26',2)+each(2,i=>line(163,74,279,37+74*i,t===1+i?teal:blue,2)+chip(279,14+i*74,246,46,
      t<i?'等待亮度':[42,39][i]+(t>=i+1?' + 26':'')+(t>=i+2?' = '+[68,65][i]:''),t>=i+2?2:1))+
      foot(t<3?'色度计算一次，按两个候选分别读取':'65 小于 68，第二个候选胜出'),
    '20/6':t=>matrix(24,6,160,144,16,32,(x,y)=>x<15?1:Math.min(y,31-y)<4*(t-2)?2:0)+
      text(365,26,'末列写入 '+Math.max(0,Math.min(32,(t-2)*8))+' / 32')+
      matrix(218,67,313,25,16,1,x=>x<4*(t-3)?2:x<15||t>=3?1:0)+text(371,114,'第 0 行 · 四点并读')+
      foot(t<3?'首批镜像结果尚未写入':t===3?'首批已补齐第 0 行':'行口启动，后续镜像批次仍可写入'),
    '20/7':t=>each(2,i=>row(14,28+65*i,36,36,Array(4).fill(2+i),()=>t>=i?1:0)+
      row(182,28+65*i,40,36,[8+i*4,0,0,0],()=>t>i?2:0)+text(447,47+i*65,t>=i+4?'×4 → '+(8+i*4):t>=i+3?'÷4 → '+(2+i):'等量化'))+
      foot('四点常量相加得到直流，三个交流系数为零'),
    '20/8':t=>each(4,i=>text(71+138*i,23,'列 '+i)+chip(15+138*i,45,112,36,t>=i+2?'行 0 = '+(i+1):t>=i?'DC '+4*(i+1):'·',t>=i+2?1:0)+
      text(71+138*i,117,t>=i+3?[64,83,64,36][i]+' × '+(i+1):'待齐',t>=i+3?teal:rust))+
      foot(t<7?'逆行输入已到 '+Math.min(4,Math.max(0,t-2))+' 项':'(64 + 166 + 192 + 144) ÷ 256 ≈ 2.21'),
    '20/9':t=>each(2,i=>text(45,36+i*72,'行 '+i)+row(92,15+i*72,56,41,Array.from({length:8},(_,j)=>8*i+j),
      j=>t>=3+2*i+Math.floor(j/4)?2:t===2+2*i+Math.floor(j/4)?3:0))+
      foot(t===0?'等待锁存首行':t<=4?'锁存行 '+Math.floor((t-1)/2)+'，保持第 '+(2-t%2)+' 拍':'图中数字是写地址，绿色为已写'),
    '20/10':t=>row(30,12,110,34,[50,t<1?'·':t<4?'38+?':47],i=>t>=5&&i?2:1)+
      text(412,28,t<1?'首项已齐':t<4?'缺色度':t===4?'等待决选':t<6?'第二项胜出':'读地址解锁',t<4?rust:teal)+
      each(3,i=>chip(40+[0,120,360][i],59,[116,236,116][i],83,['x=0','x=4 … 11','x=12'][i],i===0?(t<6?3:2):i===1&&t>=6?1:0))+
      foot(t<4?'代价尚不能比较，保持首段':'38 + 9 = 47，优于 50'),
    '20/11':t=>flow(t,7,3),
    '20/12':t=>flow(t,54,4),
    '20/13':t=>matrix(14,10,302,134,32,16,(x,y)=>x>=16?4:16*x+y<4*(t-72)?2:16*x+y<4*(t-68)?3:16*y+x<4*(t-4)?1:0)+
      text(437,26,'右半频带丢弃',rust)+text(437,72,'行存 '+Math.max(0,Math.min(16,Math.floor((t-4)/4)))+'/16')+
      text(437,118,'量化 '+Math.max(0,Math.min(64,t-72))+'/64 拍',teal)+foot('只保留左侧 16 × 16 个系数，转置后按列读取'),
    '20/14':t=>planes(t,[[8,8,16,11],[8,8,16,14],[4,16,16,63]],88),
    '20/15':t=>text(98,24,'上一级')+text(276,24,'输出寄存器')+text(460,24,'下游')+
      chip(26,51,144,51,t<1?'11':t<5?'13':'空',t===3||t===4?3:1)+line(171,77,205,77)+
      chip(205,51,144,51,t<2?'空':t<5?'11':t===5?'13':'空',t===3||t===4?3:1)+
      text(370,77,t===3||t===4?'×':'→',rust)+chip(391,51,144,51,t<3?'·':t<5?'未就绪':t===5?'收 11':'收 13',t>=5?2:0)+
      foot(t===5?'同拍换入 13，交付 11':t===3||t===4?'标签与数据一起保持':'严格按 11、13 顺序交付'),
    '20/16':t=>each(2,i=>row(17,15+73*i,48,40,i?[4,3,2,1]:[1,2,3,4],()=>t>=i?1:0)+
      text(302,34+i*73,t>=i+1?(i?'Δ 3, 1':'Δ −3, −1'):'镜像差')+text(457,34+i*73,t>=i+2?(i?'AC1 +285':'AC1 −285'):'待乘加',teal))+
      foot(t>=3?'翻转不改变总和，DC = 64 × 10 = 640':'首尾相减，再算中间一对'),
    '20/17':t=>each(2,i=>pair(53,18+i*75,i+1,32-i,t>=i+1)+text(288,41+i*75,t>=i+2?'和 33':'偶支路',teal)+
      text(434,41+i*75,t>=i+2?'差 '+(-31+2*i):'奇支路',rust))+foot('镜像配对 · 左端取 i，右端取 31−i'),
    '20/18':t=>each(5,j=>{
      const n=16>>j;
      return each(n,i=>box(48+i*450/n,6+j*29,450/n-3,23,t>=4*j-1?2:0)+text(48+(i+.5)*450/n,18+j*29,t>=4*j-1?33*(1<<j):'·',ink,14));
    })+foot('每级两两合并，写回后才可复用加法器'),
    '20/19':t=>each(2,i=>{
      const v=i?5:-3;
      return text(43,43+74*i,'u='+v)+line(72,43+74*i,115,23+74*i)+line(72,43+74*i,115,62+74*i)+
        text(171,23+74*i,t>i?'87u='+87*v:'87u')+text(171,62+74*i,t>i?'4u='+4*v:'左移 2')+
        text(333,43+74*i,t>=i+2?'83u='+83*v:'求差',blue)+text(481,43+74*i,t>=i+3?'和 '+(83*v-36):'待加',teal);
    })+foot('共享 87u，减去 4u，再加入 36 × (−1)'),
    '20/21':t=>each(2,i=>pair(39,13+75*i,i?2:5,i?1:-3,t>i)+text(294,36+75*i,t>i?(i?'192, 64':'128, 512'):'乘 64')+
      text(468,36+75*i,t>=i+3?(i?'等级 3, 1':'等级 2, 8'):'等量化',teal))+foot('两点核 · 上路相加，下路相减'),
    '20/22':t=>text(277,20,'共享偶频 · 128')+each(4,i=>{
      const j=Math.min(i,3-i),x=72+i*138;
      return line(277,39,x,75)+text(x,91,t>=1+j?['+83','+36','−36','−83'][i]:'·',rust)+
        chip(x-56,111,112,32,t>=3+j?[211,164,92,45][i]:'·',t>=4+j?2:0);
    })+foot('外对先写位置 0、3，内对再写 1、2'),
    '20/23':t=>each(4,i=>{
      const v=[166,178,180,180][i],y=22+35*i;
      return text(45,y,'TU'+(4<<i))+line(321,y,321-(t>=i+3?v:0),y,rust,9)+line(321,y,321+(t>=i+2?v:0),y,teal,9)+
        text(107,y,t>=i+3?-v:'·')+text(532,y,t>=i+2?v:'·');
    })+foot('单一奇频贡献，镜像位置使用相反符号'),
    '20/24':t=>each(4,i=>{
      const j=Math.min(i,3-i),y=7+36*i;
      return text(52,y+15,'行 '+i)+matrix(110,y,192,30,4,1,x=>x===3?(t>=j+2?2:0):1)+
        text(366,y+15,t>=2+j?[211,164,92,45][i]:'·')+text(471,y+15,t===3+i?'→ 读出':'',teal);
    })+foot('写序按镜像对，读序按行号'),
    '20/25':t=>each(3,i=>{
      const x=[23,154,416][i],w=[128,259,128][i];
      return box(x,23,w,114,t>=i+3?2:0)+text(x+w/2,45,t>=i?'DC '+(1-i):'·')+
        text(x+w/2,77,t>=i+3?['0 … 7','8 … 23','24 … 31'][i]:'局部坐标')+text(x+w/2,112,t>=i+4?'重建 '+(101-i):'',teal);
    })+foot('局部镜像对加段起址，残差再加 100'),
    '20/26':t=>each(2,i=>matrix(15+i*262,7+(i?0:36),i?72:144,i?144:72,i?16:32,i?32:16,()=>t===i+2?3:t>=i?1:0)+
      text(213+i*238,41,'标签 '+(11+2*i))+text(213+i*238,79,t>=i+3?'逆列 '+(16<<i):'待配置')+
      text(213+i*238,117,t>=i+4?(i?'8/4 PPC':'4/8 PPC'):'·',teal))+foot('面积相同，逆列与逆行矩阵按形状交换'),
    '20/27':t=>row(22,20,65,39,[0,1,2,3,4,5,6,7],i=>i===2?3:i===5&&t?2:0)+
      each(2,i=>text(185+195*i,89,t>=1+i?'折叠 '+(i?1:15):'待折叠')+text(185+195*i,129,t>=3+i?(i?'2×89=178':'2×(−89)=−178'):'',i?teal:rust))+
      foot(t===4?'−178 + 178 = 0':'频率 3，只有位置 2 和 5 输入非零')
  };
  function gauge(t,total,base,need,title){
    const used=Math.max(0,Math.min(t-1,base)),free=total-base;
    return text(280,24,title+' · 预算 '+total+' 拍')+box(30,56,500,28)+
      box(30,56,500*used/total,28,1)+line(30+500*base/total,47,30+500*base/total,92,rust)+
      text(151,112,'已服务 '+used+' / '+base)+text(403,112,'增强需 '+need+' 拍')+
      foot(t<base+2?'核对基线所占容量':free<=need?'仅余 '+free+' 拍，全部旁路':'余 '+free+' 拍，预留后还剩 '+(free-need)+' 拍');
  }
  function planes(t,config,total){
    let start=2;
    const figures=config.map(([w,h,d,j],i)=>{
      const done=Math.max(0,Math.min(d,t-start+1));
      start+=d;
      return text(96+i*182,19,['Cb','Cr','Y'][i]+' '+w+'×'+h)+
        matrix(96+i*182-w*4,75-h*2.6,w*8,h*5.2,w,h,(x,y)=>x+y*w<done*4?i===2?1:2:0)+
        text(96+i*182,136,t>=start?'代价 '+j:done+' / '+d+' 拍');
    }).join('');
    return figures+foot(t>=start?'三项齐备，总计 '+total:'每拍四点 · 共用入口先送 Cb、Cr，最后送 Y');
  }
  function flow(t,origin,gap){
    const clock=origin+t-6;
    return each(3,i=>{
      const n=i===2?8:4,start=i===2?8+gap:i*4,count=Math.min(n,Math.max(0,t-6-start+1));
      return text(91+185*i,21,['Ch0','Ch1','Y'][i])+matrix(22+i*185,44,138,79,n,4,(x,y)=>y*n+x<count*4?i===2?1:2:0)+
        text(91+185*i,139,count+' / '+n+' 组');
    })+foot(t<6?'第 3 轨尚未开始':('原坐标 '+clock+'　'+(t>=14&&t<14+gap?'空档 '+(t-13)+' / '+gap:t>=22+gap?'第 3 轨已送完':'第 3 轨每拍送 4 点')));
  }
  const draw=pictures[key];
  if(!draw)throw Error('missing core example '+key);
  return t=>{
    container.innerHTML='<svg role="img" aria-label="'+esc(model.title)+'" viewBox="0 0 560 198">'+draw(t)+'</svg>';
  };
}
if(typeof module!=='undefined')module.exports=coreViews;
