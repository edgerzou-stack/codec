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
