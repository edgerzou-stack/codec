'use strict';
// All inputs, including archived examples, get the same selectable views.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {cycleView}=require('../lab/reader.js');
const events=require('../lab/eventTiming.js'),stall=require('../lab/stallTiming.js');
const live=require('../lab/calculator.js');
global.esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for(const id of ['Core','Front','Entropy','Schedule']){
  for(const prefix of ['calc','replay'])global[prefix+id]=require('../lab/'+prefix+id.toLowerCase()+'.js');
}
for(const name of ['teachSyntax','teachMatrix','teachPixels','teachRate','teachOrder'])global[name]=require('../lab/'+name+'.js');
const book=JSON.parse(readFileSync(require.resolve('../index.html'),'utf8').split('id="corpus" type="application/json">')[1].split('</script>')[0]);
let routes=0,variants=0,total=0,marks=0;
for(const [n,ch] of Object.entries(book))ch.cycles.forEach((base,i)=>{
  routes++;
  const key=n+'/'+i;
  for(const m of base.runs?[base,base.alternate]:[base,live(key,0),live(key,1)]){
    variants++;
    const view=cycleView(m.events,m.nodes.length);
    const chart=key==='15/2'?stall(m,view):events(key,m,view);
    assert.equal(chart.finish,view.last+1);
    for(const row of chart.rows){
      assert.equal(row.values.length,chart.finish);
      if(row.type==='bit')assert.ok(row.values.every(x=>x===0||x===1));
    }
    for(let t=0;t<=view.last;t++){
      const active=view.at(t);
      total++;
      for(const [name,type] of [['有输出','out'],['有气泡','bubble'],['有等待','hold']]){
        const row=chart.rows.find(r=>r.name===name);
        if(row)assert.equal(row.values[t],+active.some(e=>e?.[5]===type),key+' '+name+' T'+t);
      }
    }
    for(const t of new Set([0,Math.floor(view.last/2),view.last,view.outputs[0],view.waits[0]])){
      if(t==null)continue;
      for(const mode of ['spec','debug']){
        const html=chart.paint(t,mode,mode==='spec'?822:275);
        assert.ok(html.includes('data-time="'+t+'" aria-label="跳到 T'+t+'" class="here"'),key+' T'+t);
        assert.equal((html.match(/data-signal="/g)||[]).length,chart.rows.length);
        assert.doesNotMatch(html,/undefined|NaN|Infinity/);
        marks++;
      }
    }
  }
});
assert.equal(routes,181);
assert.equal(variants,540);
console.log({routes,variants,total,marks});
