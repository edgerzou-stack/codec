'use strict';
// Sampled inputs are stable across the rising edge. Outputs change after it.
// Offsets are illustrative, not measured setup or clock-to-Q delays.
function timingSvg({rows,decode=v=>v,first=0,tick,width=850,mode='spec',intervals=[],title='同步时序'}){
  const debug=mode==='debug',length=rows[0]?.values.length;
  if(!['spec','debug'].includes(mode)||!Number.isSafeInteger(first)||!Number.isSafeInteger(tick)||
    !length||tick<first||tick>=first+length||!Number.isFinite(width)||width<224)throw RangeError('Invalid timing window');
  const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const ink=debug?'#e0edf6':'#18384a',grid=debug?'#46617a':'#b2c1cb',accent=debug?'#ffd171':'#ad4707';
  const left=debug?141:98,right=width-9;
  const count=Math.max(1,Math.min(length,13,Math.floor((right-left)/52)));
  const focus=intervals.find(([a,b])=>a<=tick&&tick<=b&&b-a+3<=count);
  const mid=focus?Math.floor((focus[0]+focus[1])/2):tick;
  const start=Math.max(0,Math.min(mid-first-Math.floor(count/2),length-count));
  const pitch=(right-left)/(count+.26),edge=i=>left+(i-start+.26)*pitch;
  const last=start+count,H=84+rows.length*42,cursor=edge(tick-first);
  const text=(x,y,v,c=ink,anchor='middle',size=13)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="'+anchor+'" fill="'+c+'">'+esc(v)+'</text>';
  const line=(d,c,w=2,dash='')=>'<path d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'" fill="none"/>';
  const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
  let body=rect(0,0,width,H,debug?'#101f2f':'white')+rect(cursor-3,0,6,H,debug?'#463b31':'#fff0cb');
  const label=(name,y,v)=>text(6,y+4,name,ink,'start',12)+(debug?text(left-5,y+4,v??'—',accent,'end',12):'');
  body+=label('clk',64,'↑')+text(6,20,debug?'游标':'采样沿',ink,'start',12);
  let clock='M'+left+' 76';
  for(let i=start;i<last;i++){
    const x=edge(i);
    body+=line('M'+x+' 27V'+(H-3),grid,1,'3 4')+text(x,20,'T'+(first+i),i===tick-first?accent:ink);
    clock+='H'+x+'V52H'+(x+pitch*.5)+'V76';
  }
  body+=line(clock+'H'+right,ink);
  // Half-open trace: the right edge is not an additional sample.
  if(last===length){
    body+=line('M'+right+' 25V'+(H-2),accent,1.5)+
      text(right,pitch<('T'+(first+length)).length*12?38:20,'T'+(first+length),accent,'end',12);
  }
  for(const [lo,hi,name] of intervals){
    if(lo>=hi||lo<first+start||hi>=first+last)continue;
    const a=edge(lo-first),b=edge(hi-first);
    body+=line('M'+a+' 38v-7H'+b+'v7',accent,1.5);
    if(b-a>String(name).length*13+10)body+=text((a+b)/2,42,name,accent,'middle',11);
  }
  rows.forEach(({name,type,values,phase='in',initial,mark},j)=>{
    if(!['bit','bus'].includes(type)||!['in','q'].includes(phase)||values.length!==length)throw TypeError('Invalid signal '+name);
    const y=106+j*42,c=debug?(type==='bit'?'#65eab2':'#9ddaff'):ink;
    const read=values[tick-first],q=phase==='q';
    body+='<g data-signal="'+esc(name)+'" data-value="'+esc(decode(read)??'—')+'" data-phase="'+phase+'">'+
      '<title>'+esc(name+' · '+(q?'沿后':'沿前')+' '+(decode(read)??'无记录'))+'</title>'+
      (q?rect(1,y-13,3,26,debug?'#d7b0ff':'#7454a2'):'')+label(name,y,read);
    const change=i=>edge(i)+(phase==='q'?0.12:-0.18)*pitch;
    let v=phase==='q'?(start?values[start-1]:initial):values[start],x=left;
    const level=b=>{if(![0,1,false,true].includes(b))throw TypeError('Expected bit');return y+(b?-12:12)};
    let d=type==='bit'?'M'+left+' '+level(v):'';
    function bus(a,b,value){
      const dx=a===left?0:4,dy=b===right?0:4;
      if(value==null)body+=rect(a+dx,y-11,Math.max(0,b-a-dx-dy),22,debug?'#344352':'#dfe6eb');
      for(const sign of [-1,1]){
        const level=y+11*sign;
        body+=line('M'+a+' '+(dx?y:level)+'L'+(a+dx)+' '+level+'H'+(b-dy)+'L'+b+' '+(dy?y:level),c,1.5);
      }
      const expanded=String(decode(value));
      const widthOf=s=>Array.from(s).reduce((w,c)=>w+(c.charCodeAt(0)>127?13:8),0);
      if(value!=null&&b-a>=widthOf(expanded)+12)value=expanded;
      if(value!=null&&b-a>=widthOf(String(value))+7){
        const mid=(a+b)/2,space=(widthOf(String(value))+9)/2;
        const fit=Math.abs(mid-cursor)<space&&b-cursor>2*space?cursor+space:mid;
        body+=text(fit,y+5,value,c);
      }
    }
    for(let i=start;i<last;i++){
      const z=change(i),next=values[i];
      if(type==='bit'&&mark&&next)body+='<circle cx="'+edge(i)+'" cy="'+(y-12)+'" r="3.5" fill="'+accent+'"/>';
      if(next===v)continue;
      if(type==='bit')d+='H'+z+'V'+level(next);
      else bus(x,z,v);
      x=z;v=next;
    }
    if(type==='bit')body+=line(d+'H'+right,c,2.2);
    else bus(x,right,v);
    body+='</g>';
  });
  body+=line('M'+cursor+' 25V'+(H-2),accent,1.2,'4 4');
  let hits='';
  for(let i=start;i<last;i++){
    const x=i===start?left:edge(i)-pitch/2,b=i+1===last?right:edge(i)+pitch/2;
    hits+='<button type="button" data-time="'+(first+i)+'" aria-label="跳到 T'+(first+i)+'" class="'+(i===tick-first?'here':'')+'" style="left:'+100*x/width+'%;width:'+100*(b-x)/width+'%">T'+(first+i)+'</button>';
  }
  return '<section class="timingSvg" style="position:relative;font:600 13px monospace"><svg xmlns="http://www.w3.org/2000/svg" role="img" style="display:block;width:100%;height:auto" viewBox="0 0 '+width+' '+H+'"><title>'+esc(title)+'</title>'+body+'</svg>'+
    '<style>.timingSvg button[data-time]{position:absolute;top:0;height:100%;border:0;padding:0;color:transparent!important;background:transparent!important;box-shadow:none!important;cursor:pointer}.timingSvg button[data-time]:is(:hover,:focus-visible){outline:1px solid #5196af}</style>'+hits+'</section>';
}
if(typeof module!=='undefined')module.exports=timingSvg;
