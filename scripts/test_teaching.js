'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
for(const name of ['teachOrder','teachRate','teachSyntax','teachPixels','teachMatrix']){
  global[name]=require('../lab/'+name+'.js');
}
const {course,lessonFor}=require('../lab/teaching.js');
const html=fs.readFileSync(require.resolve('../index.html'),'utf8');
const corpus=JSON.parse(html.split('id="corpus" type="application/json">')[1].split('</script>')[0]);
assert.ok(html.indexOf('id="reader"')<html.indexOf('id="hardware"'));
assert.equal(Object.keys(course).length,22);
const titles=new Set(),pictures=new Map();
let steps=0;
for(const [page,chapter] of Object.entries(corpus)){
  assert.ok(course[page][1].length>25);
  chapter.sections.forEach((s,i)=>{
    const id=page+'/'+i,m=lessonFor(+page,i);
    assert.ok(!titles.has(m.title),id);
    titles.add(m.title);
    for(const field of ['title','scene','why','effect','hardware'])assert.ok(m[field]?.trim(),id+' '+field);
    assert.ok(m.steps.length>=3&&m.steps.flat().join(' ').match(/[0-9]/),id);
    const frames=new Set();
    m.steps.forEach(([name,detail],k)=>{
      assert.ok(name&&detail,id);
      const drawing=m.draw(k);
      assert.ok(drawing.includes('<svg')&&!/NaN|undefined|Infinity/.test(drawing),id+' frame '+k);
      assert.ok(!/ (width|height)="-/.test(drawing),id);
      frames.add(drawing);
      steps++;
    });
    assert.equal(frames.size,m.steps.length,id);
    const key=[...frames].join('\n');
    assert.ok(!pictures.has(key),id+' repeated sequence from '+pictures.get(key));
    pictures.set(key,id);
  });
}
assert.equal(titles.size,143);
assert.equal(pictures.size,143);
console.log('Algorithm lessons',titles.size,'steps',steps);
