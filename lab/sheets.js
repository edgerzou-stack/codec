'use strict';
// Layout and port order come from each authored netlist. These functions only
// draw the symbols and project recorded transfers onto the same clock.
function chapterSheet(model,drawWire,lib){
  const {box,label,path,wire}=lib;
  const ink='#163c53',blue='#185995',purple='#75458b',teal='#00695d';
  const text=(x,y,s,limit,sz=16,c=ink)=>{
    const units=Array.from(s).reduce((n,ch)=>n+(ch.charCodeAt(0)>255?1:.66),0);
    return label(x,y,s,Math.min(sz,Math.floor(limit/Math.max(1,units))),c,660);
  };
  function element({x,y,w,h,op,name},i){
    const [kind,...terms]=op.split('|');
    const ctrl=['CTRL','CMP','MUX'].includes(kind);
    const ram=['MEM','BANK','FIFO','LUT'].includes(kind);
    const color=ctrl?purple:ram?teal:blue;
    const cx=w/2,cy=Math.floor(h/2)-1;
    const tag=terms.join(' · ');
    const shell=d=>'<path class="shell" d="'+d+'"/>';
    let body='',outline='M0 0H'+w+'V'+h+'H0Z';
    if(ctrl)outline='M0 0H'+(w-9)+'l9 9V'+(h-9)+'l-9 9H0Z';
    if(kind==='ALU')outline='M8 0H'+(w-8)+'l8 8V'+(h-8)+'l-8 8H8l-8 -8V8Z';
    if(ram){
      body+=path('M6 1V'+(h-1)+'M'+(w-6)+' 1V'+(h-1),color,1.2);

      const n=kind==='FIFO'?5:4;
      const base=kind==='FIFO'?16:4;
      const height=kind==='BANK'?38:32;
      const yy=cy-height/2;
      body+=box(12,yy,w-24,height,color,'#f6fffb',0);
      for(let k=1;k<n;k++){
        const xx=12+(w-24)*k/n;
        body+=path('M'+xx+' '+yy+'v'+height,color,1.2);
      }
      for(let k=1;k<base/4;k++)body+=path('M12 '+(yy+k*height/4)+'h'+(w-24),color,1);
      if(kind==='BANK')body+=path('M12 '+cy+'h'+(w-24),color,1.2);
      const spread=terms.length>1;
      if(spread){
        const len=(w-24)/terms.length;
        body+=terms.map((term,k)=>box(14+len*k,cy-12,len-4,24,'none','#e8f5f1',0)+
          text(12+len*(k+.5),cy+5,term,len-6,15,color)).join('');
      }else body+=box(28,cy-12,w-56,24,'none','#e8f5f1',0)+text(cx,cy+5,tag,w-62,15,color);
      if(kind==='FIFO')body+=wire([1,cy,12,cy],color)+wire([w-12,cy,w,cy],color);
      if(kind==='LUT')body+=path('M0 '+(cy-10)+'h8v20H0',color);
    }else if(['ALU|×−1|×4|Σ','ALU|×−11|×40|Σ','ALU|×40|×−11|Σ','ALU|×4|×−1|Σ','ALU|×83|×36|+'].includes(op)){
      for(const j of [0,1]){
        const yy=cy+13*(2*j-1);
        body+=box(18,yy-11,62,22,color)+text(49,yy+5,terms[j],58,15,color)+
          wire([80,yy,w-70,yy,w-70,cy+7*(2*j-1),w-54,cy+7*(2*j-1)],color);
      }
      body+=lib.op(w-39,cy,terms[2],color,16);
    }else if(['CMP|=|=|=','CMP|>0|>1','ALU|P+δ|Q−δ','ALU|2R₀|2R₁','ALU|−|−','ALU|+|+','CMP|=|×3','CMP|=|×2'].includes(op)){
      const lanes=terms[1]?.startsWith('×')?Array(Number(terms[1][1])).fill('='):terms;
      const step=(w-36)/lanes.length;
      lanes.forEach((s,j)=>{
        const x=18+step*j;
        body+=box(x+4,cy-14,step-8,28,color)+text(x+step/2,cy+5,s,step-12,16,color);
      });
    }else if(kind==='REG'){
      const l=30,r=w-30;
      body+=box(l,cy-17,w-60,34,color,'#f4f9ff',0)+
        path('M'+(l+3)+' '+(cy+17)+'l6 -8 6 8',color)+
        wire([4,cy,l,cy],color)+wire([r,cy,w-4,cy],color)+
        text(cx,cy+5,tag,w-76,15,color);
    }else if(kind==='ACC'){
      const l=34,r=w-67;
      body+=box(r,cy-17,52,29,color,'#f6faff',0)+label(r+26,cy+3,terms.at(-1)||'Q',14,color)+
        path('M'+(r+3)+' '+(cy+12)+'l5 -6 5 6',color)+
        '<circle cx="34" cy="'+(cy-3)+'" r="15" stroke="'+color+'" fill="white" stroke-width="2"/>'+
        text(l,cy+2,terms[0]||'+',26,17,color)+wire([49,cy-3,r,cy-3],color)+
        wire([r+52,cy-3,w-7,cy-3,w-7,cy+20,l,cy+20,l,cy+12],color,true,1.7);
      if(terms.length>2)body+=text((49+r)/2,cy-8,terms.slice(1,-1).join(' '),r-51,14,color);
    }else if(kind==='MUX'){
      body+=path('M25 '+(cy-22)+'l'+(w-50)+' 9v26l-'+(w-50)+' 9Z',color,2,'#f6f2fb')+
        wire([4,cy-10,25,cy-10],color)+wire([4,cy+10,25,cy+10],color)+
        wire([w-25,cy,w-3,cy],color)+text(cx,cy+5,tag,w-55,15,color);
    }else if(kind==='CTRL'){
      body+=path('M16 '+(cy-17)+'h'+(w-50)+'a17 17 0 0 1 0 34H16Z',color,2,'#f9f4fc')+
        wire([1,cy-7,16,cy-7],color)+wire([1,cy+7,16,cy+7],color)+wire([w-17,cy,w-2,cy],color)+
        text(cx-3,cy+5,tag,w-44,15,color);
    }else{
      const n=terms.length,step=(w-12)/n;
      body+=terms.map((term,j)=>{
        const x=6+step*(j+.5),r=Math.min(17,(step-13)/2);
        const wide=term.length>=3||kind==='CMP';
        const half=wide?Math.min(55,(step-12)/2):r;
        const shape=wide?box(x-half,cy-15,half*2,30,color,'#fbfcff',kind==='CMP'?0:6):
          '<circle cx="'+x+'" cy="'+cy+'" r="'+r+'" fill="#fff" stroke="'+color+'" stroke-width="2"/>';
        const prev=terms[j-1];
        const prior=j?(prev.length>=3||kind==='CMP'?Math.min(55,(step-12)/2):r):0;
        return shape+text(x,cy+5,term,2*half-3,17,color)+(j?wire([x-step+prior,cy,x-half,cy],color):'');
      }).join('');
    }
    return '<g class="assembly" transform="translate('+x+' '+y+')"><g tabindex="0" class="part" role="button" data-port="'+i+'" aria-label="'+name+'">'+
      '<title>'+name+' · '+model.signals[i][2]+'</title>'+shell(outline)+
      text(cx,22,name,w-14,18)+body+
      '<text class="sample" x="'+cx+'" y="'+(h-10)+'" text-anchor="middle"></text></g></g>';
  }
  return label(540,34,model.heading,23,ink,740)+text(540,66,model.rule,1020,17,purple)+
    '<g class="routing">'+model.wires.map(drawWire).join('')+'</g>'+model.nodes.map(element).join('');
}

function sheetSignals(model,focus){
  const {frames,signals,edges}=model;
  const rows=[],names=new Set();
  const safe=(name,i)=>Array.from(name).length<=6?name:name.slice(0,5)+'…';
  function add(name,type,values,phase='in'){
    if(names.has(name))name=name.slice(0,4)+rows.length;
    names.add(name);
    rows.push({name,type,values,phase,initial:type==='bit'?0:null});
  }
  const incident=edges.flatMap(([src,dst],i)=>src===focus||dst===focus?[i]:[]);
  const observed=new Set(frames.flatMap(([,active])=>active));
  const hits=incident.filter(i=>observed.has(i));
  const quiet=incident.filter(i=>!observed.has(i)).map(i=>edges[i][2]);
  const endpoints=new Set([focus]);
  const nameOf=i=>model.heading?model.nodes[i].name:signals[i][1];
  const sampled=i=>frames.map(([v])=>v[i]==null?null:String(v[i]).replace(/^[!~=]/,''));
  const cause=i=>frames.map(([v])=>String(v[i]??'')[0]);
  for(const j of hits){
    const [a,b,name]=edges[j],to=b===focus;
    endpoints.add(to?a:b);
    add(safe((to?'入·':'出·')+name,j),'bit',frames.map(([,active])=>+active.includes(j)));
  }
  for(const i of endpoints){
    const states=cause(i),name=safe(nameOf(i),i);
    for(const [flag,tag] of [['!','等待'],['~','空拍']]){
      if(states.includes(flag))add(safe(name.slice(0,4)+tag,i),'bit',states.map(s=>+(s===flag)));
    }
    add(name,'bus',sampled(i),signals[i][0]==='reg'?'q':'in');
  }
  return {rows,hits,quiet,endpoints:[...endpoints]};
}
if(typeof module!=='undefined')module.exports={chapterSheet,sheetSignals};
