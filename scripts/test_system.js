const assert=require('node:assert/strict');
const {budget,fifo,reconstruct}=require('../lab/system.js');
assert.deepEqual(reconstruct(151,140,8),{residual:11,level:1,value:148,error:9});
assert.equal(reconstruct(0,255,32).value,0);
assert.equal(reconstruct(255,0,32).value,255);
for(const [w,h,n,bytes] of [[3840,2160,2040,1504051200],[7680,4320,8160,6016204800]]){
  const r=budget(w,h,500,8,8,1,2);
  assert.equal(r.n,n);
  assert.equal(r.bandwidth,bytes/1e9);
  assert.equal(r.cycles,512);
  assert.equal(r.available,500000000/(60*n));
  const conflict=budget(w,h,500,8,8,8,2);
  assert.equal(conflict.cycles,4096);
  assert.ok(conflict.available<conflict.cycles);
}
for(let d=1;d<=6;d++){
  const trace=fifo(d);
  for(const row of trace){
    assert.equal(row[4],row[6]);
    assert.ok(row[4]>=0 && row[4]<=d);
  }
  assert.equal(trace[7][4],0);
  assert.equal(trace[7][5],Math.max(3-d,0));
}
