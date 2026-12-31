'use strict';
// A folded path: forward transform →, reconstruction ←, commit →.
// Each coloured register shows the group's NEW value at that stage, not the
// input available to its neighbour in the same cycle.
function rdSchematic(state,selected,model){
  const {svg,label:L,wire:W,path,box:B,reg:R,op:O,memory,mux,dot}=(
    typeof module==='undefined'?circuitSvg:require('./circuitSvg.js'))();
  const {pipe:p,read,pending,D,R:rate,d,r,bank,winner,commit,header}=state;
  const palette=['#076c68','#20579c','#ac4a0e','#72429b'],idle='#768693',dark='#14374b';
  const col=x=>x?palette[+x.r.mode[1]]:idle;
  const c=p.map(col),g=p.map(x=>x?.g);
  const val=(i,k)=>g[i]?.[k][0]??'—';
  const price=model.price??((a,b)=>a+2*b);
  const weight=model.lambda??2;
  const badge=(x,y,i)=>{
    const item=p[i],hot=item&&item===selected;
    return B(x-61,y-16,122,30,hot?'#c17811':c[i],hot?'#ffedbf':item?c[i]:'#f0f3f5',4)+
      L(x,y+5,'S'+i+'  '+(item?item.r.name+' #'+(item.i+1):'空拍'),15,hot?'#704409':item?'white':idle,700);
  };
  const title=(y,v)=>L(20,y,v,18,dark,750,'start');
  const delay=(x,y,w,name,value,color)=>B(x,y-16,w,32,color,'#f0f6fa')+
    L(x+w/2,y+6,name+'   '+value,16,color);
  const block=(x,y,w,a,b,k)=>B(x,y-28,w,56,k,'#f7fafb')+
    L(x+w/2,y-5,a,16,dark)+L(x+w/2,y+17,b,16,k);
  const tap=(x,y,k)=>dot(x,y,k,3.5);
  let a=B(1,1,1118,837,'#bbced5','#fff',6)+
    title(27,'01    读取与预测   /   八点并行，组间复用')+
    L(1095,27,'正向变换  →',17,dark,650,'end');
  // Input buffering and reference selection.
  const rc=col(read),mode=+(p[0]?.r.mode[1]??-1);
  a+=block(20,75,134,'原像素 SRAM',read?'地址 '+(16*read.g.y+read.g.x):'无读请求',rc)+
    W([154,75,201,75],rc)+L(178,62,'8 px',14,rc)+
    B(201,46,126,58,c[0],'#eef5f6')+L(264,66,'缓存 '+pending.length+'/16',16);
  for(let i=0;i<16;i++)a+=B(209+i%8*14,72+13*(i>>3),10,10,'none',pending[i]?col(pending[i]):'#c4d4dc',1);
  a+=W([327,75,355,75],c[0])+R(355,75,75,'X ×8',val(0,'src'),c[0])+
    W([430,75,496,75,496,107],c[1])+tap(445,75,c[0]);
  const refs=[p[0]?.r.dc,g[0]?.top[0],g[0]?.left[0],g[0]?Math.floor((g[0].top[0]+g[0].left[0]+1)/2):'—'];
  a+=memory(20,117,152,156,'参考行 / 列',['直流','上邻','左邻','均值'].map((n,i)=>'C'+i+'   '+n+'   '+(refs[i]??'—')),c[0]);
  for(let j=0;j<4;j++)a+=W([172,163+j*31,239,163+j*31],mode===j?c[0]:'#afbdc6',true,mode===j?3.5:1.5);
  a+=mux(239,209,61,128,p[0]?.r.mode??'—',c[0])+L(270,123,'SEL',15,c[0])+W([270,128,270,156],c[0])+
    W([300,209,355,209],c[0])+R(355,209,75,'P ×8',val(0,'pred'),c[0])+
    W([430,209,496,209,496,151],c[1])+tap(462,209,c[0])+badge(375,145,0);
  // A register boundary separates each operation from the next.
  a+=O(496,129,'−',c[1],22)+W([518,129,541,129],c[1])+R(541,129,78,'残差',val(1,'err'),c[1])+badge(563,64,1);
  function butterfly(x,i,name,value){
    const k=c[i];
    return W([x-26,129,x,129],k)+B(x,96,76,66,k,'#f6fafc')+
      path('M'+(x+6)+' 114h10l30 30h6M'+(x+6)+' 144h10l30 -30h6',k)+
      L(x+63,120,'+',18,k)+L(x+63,150,'−',18,k)+W([x+76,129,x+91,129],k)+
      R(x+91,129,61,name,value,k);
  }
  a+=butterfly(645,2,'行',val(2,'row'))+badge(722,64,2)+
    butterfly(823,3,'列',val(3,'coeff'))+badge(900,64,3)+
    W([975,129,998,129],c[4])+block(998,129,99,'÷16','舍入',c[4])+badge(1044,64,4)+
    W([1048,157,1048,194],c[4])+R(1000,219,96,'等级 Q',val(4,'q'),c[4]);
  a+=L(721,193,'2 行 × 4 点',16,c[2])+L(897,193,'4 列 × 2 点',16,c[3])+
    L(543,230,'行列之间按组寄存，图中展示第 0 路的值',16,idle,500,'start');
  // Sideband alignment. A wire crossing without a dot is not a junction.
  a+=W([445,75,445,313,404,313],c[0])+delay(159,313,245,'X   延迟 6 拍  →',val(7,'src'),c[7])+
    W([159,313,110,313,110,351,326,351,326,385],c[7])+
    W([462,209,462,277,520,277],c[0])+delay(520,277,194,'P   延迟 5 拍',val(6,'pred'),c[6])+
    W([714,277,743,277,743,390],c[6]);
  a+=W([1048,244,1048,325],c[5])+tap(1048,280,c[4])+
    W([1048,280,1094,280,1094,509,1014,509],c[4])+
    block(973,353,104,'×16','逆列 ±',c[5])+W([973,353,949,353],c[5])+
    R(856,353,93,'逆列',val(5,'inv'),c[5])+badge(889,286,5)+
    W([856,353,828,353,828,384],c[6])+block(781,412,94,'逆行 ÷8',val(6,'restored'),c[6])+
    W([781,412,765,412],c[6])+O(743,412,'+',c[6],22)+W([721,412,702,412],c[6])+
    block(620,412,82,'Clip','0…255',c[6])+W([620,412,599,412],c[6])+
    R(508,412,91,'重建',val(6,'recon'),c[6])+badge(604,347,6);
  a+=L(1080,430,'← 重建',17,dark,650,'end')+badge(422,352,7);
  // Parallel SSE and code length reductions.
  a+=W([508,412,390,412],c[7])+B(245,385,145,54,c[7],'#f1f7fa')+
    L(317,406,'(X − 重建)²',17)+L(317,429,'8 路并行',16,c[7])+
    W([245,412,219,412],c[7])+O(198,412,'Σ',c[7],21)+W([177,412,151,412],c[7])+
    R(55,412,96,'D 组',g[7]?.d,c[7]);
  a+=delay(818,509,196,'Q   延迟 2 拍',val(7,'q'),c[7])+W([818,509,775,509],c[7])+
    block(623,509,152,'有符号码字','8 路计长',c[7])+W([623,509,219,509],c[7])+
    L(420,496,g[7]?g[7].bits.map(b=>b.length).join(' + '):'八个等级的码长',16,c[7])+
    O(198,509,'Σ',c[7],21)+W([177,509,151,509],c[7])+R(55,509,96,'R 组',g[7]?.r,c[7]);
  const x=p[8],k=c[8],cost=price(D,rate);
  a+=W([55,412,21,412,21,641,153,641],k)+W([55,509,40,509,40,759,153,759],k);
  a+=badge(113,569,8)+L(200,575,'段内累加  →  段末写表  →  三段齐全后决选',18,dark,700,'start');
  for(let i=0;i<2;i++){
    const y=641+118*i;
    a+=O(174,y,'+',k,21)+W([195,y,228,y],k)+R(228,y,105,i?'ΣR':'ΣD',x?(i?rate:D):null,k)+
      W([333,y,355,y,355,y-44,174,y-44,174,y-21],k)+tap(355,y,k)+
      L(261,y-51,x?(x.i?'旧值 '+(i?r:d):'首组清零'):'无写使能',15,k);
  }
  a+=L(101,628,x?'D '+x.g.d:'D —',17,k)+L(100,746,x?'R '+x.g.r+' + '+header:'R —',16,k)+
    L(62,808,'R 加模式前缀位数，仅首段首组有效',15,idle,500,'start');
  a+=W([355,759,427,759],k)+O(449,759,'×',k,22)+W([449,811,449,781],k)+L(503,816,'λ '+weight,17,k)+
    W([471,759,544,759,544,723],k)+W([355,641,544,641,544,679],k)+O(544,701,'+',k,22)+
    L(492,683,'J 段',16,k)+L(545,793,x?cost:'—',18,k);
  const wr=commit?k:idle;
  a+=W([566,701,594,701],wr)+O(615,701,'+',wr,21)+W([636,701,677,701],wr)+
    W([770,785,770,818,615,818,615,722],wr)+L(702,810,'旧 J 回读',15,wr);
  a+=B(677,593,183,192,wr,'#f4f8fa')+L(768,617,'候选 J   /   P0–P2',16,dark)+
    L(770,573,'WE '+Number(!!commit)+'   '+(commit?x.r.mode:'保持'),16,wr)+W([770,577,770,593],wr);
  for(const [i,v] of bank.entries()){
    const y=644+38*i,active=commit&&x.r.mode==='C'+i;
    a+=B(684,y-17,169,34,'none',active?'#ffedbf':'white')+L(705,y+5,'C'+i,16,palette[i]);
    for(let n=0;n<3;n++)a+=B(726+11*n,y-9,8,18,'none',v.mask.includes(String(n))?palette[i]:'#d4dfe4');
    a+=L(804,y+5,v.mask?v.j:'—',16,dark)+W([860,y,890,y,890,y+(i%2?-10:10),910,y+(i%2?-10:10)],v.mask==='012'?palette[i]:idle);
  }
  const win=winner>=0?palette[winner]:idle;
  for(const [i,y] of [663,739].entries()){
    const ready=bank.slice(2*i,2*i+2).every(v=>v.mask==='012'),line=ready?dark:idle;
    a+=mux(910,y,55,62,'min',line)+W([965,y,985,y,985,i?711:691,1004,i?711:691],line);
  }
  a+=mux(1004,701,58,78,'min',win)+W([1062,701,1100,701],win)+L(1010,610,'比较树',17,dark)+
    L(1000,798,winner>=0?'C'+winner+' 最小，J = '+bank[winner].j:'等待四路齐全',17,win);
  return svg(1120,838,'四候选交织，八点共享流水。无圆点的交叉不连接。',a);
}
if(typeof module!=='undefined')module.exports=rdSchematic;
