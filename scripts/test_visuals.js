const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {cycleView}=require('../lab/reader.js');
const core=require('../lab/coreviews.js');
const entropy=require('../lab/entropyviews.js');
const schedule=require('../lab/scheduleviews.js');
const front=require('../lab/frontviews.js');
global.esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const book=JSON.parse(readFileSync(require.resolve('../index.html'),'utf8').split('id="corpus" type="application/json">')[1].split('</script>')[0]);
const existing=new Set('1/5 1/6 2/3 3/0 4/1 6/3 7/10 8/4 8/5 9/0 10/2 11/9 19/1 20/2 20/20 21/7 22/4'.split(' '));
let count=0,total=0;
const unchanged=[];
const warnings=new Set();
function checkText(key,drawing){
  for(const [svg] of drawing.matchAll(/<svg\b[\s\S]*?<\/svg>/g))checkViewport(key,svg);
}
function checkViewport(key,svg){
  const width=Number(svg.match(/viewBox="0 0 (\d+)/)?.[1]||620);
  for(const [,attrs,v] of svg.matchAll(/<text ([^>]+)>([^<]+)<\/text>/g)){
    if(!attrs.includes('text-anchor="middle"'))continue;
    const x=Number(attrs.match(/(?:^| )x="([^"]+)"/)?.[1]);
    const font=Number(attrs.match(/font-size="([^"]+)"/)?.[1]||16);
    const span=Array.from(v.replace(/&\w+;/g,'*')).reduce((a,c)=>a+(c.charCodeAt(0)>255?1:0.54),0)*font/2;
    if(x-span < -2 || x+span>width+2)warnings.add(key+' '+v);
  }
}
for(const [n,chapter] of Object.entries(book)){
  const fn=[1,11,19,21].includes(+n)?entropy:[8,9,10,20].includes(+n)?core:chapter.time?schedule:front;
  chapter.cycles.forEach((model,i)=>{
    const key=n+'/'+i;
    if(existing.has(key))return;
    const container={firstChild:{innerHTML:''},innerHTML:''};
    const view=cycleView(model.events,model.nodes.length);
    const paint=fn(container,key,model,view,()=>{});
    assert.equal(typeof paint,'function',key);
    const snapshot=t=>{
      paint(t);
      return (container.firstChild.innerHTML||container.innerHTML).replace(/<title>.*?<\/title>/g,'');
    };
    const initial=snapshot(0);
    let changed=false;
    for(let t=0;t<=view.last;t++){
      const drawing=snapshot(t);
      assert.ok(drawing.length>50&&!/undefined|NaN|Infinity|(?:width|height)="-/.test(drawing),key+' T'+t);
      if(t===0||t===view.last||t===Math.floor(view.last/2))checkText(key,drawing);
      changed ||= initial!==drawing;
      total++;
    }
    if(!changed)unchanged.push(key);
    assert.equal(snapshot(0),initial,key+' rewind');
    count++;
  });
}
console.log({count,total,unchanged,warnings});
assert.deepEqual(unchanged,[]);
assert.equal(count,164);

// Check visible results against the worked arithmetic, independently of event labels.
function example(n,i,factory){
  const m=book[n].cycles[i],v=cycleView(m.events,m.nodes.length);
  const el={firstChild:{innerHTML:''},innerHTML:''};
  const draw=factory(el,n+'/'+i,m,v,()=>{});
  return {at:t=>v.at(t),frame(t){
    draw(t);
    return (el.firstChild.innerHTML||el.innerHTML).replace(/<title>.*?<\/title>/g,'').replace(/<[^>]*>/g,' ');
  }};
}
for(const [n,widths] of [
  [12,[32,16,16,16,16,8,8,8,8,16,16]],
  [18,[8,8,16,16,16,16,32,16,8,8,16]]
]){
  const gate=example(n,1,schedule);
  let input=0,output=0;
  widths.forEach((d,k)=>{
    const latency=3*d+13,start=Math.max(input,output-latency);
    for(let t=input;t<start+d;t++){
      const [, ,grant,read]=gate.at(t);
      assert.equal(grant[3],t<start?'等'+(start-t):String(start));
      assert.equal(read[5],t<start?'bubble':'out');
      if(t>=start)assert.equal(read[3],'#'+(k+1));
      assert.ok(gate.frame(t).includes('首写 '+(Math.min(t,start)+latency)+' '));
    }
    input=start+d;
    output=input+latency;
  });
  assert.equal(output,293);
}
const drain=example(13,2,schedule);
let input=0,output=0;
for(const d of [8,16,16,16,8,8,16,16,16,8,32]){
  const latency=3*d+13,start=Math.max(input,output-latency);
  input=start+d;
  output=input+latency;
  assert.deepEqual(drain.at(start)[0].slice(0,2),[start,input]);
  assert.deepEqual(drain.at(output-1)[2].slice(0,2),[start+latency,output]);
}
assert.equal(output,317);
for(const [t,pending] of [[208,2],[212,1],[315,1],[316,0]])
  assert.ok(drain.frame(t).includes('未决 '+pending));
const tail=example(17,1,schedule);
const saved=book[17].cycles[1].runs.slice(0,2).reduce((a,r)=>a+r.j,0);
assert.match(tail.frame(128),/距许可 24 拍/);
for(let t=168;t<175;t++){
  assert.ok(tail.frame(t).includes(String(saved)));
  assert.equal(tail.at(t)[3][3],'保留'+saved);
}
assert.equal(tail.at(175)[3][5],'out');
assert.equal(example(17,0,schedule).at(80)[1][5],'bubble');
for(const [n,i,fn,t,value] of [
  [1,1,entropy,4,'240 × 2 = 480'],[4,0,front,1,' 98 '],[4,0,front,2,' 108 '],
  [4,0,front,3,'110 − 98 = 12'],[4,0,front,4,'110 − 108 = 2'],
  [20,13,core,8,'行存 1/16'],[20,13,core,136,'量化 64/64']
]){
  const demo=example(n,i,fn);
  assert.ok(!demo.frame(t-1).includes(value)&&demo.frame(t).includes(value),value+' T'+t);
}

// Independent matrix product, signed code decoding and reconstruction.
const basis=[[1,1,1,1],[1,-1,1,-1],[1,1,-1,-1],[1,-1,-1,1]];
const matrix=[1,-1].flatMap(sign=>basis.map(row=>row.concat(row.map(x=>x*sign))));
const product=x=>matrix.map(w=>w.reduce((a,c,i)=>a+c*x[i],0));
const round=x=>Math.sign(x)*Math.round(Math.abs(x))||0;
const sum=a=>a.reduce((x,y)=>x+y,0);
for(const [n,i] of [[15,1],[17,0],[17,1]]){
  const root=book[n].cycles[i];
  for(const [v,m] of [root,root.alternate].entries()){
    const modes={},seen={},src=(x,y)=>52+2*x+y+((3*x+5*y)%7+7)%7+68*Number((v?y:x)>=7);
    const dc=round(sum(Array.from({length:16},(_,x)=>src(x,-1)+src(-1,x)))/32);
    const view=cycleView(m.events,m.nodes.length);
    const el={firstChild:{innerHTML:''}};
    const draw=schedule(el,n+'/'+i,m,view,()=>{});
    for(const run of m.runs){
      const k=run.mode,coords=seen[k]??=new Set();
      let cost=0;
      const expected={C0:'0',C1:'10',C2:'110',C3:'111',H:'0',V:'1'};
      assert.equal(run.prefix,coords.size?'':expected[k]);
      assert.equal(run.issue+run.groups.length+8,run.first);
      for(const [j,g] of run.groups.entries()){
        const raw=[],p=[];
        for(let y=g.y;y<g.y+2;y++)for(let x=g.x;x<g.x+4;x++){
          const a=src(x,-1),b=src(-1,y);
          raw.push(src(x,y));p.push(({C0:dc,C1:a,C2:b,C3:Math.round((a+b)/2),H:a,V:b})[k]);
          coords.add(16*y+x);
        }
        const c=product(raw.map((x,i)=>x-p[i])),q=c.map(x=>round(x/16));
        const rec=product(q).map((z,i)=>Math.min(255,Math.max(0,p[i]+2*z)));
        const d=sum(rec.map((x,i)=>(x-raw[i])**2));
        const r=sum(q.map(x=>2*Math.floor(Math.log2(x>0?2*x:1-2*x))+1));
        for(const [field,want] of Object.entries({src:raw,pred:p,coeff:c,q,recon:rec,d,r}))assert.deepEqual(g[field],want,field);
        for(const [a,word] of g.bits.entries()){
          const len=word.length>>1;
          assert.equal(word.slice(0,len+1),'0'.repeat(len)+'1');
          const value=parseInt(word.slice(len),2)-1;
          assert.equal(value%2?(value+1)/2:(-value/2||0),q[a]);
        }
        cost+=d+2*r;
        draw(run.first+j);
        assert.ok(el.firstChild.innerHTML.includes('已收 '+(j+1)+'/'+run.groups.length));
      }
      assert.equal(run.j,cost+2*run.prefix.length);
      modes[k]=(modes[k]||0)+run.j;
      const t=run.first+run.groups.length-1;
      if(i===0||n===15)assert.equal(Number(view.at(t)[n===15?2:3][3]),modes[k]);
      else if(t===175)assert.equal(Number(view.at(t)[3][3]),modes[k]);
    }
    for(const set of Object.values(seen))assert.equal(set.size,256);
    if(n===17&&i===0){
      const winner=Object.keys(modes).sort((a,b)=>modes[a]-modes[b])[0];
      assert.equal(winner,v?'C2':'C1');
      assert.equal(view.at(175)[4][3],'TT_'+winner);
    }
  }
}
for(let t=142;t<=151;t++){
  const groups=book[17].cycles[1].runs[1].groups.slice(0,t-135);
  assert.equal(book[17].hardware.frames[t-142][0][9],'P1='+sum(groups.map(g=>g.d+2*g.r)));
}
