'use strict';
// Pure, dependency-free SVG fragments. Geometry and palette are author inputs.
// Escape every displayed value; compose only trusted SVG in svg() and group().
function circuitSvg(){
  const ink='#203c50',idle='#758897';
  const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const svg=(w,h,title,body)=>'<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 '+w+' '+h+'"><title>'+escape(title)+'</title>'+body+'</svg>';
  const label=(x,y,value,size=17,color=ink,weight=600,anchor='middle')=>
    '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'">'+escape(value??'—')+'</text>';
  const path=(d,color=idle,width=2,fill='none')=>'<path d="'+d+'" stroke="'+color+'" stroke-width="'+width+'" stroke-linejoin="round" fill="'+fill+'"/>';
  const box=(x,y,w,h,stroke=idle,fill='white',r=2)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" stroke="'+stroke+'" fill="'+fill+'" stroke-width="1.6"/>';
  const dot=(x,y,color=ink,r=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>';
  // Absolute coordinates. A junction is explicit, crossings alone do not connect.
  function wire(points,color=idle,arrow=true,width=2){
    if(points.length<4||points.length%2||!points.every(Number.isFinite))throw Error('expected x,y pairs');
    const n=points.length,[x,y]=points.slice(-2),dx=x-points[n-4],dy=y-points[n-3];
    if(!dx&&!dy)throw Error('empty terminal segment');
    const offset=arrow?7:0,angle=Math.atan2(dy,dx);
    const tip=arrow?'<path d="M-8 -4L0 0L-8 4Z" transform="translate('+x+' '+y+') rotate('+angle*180/Math.PI+')" fill="'+color+'"/>':'';
    return path('M'+points.slice(0,-2).concat(x-offset*Math.cos(angle),y-offset*Math.sin(angle)).join(' '),color,width)+tip;
  }
  function reg(x,y,w,name,value,c=idle,fill='#f1f6fb'){
    return box(x,y-25,w,50,c,fill)+path('M'+(x+5)+' '+(y+25)+'l6 -7 6 7',c)+
      label(x+w/2,y-4,name,15,ink)+label(x+w/2,y+17,value,18,c,700);
  }
  function memory(x,y,w,h,title,rows,c=idle){
    const step=(h-30)/rows.length;
    return box(x,y,w,h,c,'#f5f9fa')+label(x+w/2,y+21,title,16,c,700)+rows.map((r,i)=>
      path('M'+x+' '+(y+30+i*step)+'h'+w,c,1)+label(x+w/2,y+36+(i+.5)*step,r,16,ink)).join('');
  }
  const mux=(x,y,w,h,value,c=idle)=>path('M'+x+' '+(y-h/2)+'l'+w+' '+h*.18+'v'+h*.64+'l-'+w+' '+h*.18+'Z',c,2,'#edf7f7')+label(x+w/2,y+6,value,17,c);
  const op=(x,y,s,c=idle,r=18)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="white" stroke="'+c+'" stroke-width="2"/>'+label(x,y+6,s,20,c,700);
  // Logic symbols use a left-centre origin. Feedback wraps a register output.
  function andGate(x,y,value,c=idle){
    return path('M'+x+' '+(y-22)+'h32a22 22 0 0 1 0 44h-32Z',c,2,'#edf7f7')+
      label(x+24,y+6,value,16,c);
  }
  const compare=(x,y,reference,c=idle)=>box(x,y-22,76,44,c,'#f2f6fb')+
    label(x+38,y+6,'= '+reference,16,c);
  const counter=(x,y,w,name,before,after,c=idle)=>reg(x,y,w,name,before+' → '+after,c);
  const decoder=(x,y,w,name,value,c=idle)=>box(x,y-25,w,50,c,'#eff6fa')+
    label(x+w/2,y-4,name,15,ink)+label(x+w/2,y+16,value,16,c);
  function feedback(x,y,viaY,toX,toY,c=idle){
    return dot(x,y,c)+wire([x,y,x,viaY,toX,viaY,toX,toY],c);
  }
  return {svg,label,path,box,dot,wire,reg,memory,mux,op,andGate,compare,counter,decoder,feedback};
}
if(typeof module!=='undefined')module.exports=circuitSvg;
