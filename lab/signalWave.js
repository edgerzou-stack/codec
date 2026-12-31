'use strict';
// Dependency-free sampled digital waveforms. first + i identifies the rising
// edge at the centre of cell i. Only the host changes time, via button[data-at].
// bit: 0/1, bus: string/number, null: invalid. marks[i] outlines a tracked bus.
function signalWave({first=0,tick,count,rows,title='信号波形'}){
  if(!Number.isSafeInteger(first)||!Number.isInteger(tick)||!Number.isInteger(count)||
     count<1||count>128||tick<first||tick>=first+count)throw RangeError('Invalid sampled window');
  const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
    .replaceAll('>','&gt;').replaceAll('"','&quot;');
  const cursor=tick-first;
  const samples=Array.from({length:count},(_,i)=>i);
  const windows=[[0,2],[370,3],[515,5],[680,7],[828,9]];
  const layout=windows.map(([width,max])=>{
    const n=Math.min(max,count),start=Math.max(0,Math.min(count-n,cursor-Math.floor(n/2)));
    const key='sw'+max;
    return {width,n,start,key};
  });
  const styles=`<style>
  .swTrace{display:block;position:relative;container-type:inline-size;background:#111f2d;color:#d8e6ef;border-radius:8px;overflow:hidden;font:13px/1.35 ui-monospace,Consolas,monospace}
  .swTrace .swBody{display:block;position:relative;--names:104px;--values:70px;--start:0;--visible:var(--samples)}
  .swTrace .swRow{display:grid;grid-template-columns:var(--names) var(--values) minmax(0,1fr);height:35px;border-bottom:1px solid #273849;align-items:stretch}
  .swTrace .swName,.swTrace .swValue{display:flex;align-items:center;overflow:hidden;white-space:nowrap;border-right:1px solid #324657;padding:0 7px;background:#192a3b}
  .swTrace .swValue{justify-content:flex-end;color:#ffdc87;background:#172637}
  .swTrace .swScale{height:32px;font-weight:700;color:#cce1ec}
  .swTrace .swGroup{display:block;padding:4px 9px;background:#253c52;color:#c2e4ff;font:600 13px/1.35 system-ui,sans-serif}
  .swTrace .swClip{display:block;position:relative;overflow:hidden}
  .swTrace .swStrip{display:grid;position:absolute;top:0;bottom:0;grid-template-columns:repeat(var(--samples),minmax(0,1fr));left:calc(-100% * var(--start) / var(--visible));width:calc(100% * var(--samples) / var(--visible))}
  .swTrace .swClip svg{position:absolute;top:0;left:0;width:100%;height:100%;max-width:none;cursor:default}
  .swTrace .swLabel{display:block;position:relative;text-align:center;align-self:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:0 3px;color:#ccedff}
  .swTrace .swLabel.swMark{color:#ffd074;font-weight:700}
  .swTrace .swLayer{position:absolute;left:calc(var(--names) + var(--values));right:0;top:0;bottom:0}
  .swTrace .swLayer button{display:block;position:relative;border:0;border-radius:0;min-width:0;margin:0;padding:0;background:transparent;font:inherit;color:#b7d3e7}
  .swTrace .swLayer button:before{content:"";position:absolute;top:32px;bottom:0;left:50%;border-left:1px dashed #94c3df38}
  .swTrace .swLayer button span{position:absolute;top:0;left:0;right:0;text-align:center;line-height:32px}
  .swTrace .swLayer button[aria-current=true]{background:#ffc2450c}
  .swTrace .swLayer button[aria-current=true] span{color:#10202d;background:#ffcd68;font-weight:bold}
  .swTrace .swLayer button[aria-current=true]:before{border-left:1px solid #ffcd6880}
  .swTrace .swLayer button:hover,.swTrace .swLayer button:focus-visible{background:#96e2ff24;outline:2px solid #a6e5ff;outline-offset:-2px}
  @container(max-width:514px){.swTrace .swBody{--names:90px;--values:61px;font-size:12px}.swTrace .swLabel{font-size:11px}.swTrace .swName,.swTrace .swValue{padding:0 4px}}
  @container(max-width:289px){.swTrace .swBody{--names:85px;--values:0px}.swTrace .swValue{display:none}.swTrace .swClip{grid-column:3}}
  ${layout.map(({width,key})=>'@container(min-width:'+width+'px){.swTrace .swBody{--visible:var(--'+key+'n);--start:var(--'+key+'s)}.swTrace .swLayer button:not(.'+key+'){visibility:hidden}.swTrace .swLayer button.'+key+'{visibility:visible}}').join('')}
  </style>`;
  const vars=layout.map(({key,n,start})=>'--'+key+'n:'+n+';--'+key+'s:'+start).join(';');
  const strip=html=>'<span class="swClip"><span class="swStrip">'+html+'</span></span>';
  const vector=html=>'<svg viewBox="0 0 '+count*100+' 34" preserveAspectRatio="none" aria-hidden="true">'+html+'</svg>';
  const line=(d,color)=>'<path d="'+d+'" fill="none" stroke="'+color+'" stroke-width="2" vector-effect="non-scaling-stroke"/>';
  const bits=(values,clock)=>{
    let d='';
    for(const i of samples){
      if(clock)d+=(i?'':'M0 27')+'h50V7h50V27';
      else{
        const v=values[i];
        if(v!==0&&v!==1&&typeof v!=='boolean')throw TypeError('Expected binary data');
        d+=(i?'V':'M0 ')+(v?7:27)+'h100';
      }
    }
    return vector(line(d,clock?'#92baff':'#66e2b4'));
  };
  const buses=(values,marks)=>{
    let paths='',labels='';
    for(const i of samples){
      const x=i*100,valid=values[i]!=null,hit=valid&&marks?.[i];
      if(valid){
        paths+='<path d="M'+x+' 17l6 -11h88l6 11 -6 11h-88Z" fill="'+(hit?'#463825':'#173448')+
          '" stroke="'+(hit?'#ffd074':'#75c3e7')+'" vector-effect="non-scaling-stroke"/>';
      }else paths+=line('M'+x+' 17h100','#3b5264');
      labels+='<span class="swLabel'+(hit?' swMark':'')+'">'+(valid?esc(values[i]):'')+'</span>';
    }
    return vector(paths)+labels;
  };
  let body='<span class="swRow swScale"><span class="swName">信号</span><span class="swValue">T'+tick+'</span></span>';
  for(const {label,type,values,marks,description} of rows){
    const name=esc(label);
    if(type==='group'){
      body+='<span class="swGroup">'+name+'</span>';
      continue;
    }
    const clock=type==='clock';
    if(!clock&&(values?.length!==count||!['bit','bus'].includes(type)))throw TypeError('Invalid row '+name);
    const data=type==='bus'?buses(values,marks):bits(values,clock);
    const now=clock?'↑':values[cursor]==null?'—':type==='bit'?Number(values[cursor]):values[cursor];
    body+='<span class="swRow" data-signal="'+name+'"><span class="swName" title="'+esc(description??label)+'">'+name+
      '</span><span class="swValue">'+esc(now)+'</span>'+strip(data)+'</span>';
  }
  const hits=samples.map(i=>{
    const visible=layout.filter(v=>v.start<=i&&i<v.start+v.n).map(v=>v.key).join(' ');
    return '<button type="button" class="'+visible+'" data-at="'+(first+i)+'" aria-current="'+(i===cursor)+
      '" aria-label="跳到 T'+(first+i)+'"><span>T'+(first+i)+'</span></button>';
  }).join('');
  return styles+'<div class="swTrace" role="group" aria-label="'+esc(title)+'"><span class="swBody" style="--samples:'+count+';'+vars+'">'+
    body+'<span class="swLayer swClip"><span class="swStrip">'+hits+'</span></span></span></div>';
}
if(typeof module!=='undefined')module.exports=signalWave;
