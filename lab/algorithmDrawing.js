'use strict';
// Reusable *algorithm* marks. The caller owns the arithmetic and the clock.
function algorithmDrawing(){
  const ink='#133e50',teal='#00765e',orange='#ad4c0b',light='#e0edf1';
  const txt=(x,y,s,c=ink,size=15)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+c+'" font-size="'+size+'" font-weight="600">'+esc(String(s))+'</text>';
  const path=(d,c=ink,w=1.6)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"/>';
  const rect=(x,y,w,h,fill=light)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="2" fill="'+fill+'"/>';
  const svg=(name,w,h,body)=>'<svg class="algPlot" role="img" aria-label="'+esc(name)+'" viewBox="0 0 '+w+' '+h+'"><title>'+esc(name)+'</title>'+body+'</svg>';
  function frame(t,name,body){
    return '<section class="algoStep"><div class="algHead"><strong>T'+t+'</strong>'+esc(name)+'</div>'+body+'</section>';
  }
  // Show all four arithmetic lanes. No future decision or uncomputed value is revealed.
  function lanes(name,words){
    return '<section class="algLanes"><b>'+esc(name)+'</b><section>'+words.map((word,i)=>
      '<div><small>'+i+'</small>'+esc(String(word))+'</div>').join('')+'</section></section>';
  }
  function butterfly(a,axis){
    const col=axis==='列',pairs=a.length===2?[[0,1]]:col?[[0,2],[1,3]]:[[0,1],[2,3]];
    return '<section class="algPairs">'+pairs.map(([i,j],k)=>{
      const p=a[i],q=a[j];
      return svg(axis+'蝶形 '+k,272,110,txt(136,18,a.length===2?axis+' · 和与差':'第 '+k+' '+axis)+
        path('M58 43H157M58 89H157M80 43L139 89M80 89L139 43',teal,2)+
        [p,q].map((x,n)=>rect(3,28+n*46,55,30)+txt(30,49+n*46,x)).join('')+
        [p+q,p-q].map((x,n)=>'<circle cx="169" cy="'+(43+n*46)+'" r="12" fill="'+teal+'"/>'+
          txt(169,48+n*46,n?'−':'+','white',18)+path('M181 '+(43+n*46)+'h23',teal)+
          rect(204,28+n*46,65,30,'#ffedc5')+txt(236,49+n*46,x,orange)).join(''));
    }).join('')+'</section>';
  }
  function rd(src,pred,e,coeff,q,rec,bits,step,scale){
    const sub=(a,b)=>a.map((x,i)=>x+' − '+b[i]+' = '+(x-b[i]));
    if(!step)return lanes('残差 · 原值减预测',sub(src,pred));
    if(step===1){
      const [a,b,c,d]=e;
      return butterfly(e,'行')+butterfly([a+b,a-b,c+d,c-d],'列');
    }
    if(step===2)return lanes('量化 · 就近取整',coeff.map((x,i)=>x+' ÷ '+scale+' → '+q[i]));
    if(step===3)return lanes('重建 · 预测加恢复残差并限幅',pred.map((x,i)=>x+' → '+rec[i]+'　Δ '+(rec[i]-x)));
    if(step===4)return lanes('失真 · 重建误差平方',src.map((x,i)=>'('+x+' − '+rec[i]+')² = '+(x-rec[i])**2));
    return lanes('有符号等级 · 映射值加一后写码',q.map((x,i)=>{
      const n=1+(x>0?2*x-1:-2*x);
      return x+' → '+n.toString(2).padStart(bits[i],'0')+'　'+bits[i]+' bit';
    }));
  }
  function history(before,after,newest){
    let body=txt(134,16,'上行旧表　↓　下行新表',ink,14);
    for(const [k,row] of [before,after].entries()){
      const y=k?94:26;
      for(let i=0;i<5;i++){
        const x=27+i*54,hit=row[i]===newest;
        body+=rect(x-23,y,46,29,hit?'#ffe1aa':light)+txt(x,y+20,row[i]??'·',hit?orange:ink);
        if(k&&row[i]){
          const j=before.indexOf(row[i]);
          if(j>=0)body+=path('M'+(27+j*54)+' 55L'+x+' 92',hit?orange:teal,2);
          else body+=txt(x,83,'新增',teal,13);
        }
      }
    }
    return svg('历史表压紧和追加',270,126,body);
  }
  function interval(width,cut,value){
    const boundary=cut??width,offset=x=>10+250*x/width;
    let body=rect(10,27,offset(boundary)-10,24,'#88dfc5')+rect(offset(boundary),27,260-offset(boundary),24,'#ffcf8c')+
      txt(10,19,0)+txt(254,19,width);
    if(boundary>0&&boundary<width){
      body+=path('M'+offset(boundary)+' 22v34')+
        txt(Math.min(220,Math.max(41,offset(boundary))),72,boundary);
    }
    if(value!=null){
      const x=offset(value);
      body+=path('M'+x+' 20v36',orange,3)+txt(135,91,'码值 '+value+(cut!=null?(value<cut?' < ':' ≥ ')+cut:''),orange);
    }
    return svg('当前相对区间',272,value!=null?98:boundary===width?57:78,body);
  }
  function trial(samples,i){
    const best=Math.min(...samples.slice(0,i+1).map(s=>s.J));
    const peak=Math.max(1,...samples.slice(0,i+1).map(s=>s.J)),w=248/samples.length;
    return svg('已试掩码的代价',270,110,txt(135,17,'最低 J = '+best,teal)+path('M10 93H260')+
      samples.slice(0,i+1).map(({J},k)=>rect(11+w*k,93-65*J/peak,w-2,65*J/peak,k===i?orange:J===best?teal:'#8faab8')+
        (k===i?txt(10+w*(k+.5),107,k,orange,12):'')).join(''));
  }
  // Workload in sample coordinates, independent of wall-clock latency.
  function region(read,total,width,active){
    const side=16,rows=Math.ceil(total/side);
    return svg('样本位置',256,rows*10+10,Array.from({length:total},(_,i)=>{
      const color=i>=read?light:active&&i>=read-width?'#ecab4f':teal;
      return rect(i%side*16,5+Math.floor(i/side)*10,15,9,color);
    }).join(''));
  }
  function admission(task,t){
    const probe=Math.min(t,task.start),first=probe+task.l,blocked=first<task.o;
    const max=Math.max(1,first,task.o),x=v=>8+250*v/max;
    const compare=(y,title,v,c)=>txt(135,y,title+'  T'+v,c)+rect(8,y+7,250,9)+rect(8,y+7,x(v)-8,9,c);
    return svg('写口释放与首写比较',270,113,compare(18,'上笔释放',task.o,ink)+
      compare(58,blocked?'若此拍发射':'已预约首写',first,blocked?orange:teal)+
      txt(135,103,blocked?'冲突 '+(task.o-first)+' 拍':'间隔 '+(first-task.o)+' 拍',blocked?orange:teal));
  }
  return {frame,lanes,butterfly,rd,history,interval,trial,region,admission};
}
if(typeof module!=='undefined')module.exports=algorithmDrawing;
