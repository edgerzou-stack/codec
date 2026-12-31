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
function checkText(key,svg){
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
assert.match(tail.frame(128),/等 8 拍后再写 16 组/);
for(let t=168;t<175;t++){
  assert.match(tail.frame(t),/保留 14 \+ 21 = 35/);
  assert.equal(tail.at(t)[3][3],'保留35');
}
assert.match(tail.frame(175),/35 \+ 22 = 57/);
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

// Original pixels are all 100. Only predictor lane 0 differs in each eight-lane group.
for(const [n,i,totals] of [[15,1,[39,42]],[17,0,[44,47,50,57]],[17,1,[57]]]){
  const demo=example(n,i,schedule),byCandidate=new Map();
  for(const r of book[n].cycles[i].runs){
    const name=r.name.split('·')[0],j=byCandidate.get(name)||0;
    assert.equal(r.issue+r.pixels.length+8,r.first);
    let sad=0;
    r.pixels.forEach((p,k)=>{
      const diff=Math.abs(100-p);
      const text=demo.frame(r.first+k);
      assert.ok(text.includes('段内 '+sad+' + '+diff+' = '+(sad+diff)),r.name+' '+k);
      sad+=diff;
    });
    if(i===1&&n===17){
      assert.equal(sad,[14,21,22][Number(r.name.at(-1))]);
      assert.ok(!demo.frame(r.first+r.pixels.length-2).includes('代价 '+sad));
      assert.ok(demo.frame(r.first+r.pixels.length-1).includes('代价 '+sad));
    }else{
      assert.equal(Number(demo.at(r.first+r.pixels.length-1)[n===15?2:3][3]),j+sad);
    }
    byCandidate.set(name,j+sad);
  }
  assert.deepEqual([...byCandidate.values()],totals);
}
for(let t=142;t<=151;t++){
  assert.equal(book[17].hardware.frames[t-142][0][9],'P1='+(10+t-140));
}
