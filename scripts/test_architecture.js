'use strict';
// Check the entire hardware atlas independently of DOM and viewport tests.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const book=JSON.parse(readFileSync(require.resolve('../index.html'),'utf8')
  .split('id="corpus" type="application/json">')[1].split('</script>')[0]);
const {arithmeticPath,intraCircuit,intraMath}=require('../lab/architecture.js');
const lib=require('../lab/circuitSvg.js')();
let operators=0,frames=0;
assert.equal(Object.keys(book).length,22);
for(const [number,chapter] of Object.entries(book)){
  const model=chapter.hardware;
  const {edges,signals}=model;
  const seen=new Set();
  for(const [values,active,explanation] of model.frames){
    assert.ok(explanation);
    for(const index of active){
      const [from,to]=edges[index];
      assert.ok(from in values&&to in values,number+' missing endpoints '+index);
    }
    for(const i of Object.keys(values))seen.add(+i);
    frames++;
  }
  assert.equal(seen.size,signals.length,'missing port '+number);
  if(+number===17)continue; // Dedicated RD arithmetic verified by test_rd_datapath.
  const paths=arithmeticPath(+number);
  signals.forEach(([kind,name],id)=>{
    if(kind==='alu'){
      assert.ok(paths[id],number+' '+name);
      operators++;
    }
  });
}
const dm=book[6].hardware;
const sheet=intraCircuit(dm,(route,index)=>{
  assert.ok(dm.edges[index]);
  for(let j=1;j<route.length;j++){
    assert.ok(route[j][0]===route[j-1][0]||route[j][1]===route[j-1][1]);
  }
  return '<g data-i="'+index+'"></g>';
},lib);
assert.equal([...sheet.matchAll(/data-i="/g)].length,dm.edges.length);
assert.equal(new Set([...sheet.matchAll(/data-port="(\d+)"/g)].map(m=>m[1])).size,dm.signals.length);
const rows=dm.frames.map((_,t)=>intraMath(dm,t));
assert.equal(rows[2].Y,'(104 − 96)² + 2 × 1 = 66');
assert.equal(rows[3].Y,'(104 − 102)² + 2 × 2 = 8');
assert.equal(rows[2].C,'(99 − 90)² + 2 × 1 = 83');
assert.equal(rows[3].C,'(99 − 94)² + 2 × 2 = 29');
assert.deepEqual(rows.map(r=>Number(r.gate.endsWith('EN=1'))),[0,0,0,0,0,1,0,0]);
assert.equal(rows[6].C,'(99 − 98)² + 2 × 1 = 3');
assert.ok(rows[7].result.includes('3 < 29'));
console.log({chapters:22,operators,frames,dm:rows.length});
