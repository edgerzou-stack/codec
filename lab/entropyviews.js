'use strict';
// Illustrations use the case's local sampling edge. No mutable diagram state
// survives a seek. In a partial calculation a dash means no committed value.
function entropyViews(container,key,model,view,playerAt){
  const ink='#183e52',sea='#087365',mint='#a6ebd7',blue='#c0def6',
        gold='#ffda8c',fog='#eaf0f4',pink='#ffc9b6';
  const many=(count,f)=>Array.from({length:count},(_,i)=>f(i)).join('');
  const text=(x,y,s,c=ink,size=16,anchor='middle')=>
    '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+c+'" font-size="'+size+'" font-weight="600">'+esc(String(s))+'</text>';
  const box=(x,y,w,h,c,r=4)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+c+'"/>';
  const line=(x,y,u,v,c=ink)=>'<path d="M'+x+' '+y+'L'+u+' '+v+'" stroke="'+c+'" stroke-width="2"/>';
  const dot=(x,y,c=sea)=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="'+c+'"/>';
  const cell=(x,y,w,h,s,c=fog,sz=16)=>box(x,y,w,h,c)+text(x+w/2,y+h/2+sz*.34,s,ink,sz);
  const bits=(x,y,s,n=String(s).length,split=0,step=28)=>many(String(s).length,i=>
    cell(x+step*i,y,step-3,28,i<n?String(s)[i]:'·',i>=n?fog:i<split?blue:mint));
  const scale=(x,y,w,a,b,total)=>box(x,y,w,20,fog)+box(x,y,w*a/total,20,blue)+box(x+w*a/total,y,w*b/total,20,gold);
  const axis=(x,y,w,p)=>line(x,y,x+w,y)+dot(x+w*p,y);
  const row=(y,s,c=ink)=>text(240,y,s,c);
  const map=(x,y,cols,rows,w,draw)=>many(cols*rows,i=>draw(x+w*(i%cols),y+w*Math.floor(i/cols),i));
  const scan=(x,y,columns,rows,w,entries,focus)=>map(x,y,columns,rows,w,(a,b,i)=>
    cell(a,b,w-2,w-2,entries[i]??'',i===focus?gold:entries[i]!=null?mint:fog,Math.min(16,w-4)));
  const quad=(x,y,path,on)=>{
    let w=128;
    for(const d of path){w/=2;x+=w*(Number(d)%2);y+=w*Math.floor(Number(d)/2)}
    return box(x,y,w-1,w-1,on?gold:blue,1);
  };
  function leaves(t,items,at,requestDelay=0){
    return map(15,12,8,8,16,(x,y)=>box(x,y,15,15,fog,1))+
      items.map(([path,coord,side],i)=>quad(15,12,path,t===i)+
        cell(175,13+43*i,66,32,path,t===i?gold:t>i?blue:fog)+
        text(352,35+43*i,t>=i+at?coord+(t<i+at+requestDelay?' · 请求待发':' · '+side+'×'+side):'坐标累加中',t>=i+at?sea:ink)).join('');
  }
  function planes(t,start,level){
    return ['Y','Cb','Cr'].map((s,i)=>{
      const size=i?58:116,x=[8,140,214][i],active=t>=start+i;
      return cell(x,18,size,size,s,i===1&&active?pink:active?blue:fog)+
        text(x+size/2,18+size-7,active?(i===1?'0':'1'):'?',ink,13);
    }).join('')+text(375,30,'等级 FIFO')+
      cell(314,42,60,34,level,t>=start+1?mint:blue)+cell(378,42,60,34,'−2',t>=start+3?mint:blue)+
      text(376,103,'已读 '+(t>=start+3?2:t>=start+1?1:0)+' / 2')+
      text(376,130,t===start+2?'Cb 不推进指针':'4:2:0',sea);
  }
  function updates(t,first,second,forward){
    const read=forward?3:4;
    const transition=t<2?'等待分类':t<read?'0 → '+first:
      t===read?'第二笔取数':t===read+1?first+' ⊕ '+(forward?0:1):first+' → '+second;
    const waiting=t>=1&&t<read;
    return text(70,30,'读端')+text(239,30,'状态转移')+text(409,30,'写端')+
      cell(26,43,88,36,t<read?(waiting?'保持':'0'):first,waiting?gold:blue)+line(114,61,155,61)+
      cell(155,43,168,36,transition,t===2||t===read+2?mint:fog)+line(323,61,362,61)+
      cell(362,43,90,36,t<3?'—':t<read+3?first:second,t>=3?mint:fog)+
      '<path d="M'+(forward?239:406)+' 80V104H70V80l-6 8m6-8l6 8" fill="none" stroke="'+(t>=read?sea:'#9ab6bb')+'" stroke-width="3"/>'+
      row(137,(forward?'转发网络':'RAM 写后再读')+(t>=read?' · 第二笔读 '+first:waiting?' · 第二笔等待新状态':' · 首笔读 0'));
  }
  function interval(y,width,cut,code,show){
    if(!show)return box(15,y,310,26,fog)+text(400,y+19,'未请求');
    const scale=310/width,x=15+code*scale;
    return box(15,y,cut*scale,26,mint)+box(15+cut*scale,y,(width-cut)*scale,26,gold)+
      line(x,y-4,x,y+30)+text(x,y+46,code)+text(400,y+18,'分界 '+cut);
  }
  function pairCost(t,items,max,late){
    return items.map(([name,a,b,start],i)=>{
      const y=12+50*i,first=t>=start,both=t>=start+late;
      return text(54,y+20,name)+scale(114,y+5,230,first?a:0,both?b:0,max)+
        text(408,y+20,both?a+b:first?a:'—',both?sea:ink);
    }).join('');
  }
  const charts={
    '1/0':t=>leaves(t,[['0','(0,0)',32],['10','(32,0)',16]],2)+
      text(310,126,t>=4?'10 → 帧内方向':t>=3?'0 → 合并索引':'残差队列不读',sea),
    '1/1':t=>cell(12,12,109,34,'槽 7 · +1',t<2?gold:mint)+
      text(205,36,t<2?'⊣ 未放行':'CBF = 1 →')+text(370,36,t<3?'sig 待取':'sig = 1')+
      scale(35,68,410,t>=4?270:0,t>=4?240:0,510)+(t<4?row(85,t===3?'编码级气泡，等待 sig':'区间尚未划分'):text(137,85,'270')+text(349,85,'240'))+
      row(130,t<4?'Range 保持 510':'240 × 2 = 480',sea),
    '1/2':t=>leaves(t,[['113','(56,8)',8],['12','(32,16)',16]],3,1)+
      text(305,123,t<1?'1 → 1 → 3':t<3?'末位 3 回退':'1 → 2　深度 2',sea),
    '1/3':t=>row(26,t<1?'split = 0':'Skip = 1　只读合并索引')+
      bits(204,44,'10',t-1,1,36)+many(5,i=>cell(36+i*83,95,77,36,'索引 '+i,t<2?fog:t<3?(i?blue:pink):i===1?mint:fog)),
    '1/4':t=>planes(t,3,'+4'),
    '1/7':t=>text(88,29,'待定字节')+bits(172,10,t>=3?'00111011':'00111010',8,7,35)+
      text(88,80,t<2?'等待高位':'进位 ↑')+bits(137,61,'100000101',t>=2?9:0,1,35)+
      row(128,t<2?'3A 暂不输出':t<4?'3A + 1　低八位 05 留存':'交付 3B　缓存 05',sea),
    '1/8':t=>[4,-2,15].map((v,i)=>text(52,32+i*46,'址 '+[1,4,0][i])+
      scale(92,14+i*46,212,t>=i+2?[3,2,2][i]:0,t>=i+3?[1,0,13][i]:0,15)+
      text(391,32+i*46,t<i?'—':t<i+2?'幅度 '+Math.abs(v):Math.abs(v)+' − '+[3,2,2][i]+' = '+(t<i+3?'?':[1,0,13][i]))).join(''),
    '1/9':t=>row(22,t<2?'左 0 ＋ 上 0 → ctx 0':'冻结状态 24 × 2 + 0 = 48')+
      pairCostShift(t,[['⊕ 0 → 48',7303,0,4],['⊕ 1 → 49',91900,0,5]],91900),
    '1/10':t=>updates(t,1,3,false),
    '1/11':t=>interval(10,510,270,100,t>=1)+interval(69,270,142,100,t>=4)+
      row(142,t<2?'输入码值 100':t<4?'split = 0，才可请求 Skip':'Skip = 0　补入 1 得 201',sea),
    '11/0':t=>row(24,'L1 · 方向符号 01')+
      bits(18,50,'01',t+1,1,36)+scale(108,54,350,t>=2?17734:0,t>=3?128857:0,146591)+
      text(145,100,t>=1?'18 ⊕ 0':'—')+text(355,100,t>=2?'78 ⊕ 1':'—')+
      row(135,t<3?'两次独立查表':t===3?'累计 17734':'146591 ÷ 32768 ≈ 4.474 bit',sea),
    '11/1':t=>['0','00','xxxxx'].map((s,i)=>text(65,32+i*46,['正号','零余量','模式编号'][i])+
      bits(144,12+i*46,s,t>=i?s.length:0)+text(380,32+i*46,t>=i+2?s.length+' × 32768':'—')).join(''),
    '11/2':t=>line(235,10,235,122)+text(235,143,'64')+[86,46,64].map((u,i)=>
      text(56,29+42*i,'初值 '+[201,137,154][i])+axis(110,25+42*i,250,t>=i+2?u/128:0)+
      text(412,30+42*i,t>=i+3?'S='+[45,34,1][i]:t>=i+2?'u='+u:'—')).join(''),
    '11/3':t=>updates(t,2,4,true),
    '11/4':t=>pairCost(t,[['命中 10',4684,32768,3],['剩余 15',111610,163840,4]],275450,1)+row(132,'蓝 · 标志费　　　黄 · 编号费',sea),
    '11/5':t=>['0','10','11','01100'].map((s,i)=>text(70,26+35*i,'方向 '+[10,9,11,15][i])+
      bits(156,7+35*i,s,t>i?s.length:0,i===3?0:s.length)+text(387,26+35*i,t>=i+2?s.length*32768:'—')).join(''),
    '11/6':t=>cell(77,55,98,77,'当前块')+cell(7,100,65,32,'A1 4',blue)+
      cell(109,16,66,32,'B1 4',t>=2?pink:fog)+cell(179,16,66,32,'B0 7',t>=3?mint:fog)+
      text(351,40,t>=2?'B1 重复，丢弃':'读左邻')+
      cell(286,56,67,34,t>=2?4:'—',blue)+cell(359,56,67,34,t>=4?7:'—',mint)+
      text(356,123,t<5?'列表去重':t===5?'idx 1 → 10':'费用 107421',sea),
    '11/7':t=>line(230,8,230,109)+[8,-6].map((v,i)=>{
      const y=26+i*53,dx=v*20;
      return line(230,y,230+dx,y,'#8daabc')+dot(230+dx,y)+text(230+dx,y-7,v)+
        (t>=i+2?line(230,y+16,230+dx/(i?1:2),y+16,sea)+dot(230+dx/(i?1:2),y+16):'')+
        text(52,y+8,i?'4 / 4':'2 / 4');
    }).join('')+row(137,t<2?'灰线为原位移':t===2?'索引 4 ← +4':'另一次试算，索引 4 ← −6'),
    '11/8':t=>text(80,33,t>=1?'状态 45':'待读模型')+bits(152,12,'101101',t>=1?6:0,5)+text(350,33,'⊕ 1')+
      text(80,80,t>=2?'地址 44':'待异或')+bits(152,60,'101100',t>=2?6:0,5)+row(128,t<3?'左 1 + 上 1 选模型 2':'表值 8178 ≈ 0.250 bit',sea),
    '11/10':t=>text(65,30,'X = 2')+bits(113,10,'11',t>=2?2:t,2)+bits(185,10,'000',t>=3?3:0)+
      text(364,30,'EG1 + 正号')+text(65,77,'Y = 0')+bits(113,58,'0',t>=2?1:0,1)+
      text(289,77,t>=3?'第二门限跳过':'')+row(130,t>=4?'101234 + 98304 + 75932 = 275470':'蓝 · 上下文位　绿 · 旁路位'),
    '11/11':t=>many(4,i=>cell(17,8+i*35,151,32,(i*32)+'–'+(i*32+31)+' 行',t>=5+i?mint:t===4+i?gold:fog))+
      text(318,34,t<1?'L0':'L0 · 参考 2')+text(318,75,Math.max(0,Math.min(4,t-4))*4+' / 16 KiB')+
      text(318,116,t<8?'整窗暂不可读':t===8?'四批均已到齐':'亮度样本 96',sea),
    '11/12':t=>['B','P'].map((s,i)=>text(48,34+52*i,s+' 片')+bits(92,15+i*52,i?'10001100':'10101001',t>=2+i?8:0,4)+
      text(390,34+52*i,t>=3+i?(i?'70 → 13':'66 → 5'):'QP 32')).join('')+row(137,'高四位取斜率，低四位取截距',sea),
    '19/0':t=>[26,11,-11].map((x,i)=>text(45,31+46*i,'C '+x)+
      (i?[1,0]:[3,2,0]).map((q,j)=>cell(92+124*j,8+i*46,117,36,t>=i+4?'D '+(Math.abs(x)-10*q)**2:t>=i+3?'级 '+q:t===i+2&&j===0?'q = '+q:'—',t>=i+3?blue:fog)).join('')+
      (i&&t>=i+3?text(400,31+46*i,'重复 0',sea):'')).join(''),
    '19/2':t=>scan(15,8,3,3,45,{0:t>=5?'0':'?',1:t<2?'1*':0,2:0,3:0,4:0,6:0},t<2?1:0)+
      text(315,30,t<2?'右邻暂定 1，等待回写':t===2?'五点已齐，尚未求和':'五点和 = 0')+
      text(315,75,t>=4?'保留 3　清零 2':t<2?'地址冻结':'等待费用')+text(315,120,t>=6?'写回等级 0':t>=5?'选择 0':'',sea),
    '19/3':t=>scan(16,12,2,2,64,{0:t>=4?0:'?',1:t>=1?0:'1*',2:1},t<1?1:0)+
      text(311,32,t<1?'右和下 → 11':'右和下 → 01')+
      text(311,75,t>=2?'保留 10 + 3 = 13':'保留费待查')+text(311,119,t>=3?'全零 12 胜出':'',sea),
    '19/4':t=>pairCost(t,[['L = 1',123904,150000,2],['L = 0',230400,12000,3]],273904,1)+
      row(131,t===5?'清零少花 31504':'蓝 · 失真 ×1024　黄 · 位数 ×60000',sea),
    '19/5':t=>row(23,t<1?'等级 1':t===1?'显著性 1　大于一待判':'显著性 1　大于一 0')+
      text(117,64,t>=3?'15 ⊕ 1 = 14':t===2?'读状态 15':'sig')+text(360,64,t>=4?'0 ⊕ 0 = 0':t===3?'读状态 0':'gr1')+
      scale(38,83,405,t>=3?20159:0,t>=4?32768:0,52927)+row(135,t>=5?'总计 52927，符号另算':'两组状态独立',sea),
    '19/6':t=>['00','100','1100'].map((s,i)=>text(61,31+i*46,'余量 '+2*i)+bits(131,11+i*46,s,t>i?s.length:0,s.length-1)+
      text(360,31+i*46,t>=i+3?s.length+' + 符号 = '+(s.length+1)+' 位':'商 '+i)).join(''),
    '19/7':t=>scan(14,12,8,8,16,{53:'×'},53)+['横扫','竖扫','对角'].map((s,i)=>
      text(228,34+i*43,s)+text(363,34+i*43,t>=i+3?(i===2?'9 + 3 = 12':'15 + 3 = 18'):t>=i?'模式 '+[26,10,0][i]:'—',sea)).join(''),
    '19/8':t=>map(14,10,4,4,33,(x,y,i)=>{
      const s=i%4+Math.floor(i/4);
      return cell(x,y,31,31,s,i===[0,5,9][Math.min(t,2)]?gold:s<3?blue:fog);
    })+[2,1,0].map((v,i)=>text(310,34+i*42,'局部和 '+[0,2,3][i]+(t>=i+2?' → 12 + '+v+' = '+(12+v):' → ?'))).join(''),
    '19/9':t=>text(90,34,'初值 184')+bits(172,14,'10111000',8,4)+
      row(80,t<1?'11 和 8 分离':'(10 × 37 >> 4) + 48 = 71')+
      text(90,125,t>=2?'状态 15':'待打包')+(t===4?text(305,125,'15 ⊕ 1 = 14，约 20160'):bits(172,105,'00001111',t>=3?8:0,7)),
    '19/10':t=>pairCost(t,[['1 → 14',20160,0,2],['0 → 15',50010,0,3]],50010,0)+row(134,t<4?'近似表 · 状态 15 · MPS = 1':'近似 0.615 位 与 1.526 位',sea),
    '19/11':t=>row(23,'原值 110　预测 96')+line(45,82,435,82)+
      many(15,i=>line(45+i*27,78,45+i*27,87))+dot(45,82)+dot(423,82)+
      text(45,108,96)+text(423,108,110)+(t>=9?dot(315,82,'#cc721f')+text(315,108,106):'')+
      row(59,t<5?'差 14':t<7?'舍入到等级 1':t<9?'反量化残差 10':'96 + 10 = 106')+row(138,t>=12?'邻块可试读 106':'临时参考未放行',sea),
    '19/12':t=>text(78,31,'慢环精评')+cell(13,48,132,36,t<7?'15 → 1':t<15?'1 / 0':t<20?'2.5 / 0.2':'选择 0',blue)+
      text(240,31,'同号色度')+cell(176,48,128,36,t<22?'未齐':'已齐',t<22?gold:mint)+
      text(403,31,'写端')+cell(342,48,123,36,t<22?'锁定':'提交一次',t<22?fog:mint)+
      row(130,t<7?'量化初筛':t<15?'精评核心 '+(t-6)+' / 8':t<20?'两笔码率已得':'242400 < 273904',sea),
    '19/13':t=>map(15,8,4,4,34,(x,y,i)=>cell(x,y,32,32,i===0&&t<3?1:0,i===0&&t<3?gold:t>=3?mint:fog))+
      text(313,34,'16 路并算 · 非零示意在左上')+text(313,76,t>=2?'138000 − 106496 = 31504':'共享概率快照')+
      text(313,119,t>=4?'全零 → SBF = 0':'组标志待定',sea),
    '19/14':t=>map(18,8,4,4,34,(x,y,i)=>cell(x,y,32,32,t?[31,26,35,28,19,33,32,27,30,21,24,23,29,37,36,34][i]:i,
      t>=3&&[4,9].includes(i)?(t===8&&i===9?mint:gold):fog))+
      text(311,30,t?'左表为粗分':'左表为模式编号')+text(311,65,t>=4?'#4　12 + 6 = 18':'')+
      text(311,99,t>=4?'#9　11 + 5 = 16':'')+text(311,135,t>=8?'提交 #9':t>=4?'精评 '+(t-3)+' / 4':'',sea),
    '19/15':t=>cell(13,15,150,45,t<1?'Cb 11':t===1?'等级 1 → 10':'(11−10)² = 1',blue)+cell(13,87,150,45,t<1?'Cr 待发':t===1?'Cr −4':t===2?'等级 0 → 0':'(−4−0)² = 16',blue)+
      line(163,37,216,74)+line(163,109,216,74)+cell(216,52,106,42,t>=3?'17':'Σ',t>=3?gold:fog)+
      text(400,39,'亮度标签')+text(400,81,t>=5?'#3':'未到')+text(400,121,t>=5?'交付 17':'等待',sea),
    '19/16':t=>pairCost(t,[['#3',25,17,1],['#4',36,2,2]],42,2)+row(135,t>=5?'38 < 42，#4 反超':'蓝 · 亮度　黄 · 色度',sea),
    '21/0':t=>row(26,'队列占用　'+[3,6,8,7,7,7][t]+' / 8')+
      many(8,i=>cell(25+54*i,50,51,42,i+1,i<[3,6,8,7,7,7][t]?(t===2?gold:mint):fog))+
      row(130,['初值 3，写入 4','3 + 4 − 1 = 6','6 + 2 − 0 = 8','8 + 0 − 1 = 7','前端气泡，第二条正核对标签','第二条控制已交付'][t]),
    '21/1':t=>leaves(t,[['232','(16,56)',8],['233','(24,56)',8],['3','(32,32)',32]],3),
    '21/2':t=>text(57,37,'叶 0')+bits(121,17,'0',t>=2?1:0,1)+text(336,37,t>=3?'索引 0 · 结束':t===2?'首位为 0':'等待首位')+
      text(57,87,'叶 1')+bits(121,67,'1111',t>=3?4:0,1)+text(336,87,t>=4?'索引 4 · 结束':'上限 4')+row(136,'两条 Skip 路径均不读残差',sea),
    '21/3':t=>text(63,78,'Skip = 0')+line(120,72,177,35)+line(120,72,177,109)+
      text(239,39,t>=2?'方向 26':'帧内')+text(239,113,t>=3?'5 + 2 = 7':'帧间')+
      cell(314,17,153,35,t>=3?'CBF 1 → 变换':'待判决',t>=3?blue:fog)+cell(314,91,153,35,t>=4?'CBF 0 → 结束':'待判决',t>=4?mint:fog),
    '21/4':t=>planes(t,2,'+15'),
    '21/5':t=>text(94,29,'上下文解码')+bits(78,49,'1',t>=2?1:0,1)+
      text(240,29,'字段控制')+cell(173,49,134,31,t<3?'等首位':'1 < 4',t===3?gold:blue)+
      text(383,29,'旁路解码')+bits(369,49,'0',t>=6?1:0)+
      row(128,t<4?'先确认是否到达上限':t<7?'允许读取终止位':'10 → 索引 1',sea),
    '21/6':t=>bits(76,14,'110011',t+1,3,56)+text(154,80,t<3?'计数 '+Math.min(2,t):'基数 6')+
      text(322,80,t<5?'收集后缀':['0','01','011','011'][t-5])+row(127,t>=8?'6 + 3 = 9':'前缀终止后移入三位',sea),
    '21/8':t=>map(12,8,4,4,34,(x,y,i)=>{
      const j=[5,8,1,4,0].indexOf(i);
      return cell(x,y,32,32,j<0?'':[1,1,4,-2,15][j],j===t?gold:j>=0&&j<t?mint:fog);
    })+many(5,i=>text(316,24+i*26,t>=i?'地址 '+[5,8,1,4,0][i]+(t>=i+3?'　'+['省略','省略','4 − 3 = 1','2 − 2 = 0','15 − 2 = 13'][i]:'　待取基数'):'')),
    '21/9':t=>many(7,i=>cell(31+i*60,12,54,32,[0,0,1,1,-2,4,15][i],i<2?fog:i===t+2?gold:blue))+
      text(115,83,'非零符号')+bits(193,63,'00100',t-1,0,42)+row(130,t>=6?'零项不入队，七项只写五位':'负号记 1，正号记 0',sea),
    '21/10':t=>interval(9,510,270,300,t>=1)+interval(68,480,240,60,t>=4)+
      row(141,t<2?'根节点判定':t<4?'划分为四块，先定位左上':'码值 60 → 左上子块停止划分',sea)
  };
  function pairCostShift(t,items,max){
    return '<g transform="translate(0 25)">'+pairCost(t,items,max,0)+'</g>';
  }
  if(!Object.hasOwn(charts,key))return;
  container.className='algorithm';
  return t=>{
    container.innerHTML='<svg viewBox="0 0 480 154" role="img"><title>'+esc(model.title)+' · T'+t+'</title>'+charts[key](t)+'</svg>';
  };
}
if(typeof module!=='undefined')module.exports=entropyViews;
