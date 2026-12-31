const assert = require('node:assert/strict');
const {evaluate,pipeline} = require('../lab/model.js');
const data = [5,-3,0,9].map(x => evaluate(x,16,4,0.5));
assert.deepEqual(data[0].rows.map(r => r.j),[29,13,25]);
assert.equal(evaluate(5,16,12,0.5).best.level,0);
assert.equal(evaluate(-5,16,0,0.5).best.level,-1);
assert.deepEqual(data.map(d=>d.best.level),[1,0,0,2]);
for(let t=0;t<=8;t++){
  assert.equal(pipeline(data,t).filter(Boolean).length,Math.min(t,8-t));
  assert.equal(pipeline(data,t)[3], data[t-4]);
}
