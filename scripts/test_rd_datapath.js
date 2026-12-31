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
    assert.equal(s.ctrl.grant,t===152);
    assert.equal(s.ctrl.req,t>=128&&t<=152);
    assert.equal(s.ctrl.dep,t>=152);
    if(t>=142&&t<=152){
      assert.equal(s.ctrl.before[3],t<152?1:3);
      assert.equal(s.ctrl.after[3],t<151?1:3);
      if(t<152)assert.equal(s.ctrl.count,t-135);
    }
    if(out){
      if(!out.i)d=r=0;
      assert.deepEqual([s.d,s.r],[d,r]);
      d+=out.g.src.reduce((n,p,i)=>n+(p-out.g.recon[i])**2,0);
      r+=out.g.bits.join('').length+(out.i?0:out.r.prefix.length);
      assert.deepEqual([s.D,s.R],[d,r]);
      assert.equal(s.ctrl.accJ,d+2*r);
      assert.equal(s.ctrl.oldJ+s.ctrl.groupJ,s.ctrl.accJ);
      assert.equal(s.ctrl.prior,bank[s.ctrl.writeId]);
      if(out.i===out.r.groups.length-1)bank[+out.r.mode[1]]+=d+2*r;
    }
    assert.deepEqual(s.bank.map(b=>b.j),bank);
    assert.equal(s.winner,t<175?-1:model===base?1:2);
    draw(t);
    const f=node.firstChild.innerHTML;
    assert.ok(f.includes('data-cycle="'+t+'"')&&!/undefined|NaN|Infinity/.test(f));
    assert.equal(f.match(/viewBox="0 0 1120 838"/g).length,1);
    assert.ok(f.includes('class="rdWave" data-tick="'+t+'"'));
    for(const [name,value] of Object.entries({issue_fire:+!!read,acc_we:+!!out,bank_we:+!!s.commit,
      acc_j:out?d+2*r:'—',best_id:t===175?'C'+s.winner:'—'})){
      const row=f.split('data-signal="'+name+'"')[1];
      assert.ok(row&&row.split('class="swValue">')[1].split('<')[0]===String(value),name+' T'+t);
    }
    const grid=f.split('class="rdPipeline"')[1].split('</svg>')[0];
    assert.ok(grid.includes('data-tick="'+t+'"'));
    expected.forEach((x,i)=>{
      if(!x)return assert.ok(grid.includes('data-empty="'+t+'-'+i+'"'));
      const value=i<7?x.g[['pred','err','row','coeff','q','inv','recon'][i]][0]:
        i===7?x.g.d+'/'+x.g.r:'J'+(x.g.d+2*(x.g.r+(x.i?0:x.r.prefix.length)));
      const mark='data-at="'+t+'" data-group="'+x.t0+'" data-unit="'+i+'"';
      assert.ok(grid.includes(mark)&&grid.split(mark)[1].split('</g>')[0].includes('>'+value+'</text>'),mark);
    });
    model.projection='group';
    draw(t);
    const groupGrid=node.firstChild.innerHTML.split('class="rdPipeline"')[1].split('</svg>')[0];
    assert.ok(groupGrid.includes('data-mode="group"'));
    const tags=str=>[...str.matchAll(/data-at="\d+" data-group="\d+" data-unit="\d+"/g)].map(m=>m[0]).sort();
    const current=m=>m.startsWith('data-at="'+t+'"');
    assert.deepEqual(tags(groupGrid).filter(current),tags(grid).filter(current));
    model.projection='stage';
    if(!t)var first=f;
  }
  draw(0);
  assert.equal(node.firstChild.innerHTML,first);
  console.log('176 clocks, bank',bank);
}

const {rdModel,rdDecision}=require('../lab/rdDecision.js');
for(const source of [base,base.alternate]){
  const model=rdModel(source);
  assert.deepEqual(model.steps,source.steps);
  assert.deepEqual(model.events,source.events);
  assert.equal(model.solution,source.solution);
  const grouped=model.runs.flatMap(r=>r.groups.map((g,i)=>({r,g,i,t0:r.first-8+i})));
  const hw=make(model.runs,grouped,new Map(grouped.map(x=>[x.t0,x])),new Map(grouped.map(x=>[x.r.issue+x.i,x])),model);
  const costs=model.totals.map(({d,r})=>[d,r]);
  for(const hundredths of [0,11,12,55,56,99,200,400]){
    model.reprice(hundredths/100);
    const winner=hundredths<=(source===base?11:55)?0:source===base?1:2;
    const values=costs.map(([d,r])=>(100*d+hundredths*r)/100);
    assert.equal(model.events.at(-1)[3],'TT_C'+winner);
    assert.equal(hw.state(175).winner,winner);
    assert.deepEqual(hw.state(175).bank.map(v=>v.j),values);
    assert.equal(hw.state(174).winner,-1);
    assert.ok(rdDecision(model,175,grouped.at(-1)).includes('硬件决选 C'+winner));
    for(const run of model.runs){
      const end=run.first+run.groups.length-1, first=run.groups[0];
      const returned=(first.d*100+hundredths*(first.r+run.prefix.length))/100;
      assert.ok(model.steps.find(s=>s[0]===run.first)[2].includes('D+'+model.lambda+'R='+returned+'。'));
      assert.ok(model.steps.find(s=>s[0]===end)[2].includes('='+run.j+'。'));
      assert.equal(+model.events.find(e=>e[0]===end&&e[2]===3)[3],hw.state(end).bank[+run.mode[1]].j);
    }
  }
  model.reprice(2);
  assert.deepEqual(model.steps,source.steps);
}
console.log('PASS λ boundaries, staged feedback and revert');
