const assert = require('node:assert/strict');
const {edge, sao, alf, buffer} = require('../lab/filter.js');

for (let mask = 0; mask < 16; mask++) {
  const [available, intra, residual, motion] = [1,2,4,8].map(bit => Number(Boolean(mask & bit)));
  const v = edge(available,intra,residual,motion,108,4,3);
  assert.equal(v.bs, available * (intra ? 2 : Math.max(residual,motion)));
  assert.deepEqual([v.p,v.q],v.bs ? [99,105] : [96,108]);
}
assert.equal(edge(1,1,1,1,108,12,3).delta,0);
assert.equal(edge(1,1,1,1,108,11,3).delta,3);
assert.equal(edge(1,1,0,0,176,0,3).delta,0);
assert.equal(edge(1,1,0,0,80,0,3).delta,-3);

for (const [l,r,k,y] of [[8,9,1,9],[5,9,2,7],[2,7,0,5],[5,3,3,3],[3,2,4,1]]) {
  const v = sao(l,5,r,1,30,4);
  assert.deepEqual([v.category,v.edge],[k,y]);
}
assert.equal(sao(20,1,20,0,31,-7).edge,1);
assert.equal(sao(20,1,20,0,31,-7).bandOut,0);
assert.equal(sao(5,254,6,1,30,4).bandOut,255);
for (let x=0; x<256; x++) {
  const v=sao(0,x,255,1,30,4);
  assert.equal(v.bo, x>=240 || x<16 ? 4 : 0);
}
assert.deepEqual(alf(100,96,220,16,16),{a:-4,b:16,sum:192,change:2,y:102});
assert.equal(alf(100,96,220,16,255).y,115);
assert.equal(alf(0,255,255,-32,255).y,0);
assert.equal(alf(255,0,0,-32,255).y,255);
assert.equal(alf(128,126,126,16,16).change,0);

assert.deepEqual(buffer(500,200,650,50).map(v=>v.level),[1000,800,650,575,538,519]);
assert.equal(buffer(500,200,650,50)[0].spill,150);
assert.equal(buffer(0,200,-500,50)[0].deficit,200);
assert.equal(buffer(0,200,0,0)[0].deficit,0);
assert.equal(buffer(1000,200,0,0)[0].spill,0);
for (const gain of [0,50,100,150]) {
  for (const v of buffer(200,300,-400,gain)) {
    assert.equal(v.from + v.bits + v.deficit, v.level + 300 + v.spill);
    assert(v.level>=0 && v.level<=1000);
  }
}
console.log('PASS · deblock, SAO, ALF, rate control');
