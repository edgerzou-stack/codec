'use strict';
const assert=require('node:assert/strict');
const calc=require('../lab/calccore.js'),replay=require('../lab/replaycore.js');
global.esc=String;
let cases=0,ticks=0;
for(const [page,count] of [[8,7],[9,5],[10,6],[20,28]]){
  for(let i=0;i<count;i++)for(const input of [0,1]){
    const key=page+'/'+i,c=calc(key,input),r=replay(key,input,c);
    cases++;ticks+=r.ticks.length;
    assert.ok(r.ticks.at(-1).events.some(e=>e[3]==='out'),key+' last event');
    const map=new Map();
    for(const {name,type,values,phase} of r.signals){
      assert.equal(values.length,r.ticks.length,key+' '+name);
      assert.ok(!map.has(name)&&values.some(x=>x!=null),key+' '+name);
      if(type==='bit')assert.ok(values.every(x=>x===0||x===1));
      assert.ok(['in','q'].includes(phase));
      map.set(name,values);
    }
    assert.ok(map.size>0,key);
    const val=(name,t)=>map.get(name)[t];
    if(key==='10/1'){
      assert.deepEqual(map.get('余额Q'),input?[null,7,7]:[null,75,67]);
      assert.deepEqual(map.get('余额写使能'),[0,1,1-input]);
      assert.deepEqual(map.get('准入'),[0,0,1-input]);
      assert.deepEqual(map.get('旁路'),[0,0,input]);
    }
    if(page===10)for(let t=0;t<r.ticks.length;t++){
      const prev=t?val('余额Q',t-1):null,fee=val('单项开销',t);
      const pass=val('比较使能',t)&&prev>fee;
      assert.equal(val('准入',t),+pass);
      assert.equal(val('余额Q',t),val('初始化',t)?val('窗口',t)-val('基线',t):pass?prev-fee:prev);
    }
    for(const [en,q] of [['码长写','码长Q'],['失真写','失真Q'],['代价写','代价Q'],
      ['最优更新','最优J寄存'],['工作表写','工作表Q'],['反馈写','首项Q']]){
      if(!map.has(en))continue;
      for(let t=1;t<r.ticks.length;t++){
        if(!val(en,t))assert.equal(val(q,t),val(q,t-1),key+' '+q+' T'+t);
      }
    }
    if(map.has('代价写'))for(let t=1;t<r.ticks.length;t++){
      if(val('代价写',t))assert.equal(val('代价Q',t),val('失真Q',t-1)+2*val('码长Q',t-1));
    }
    if(key==='20/13')assert.equal(map.get('写出点Q').at(-1),16*(input?8:16));
    if(key==='20/11'||key==='20/12')assert.equal(map.get('累计点Q').at(-1),64);
    if(key==='8/6')for(const t of [6,10])assert.equal(val('历史Q',t),r.ticks[t+1].events[0][1]);
    if(key==='20/15'){
      const delivered=[];
      for(let t=3;t<r.ticks.length;t++){
        assert.equal(val('标签D',t),val('标签Q',t-1));
        if(val('fire',t))delivered.push(val('标签D',t));
        else assert.equal(val('标签Q',t),val('标签D',t));
      }
      assert.deepEqual(delivered,[11,13]);
    }
  }
}
console.log({cases,ticks});
