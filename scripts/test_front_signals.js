'use strict';
const assert=require('node:assert/strict');
const calc=require('../lab/calcfront.js'),replay=require('../lab/replayfront.js');
const sizes={2:6,3:10,4:7,6:12,7:13,22:10};
let count=0,total=0;
for(const [p,size] of Object.entries(sizes))for(let i=0;i<size;i++){
  const key=p+'/'+i;
  let previous;
  for(const v of [0,1]){
    const model=calc(key,v),{data:d}=model;
    const {signals,ticks}=replay(key,v,model);
    const get=name=>signals.find(r=>r.name===name).values;
    assert.notDeepEqual(signals,previous,key);
    previous=signals;
    for(const row of signals){
      assert.equal(row.values.length,ticks.length,key);
      assert.ok(row.values.some(x=>x!=null),key+' '+row.name);
      assert.doesNotMatch(JSON.stringify(row.values),/NaN|undefined|Infinity/);
      if(row.type==='bit')assert.ok(row.values.every(x=>x===0||x===1));
      if(row.phase==='q'){
        const we=signals.find(s=>s.name===row.name.replace(/ Q$/,'写'));
        if(we)row.values.forEach((value,t)=>{
          if(!we.values[t])assert.equal(value,row.values[t-1]??null,key+' '+row.name+' '+t);
        });
      }
    }
    if(d.scores)for(const g of d.scores){
      assert.equal(get('J Q')[g.start+6],g.d+3*g.rate);
      assert.equal(get('D Q')[g.start+5],g.d);
      assert.equal(get('标签 Q')[g.start+6],g.tag);
    }
    if(key==='3/5'){
      assert.equal(get('同址阻塞').reduce((a,b)=>a+b),v?0:2);
      assert.equal(get('左邻写').indexOf(1),Math.max(5,d.t));
    }
    if(key==='4/4')assert.equal(get('拼接使能').indexOf(1),Math.max(...d.t));
    if(key==='6/5'||key==='6/8')assert.equal(get('重建边 Q')[2],d.p);
    if(key==='7/2')assert.equal(get('累计位 Q').at(-1),d.b);
    if(key==='7/5'||key==='7/6')assert.equal(get('QP Q').at(-1),d.q.at(-1));
    if(key==='22/7'||key==='22/6')assert.equal(get('直方图 Q').at(-1),d.hist.join(','));
    count++;total+=ticks.length;
  }
}
console.log({variants:count,edges:total});
