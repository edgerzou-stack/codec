'use strict';
// One sampled cell per physical stage per clock. Reproject, never reschedule.
function pipelineSvg({first,tick,stages,frames,tracks=[],mode='stage',selected,width=820}){
  const n=frames.length;
  if(!Number.isSafeInteger(first)||!Number.isInteger(tick)||tick<first||tick>=first+n||
    !n||n>64||!stages.length||!['stage','group'].includes(mode)||!Number.isFinite(width)||width<180)
    throw RangeError('Invalid pipeline window');
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const groups=new Map();
  for(const [i,f] of frames.entries()){
    if(f.length!==stages.length)throw RangeError('Missing stage');
    f.forEach((cell,s)=>{
      if(cell==null)return;
      const id=cell.id;
      if(!Number.isSafeInteger(id))throw TypeError('Expected integer transaction ID');
      if(!groups.has(id))groups.set(id,{label:cell.label,cells:Array(n).fill(null)});
      const row=groups.get(id);
      if(row.cells[i]||row.label!==cell.label)throw Error('Ambiguous transaction');
      row.cells[i]={...cell,stage:s};
    });
  }
  const rows=tracks.map(r=>({...r,track:true}));
  if(mode==='stage')stages.forEach((label,s)=>rows.push({label,cells:frames.map(f=>f[s]),stage:s}));
  else rows.push(...Array.from(groups).sort((a,b)=>a[0]-b[0]).map(pair=>pair[1]));
  const left=width<400?80:94,w=(width-left)/n,h=44,height=34+h*rows.length;
  const ink='#173c51';
  const text=(x,y,v,color=ink,size=13,weight=600)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" fill="'+color+'" font-size="'+size+'" font-weight="'+weight+'">'+esc(v)+'</text>';
  const rect=(x,y,w,h,fill,stroke='none',sw=1)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="4" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
  const heading=mode==='stage'?'硬件流水级':'数据组';
  let body=text(left/2,22,heading);
  for(let i=0;i<n;i++){
    const active=first+i===tick,x=left+i*w;
    body+=rect(x,0,w-1,height,active?'#ffe2a0':i%2?'#f1f6f8':'#f8fbfc')+
      text(x+w/2,22,'T'+(first+i),active?'#854000':ink,14,750);
  }
  rows.forEach(({label,cells,stage,track},j)=>{
    if(cells.length!==n)throw RangeError('Bad track length');
    const y=34+j*h;
    body+=text(left/2,y+26,label,track?'#496579':ink);
    cells.forEach((cell,i)=>{
      const x=left+i*w,t=first+i,s=stage??cell?.stage;
      if(!cell){
        if(stage!=null)body+='<g data-empty="'+t+'-'+stage+'">'+rect(x+3,y+3,w-6,h-6,'#eef2f4','#cdd8dd')+text(x+w/2,y+26,'空','#647786')+'</g>';
        return;
      }
      const hot=cell.id!=null&&cell.id===selected;
      const main=mode==='group'&&!track?stages[s]:cell.label;
      const title='T'+t+' '+label+' '+(mode==='group'&&!track?main:cell.label)+' '+(cell.value??'');
      const fill=cell.color??'#dfebef',fg=cell.color?'white':ink;
      body+='<g role="button" tabindex="0" data-at="'+t+'"'+(cell.id==null?'':' data-group="'+cell.id+'"')+
        (s==null?'':' data-unit="'+s+'"')+' aria-label="'+esc(title)+'"><title>'+esc(title)+'</title>'+
        rect(x+3,y+3,w-6,h-6,fill,hot?'#ffbc29':'none',3)+
        text(x+w/2,y+(cell.value==null?26:18),main,fg,12)+
        (cell.value==null?'':text(x+w/2,y+33,cell.value,fg,13,700))+'</g>';
    });
  });
  return '<svg xmlns="http://www.w3.org/2000/svg" class="pipelineSvg" role="group" aria-label="'+heading+'逐拍图" viewBox="0 0 '+width+' '+height+'">'+
    '<style>.pipelineSvg g[role=button]{cursor:pointer}.pipelineSvg g[role=button]:is(:hover,:focus) rect{stroke:#ef8a24;stroke-width:3}</style>'+body+'</svg>';
}
if(typeof module!=='undefined')module.exports=pipelineSvg;
