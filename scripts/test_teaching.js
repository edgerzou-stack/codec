'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {course,storyFor}=require('../lab/teaching.js');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const corpus=JSON.parse(html.split('id="corpus" type="application/json">')[1].split('</script>')[0]);
assert.ok(html.indexOf('id="reader"')<html.indexOf('id="hardware"'));
assert.ok(!html.includes('teachPanel(')&&!html.includes('lessonFor('));
assert.equal(Object.keys(course).length,22);
for(const name of ['teachSyntax','teachMatrix','teachPixels','teachRate','teachOrder','calcCore','calcFront','calcEntropy','calcSchedule','replayCore','replayFront','replayEntropy','replaySchedule']){
  global[name]=require('../lab/'+(name.startsWith('teach')?name:name.toLowerCase())+'.js');
}
global.esc=String;
const live=require('../lab/calculator.js');
let cases=0,steps=0,sections=0,split=0;
const same=[];
for(const [page,chapter] of Object.entries(corpus)){
  assert.ok(course[page][1].length>25);
  sections+=chapter.sections.length;
  assert.equal(chapter.cycles.length,chapter.sections.flatMap(s=>s.paths).length);
  chapter.cycles.forEach((base,i)=>{
    const key=page+'/'+i;
    const models=base.runs?[base,base.alternate]:[live(key,0),live(key,1)];
    const effects=[];
    models.forEach((m,v)=>{
      const story=storyFor(key,v,m);
      for(const text of [m.given,m.rule,m.solution,story.scene,story.why,story.effect,story.hardware]){
        assert.ok(text&&!/undefined|NaN|Infinity|\[object Object\]/.test(text),key+' '+text);
      }
      effects.push(story.effect);
      if(m.runs){
        const totals=new Map(),pixels=new Map();
        for(const r of m.runs)for(const g of r.groups){
          g.src.forEach((x,j)=>{
            const pos=16*(g.y+(j>>2))+g.x+j%4;
            if(pixels.has(pos))assert.equal(pixels.get(pos),x);
            pixels.set(pos,x);
            assert.equal(x-g.pred[j],g.err[j]);
            assert.equal((x-g.recon[j])**2,g.sq[j]);
          });
        }
        assert.equal(pixels.size,256);
        for(const r of m.runs){
          assert.equal(r.j,r.d+2*r.r);
          totals.set(r.mode,(totals.get(r.mode)||0)+r.j);
        }
        for(const value of totals.values())assert.ok(m.solution.includes(String(value)),key);
        const costs=[...totals.values()].sort((a,b)=>a-b);
        assert.ok(story.effect.includes(String(costs.length===1?costs[0]:costs[1]-costs[0])),key);
        split++;
      }else{
        assert.equal(m.story,story);
        for(const [index,[t,label,expr]] of m.steps.entries()){
          assert.equal(m.trace.ticks[t].step,index,key+' T'+t);
          assert.ok(label&&expr&&m.trace.paint(t).length>40,key);
        }
      }
      steps+=m.steps.length;
      if(key==='10/4'){
        let balance;
        for(const [t,label,eq] of m.steps){
          if(label.startsWith('申请 '))balance=eq.match(/余 (\d+) 拍/)[1];
          if(label==='串行服务')assert.ok(m.trace.paint(t).includes('预留后余额</b>　'+balance+' 拍'));
        }
      }
      if(key==='7/3')assert.ok(m.solution.includes(String(v?37000:43000)));
      if(key==='13/1')assert.ok(story.hardware.includes('T'+(v?144:72)));
    });
    if(effects[0]===effects[1])same.push(key);
    cases++;
  });
}
console.log({cases,steps,sections,split,same});
assert.deepEqual(same,[]);
assert.deepEqual([cases,sections,split],[181,143,6]);
