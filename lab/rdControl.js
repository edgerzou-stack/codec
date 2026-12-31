'use strict';
// Single pending tail request. The issue slots are prescribed by the trace.
// No unobserved ready signal or priority policy is inferred.
function rdControl(f,model,t,selected){
  const {svg,label:L,box:B,wire:W,reg:R,andGate:G,mux,compare:Q,counter,decoder,feedback,op,dot}=
    (typeof module==='undefined'?circuitSvg:require('./circuitSvg.js'))();
  const {before,after,req,dep,grant,mask,oldJ,groupJ,accJ,previous,count,limit,writeId,prior}=f.ctrl;
  const out=f.pipe[8],read=f.read,tag=x=>x.r.name+' #'+(x.i+1);
  const green='#006858',blue='#1c518e',muted='#627587',amber='#9d450e',ink='#19394e';
  const active=out?blue:muted,permit=grant?green:req?amber:muted,write=f.commit?green:muted;
  const text=(x,y,v,c=ink,size=16)=>L(x,y,v,size,c,650);
  const line=(points,color=active)=>W(points,color);
  const bits=v=>v.toString(2).padStart(3,'0');
  const b3=before[3],a3=after[3];
  const status=req&&!dep?'缺 P1，申请保持':grant?'本拍授予 C3·P2':read?.r.name==='C3·P2'?'已授权，连续读组':t<128?'尚未申请':'申请已撤销';
  let a=B(2,2,1016,238,'#b8cdd7','#f6fafc',8)+B(2,252,1016,338,'#b8cdd7','#fbfcfd',8);
  const head=(y,s)=>L(20,y,s,18,ink,750,'start');
  a+=head(29,'01   发射控制   /   C3·P2 的依赖检查')+text(800,29,'拍初读取   ·   P2  P1  P0',muted);
  a+=B(20,47,170,174,blue,'white')+text(105,69,'完成位表  4 × 3',blue);
  before.forEach((v,i)=>{
    const y=91+i*35;
    a+=B(24,y-16,162,32,'none',i===3?'#ffefce':'#edf3f9')+text(54,y+6,'C'+i)+text(130,y+6,bits(v),i===3?amber:blue,18)+
      line([190,y,246,y],i===3?amber:muted);
  });
  a+=mux(246,143,60,140,'4:1',blue)+text(276,56,'ID = 11',blue)+line([276,61,276,84],blue)+
    line([306,143,406,143,406,130,434,130],blue)+text(366,129,bits(b3),blue,18)+
    text(369,169,'需 011',ink)+line([400,163,416,163,416,152,434,152],blue)+
    G(434,141,'&',blue)+line([488,141,569,141],blue)+text(528,129,bits(mask),blue,18)+
    Q(569,141,'011',blue)+line([645,141,732,141],dep?green:amber)+text(688,128,'dep '+Number(dep),dep?green:amber)+
    R(460,76,185,'尾段请求   C3·P2','req = '+Number(req),req?blue:muted)+
    line([645,76,711,76,711,119,732,119],req?blue:muted)+G(732,130,'&',permit)+
    line([786,130,840,130],permit)+decoder(840,130,154,'单请求仲裁','grant = '+Number(grant),permit)+
    text(859,182,status,permit,17)+text(472,209,'完成位表 C3    '+bits(b3)+'   →   '+bits(a3),b3===a3?ink:green)+
    text(832,212,'读口   '+(read?tag(read):'本拍无读'),read?green:muted);
  a+=head(282,'02   返回通路   /   按标签累加，末组写回')+
    text(809,282,'拍末更新   ·   λ = '+(model.lambda??2),blue);
  a+=decoder(20,342,166,'S8  返回标签',out?tag(out):'无返回',active)+line([186,342,233,342])+
    counter(233,342,146,'已收组数',previous,count,active)+line([379,342,440,342])+
    Q(440,342,limit,active)+line([516,342,526,342,526,351,536,351],active)+
    G(536,342,'&',write)+line([590,342,620,342],write)+
    text(477,313,'valid '+Number(!!out),active,13)+line([504,309,523,309,523,333,536,333],active)+
    text(599,330,'末组',write,12)+
    decoder(620,342,158,'写地址译码',out?out.r.name:'无标签',write)+
    line([778,342,841,342],write)+R(841,342,154,'完成位置位',f.commit?'写 '+out.r.name:'保持',write)+
    W([103,317,103,294,700,294,700,317],active)+
    text(285,310,'返回标签  /  候选与分段',active,13);
  a+=B(20,399,189,78,active,'#eef5fb')+text(114,421,'组代价   D + λR',active)+
    text(114,446,out?out.g.d+' + '+(model.lambda??2)+' × '+(out.g.r+f.header):'无有效组',active)+
    text(114,468,out?'= '+groupJ:'—',active,18)+line([209,438,282,438])+
    op(304,438,'+',active,22)+line([326,438,386,438])+
    R(386,438,156,'段累加寄存器',accJ,active)+text(464,399,'写使能 '+Number(!!out),active)+
    W([542,438,568,438],active,false)+feedback(568,438,514,304,460,active)+
    text(433,504,'旧值 '+oldJ+'  ·  首组清零',active)+
    W([356,438,356,380,628,380,628,438,678,438],write)+dot(356,438,active)+
    text(658,416,'新和',write)+op(700,438,'+',write,22)+line([722,438,793,438],write)+
    R(793,438,175,'候选表 C'+writeId,f.bank[writeId].j,write)+dot(810,342,write)+line([810,342,810,413],write)+
    text(850,395,'WE '+Number(!!f.commit),write)+
    W([968,438,987,438],write,false)+feedback(987,438,514,700,460,write)+text(843,504,'原已提交值 '+prior,write);
  const calc=out?tag(out)+'　'+oldJ+' + '+groupJ+' = '+accJ+'　'+(f.commit?'提交 '+prior+' + '+accJ+' = '+f.bank[writeId].j:'仅更新段内和'):'无组返回，累加寄存器与候选表保持';
  const received=t<136?0:count;
  const focus='跟踪 '+tag(selected)+'　·　T'+selected.t0+' 预测   →   T'+(selected.t0+8)+' 写回';
  a+=B(19,535,980,40,'none','#eaf1f6')+text(510,561,focus,ink,17);
  const note=t===151?'末组到达，拍末置 P1。依赖比较仍用拍初 001。':grant?'读到 011，P2 首组发射。后续读组沿用本次授权。':
    req?'缺 P1，已收 '+received+'/16 组。本拍计入等待，距 T152 还有 '+(152-t)+' 拍。':status;
  const selectedTime=selected.t0+8;
  return '<div class="rdControl" data-tick="'+t+'"><div class="ctrlTools">'+
    [[142,'等待'],[150,'倒数第二组'],[151,'置位'],[152,'放行'],[168,'首回'],[selectedTime,'跟踪组写回']].map(([at,n])=>
      '<button data-at="'+at+'" '+(n==='跟踪组写回'?'data-group="'+selected.t0+'"':'')+'>'+n+' T'+at+'</button>').join('')+
    '<button class="ctrlZoom">切换缩放</button></div>'+
    '<div class="ctrlPan"><button data-pan="0">完成位与输入</button><button data-pan=".52">比较与累加</button><button data-pan="1">授权与写回</button></div>'+
    '<div class="gateStatus">T'+t+'　'+note+'</div><div class="ctrlSheet">'+svg(1020,592,'发射依赖与段末提交 T'+t,a)+'</div>'+
    '<div class="ctrlExplain">'+calc+'</div><small>教学假设：T128 起仅 C3·P2 请求尾段，须等 P1 提交。grant 只在首组读入时有效。上图只判定这笔请求，下图跟踪全部返回。蓝色为运算，橙色为等待，绿色为授权或提交，灰色为未启用。实际资料只规定读写窗口。</small></div>';
}
function controlPan(button){
  const view=button.closest('.rdControl').querySelector('.ctrlSheet');
  view.scrollLeft=(view.scrollWidth-view.clientWidth)*Number(button.dataset.pan);
}
if(typeof module!=='undefined')module.exports=rdControl;
