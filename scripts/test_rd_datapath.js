'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const make=require('../lab/rdDatapath.js');
const {cycleView}=require('../lab/reader.js');
const schedule=require('../lab/scheduleviews.js');
global.esc=String;
const html=readFileSync(require.resolve('../index.html'),'utf8');
const base=JSON.parse(html.split('id="corpus" type="application/json">')[1].split('</script>')[0])[17].cycles[0];
for(const model of [base,base.alternate]){
  const runs=model.runs;
  const groups=runs.flatMap(r=>r.groups.map((g,i)=>({r,g,i,t0:r.issue+r.groups.length+i})));
  const graph=make(runs,groups,new Map(groups.map(x=>[x.t0,x])),new Map(groups.map(x=>[x.r.issue+x.i,x])));
  const node={firstChild:{}},view=cycleView(model.events,model.nodes.length);
  const draw=schedule(node,'17/0',model,view,()=>{});
  const bank=[0,0,0,0],queue=[],expected=Array(9).fill(undefined);
  let d=0,r=0;
  for(let t=0;t<=175;t++){
    const s=graph.state(t);
    const read=groups.find(x=>x.r.issue+x.i===t);
    if(read)queue.push(read);
    expected.pop();
    expected.unshift(queue[0]?.r.first+queue[0]?.i===t+8?queue.shift():undefined);
    assert.deepEqual(s.pending,queue);
    assert.ok(queue.length<=16);
    assert.deepEqual(s.pipe,expected);
    const out=expected[8];
    if(out){
      if(!out.i)d=r=0;
      assert.deepEqual([s.d,s.r],[d,r]);
      d+=out.g.src.reduce((n,p,i)=>n+(p-out.g.recon[i])**2,0);
      r+=out.g.bits.join('').length+(out.i?0:out.r.prefix.length);
      assert.deepEqual([s.D,s.R],[d,r]);
      if(out.i===out.r.groups.length-1)bank[+out.r.mode[1]]+=d+2*r;
    }
    assert.deepEqual(s.bank.map(b=>b.j),bank);
    assert.equal(s.winner,t<175?-1:model===base?1:2);
    draw(t);
    const f=node.firstChild.innerHTML;
    assert.ok(f.includes('data-cycle="'+t+'"')&&!/undefined|NaN|Infinity/.test(f));
    assert.equal(f.match(/<section>/g).length,4);
    if(!t)var first=f;
  }
  draw(0);
  assert.equal(node.firstChild.innerHTML,first);
  console.log('176 clocks, bank',bank);
}
