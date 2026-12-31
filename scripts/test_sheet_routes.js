'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {chapterSheet,sheetSignals}=require('../lab/sheets.js');
const book=JSON.parse(readFileSync(require.resolve('../index.html'),'utf8')
  .split('id="corpus" type="application/json">')[1].split('</script>')[0]);
const layouts=new Set();
let routes=0,frames=0,taps=0;
for(const [chapter,{hardware:m}] of Object.entries(book)){
  if([6,17].includes(+chapter))continue;
  const {nodes,signals,wires,edges,size}=m;
  assert.ok(m.heading&&m.rule);
  assert.equal(nodes.length,signals.length);
  layouts.add(JSON.stringify(nodes.map(({x,y})=>[x,y]).sort()));
  const onEdge=([x,y],{x:l,y:t,w,h})=>((x===l||x===l+w)&&y>t&&y<t+h)||((y===t||y===t+h)&&x>l&&x<l+w);
  const occupied=[],ports=new Set();
  const wire=(points,i)=>{
    const [a,b]=edges[i],label=chapter+' '+i+' '+edges[i][2];
    assert.ok(onEdge(points[0],nodes[a])&&onEdge(points.at(-1),nodes[b]),'endpoints '+label);
    for(const p of [points[0],points.at(-1)]){
      assert.ok(!ports.has(String(p)),'pin collision '+label);
      ports.add(String(p));
    }
    points.slice(1).forEach(([u,v],j)=>{
      const [x,y]=points[j];
      assert.ok((x===u)!==(y===v),label);
      for(const [a,b] of [[u,v],[x,y]])assert.ok(a>0&&a<size[0]&&b>74&&b<size[1],label);
      const vert=x===u,at=vert?x:y,lo=Math.min(...(vert?[y,v]:[x,u])),hi=Math.max(...(vert?[y,v]:[x,u]));
      for(const n of nodes){
        const [across,along,d,e]=vert?[n.x,n.y,n.w,n.h]:[n.y,n.x,n.h,n.w];
        assert.ok(!(at>across&&at<across+d&&lo<along+e&&hi>along),'wire crosses '+n.name+' '+label);
      }
      assert.ok(!occupied.some(([z,k,s,t])=>vert===z&&at===k&&lo<t&&hi>s),'overlap '+label);
      occupied.push([vert,at,lo,hi]);
    });
    routes++;
    return '';
  };
  const markup=chapterSheet(m,wire,require('../lab/circuitSvg.js')());
  assert.doesNotMatch(markup,/NaN|undefined|Infinity/);
  assert.equal((markup.match(/data-port=/g)||[]).length,signals.length);
  frames+=m.frames.length;
  nodes.forEach(({op,name},i)=>{
    assert.ok(/^(MEM|BANK|ALU|CTRL|REG|ACC|MUX|CMP|FIFO|LUT)\|/.test(op),name);
    const probe=sheetSignals(m,i);
    assert.equal(probe.hits.length+probe.quiet.length,edges.filter(([a,b])=>a===i||b===i).length);
    for(const row of probe.rows.filter(r=>r.type==='bit'))assert.ok(row.values.includes(1));
    for(const [t,[values,active]] of m.frames.entries()){
      probe.hits.forEach((id,r)=>assert.equal(probe.rows[r].values[t],+active.includes(id)));
      const value=values[i]==null?null:String(values[i]).replace(/^[!~=]/,'');
      assert.equal(probe.rows.find(r=>r.type==='bus').values[t],value);
      taps++;
    }
  });
}
assert.equal(layouts.size,20);
console.log({layouts:layouts.size,routes,frames,taps});
