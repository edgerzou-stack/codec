'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const calc=require('../lab/calcschedule.js'),replay=require('../lab/replayschedule.js');
const adapt=require('../lab/stallTiming.js'),{cycleView}=require('../lab/reader.js');
const original=JSON.parse(readFileSync(require.resolve('../index.html'),'utf8').split('id="corpus" type="application/json">')[1].split('</script>')[0])[15].cycles[2];
for(const variant of [0,1,2]){
  const key='15/2',trace=variant===2?null:replay(key,variant,calc(key,variant));
  const view=trace?{last:trace.ticks.length-1,at:t=>trace.ticks[t].events.map(e=>[0,0,...e])}:cycleView(original.events,4);
  const chart=adapt({trace},view);
  const b=variant===1;
  const expected=b?[32,104,128,216]:[16,56,72,120];
  const end=b?352:192,finish=b?424:232;
  assert.deepEqual(chart.gaps,expected.map(t=>[t,t+8]));
  assert.deepEqual([chart.end,chart.write,chart.finish],[end,end+8,finish]);
  let a=0,lost=0;
  for(let t=0;t<finish;t++){
    const halt=expected.some(n=>t>=n&&t<n+8),fire=!halt&&t<end;
    if(fire)a++;
    if(halt)lost++;
    assert.deepEqual(chart.samples[t],{fire,halt,we:t>=end+8,accepted:a,frozen:lost,written:Math.max(0,t-end-7)});
    for(const mode of ['spec','debug']){
      const svg=chart.paint(t,mode,mode==='spec'?820:276);
      assert.ok(!/undefined|NaN|Infinity/.test(svg)&&svg.includes('class="here"')&&svg.includes('data-signal="accept_cnt" data-value="'+a+'"'));
    }
  }
  console.log('PASS',variant,chart.jumps,finish);
}
