'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {angular,half,search,transform,quant,schedule} = require('../lab/predict.js');

for (const [m,angle] of [0,2,5,9,13,17,21,26,32].entries()) {
  assert.equal(angular(m+26,8).angle,angle);
  assert.ok(angular(m+26,0).pixels.flat().every(p=>p===128));
  assert.ok(angular(m+26,1).pixels.flat().every(p=>p===16));
}
assert.deepEqual(angular(26,4).pixels[3],[16,40,64,88]);
assert.deepEqual(angular(34,8).pixels[3],[112,136,160,184]);
assert.deepEqual(angular(34,5).pixels[3],[112,112,112,112]);
assert.deepEqual(angular(30,8).pixels[0],[26,50,74,98]);
assert.equal(half(Array(8).fill(42)),42);
assert.equal(half([255,0,0,0,0,0,0,0]),0);
assert.equal(half([0,0,0,255,255,0,0,0]),255);
const a = search(8,2);
assert.deepEqual([a.dx,a.dy,a.sad,a.reads,a.window,a.mc],[2,-1,0,1600,144,120]);
assert.ok(search(8,1).sad>0);
for (const n of [4,8,12,16]) for (const r of [0,2,8]) {
  const refs = new Set();
  for(let j=-r;j<=r;j++) for(let i=-r;i<=r;i++)
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) refs.add([x+i,y+j].join(','));
  assert.equal(search(n,r).window,refs.size);
}
for(const v of [-255,-1,0,1,255]) {
  assert.deepEqual(transform(v,v).coeff.flat(),[128*v,...Array(15).fill(0)]);
}
// Unit impulse, amplitude 2, leaves the first basis column after the row pass.
assert.deepEqual(transform(0,2).coeff,[
  [16,21,16,9],[21,27,21,12],[16,21,16,9],[9,12,9,5]
]);
assert.equal(quant(1024,22,1).level,4);
assert.equal(quant(-1024,22,0).level,-4);
assert.equal(quant(171,22,1).level,1);
assert.equal(quant(170,22,1).level,0);
assert.equal(quant(171,22,0).level,0);
assert.equal(quant(0,51,0).level,0);
assert.equal(quant(32640,0,1).level,1632);
for(const [i,end] of [293,317].entries()){
  const s = schedule(i,8);
  assert.deepEqual([s.total,s.active,s.stalls,s.drain],[end,160,24*(i+1),109]);
}
for (const file of ['static','animation']){
  const legacy = fs.readFileSync(path.join(__dirname,'../modules/rdo/html/pipeline_comparison_'+file+'.html'),'utf8');
  const sequences = [...legacy.matchAll(/s[12]_data\s*=\s*\[([\s\S]*?)\];/g)];
  assert.equal(sequences.length,2);
  sequences.forEach((match,i)=>{
    const areas = [...match[1].matchAll(/,\s*(64|128|256)\s*\]/g)].map(m=>Number(m[1]));
    assert.deepEqual(schedule(i,8).trace.map(s=>s.area),areas);
  });
}
for(const w of [4,8,12,16]) for(const order of [0,1]){
  const {trace} = schedule(order,w);
  assert.equal(trace.reduce((acc,s)=>acc+s.area,0),1280);
  trace.slice(1).forEach((s,i)=>{
    assert.ok(s.start>=trace[i].start+trace[i].d);
    assert.ok(s.out>=trace[i].out+trace[i].d);
  });
}
console.log('PASS intra, inter, transform, quant, scheduling and both legacy schedules');
