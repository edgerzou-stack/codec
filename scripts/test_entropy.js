// Run with --reference to re-read the named public x265 arrays as data.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
global.evaluate = require('../lab/model.js').evaluate;
const {addresses, scan, cabac} = require('../lab/entropy.js');

const vectors = [
  [0,4,1,8,5,2,12,9,6,3,13,10,7,14,11,15],
  [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15],
  [0,4,8,12,1,5,9,13,2,6,10,14,3,7,11,15]
];
for (let mode=0;mode<3;mode++) {
  assert.deepEqual(addresses(mode),vectors[mode]);
  for (const feedback of [0,1]) {
    const serial = scan(mode,4,feedback,1);
    assert.deepEqual(serial.map(r=>r.addr),vectors[mode].slice().reverse());
    for (const pe of [1,2,3]) {
      const rows = scan(mode,4,feedback,pe);
      let t=0, k=0;
      rows.forEach((r,i)=>{
        assert.equal(r.start,t+1);
        t+=Math.ceil(r.count/pe);
        assert.equal(r.cycles,t);
        assert.equal(r.p,feedback?(1+k)/(2+i):0.5);
        if(r.best.level) k++;
        assert.deepEqual(r.best,serial[i].best);
      });
      if(pe===3) assert.equal(t,16);
    }
  }
}
assert.deepEqual(scan(0,4,1,2).map(r=>r.best.level),[0,0,0,0,0,0,0,0,0,0,0,1,-1,-2,2,4]);
assert.deepEqual(cabac(38,0).map(r=>[r.low,r.range,r.state,r.mps]),[
  [540,480,0,1],[1560,480,0,0],[3120,480,1,0],[6746,454,0,0],[13920,480,0,1],[28320,480,0,0]
]);

const revision = '419182243fb2e2dfbe91dfc45a51778cf704f849';
function source(file) {
  return execFileSync('gh',['api','repos/videolan/x265/contents/source/'+file+'?ref='+revision,
    '-H','Accept: application/vnd.github.raw+json'],{encoding:'utf8'});
}
function rowsOf(src,marker,n,width) {
  const start=src.indexOf(marker);
  assert.ok(start>=0);
  const end=src.indexOf('};',start);
  assert.ok(end>start);
  const rows=Array.from(src.slice(start,end).matchAll(/\{([\s\d,]+)\}/g),
    match=>match[1].split(',').map(Number)).slice(0,n);
  assert.equal(rows.length,n);
  for(const row of rows) assert.equal(row.length,width);
  return rows;
}
let next = [[2,1],[0,3],[4,0],[1,5],[6,2],[3,7],[8,4],[5,9],[10,4],[5,11],[12,8],[9,13]];
let widths = [[128,176,208,240],[128,167,197,227],[128,158,187,216],
              [123,150,178,205],[116,142,169,195],[111,135,160,185]];
if (process.argv.includes('--reference')) {
  const constants = source('common/constants.cpp');
  const entropy = source('encoder/entropy.cpp');
  assert.deepEqual(rowsOf(constants,'g_scan4x4[NUM_SCAN_TYPE',3,16),vectors);
  widths = rowsOf(constants,'g_lpsTable[64][4]',6,4);
  next = rowsOf(entropy,'g_nextState[128][2]',12,2);
  console.log('Verified public tables at x265 '+revision);
}
// Independent encodeBin cross-check using packed states, bit masks and log2.
for (let word=0;word<64;word++) for (const initial of [0,1]) {
  let state=initial, range=510, low=0, bitsLeft=-12;
  const trace=cabac(word,initial);
  for (const [i,digit] of [...word.toString(2).padStart(6,'0')].entries()) {
    const bin=Number(digit);
    const lps=widths[state>>1][(range&255)>>6];
    const rare=Boolean((state^bin)&1);
    state=next[state][bin];
    range-=lps;
    const shift=rare?8-Math.floor(Math.log2(lps)):Number(range<256);
    low=(low+(rare?range:0))<<shift;
    range=(rare?lps:range)<<shift;
    bitsLeft+=shift;
    assert.ok(bitsLeft<0);
    assert.deepEqual(trace[i],{bin,rare,lps,shift,low,range,state:state>>1,mps:state&1});
  }
}
console.log('PASS: 3 scans, feedback and PE schedules, 128 CABAC runs / 768 bins');
