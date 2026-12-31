const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {cycleView}=require('../lab/reader.js');
const book=JSON.parse(readFileSync(require.resolve('../index.html'),'utf8').split('id="corpus" type="application/json">')[1].split('</script>')[0]);
let routes=0,events=0,waits=0,bubbles=0;
const patterns=new Set();
for(const page of Object.values(book)){
  const paths=page.sections.flatMap(s=>s.paths);
  assert.equal(paths.length,page.cycles.length);
  page.cycles.forEach((model,i)=>{
    const names=paths[i].filter((_,j)=>j%2===0);
    assert.deepEqual(model.nodes,names);
    const view=cycleView(model.events,names.length);
    assert.ok(view.outputs.length);
    assert.ok(view.at(view.last+1).every(x=>!x));
    for(const row of model.events){
      const [a,b,node]=row;
      assert.equal(view.at(a)[node],row);
      assert.equal(view.at(b-1)[node],row);
      assert.notEqual(view.at(b)[node],row);
    }
    patterns.add(JSON.stringify(model.events));
    routes++;
    events+=model.events.length;
    waits+=Number(model.events.some(e=>e[5]==='hold'));
    bubbles+=Number(model.events.some(e=>e[5]==='bubble'));
  });
}
assert.equal(routes,181);
assert.equal(patterns.size,routes);
const at=(p,r,t)=>cycleView(book[p].cycles[r-1].events,book[p].cycles[r-1].nodes.length).at(t);
assert.equal(at(5,2,383)[3][5],'bubble');
assert.equal(at(5,2,384)[3][5],'out');
assert.equal(at(13,2,71)[1][3],'108<109');
assert.equal(at(13,2,71)[2][5],'hold');
assert.equal(at(13,2,72)[2][3],'发 #5');
assert.equal(at(14,3,316)[3][3],'317');
assert.equal(at(17,3,495)[1][3],'384');
assert.equal(at(18,2,159)[3][5],'bubble');
assert.equal(at(18,2,160)[3][3],'#8');
console.log({routes,events,waits,bubbles});

function valuesAt(id,t){
  const m=book[id].hardware;
  return m.frames[t-(m.origin||0)][0];
}
const mac=valuesAt(4,9);
assert.deepEqual([5,6,9,10].map(i=>Number(mac[i])),[300,2900,2900,300]);
assert.equal(valuesAt(13,71)[10],'108<109');
assert.equal(valuesAt(15,16)[10],'=8');
assert.equal(valuesAt(15,16)[0],'!H1');
assert.equal(valuesAt(19,4)[6]-valuesAt(19,4)[10],31504);
assert.equal(Number(valuesAt(20,6)[10].replace('−','-')),83*(-12)+36*(-4));
assert.equal(Number(valuesAt(20,6)[11]),64*(4+8+12+16));

const plans=new Set(),questions=new Set();
for(const chapter of Object.values(book)){
  const {nodes,signals}=chapter.hardware;
  const ids=nodes.flatMap(g=>g.ids).sort((a,b)=>a-b);
  assert.deepEqual(ids,signals.map((_,i)=>i));
  plans.add(JSON.stringify(nodes.map(({x,y,ids})=>[x,y,ids.length])));
  for(const c of chapter.cycles){
    assert.ok(c.question && c.solution && /[0-9]|BDECF|Fabcd/.test(c.solution),c.title);
    questions.add(c.question);
  }
}
assert.equal(plans.size,22);
assert.equal(questions.size,181);
assert.match(book[6].cycles[3].solution,/0.5×100/);
assert.match(book[20].cycles[20].solution,/0、4、8、12/);
assert.equal(new Set(book[19].cycles[1].events.filter(e=>e[2]===1 && /^\d,\d$/.test(e[3])).map(e=>e[3])).size,64);

// Check every interval in both directions, independently of browser playback speed.
const {stepIndex}=require('../lab/reader.js');
let derivations=0,beats=0;
for(const chapter of Object.values(book)){
  for(const {given,rule,steps,events,title} of chapter.cycles){
    const end=Math.max(...events.map(e=>e[1]));
    assert.ok(given && rule && steps.length>=2,title);
    assert.equal(steps[0][0],0,title);
    assert.equal(steps.at(-1)[0],end-1,title);
    for(const [i,[start,label,detail]] of steps.entries()){
      const stop=steps[i+1]?.[0]??end;
      assert.ok(label && detail && start<stop,title);
      for(let t=stop-1;t>=start;t--){
        assert.equal(stepIndex(steps,t),i,title+' T'+t);
        beats++;
      }
      derivations++;
    }
  }
}
console.log({derivations,beats});
