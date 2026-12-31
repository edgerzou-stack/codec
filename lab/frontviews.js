// Algorithm-space views: time indexes the existing trace; positions represent
// pixels, hypotheses, numeric values or storage locations, never cycle slots.
function frontViews(container,key,model,view,playerAt){
  const idle='#e8eff2',read='#c6e1fa',write='#80dec3',wait='#ffd793',ink='#163747',accent='#087263';
  let svg='',t=0;
  const range=(n,f)=>{for(let i=0;i<n;i++)f(i)};
  const clamp=(x,n)=>Math.max(0,Math.min(n,x));
  const rect=(x,y,w,h,fill=idle,r=4)=>{svg+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>'};
  const label=(x,y,v,size=16,color=ink)=>{svg+='<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="600" fill="'+color+'" text-anchor="middle">'+esc(v)+'</text>'};
  const line=(x,y,u,v,c=ink,w=2)=>{svg+='<path stroke="'+c+'" stroke-width="'+w+'" d="M'+x+' '+y+'L'+u+' '+v+'"/>'};
  const dot=(x,y,c=accent,r=5)=>{svg+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'};
  const cell=(x,y,w,v,c=idle,h=32)=>{rect(x,y,w,h,c);label(x+w/2,y+h/2+5,v,15)};
  const row=(x,y,w,items,fill)=>items.forEach((v,i)=>cell(x+w*i,y,w-3,v,fill(i)));
  const bar=(x,y,w,p,c=write)=>{rect(x,y,w,18);rect(x,y,w*clamp(p,1),18,c)};
  const caption=v=>label(300,180,v,16,accent);
  const split=(x,y,a,b,scale)=>{rect(x,y,a*scale,25,read);rect(x+a*scale,y,b*scale,25,wait)};
  const scenes={
    '2/0'(){
      label(100,24,'x=128…139');label(400,24,'尾部 52 点屏蔽');
      range(64,i=>rect(12+9*i,34,8,25,i>=12?idle:t>=10+(i>>2)?write:read,1));
      range(3,i=>cell(48+170*i,90,158,'列 '+(128+4*i)+'…'+(131+4*i),t>=10+i?write:t>=8?wait:t>=2+i?read:idle));
      caption(t<5?'140 − 128 = 12，有效掩码低 12 位':t<8?'滤波首点 96 + 3 = 99':t<10?'左条带占用写口，三个四点组保持':'已写 '+4*(t-9)+' / 12 点');
    },
    '2/1'(){
      [0,256].forEach((base,i)=>{
        const x=42+286*i;
        range(16,j=>rect(x+j*14,40,13,94,j===3?read:idle));
        range(5,j=>line(x,40+j*19,x+224,40+j*19,'white'));
        rect(x+42,79,13,17,t>=3+i?write:wait);
        label(x+112,25,(i?'横边':'竖边')+'基址 '+base);
        label(x+112,156,'槽 '+(base+35)+(t>=3+i?' ← '+(i+1):' 待写'));
      });
      caption('前五行 · 行 2 × 16 + 列 3 = 35');
    },
    '2/2'(){
      [23,24].forEach((d,i)=>{
        const y=36+64*i;
        label(65,y+15,'边 '+i);
        bar(120,y,300,t>=2+i?d/25:0,i?wait:write);
        label(255,y+15,t>=2+i?'12 + '+(d-12)+' = '+d:'待求梯度',14);
        label(507,y+15,t>=4+i?(i?'旁路 96':'加三得 99'):t>=3+i?(i?'等于门限':'小于门限'):'原值 96');
      });
      line(408,24,408,137,'#b14820');caption('β = 24　只接受严格小于门限的梯度');
    },
    '2/4'(){
      const source=[96,96,96,96,108,108,108,108],dest=[96,98,99,101,104,105,107,108];
      row(22,12,70,source,()=>read);
      range(6,i=>line(127+70*i,47,127+70*i,74));
      row(22,79,70,dest.map((v,i)=>i===0||i===7||t>=2?v:'?'),i=>i===0||i===7?idle:t>=3+(i>3)?write:wait);
      line(301,3,301,124);
      caption(t===1?'共用旧快照，P 侧加权和 784、398、808':t>=3?(t===3?'P 侧三点先写，Q 侧仍取旧样本':'Q 侧三点写回，两端保留'):'边界两侧各四点，最外两点旁路');
    },
    '2/5'(){
      rect(55,12,184,134,idle);
      line(126,12,126,146,accent,5);line(55,79,239,79,'#bd7324',5);
      cell(136,39,87,t===1?'等待':t>=3?82:80,read);
      cell(136,88,87,t>=3?86:88,read);
      label(400,46,t<2?'等竖边更新':'(32−8+4) >> 3 = 3');
      label(400,87,t>=2?'限幅到 ±2':'tC = 2');
      label(400,130,t>=5?'82 >> 3 = 带 10':'横边共用这一对参考');
      caption(t>=4?'提交两个新值，允许后级读取':'蓝绿竖边先处理，橙色横边后处理');
    },
    '3/1'(){
      [2,4,6,3].forEach((s,i)=>{
        label(62,25+i*38,'档 '+i);
        const v=(55>>s)<<s;
        row(120,4+i*38,48,[...(t>=i+3?v:55).toString(2).padStart(6,'0')],j=>t<i?idle:t>=i+1&&j>=6-s?wait:read);
        label(504,26+i*38,t>=i+4?(32+v/16)+' px':t>=i+1?'清 '+s+' 位':'待发');
      });
      caption('55 = 110111₂　参考列 = 32 + 对齐值 ÷ 16');
    },
    '3/2'(){
      const n=clamp(t-5,17);
      range(17,i=>range(33,j=>dot(33+j*10,11+i*9,i<n?accent:i===n?ink:'#c5d8df',3)));
      dot(193,83,'#d38b00',4);if(t>=23)dot(203,74,'#d33e25',5);
      label(472,42,'33 × 17 个中心');
      label(472,80,n+' 排 × 33 = '+33*n);
      label(472,121,t>=23?'(264,120)':'(256,128)');
      caption(t>=23?'红点相对原点右移 8、上移 8':t>=2&&t<5?'首排未返回，比较阵列空置':'相邻候选相距 8 像素，整排并行');
    },
    '3/3'(){
      rect(115,57,144,61,read);label(187,93,'当前块');
      [[38,128],[38,85],[263,14],[187,14],[38,14]].forEach(([x,y],i)=>cell(x,y,70,['A0','A1','B0','B1','B2'][i],t<i?idle:i===3&&t>=5?wait:write));
      ['−12,4','−8,4','16,−2','0,−4'].forEach((v,i)=>cell(378,i*38+5,180,'槽'+i+'  '+(t>=[4,5,6,8][i]?v:'—'),t>=[4,5,6,8][i]?write:idle));
      caption(t>=5?'B1 属于帧内块，B2 复用槽 3':'按空间位置读取五个邻居');
    },
    '3/4'(){
      line(66,135,543,135);
      [4,8,10].forEach(p=>{const x=66+(p-4)*76;line(x,130,x,142);label(x,160,'POC '+p)});
      if(t>=1){line(370,84,66,24,accent,4);dot(66,24);label(203,34,'(12,−4)')}
      if(t>=3){line(522,114,370,84,'#b26b12',4);dot(370,84);label(466,83,'(6,−2)')}
      caption(t>=4?'追加到槽 2':t>=2?'两个分量同乘 (10−8) / (8−4)':'读取同位图与参考图');
    },
    '3/5'(){
      row(29,64,108,['6','7',t>=3?'(3,1)':'槽 8','9','10'],i=>i!==2?idle:t===2?wait:t>=3?write:read);
      label(298,32,'CTU 8 写 ↓');
      label(298,134,t>=3?'↓ CTU 9 读':'CTU 9 读 ↑');
      caption(['粗搜胜者 (3,1)','单口运动表写入','同址未提交，禁止前递','CTU 9 采用早期中心'][t]);
    },
    '3/6'(){
      range(7,i=>{line(94+i*66,90,94+i*66,103);label(94+i*66,121,i)});
      line(94,95,490,95);dot(292,95,'#ac5533');dot(490,95);
      line(292,38,490,38,'#ac5533');label(391,27,'旧预测 3 · 差 3');
      if(t>=3){dot(424,95);line(424,71,490,71,accent,3);label(457,62,'差 1')}
      caption(t<3?'代价 112 胜过 120，等待槽 8 提交':'纵向都是 1，差分只剩横向 6−5');
    },
    '3/7'(){
      const scores=[20,24,23,25,20,22,28,26,30];
      scores.forEach((v,i)=>cell(36+i%3*84,13+44*Math.floor(i/3),79,t>=i+3?'J '+v:'#'+i,t>=i+3?(i===0?write:i===4?wait:read):idle,40));
      label(434,35,'中心 (3,1)　间隔 ½');
      label(434,82,t<3?'等待首个代价':t<7?'最低 #0 = 20':'#0、#4 同为 20');
      label(434,129,t===12?'选 (2.5,0.5)':'已比较 '+clamp(t-2,9)+' / 9');
      caption('同分保留编号较小者');
    },
    '3/8'(){
      const n=Math.min(t,192);
      [128,32,32].forEach((size,i)=>{
        const x=[88,294,425][i],h=i?66:132,w=i?100:179;
        const p=clamp(n-[0,128,160][i],size);
        rect(x,14,w,h);rect(x,14,w,h*p/size,write);label(x+w/2,46,['Y','Cb','Cr'][i]+' '+p+'/'+size);
      });
      label(407,122,'头通路 106 bit');
      caption(t===193?'完成标志跨级寄存，整块等待':t>=194?'整块读许可有效，进入重建':'32 B × '+n+' = '+n*32+' B');
    },
    '3/9'(){
      ['2,0','4,0','2,2','4,2'].forEach((v,i)=>cell(35+i%2*110,21+Math.floor(i/2)*64,107,'ABCD'[i]+'  '+v,t===3||t===1+(i>>1)?write:read,60));
      ['AB','CD','ABCD'].forEach((v,i)=>label(413,42+43*i,v+'  '+(t>=3+i?['(3,0)','(3,2)','(3,1)'][i]:t>=2+i?['6,0','6,4','12,4'][i]:'…')));
      caption('同一 CU64 的四区向量 · 上半、下半、全块分别求均值');
    },
    '4/0'(){
      cell(174,8,84,108,t>=1?write:idle);cell(36,92,85,98,t===0?write:read);
      cell(174,92,84,110,wait);line(121,108,174,108);line(216,40,216,92);
      label(421,64,'水平　110 − 98 = '+(t>=3?12:'?'));
      label(421,111,'垂直　110 − 108 = '+(t>=4?2:'?'));
      caption(t<2?'正交参考边分别读入':'预测锁存 '+(t===2?98:108)+'，沿同列或同行投影');
    },
    '4/2'(){
      const k=t%32;
      range(32,i=>rect(84+i%2*82,6+9*(i>>1),79,8,i===k?wait:t<32?(i<k?read:idle):(i<k?write:read),1));
      label(410,33,'16 行 × 每行两组');
      label(410,80,'共享阵列 '+(t<32?'A':'B')+'　行 '+(k>>1));
      label(410,127,(t<32?'已写 ':'已读 ')+16*(k+1)+' B');
      caption(t<32?'每组 8 点写入中间缓存':'同一乘加器复用，逐组读出十六位样本');
    },
    '4/3'(){
      [96,104].forEach((x,i)=>{
        const y=30+i*76,k=t-2*i;
        label(78,y+8,'行 '+i+'　'+x);
        line(162,y,450,y);
        [x,x+1,x+2,x+4].forEach((v,j)=>{
          const p=162+72*(v-x);
          dot(p,y,k<0?idle:j===1&&k>=1?accent:j===2?ink:'#88a5b5');
          if(j!==1||k>=1)label(p,y+26,v);
        });
        cell(490,y-16,92,k>=2?'写 '+(x+1):k===1?'B 均值':k===0?'A 均值':'—',k>=2?write:read);
      });
      caption('先取两端中点，再取左端与中点的均值');
    },
    '4/4'(){
      [64,32,16,8].forEach((s,i)=>{
        const ready=t>=[4,1,0,0][i];
        const x=92+i*139;
        rect(x-s,5,s*2,s*2,ready?write:wait);
        label(x,155,'CU'+s+' · '+(t===6?[64,0,32,16][i]:+ready));
      });
      caption(t===6?'各路 16 点 SAD':t===5?'四路联合读 64 B':'要求四路完成位全为 1');
    },
    '4/5'(){
      row(52,15,125,[6,4,2,2].map(e=>t>=2?e+'² = '+e*e:e),()=>read);
      line(110,50,234,93);line(235,50,234,93);line(360,50,234,93);line(485,50,234,93);
      cell(155,95,153,t>=2?'D = 60':'归约中',read);cell(345,95,144,t>=6?'2 × 8':'等 #3',t>=6?write:wait);
      caption(t>=6?'同号会合，J = 60 + 16 = 76':'标签 #3 · 失真与码率分支分开锁存');
    },
    '4/6'(){
      [2,4].forEach((v,i)=>{
        const y=18+i*72;
        label(81,y+19,'位移 '+v);
        row(158,y,35,Array(8+i*2).fill(''),j=>t<2+i?idle:j<6?read:wait);
        label(481,y+51,t>=3+i?'J = '+(76+i*2):'');
      });
      caption('蓝色公共语法 6 bit，橙色差分开销分别为 2、4 bit');
    },
    '6/0'(){
      label(106,24,'亮度模式选择');
      [28,24].forEach((v,i)=>{
        bar(52,47+i*48,180,clamp(t+1-6*i,6)/6,i?write:read);
        label(270,63+i*48,t>=5+6*i?'J '+v:'方向 '+[10,26][i]);
      });
      if(t>=11)line(311,104,357,63);
      cell(360,44,170,t>=11?'DM 继承 26':'待亮度方向',t>=11?write:wait);
      bar(360,95,170,(t-11)/3);
      caption(t===15?'色度 DM 29 胜过独立项 31':'色度等亮度决选后再用三拍');
    },
    '6/1'(){
      const js=[38,31,40,36,29];
      js.forEach((v,i)=>{
        const x=52+i*111,valid=t>=[1,3,5,7,15][i];
        rect(x,130-v*2.6,58,v*2.6,!valid?idle:v===Math.min(...js.slice(0,t>=15?5:Math.floor((t+1)/2)>4?4:Math.floor((t+1)/2)))?write:read);
        label(x+29,151,['平面','DC','水平','垂直','DM'][i]);
        label(x+29,121-v*2.6,valid?v:'?');
      });
      caption(t>=15?'最小寄存器改写为 29':t>=8?'DC 31 等待 DM 返回':'代价每两拍返回一次');
    },
    '6/2'(){
      cell(123,6,138,t>=3?'上邻 26':'等上邻',t>=3?write:wait);
      cell(17,50,98,'左邻 10',read);cell(123,50,138,'CU32',idle,69);
      [10,26,0,1,9,27].forEach((v,i)=>cell(305+(i%3)*80,23+50*(i>>1),76,t>=4?v:'—',t===5?write:idle));
      caption(t===5?'MPM 列表冻结供搜索':'先取两条参考方向，再填充其余四槽');
    },
    '6/4'(){
      [96,100,100,104].forEach((v,i)=>{
        const valid=t>=(i<2?1:3);
        cell(63+i%2*95,18+(i>>1)*64,91,valid?v:'?',valid?read:wait,60);
      });
      label(402,38,t>=3?'400 ÷ 4 = 100':'首行均值 98');
      label(402,83,t>=3?'0.5 × 100 + 50':'等第二行');
      if(t===4)cell(325,102,151,'色度 100',write);
      caption('4:2:0 · 亮度四点合成一个色度位置');
    },
    '6/5'(){
      range(8,i=>range(8,j=>rect(88+j*19,6+i*19,17,17,i===1&&t>=2?(t>=5?write:wait):i<2||i<4&&t>=5?read:idle,1)));
      label(400,30,'第一条　102 − 96 = 6');
      label(400,73,t>=2?'重建　96 + 4 = 100':'重建未到');
      label(400,115,t===6?'第二条　103 − 100 = 3':'等待内部参考');
      caption(t===4?'旁路占用，八点保持':'每条 8×2，前一条末行供下一条使用');
    },
    '6/6'(){
      range(4,i=>{
        const y=8+i*38;
        label(61,y+21,'行 '+(7+i));
        range(8,j=>rect(119+j*32,y,29,33,j!==4?idle:i===3?wait:i===0&&t>=2||i===2&&t>=1?write:read));
        label(479,y+21,[t>=2?'452 B → 104':'','','580 B → 96','当前点'][i]);
      });
      caption('列 4 固定 · '+(t>=5?'远参考预测 104':t===4?'近参考预测 96':'每跨一行地址差 64 B'));
    },
    '6/7'(){
      [[8,10],[9,11]].forEach(([a,b],i)=>{
        label(70,41+i*75,'方向 '+[10,26][i]);
        split(143,21+i*75,a,b,14);
        label(143+7*a,40+i*75,a);label(143+14*a+7*b,40+i*75,b);
        if(t>=1)label(499,41+i*75,'SAD '+(a+b));
      });
      caption(['并行读两个差值组','两路各自求和','18 小于 20，方向 10 在前','两项同时保留，FIFO 写入 10、26'][t]);
    },
    '6/8'(){
      const ref=t>=4?98:96;
      cell(32,55,133,'参考 '+ref,t>=4?write:wait);
      [102,100].forEach((x,i)=>{
        line(165,71,227,33+i*77);
        cell(227,17+i*77,99,x,read);
        if(t>=5)label(466,39+i*77,x+' − 98 = '+(x-ref));
      });
      caption(t===6?'蝶形输出　4 + 2 = 6　　4 − 2 = 2':t>=4?'左邻重建到达':'原始左边 96 不得进入最终计算');
    },
    '6/9'(){
      line(60,95,540,95);
      [96,100,104,108].forEach((v,i)=>{dot(60+160*i,95);label(60+160*i,123,v)});
      if(t>=1){dot(300,95,'#b75416');label(300,61,'原值 102')}
      if(t>=2){line(300,76,380,76,accent,4);dot(380,76)}
      caption(['预测基准 96 · 网格间隔 4','到基准距离 6','半格向上取等级 2','恢复 2 × 4 = 8','重建 104 · 误差平方 4'][t]);
    },
    '6/10'(){
      [[12,16],[16,8]].forEach(([d,r],i)=>{
        label(62,40+i*68,'方向 '+[10,26][i]);
        split(124,20+i*68,d,t>=1+i?r:0,12);
        label(124+6*d,39+i*68,d);
        if(t>=1+i)label(124+12*d+6*r,39+i*68,r);
        if(t>=2+i)label(522,40+i*68,d+r);
      });
      caption(t===4?'方向 26 虽然失真多 4，码率项却少 8':'蓝色为失真，橙色为两倍估计位数');
    },
    '6/11'(){
      [16,32,16].forEach((h,i)=>{
        const y=[6,44,120][i];
        rect(95,y,152,h*2.3,t>=3+i?write:idle);
        if(t>=1+i)rect(95,y,76,h*2.3,read);
        label(405,y+h*1.15+4,'64×'+h+(t>=2+i?'　方向 '+[10,26,10][i]:''));
      });
      caption(t>=6?'残差覆盖全部 4096 点':'蓝色半宽仅示意采样比例，整段共用方向');
    },
    '7/0'(){
      [t?140:120,t<3?200:t===3?280:180].forEach((n,i)=>{
        const x=70+340*i;
        rect(x,13,118,112);rect(x,125-n*.4,118,n*.4,i?write:read);
        label(x+59,110,n);label(x+59,147,['发送积压','解码余量'][i]);
      });
      line(195,76,402,76);if(t>=2)dot(300,76);
      label(300,54,t>=2?'传输 80 →':'待传输');
      caption('单位 kbit · 编码写入 100，解码抽取 100');
    },
    '7/1'(){
      rect(70,44,455,49,idle);rect(70,44,455*.25,49,wait);rect(184,44,91,49,read);
      const n=t<2?50:t<4?37:25.96,x=70+4.55*n;
      line(x,33,x,99);label(x,24,n+'%');
      [0,25,45,100].forEach(v=>label(70+4.55*v,119,v+'%'));
      caption(['初始 50%，复杂度上升','补入 5，QP25 抽取 18','37% 落入蓝色区间','第六步 QP 增至 26','补入 5，抽取约 16.04'][t]);
    },
    '7/2'(){
      const n=clamp(t-1,16),bits=Math.min(6,n)*1900+Math.max(0,n-6)*3087;
      range(16,i=>rect(48+32*i,i<6?57:17,28,i<6?63:103,i<n?(i<6?read:write):idle));
      bar(48,133,512,bits/45000);line(480,128,480,156,'#953a16');
      caption(t<18?n+' 块 · 累计 '+bits+' bit，红线目标 38000':t===18?'等计数器锁存':t===19?'42270 bit 扣回水位至 60.30%':'下帧目标 37757 bit');
    },
    '7/3'(){
      const n=t===0?80:t===1?68:38;
      rect(48,54,n*6,49,write);
      if(t>=1)rect(456,54,72,49,wait);
      if(t>=2)rect(276,54,180,49,read);
      label(150,84,n+' kbit');
      if(t>=1)label(492,84,'−12');
      if(t>=2)label(366,84,'−30');
      line(108,36,108,119);label(108,139,'保底 10');
      caption(t>=4?'ω ÷ 38000 = 4.49':'平均额度 80 kbit · 超支分摊与积压修正');
    },
    '7/4'(){
      const y=n=>169-(12+6*Math.log2(170620/n))*3.7;
      range(70,i=>line(84+i*6,y(10000+i*1000),90+i*6,y(11000+i*1000)));
      [38,80,10].forEach((v,i)=>{
        const x=84+(v-10)*6,h=y(v*1000);
        if(t>=i){dot(x,h,t>=i+4?accent:'#b5760e');label(x,h+24,v+'k')}
        if(t>=i+2)label(x+29,h-8,'QP'+[25,19,37][i]);
      });
      caption('QP = round(12 + 6 log₂(170620 / 预算))');
    },
    '7/5'(){
      [120,128].forEach((mu,i)=>{
        const x=35+i*285,k=t-i*16;
        range(16,j=>rect(x+j*15,48,12,39,k>j?read:idle));
        label(x+120,32,'均值 '+mu+' · 平方和 '+[3690496,4718592][i]);
        if(k>=17)label(x+120,113,'方差 '+[16,2048][i]);
        if(k>=19)label(x+120,143,'QP '+[19,33][i]);
      });
      caption('每格 16 点 · 平方和 ÷ 256 − 均值²');
    },
    '7/6'(){
      line(68,84,535,84);
      [19,25,33].forEach((v,i)=>{
        const x=300+(v-25)*26;
        dot(x,84,i===1?ink:accent);label(x,114,'QP '+v);
      });
      if(t>=3)line(144,68,300,68,accent,6);
      if(t>=4)line(300,68,508,68,'#bf6a11',6);
      label(300,33,t?'参考方差 128，基准 QP25':'120 + (184−120)/8');
      caption(t<5?'16/128 = 2⁻³　　2048/128 = 2⁴':'增益 2 · 两路偏移 −6、+8');
    },
    '7/7'(){
      [16,12].forEach((d,i)=>{
        label(72,39+62*i,'模式 '+i);
        split(132,21+62*i,d,t?8*(i+1):0,11);
        if(t)label(494,40+62*i,'J = '+[24,28][i]);
      });
      caption(['蓝色失真 · 橙色 λR','第一项胜出，估计 4 bit','实际收到 6 bit','只按实收计数　1000 + 6 = 1006'][t]);
    },
    '7/8'(){
      row(54,12,124,[3,10,'−7','−18'],()=>read);
      range(4,i=>line(115+i*124,46,115+i*124,74));
      row(54,76,124,t?[0,1,0,'−2']:['?','?','?','?'],i=>i%2&&t>=2?write:idle);
      caption(t>=5?'两个字节交付，共 16 bit':t>=3?'等熵编码器排空':'除以 8 向零截断，绿色为待编码非零项');
    },
    '7/9'(){
      split(50,10,250,50,1.6);
      label(245,29,'250k · QP22');label(490,29,'50k · 10',14);
      line(64,111,536,111);range(9,i=>dot(64+59*i,111,i===1&&t>=3?accent:ink,4));
      label(64,138,'170620');label(536,138,'756000');
      if(t>=3)label(123,91,'243793 ↓');
      caption(['按比特加权','加权 QP = 20','标度 2.52 × 300000 = 756000','新斜率向观测移动 1/8','下帧比值 243793/38000 ≈ 6.416'][t]);
    },
    '7/11'(){
      const values=[100,100,100,t?1000:100];
      values.forEach((n,i)=>{
        const x=82+i*133;rect(x-26,142-n*.11,52,n*.11,read);label(x,131-n*.11,n);
      });
      if(t>=2){line(50,81,540,81,accent,3);label(290,68,'平滑值 550')}
      caption(t>=5?'12 + 6 log₂(6.239) ≈ 28':t>=3?'550⁰·⁴ ≈ 12.478':'复杂度突变 · 历史分子和权重同时减半');
    },
    '7/12'(){
      [799,800].forEach((v,i)=>{
        const y=30+69*i;
        label(61,y+14,v+' bit');
        bar(119,y,329,t>=3+i?[1299,500][i]/1300:v/1300,i?read:write);
        label(516,y+14,t>=3+i?[1299,500][i]:t>=2+i?['跳过','编码'][i]:'待判');
      });
      line(321,16,321,139);
      caption('门限 800 · 下时隙补入 500 bit');
    },
    '22/0'(){
      row(42,51,64,Array.from({length:8},(_,i)=>136+i),i=>i===4?read:i===7&&t>=5?write:idle);
      label(300,28,'带 17 覆盖 136…143');
      if(t>=5){line(328,99,520,99);dot(520,99);label(420,128,'+3')}
      caption(t>=6?'输出 143 · 行缓存仍保留 140':t>=1?'8 点误差和 32 · 取 BO 偏移':'144 − 140 = 4');
    },
    '22/1'(){
      row(48,16,100,[140,'…','…','…','…'],i=>i===0?(t>=2&&t<4?wait:read):idle);
      line(98,50,98,99);
      cell(48,100,98,141,read);
      label(360,78,t===4?'141 − 140 = +1':'行缓存第零列等下块');
      label(360,122,'误用 143 会得到 −2');
      caption(['截获原始底行','写槽 0','保持第 1 拍','保持第 2 拍','读许可有效，方向为正'][t]);
    },
    '22/2'(){
      [223,224,254].forEach((v,i)=>{
        const y=18+i*47;
        label(60,y+13,v);
        bar(105,y,308,(v-216)/42,t>=i?read:idle);
        if(t>=i+2&&i)rect(105+(v-216)*308/42,y,29,18,wait);
        label(505,y+13,t>=i+4?'写 '+[223,228,255][i]:t>=i+3?'和 '+[223,228,258][i]:t>=i+1?'带 '+(v>>3):'—');
      });
      line(391,6,391,147,'#954014');
      caption('放大 216…258 · 九位加法后裁到 255');
    },
    '22/3'(){
      [100,103].forEach((x,i)=>{
        cell(60+280*i,10,195,t?[103,104][i]+' − '+x+' = '+[3,1][i]:'重建 '+x,read);
        line(158+280*i,43,300,84);
      });
      cell(195,84,210,t>=3?'带 12　(8,32)':'带 12　(6,28)',t>=3?write:idle);
      caption(t>=4?'32 >> 3 = 4':t>=2?'增量合并成 (2,4)，只写一次':'两个样本右移三位，命中同一个桶');
    },
    '22/5'(){
      const first=t===5?1:Math.min(2,t);
      row(36,44,88,[-10,-120,-50,-80,-30,-20],i=>i>=first&&i<first+4?write:idle);
      range(6,i=>label(78+i*88,28,i+16));
      [-210,-230,-130].forEach((n,i)=>{if(t>=i+2)label(128+i*172,128,'窗 '+(16+i)+'　'+n)});
      caption(t===5?'最小 −230，保留 17 至 20':'绿色为读入的四带窗，代价加 50 后比较');
    },
    '22/6'(){
      [[8,5,9],[5,5,9],[2,5,7],[5,5,3],[3,5,2]].forEach((v,i)=>{
        const x=64+i*118;
        for(let j=0;j<2;j++)line(x-35+j*35,109-v[j]*9,x+j*35,109-v[j+1]*9,t>=1+i?accent:idle,3);
        if(t>=i+1)v.forEach((n,j)=>dot(x+(j-1)*35,109-n*9,j===1?'#c36315':ink));
        if(t>=i+3)label(x,135,'类 '+[1,2,0,3,4][i]);
      });
      caption('橙点为中心 5，左右符号和从 −2 到 +2');
    },
    '22/7'(){
      const counts=[0,0,0,0,0];
      const inputs=model.events.filter(e=>e[2]===0);
      inputs.forEach(([s,b,i,v],j)=>{
        const [a,x,d]=v.split(',').map(Number);
        const k=[1,2,0,3,4][2+Math.sign(x-a)+Math.sign(x-d)];
        if(t>=s+2)counts[k]++;
        cell(25+j%4*58,4+25*(j>>2),54,t>=s?x:'',t===s?wait:t>=s+2?[idle,write,read,'#f5d7cf','#cfc6ea'][k]:idle,23);
      });
      counts.forEach((n,i)=>{label(329,26+28*i,'类 '+i);bar(367,11+28*i,152,n/12);label(548,26+28*i,n)});
      caption('六行、每行四个中心 · 已归桶 '+counts.reduce((a,b)=>a+b,0)+' / 24');
    },
    '22/8'(){
      if(t<6){
        [3,2,1,0].forEach((a,i)=>{
          const d=16*a*a-96*a;
          label(75,27+34*i,'偏移 '+a);
          bar(137,14+34*i,280,t>=2+i?-d/150:0);
          if(t>=2+i)label(493,28+34*i,'ΔD '+d);
        });
        caption(t>=2?'偏移 +3 的总代价为 −144 + 40 = −104':'谷底 16 点 · 误差和 48');
      }else{
        row(50,46,125,[-150,-20,-90,-60],()=>read);
        caption(t===6?'独立方向算例 · 四类合计 −320':'方向费 2 × 10，最终 −300');
      }
    },
    '22/9'(){
      [810,910,1010,770,700].forEach((j,i)=>{
        const valid=t>=(i<2?3:4);
        label(64,23+29*i,['左合并','上合并','关闭','BO','EO'][i]);
        bar(132,9+29*i,330,valid?j/1010:0,i===4?write:read);
        if(valid)label(521,24+29*i,j);
      });
      caption(t===6?'谷底 90 + 3 = 93':t===5?'水平 EO 胜出':t>=3?'统一误差基准后比较':'等上邻参数，同步重估两种合并模式');
    }
  };
  if(!scenes[key])return;
  container.className='algorithm';
  return tick=>{
    t=tick;
    svg='';
    scenes[key]();
    container.innerHTML='<svg viewBox="0 0 600 196" role="img"><title>'+esc(model.title)+' · T'+t+'</title>'+svg+'</svg>';
  };
}
if(typeof module!=='undefined')module.exports=frontViews;
