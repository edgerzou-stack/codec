'use strict';
// Only the four-way TT example. Each entry describes the group at a different
// pipeline boundary. Reconstruct state from the chosen trace, even on rewind.
function rdDatapath(runs,groups,lane,input,model={}){
  const price=model.price??((d,r)=>d+2*r);
  const colors=['#086b68','#295cb0','#a64a12','#77429e'];
  const dim='#637989';
  const tag=x=>x?x.r.name+' #'+(x.i+1):'空拍';
  const color=x=>x?colors[+x.r.mode[1]]:dim;
  const sum=a=>a.reduce((p,v)=>p+v,0);
  const last=r=>r.first+r.groups.length-1;
  const middle=runs.find(x=>x.name==='C3·P1');
  const tail=runs.find(x=>x.name==='C3·P2');
  const control=typeof module==='undefined'?rdControl:require('./rdControl.js');
  function state(t){
    const pipe=Array.from({length:9},(_,s)=>lane.get(t-s));
    const out=pipe[8],read=input.get(t);
    const pending=groups.filter(x=>x.r.issue+x.i<=t&&x.t0>t);
    const bank=colors.map((_,i)=>{
      const done=runs.filter(r=>r.mode==='C'+i&&last(r)<=t);
      return {j:price(sum(done.map(r=>r.d)),sum(done.map(r=>r.r))),mask:done.map(r=>r.name.at(-1)).join('')};
    });
    const winner=bank.every(b=>b.mask==='012')?bank.findIndex(b=>b.j===Math.min(...bank.map(v=>v.j))):-1;
    const old=out?out.r.groups.slice(0,out.i):[];
    const d=sum(old.map(g=>g.d)),r=sum(old.map(g=>g.r))+(out?.i?out.r.prefix.length:0);
    const header=out&&out.i===0?out.r.prefix.length:0;
    const D=d+(out?.g.d??0),R=r+(out?.g.r??0)+header;
    const commit=out&&t===last(out.r);
    const after=bank.map(b=>Array.from(b.mask).reduce((v,k)=>v|(1<<Number(k)),0));
    const before=after.slice();
    const held=out||groups.findLast(x=>x.t0+8<t);
    const writeId=held?+held.r.mode[1]:3;
    if(commit)before[writeId]&=~(1<<Number(out.r.name.at(-1)));
    const mask=before[3]&3,dep=mask===3;
    const req=t>=middle.issue+middle.groups.length&&t<=tail.issue;
    const prior=commit?price(...['d','r'].map(k=>sum(runs.filter(x=>x.mode===out.r.mode&&last(x)<t).map(x=>x[k])))):bank[writeId].j;
    const accJ=out?price(D,R):held?price(held.r.d,held.r.r):0;
    const count=held?held.i+1:0;
    const ctrl={before,after,mask,req,dep,grant:req&&dep,prior,writeId,accJ,
      oldJ:out?price(d,r):accJ,groupJ:out?price(out.g.d,out.g.r+header):0,
      previous:out?out.i:count,count,limit:held?.r.groups.length??8};
    return {pipe,read,pending,bank,winner,d,r,D,R,header,commit,ctrl};
  }
  const schematic=typeof module==='undefined'?rdSchematic:require('./rdSchematic.js');
  const waves=typeof module==='undefined'?rdWave:require('./rdWave.js');
  const pipeline=typeof module==='undefined'?rdPipeline:require('./rdPipeline.js');
  function chain(pipe,selected){
    const names=['预测','残差','行变换','列变换','量化','逆列','重建','D / R','写回'];
    return '<div class="rdChain" aria-label="流水寄存器，点击跟踪一组">'+pipe.map((x,i)=>
      '<button data-stage="'+i+'" style="--lane:'+color(x)+'" '+(!x?'disabled':x===selected?'aria-pressed="true"':'aria-pressed="false"')+'>'+
      '<b>S'+i+' '+names[i]+'</b><span>'+tag(x)+'</span></button>').join('')+'</div>';
  }
  function follow(s,selected,t){
    const stage=s.pipe.indexOf(selected);
    if(!selected||stage<0){
      const next=s.pending[0];
      return next?'缓存队首 '+tag(next)+'，T'+next.t0+' 取出。还需 '+(next.t0-t)+' 拍。':'变换核没有选中组。';
    }
    const {g,r}=selected;
    const explain=[
      ['直流均值 '+r.dc,'复制上邻 '+g.top[0],'复制左邻 '+g.left[0],
        '('+g.top[0]+' + '+g.left[0]+' + 1) >> 1 = '+g.pred[0]][+r.mode[1]],
      g.src[0]+' − '+g.pred[0]+' = '+g.err[0],
      '('+g.err.slice(0,2).join(' + ')+') + ('+g.err.slice(2,4).join(' + ')+') = '+g.row[0],
      g.row[0]+' + '+g.row[4]+' = '+g.coeff[0],
      g.coeff[0]+' ÷ 16 取整得 '+g.q[0],
      '('+g.q[0]+' + '+g.q[4]+') × 16 = '+g.inv[0],
      '逆行归一得到 '+g.restored[0]+'，加预测 '+g.pred[0]+'，限幅得 '+g.recon[0],
      '('+g.src[0]+' − '+g.recon[0]+')² = '+g.sq[0]+'，八点合计 D = '+g.d+'，R = '+g.r+' bit',
      '本组 J = '+g.d+' + '+(model.lambda??2)+' × ('+g.r+' + '+s.header+') = '+price(g.d,g.r+s.header)
    ];
    return '<b>'+tag(selected)+'　S'+stage+'</b>　'+explain[stage];
  }
  function paint(t,selected,width=820){
    const s=state(t),{pipe,read,pending}=s;

    const gap=t>=128&&t<152?'等 C3·P1 写完，T152 发 P2（教学假设）':
      t>=80&&t<88?'入口冻结到 T88，互锁原因未知':read?'读 '+tag(read):'入口无新组';
    const mode=runs[0].v?'水平':'竖直';
    return '<div class="rdCircuit" data-cycle="'+t+'"><div class="rdLegend"><b>'+mode+'边界　T'+t+'</b>'+
      colors.map((c,i)=>'<span style="color:'+c+'">● C'+i+'</span>').join('')+'<strong>'+gap+'</strong></div>'+
      chain(pipe,selected)+'<div class="rdProbe">'+follow(s,selected,t)+'</div>'+
      '<div class="rdZoom"><button data-scale="fit">全图</button><button data-scale="detail">原尺寸</button><button data-scale="large">放大</button>　圆点表示分支，交叉无点不连接</div>'+
      '<div class="rdCells" tabindex="0" aria-label="微架构图，可滚动查看局部">'+schematic(s,selected,model)+'</div>'+
      '<small>从上至下沿折返路径阅读。寄存器为本拍更新值，下级消费前一拍的值。X、P、Q 分别表示原像素、预测与量化等级。地址为组首像素的线性编号。段末采用本拍新和计算 J，末段写入时按新值比较。</small></div>'+
      (model.runs?waves(state,model,t,selected)+pipeline(state,model,t,selected,follow,color,width)+control(s,model,t,selected):'');
  }
  return {state,paint};
}
if(typeof module!=='undefined')module.exports=rdDatapath;
