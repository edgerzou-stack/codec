'use strict';
// All inputs, including archived examples, get the same selectable views.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {cycleView}=require('../lab/reader.js');
const events=require('../lab/eventTiming.js'),stall=require('../lab/stallTiming.js');
const live=require('../lab/calculator.js');
global.esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
for(const id of ['Core','Front','Entropy','Schedule']){
  for(const prefix of ['calc','replay'])global[prefix+id]=require('../lab/'+prefix+id.toLowerCase()+'.js');
}
for(const name of ['teachSyntax','teachMatrix','teachPixels','teachRate','teachOrder'])global[name]=require('../lab/'+name+'.js');
const book=JSON.parse(readFileSync(require.resolve('../index.html'),'utf8').split('id="corpus" type="application/json">')[1].split('</script>')[0]);
const inventory=['# 算例信号核对表','','按源文件和例号定位。A、B 对应两组输入，分段 RD 使用竖直和水平边界。各输入列依次为拍数、信号行数和发生数值变化的行数。控制列列出两组输入的控制信号，时钟另绘。常量、连续使能和写禁止时的保持均可合法存在。原题按已记录事件核对，不补造引脚。','','| 算例 | 计算 | A | B | 原题 | 控制与事件 |','|---|---|---|---|---|---|'];
let routes=0,variants=0,total=0,marks=0;
for(const [n,ch] of Object.entries(book))ch.cycles.forEach((base,i)=>{
  routes++;
  const key=n+'/'+i;
  const sets=base.runs?[base,base.alternate]:[live(key,0),live(key,1),base];
  const summaries=[],controls=new Set(),waveforms=[];
  for(const m of sets){
    variants++;
    const view=cycleView(m.events,m.nodes.length);
    const chart=key==='15/2'?stall(m,view):events(key,m,view);
    assert.equal(chart.finish,view.last+1);
    const pins=Object.fromEntries(chart.rows.map(r=>[r.name,r.values]));
    assert.equal(Object.keys(pins).length,chart.rows.length,key+' repeated signal');
    const changed=chart.rows.filter(r=>new Set(r.values).size>1);
    summaries.push([chart.finish,chart.rows.length,changed.length].join(' / '));
    if(m.trace||m.runs){
      assert.ok(chart.rows.some(r=>r.type==='bit'),key+' missing control');
      assert.ok(changed.length,key+' no activity');
      waveforms.push(pins);
      for(const r of chart.rows)if(r.type==='bit')controls.add(r.name);
    }
    for(const row of chart.rows){
      assert.ok(row.values.some(v=>v!=null),key+' empty '+row.name);
      assert.ok(!['有输出','结果锁存'].includes(row.name),key+' implicit output');
      assert.equal(row.values.length,chart.finish);
      if(row.type==='bit')assert.ok(row.values.every(x=>x===0||x===1));
    }
    for(let t=0;t<=view.last;t++){
      const active=view.at(t);
      total++;
      if(m.trace?.ports)for(const [k,a] of m.trace.ports.entries()){
        const p=m.trace.ports.length===1?'':k?'乙':'甲';
        const {head,free,probe,group}=a[t];
        assert.equal(pins[p+'停发'][t],+(head!=null&&probe<free),key+' reserve '+t);
        assert.equal(pins[p+'读使能'][t],+(head!=null&&probe>=free),key+' read '+t);
        assert.equal(pins[p+'写使能'][t],+(group!=null),key+' write '+t);
      }
      if(m.runs){
        assert.ok(pins['缓存组数Q'][t]>=0,key);
        assert.equal(pins['组写回'][t],pins['S0入级'][t-8]??0);
        const segment=m.runs.find(r=>t===r.first+r.groups.length-1);
        if(segment)assert.equal(Number(pins['段累计JQ'][t]),segment.j,key+' J '+t);
      }
      if(m.trace&&key==='21/0'){
        assert.equal(pins['水位Q'][t],Number(pins['拍初水位'][t])+Number(pins['写入项数'][t])-pins['读许可'][t]);
        assert.equal(pins['峰值Q'][t],Math.max(2,...pins['水位Q'].slice(0,t+1)));
      }
      if(m.trace&&key==='15/0')assert.equal(Number(pins['直流Q'][t]),0+8*Number(pins["残差0Q"][t])*Math.min(t,8));
      if(m.trace&&key==='10/1'){
        assert.ok(!chart.rows.some(r=>/蝶形|逆变换|码长|残差/.test(r.name)));
        assert.equal(pins['比较使能'][t],+(t===2));
        assert.equal(pins['旁路'][t],+(t===2&&Number(pins['窗口'][0])===68));
      }
      for(const [name,type] of [['空拍事件','bubble'],['等待事件','hold']]){
        const row=chart.rows.find(r=>r.name===name);
        if(row)assert.equal(row.values[t],+active.some(e=>e?.[5]===type),key+' '+name+' T'+t);
      }
    }
    for(const t of new Set([0,Math.floor(view.last/2),view.last,view.outputs[0],view.waits[0]])){
      if(t==null)continue;
      for(const mode of ['spec','debug']){
        const html=chart.paint(t,mode,mode==='spec'?822:275);
        assert.ok(html.includes('data-time="'+t+'" aria-label="跳到 T'+t+'" class="here"'),key+' T'+t);
        assert.equal((html.match(/data-signal="/g)||[]).length,chart.rows.length);
        assert.doesNotMatch(html,/undefined|NaN|Infinity/);
        const values=[...html.matchAll(/data-signal="[^"]+" data-value="([^"]*)"/g)].map(x=>x[1]);
        for(const [j,r] of chart.rows.entries()){
          const sample=String(r.values[t]??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
          assert.equal(values[j],sample,key+' '+mode+' '+r.name+' T'+t);
        }
        marks++;
      }
    }
  }
  assert.notDeepEqual(waveforms[0],waveforms[1],key+' identical inputs');
  inventory.push('| [p'+n+'-e'+i+'](index.html#p'+n+'-e'+i+') | '+sets[0].title.replaceAll('|','／')+' | '+summaries[0]+' | '+summaries[1]+' | '+(summaries[2]??'同 A')+' | '+[...controls].join('、')+' |');
});
assert.equal(routes,181);
assert.equal(variants,540);
if(process.argv.includes('--inventory'))console.log(inventory.join('\n'));
else console.log({routes,variants,total,marks});
