const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const front=require('../lab/calcfront.js');
const core=require('../lab/calccore.js');
const entropy=require('../lab/calcentropy.js');
const schedule=require('../lab/calcschedule.js');
const book=JSON.parse(readFileSync(require.resolve('../index.html'),'utf8').split('id="corpus" type="application/json">')[1].split('</script>')[0]);
let count=0,operations=0;
for(const [n,page] of Object.entries(book)){
  const run=[1,11,19,21].includes(+n)?entropy:[8,9,10,20].includes(+n)?core:page.time?schedule:front;
  page.cycles.forEach((m,i)=>{
    const key=n+'/'+i;
    if(m.runs){
      assert.ok(m.alternate);
      assert.notEqual(m.given,m.alternate.given);
      assert.notEqual(m.solution,m.alternate.solution);
      for(const a of [m,m.alternate]){
        assert.equal(a.steps[0][0],0);
        assert.equal(a.steps.at(-1)[0],Math.max(...a.events.map(e=>e[1]))-1);
      }
      return;
    }
    const pair=[run(key,0),run(key,1)];
    for(const a of pair){
      for(const s of [a.input,a.title,a.rule,a.result])assert.ok(typeof s==='string'&&s.trim(),key);
      assert.doesNotMatch(JSON.stringify(a),/NaN|undefined|Infinity/,key);
      assert.ok(a.steps.length>=3,key);
      for(const [label,formula,hw,data] of a.steps){
        assert.ok([label,formula,hw].every(s=>typeof s==='string'&&s.trim()),key);
        if(data)assert.ok(data.every(Number.isFinite),key);
        operations++;
      }
    }
    assert.notEqual(pair[0].input,pair[1].input,key);
    assert.notEqual(pair[0].result,pair[1].result,key);
    assert.notDeepEqual(pair[0].steps,pair[1].steps,key);
    count++;
  });
}
assert.equal(count,178);
console.log({count,operations});
