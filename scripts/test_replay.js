'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {cycleView}=require('../lab/reader.js');
global.esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
global.calcCore=require('../lab/calccore.js');
global.calcEntropy=require('../lab/calcentropy.js');
global.calcFront=require('../lab/calcfront.js');
global.calcSchedule=require('../lab/calcschedule.js');
global.replaySchedule=require('../lab/replayschedule.js');
global.replayCore=require('../lab/replaycore.js');
global.replayEntropy=require('../lab/replayentropy.js');
global.replayFront=require('../lab/replayfront.js');
for(const name of ['teachSyntax','teachMatrix','teachPixels','teachRate','teachOrder'])global[name]=require('../lab/'+name+'.js');
const live=require('../lab/calculator.js');
const book=JSON.parse(readFileSync(require.resolve('../index.html'),'utf8').split('id="corpus" type="application/json">')[1].split('</script>')[0]);
let count=0,frames=0,durations=0;
for(const [n,{cycles}] of Object.entries(book))cycles.forEach((base,i)=>{
  if(base.runs)return;
  const key=n+'/'+i;
  const [a,b]=[0,1].map(v=>live(key,v));
  for(const m of [a,b]){
    const view=cycleView(m.events,m.nodes.length);
    let last=-1;
    const first=m.trace.paint(0);
    let changed=false;
    for(const [t,{step,events}] of m.trace.ticks.entries()){
      assert.ok(step===last+1||step===last,key);
      assert.ok(events.length&&new Set(events.map(x=>x[0])).size===events.length,key+' '+t);
      const active=view.at(t);
      for(const [lane,value,text,state] of events){
        assert.ok(m.nodes[lane]&&text&&['work','bubble','hold','out'].includes(state),key);
        assert.deepEqual(active[lane].slice(3),[String(value),text,state]);
      }
      const svg=m.trace.paint(t);
      assert.ok(svg.length>40&&!/undefined|NaN|Infinity/.test(svg),key+' T'+t);
      changed ||= svg!==first;
      last=step;frames++;
    }
    assert.ok(changed,key+' static');
    assert.equal(m.trace.paint(0),first,key+' rewind');
    assert.equal(last,m.steps.length-1);
    assert.ok(view.at(view.last).some(e=>e?.[5]==='out'),key);
  }
  assert.notEqual(a.story.effect,b.story.effect,key+" effect");
  for(const {story} of [a,b]){
    for(const f of ['scene','why','effect','hardware'])assert.ok(story[f]&&!/undefined|NaN|Infinity/.test(story[f]),key+' '+f+' '+story[f]);
  }
  assert.notEqual(a.given,b.given,key);
  assert.notEqual(a.solution,b.solution,key);
  assert.notDeepEqual(a.events,b.events,key+' hardware');
  assert.ok(a.trace.ticks.some((_,j)=>j>=b.trace.ticks.length||a.trace.paint(j)!==b.trace.paint(j)),key+' visual');
  durations+=Number(a.trace.ticks.length!==b.trace.ticks.length);
  count++;
});
assert.equal(count,178);
console.log({count,frames,durations});
