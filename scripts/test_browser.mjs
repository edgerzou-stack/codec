// Node 22+ and a local Chromium. Use a private pipe, no listening socket.
import {spawn} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
const {values:opts}=parseArgs({options:{sheets:{type:'boolean'},chapter:{type:"string"},case:{type:'string'},width:{type:'string',multiple:true}}});
const focus=opts.case!==undefined;
// Mount only the requested chapter. Each invocation owns a fresh browser.
const subset=opts.chapter===undefined?null:[Number(opts.chapter)];
if(subset)assert.ok(!focus && Number.isInteger(subset[0]) && subset[0]>=1 && subset[0]<=22);
const expected={routes:181,switches:362,maps:14,intervals:477,flows:1644,scenes:16,sections:143};
if(focus || opts.width!==undefined){
  assert.match(opts.case??'',/^p([1-9]|1[0-9]|2[0-2])-e(0|[1-9]\d?)$/,'use --case p6-e0 --width 375');
  assert.ok(opts.width?.length,'specify --width');
  for(const width of opts.width){
    assert.match(width,/^\d{3,4}$/,'--width required with --case');
    assert.ok(+width>=320 && +width<=1920,'width must be 320..1920');
  }
}
const url=new URL('../experiments.html',import.meta.url);
const profile=fileURLToPath(new URL('../build/lab-browser',import.meta.url));
const chrome=spawn(process.env.CHROME || 'chromium',[
  '--headless','--enable-automation','--no-default-browser-check','--disable-component-update','--disable-background-mode','--disable-gpu','--disable-background-networking','--no-first-run',
  '--user-data-dir='+profile,'--remote-debugging-pipe','about:blank'
],{stdio:['ignore','ignore','pipe','pipe','pipe']});
// Drain diagnostics through Node so close waits for the browser's streams too.
chrome.stderr.pipe(process.stderr,{end:false});
const closed=new Promise(resolve=>chrome.once('close',resolve));
let seq=0, buffer='';
const pending=new Map(), errors=[];
chrome.stdio[4].setEncoding('utf8');
chrome.stdio[4].on('data',s=>{
  buffer+=s;
  const packets=buffer.split('\0');
  buffer=packets.pop();
  for(const p of packets){
    const m=JSON.parse(p);
    if(m.method==='Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description);
    if(m.id) pending.get(m.id)?.(m);
  }
});
function call(method,params={},sessionId){
  const id=++seq;
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error(method+' timeout')),30000);
    pending.set(id,m=>{
      clearTimeout(timer);
      pending.delete(id);
      if(m.error) reject(Error(m.error.message)); else resolve(m.result);
    });
    chrome.stdio[3].write(JSON.stringify({method,params,id,sessionId})+'\0');
  });
}
try{
  const {targetInfos}=await call('Target.getTargets');
  const {targetId}=targetInfos.find(t=>t.type==='page'&&t.url==='about:blank')??await call('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const send=(m,p)=>call(m,p,sessionId);
  const inspect=async expression=>{
    const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails) throw Error(r.exceptionDetails.exception.description);
    return r.result.value;
  };
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  const width=focus?Number(opts.width[0]):1440;
  await send('Emulation.setDeviceMetricsOverride',{width,height:focus?1000:1100,deviceScaleFactor:1,mobile:width<500});
  const index=new URL('../index.html',import.meta.url);
  if(focus||subset){
    // Limit the directory before mounting. Never rewrite the release artifact.
    const ids=subset??[Number(opts.case.slice(1).split('-')[0])];
    const html=readFileSync(index,'utf8');
    const directory=/^const groups=\{.*\};$/gm;
    assert.equal(html.match(directory)?.length,1,'course directory changed');
    const {frameTree}=await send('Page.getFrameTree');
    await send('Page.setDocumentContent',{frameId:frameTree.frame.id,
      html:html.replace(directory,'const groups='+JSON.stringify({focus:ids})+';')});
    assert.deepEqual(await inspect('[...chapters.keys()]'),ids);
  }else{
    await send('Page.navigate',{url:index.href});
    await new Promise(r=>setTimeout(r,1100));
  }
  assert.deepEqual(errors,[]);
  if(opts.sheets)await checkSheets(send,inspect);
  else if(focus)for(const w of new Set(opts.width.map(Number))){
    await send('Emulation.setDeviceMetricsOverride',{width:w,height:1000,deviceScaleFactor:1,mobile:w<500});
    await checkCase(send,inspect,opts.case,w);
  }
  else {
    if(!subset)await checkReading(send,inspect);
    await checkAll(send,inspect);
  }
  assert.deepEqual(errors,[]);
  console.log('Assertions complete',opts.sheets?'chapter circuits and waves':focus?opts.case+' @ '+opts.width:subset?'chapter '+opts.chapter:'full offline, links, search, keyboard');
}finally{
  if(chrome.exitCode===null && chrome.signalCode===null) await call('Browser.close');
  assert.equal(await closed,0,'browser exit');
}
console.log('Browser closed cleanly',focus?'focused':'full');

async function checkCase(send,inspect,fid,width){
  const [id,i]=fid.slice(1).split('-e').map(Number);
  await inspect("chapters.get("+id+").$('"+fid+"')?.scrollIntoView()");
  await inspect("chapters.get("+id+").$('"+fid+"').parentElement.load();void 0");
  if(id===17)await inspect("chapters.get(17).prepare();void 0");
  const samples=await inspect(`(()=>{
    const id=${id},i=${i},fid='p'+id+'-e'+i,key=id+'/'+i;
    const {$,chapter}=chapters.get(id),base=chapter.cycles[i];
    if(page!==id||!base||!$(fid))throw Error('missing '+fid);
    let count=0;
    for(const variant of [1,0]){
      $(fid).querySelectorAll('.calcPick button')[variant].click();
      const f=$(fid),slider=f.querySelector('.demo input');
      const model=base.runs?(variant?base.alternate:base):liveExample(key,variant);
      const story=storyFor(key,variant,model);
      if(f.querySelector('.premises dd').textContent!==model.given||
         f.querySelector('.derivation').textContent!==model.solution||
         f.querySelector('.effect').textContent!==story.effect||
         f.querySelector('.mapping').textContent!==story.hardware)throw Error('stale '+fid);
      for(const t of [0,Math.min(2,+slider.max),Math.floor(+slider.max/2),+slider.max,0]){
        slider.value=t;
        slider.dispatchEvent(new Event('input'));
        const step=model.steps.findLastIndex(row=>row[0]<=t);
        const matrix=f.querySelector('.pixelGroups');
        if(model.trace){
          const mirror=document.createElement('div');
          mirror.innerHTML=model.trace.paint(t);
          if(f.querySelector('.liveDiagram').innerHTML!==mirror.innerHTML)throw Error('drawing '+fid+' T'+t);
        }
        if(fid==='p6-e0'&&t===2&&f.querySelectorAll('.pixelGroups .pixelSet').length!==8)
          throw Error('missing quantization matrices');
        if(fid==='p6-e0'&&t===+slider.max&&!f.querySelector('.costOption'))throw Error('missing costs');
        if((matrix&&(!matrix.clientWidth||matrix.scrollWidth>matrix.clientWidth+1))||
           !f.querySelector('[data-case]').clientWidth||document.documentElement.scrollWidth>innerWidth)
          throw Error('layout '+fid+' T'+t);
        if(+f.dataset.tick!==t||f.querySelector('.stripe .here').textContent!=='T'+t||
           f.querySelector('.reason b + div').textContent!==model.steps[step][2])
          throw Error('clock '+fid+' T'+t);
        count++;
      }
    }
    return count;
  })()`);
  assert.equal(samples,10);
  console.log('Focused',fid,width,'two inputs, samples',samples);
  if(fid==='p15-e2'){
    for(const [mode,t] of [['debug',200],['spec',16]]){
      await inspect("location.hash='p15-e2-t"+t+"-a-"+mode+"'");
      await inspect("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))");
      await inspect(`(()=>{
        const f=()=>chapters.get(15).$('p15-e2'),q=css=>f().querySelector(css);
        const check=(t,mode)=>{
          if(+f().dataset.tick!==t||q('.stallPanel').dataset.mode!==mode||q('.stripe .here').textContent!=='T'+t||
            document.documentElement.scrollWidth>innerWidth||q('.stripe').scrollWidth>q('.stripe').clientWidth+1)throw Error('timing '+t+' '+mode);
          const current=getComputedStyle(q('.timingSvg .here'));
          if(current.backgroundColor!=='rgba(0, 0, 0, 0)'||current.color!=='rgba(0, 0, 0, 0)')throw Error('cursor occlusion');
          const svg=q('.timingSvg svg');
          for(const label of svg.querySelectorAll('text')){
            const b=label.getBBox();
            if(b.x<0||b.x+b.width>svg.viewBox.baseVal.width||b.y<0||b.y+b.height>svg.viewBox.baseVal.height)throw Error('bounds '+label.textContent);
          }
        };
        check(${t},'${mode}');
        const hit=n=>q('.stSteps [data-time="'+n+'"]').click();
        const sig=n=>+q('.timingSvg [data-signal="'+n+'"]').dataset.value;
        hit(16);
        q('.stInputs [data-input="1"]').click();
        check(32,'${mode}');
        q('.stInputs [data-input="0"]').click();
        check(16,'${mode}');
        if(sig('accept_cnt')!==16||sig('stall_cnt')!==1||sig('input_fire')!==0)throw Error('stall');
        q('.timingSvg [data-time="17"]').click();
        if(sig('stall_cnt')!==2)throw Error('cursor');
        hit(24);
        if(sig('accept_cnt')!==17||sig('stall_cnt')!==8||sig('stall')!==0)throw Error('resume');
        hit(192);
        if(sig('input_fire')||sig('qt_wr_en'))throw Error('drain');
        hit(200);
        if(sig('qt_wr_en')!==1||sig('qt_wr_cnt')!==1)throw Error('write');
        q('[data-style="debug"]').click();
        q('.stInputs [data-input="1"]').click();
        check(360,'debug');
        hit(423);
        if(!q('.timingSvg svg').textContent.includes('T424')||sig('qt_wr_cnt')!==64||!q('.stRead').textContent.includes('T424'))throw Error('end B');
        q('.stInputs [data-input="2"]').click();
        check(231,'debug');
        if(!q('.timingSvg svg').textContent.includes('T232')||sig('qt_wr_cnt')!==32||!q('.stRead').textContent.includes('T232'))throw Error('end ref');
        q('.stInputs [data-input="0"]').click();
        q('[data-style="${mode}"]').click();
        hit(${t});
        check(${t},'${mode}');
        q('.stripe').scrollIntoView({block:'start'});
      })()`);
      if(process.env.TEACH_CAPTURE){
        const snap=await send('Page.captureScreenshot',{format:'png'});
        writeFileSync(new URL('../build/'+fid+'-'+width+'-'+mode+'.png',import.meta.url),Buffer.from(snap.data,'base64'));
      }
    }
    return;
  }
  if(fid==='p17-e0'){
    for(const [suffix,pane,t] of [['ctrl',7,142],['groups',6,23],['pipe',6,40],['wave',5,80],['hw',4,23]]){
      await inspect("location.hash='p17-e0-t"+t+"-"+suffix+"'");
      await inspect("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))");
      assert.deepEqual(await inspect("(()=>{const f=chapters.get(17).$('p17-e0');return [+f.dataset.pane,+f.querySelector('.rdCircuit').dataset.cycle,f.querySelector('.demo').open]})()"),[pane,t,true]);
    }
    await inspect(`(()=>{
      const figure=()=>chapters.get(17).$('p17-e0');
      const one=q=>figure().querySelector(q);
      const jump=t=>one('.rdStops [data-at="'+t+'"]').click();
      const pane=i=>one('.rdTabs [data-pane="'+i+'"]').click();
      pane(6);
      one('.plTools [data-at="40"]').click();
      if(!one('[data-empty="40-0"]')||!one('.pipelineSvg [data-at="40"][data-unit="1"]'))throw Error('bubble T40');
      one('.pipelineSvg [data-at="40"][data-unit="1"] text').dispatchEvent(new MouseEvent('click',{bubbles:true}));
      if(!one('.plFocus').textContent.includes('C3·P0 #8')||!one('.rdProbe').textContent.includes('C3·P0 #8'))throw Error('tracking T40');
      one('[data-projection="group"]').click();
      one('[aria-label=下拍]').click();
      if(!one('.plFocus').textContent.includes('S2')||one('.rdWave').dataset.tick!=='41'||one('.rdTx').dataset.tick!=='41')throw Error('advance T41');
      const before=one('.plFocus').textContent;
      figure().querySelectorAll('.calcPick button')[1].click();
      if(one('.rdPipeline').dataset.mode!=='group'||one('.plFocus').textContent===before)throw Error('switch input');
      one('[data-projection="stage"]').click();
      jump(80);
      if(!one('.plRead').textContent.includes('9/9')||one('[data-empty^="80-"]'))throw Error('buffer T80');
      pane(4);
      jump(23);
      for(const variant of [1,0]){
        figure().querySelectorAll('.calcPick button')[variant].click();
        if(one('.rdCircuit').dataset.cycle!=='23')throw Error('lost clock');
        for(const t of [23,80,142,175,23]){
          jump(t);
          if(+one('.rdCircuit').dataset.cycle!==t||one('.rdCircuit').scrollWidth>one('.rdCircuit').clientWidth+1)
            throw Error('RD width or clock '+t);
          const svgs=figure().querySelectorAll('.rdCells svg');
          if(svgs.length!==1)throw Error('missing circuit');
          for(const svg of svgs)for(const item of svg.querySelectorAll('text')){
            const b=item.getBBox();
            if(b.x<0||b.y<0||b.x+b.width>1120||b.y+b.height>838)throw Error('RD bounds '+item.textContent);
          }
          if(t===175&&!one('.rdCircuit').textContent.includes(variant?'C2 最小，J = 1965':'C1 最小，J = 1773'))throw Error('winner');
        }
      }
      if(!one('.rdProbe').textContent.includes('C0·P0 #8')||!one('.rdCells svg:last-of-type'))throw Error('commit tag');
      one('.rdChain [data-stage="1"]').click();
      one('[aria-label=下拍]').click();
      if(one('.rdChain [aria-pressed=true]').dataset.stage!=='2'||!one('.rdProbe').textContent.includes('C1·P0 #7')||
         !one('.rdCells rect[fill="#ffedbf"]'))throw Error('tracking');
      pane(5);
      const signal=name=>one('[data-signal="'+name+'"] .swValue').textContent;
      jump(23);
      if(signal('bank_j')!=='565'||signal('bank_we')!=='1')throw Error('bank write');
      one('.swLayer [data-at="24"]').click();
      if(figure().dataset.tick!=='24'||one('.rdCircuit').dataset.cycle!=='24'||one('.rdTx').dataset.tick!=='24')throw Error('wave cursor');
      jump(80);
      if(signal('issue_fire')!=='0'||signal('acc_we')!=='1')throw Error('old data must drain');
      jump(142);
      if(signal('bank_we')!=='0'||signal('acc_we')!=='1')throw Error('partial accumulator');
      jump(175);
      if(signal('best_id')!=='C1')throw Error('last edge');
      jump(23);
      pane(0);
      one('.rpCompare button:nth-child(2)').click();
      pane(1);
      one('.rpSteps button:nth-child(5)').click();
      if(!one('.rpFormula').textContent.includes('16')||one('.rpWork').querySelectorAll('.rpNums span').length!==24)throw Error('matrices');
      pane(3);
      let edge=-Infinity;
      for(const tick of figure().querySelectorAll('.txAxis i')){
        const box=tick.getBoundingClientRect();
        if(!box.width)continue;
        if(box.height>24||box.left<edge)throw Error('timeline tick '+tick.textContent);
        edge=box.right;
      }
      one('.txSteps button:first-child').click();
      if(!one('.txInfo').textContent.includes('C1'))throw Error('lost issue');
      one('.txSteps button:last-child').click();
      if(!one('.rdProbe').textContent.includes('S8'))throw Error('lost return');
      pane(2);
      jump(175);
      for(const [v,lo,hi] of [[0,0.11,0.12],[1,0.55,0.56]]){
        const old=one('.rdTune input').value;
        figure().querySelectorAll('.calcPick button')[v].click();
        if(one('.rdTune input').value!==old||figure().dataset.pane!=='2')throw Error('lost price');
        for(const lambda of [0,lo,hi,4,2]){
          const w=one('.rdTune input');
          w.value=lambda;w.dispatchEvent(new Event('input'));
          const winner=lambda<=lo?'C0':v?'C2':'C1';
          if(!one('.pipelineSvg [data-at="175"][data-unit="8"]').textContent.endsWith('J'+signal('group_j'))||signal('best_id')!==winner||!one('.rdRank').textContent.includes('硬件决选 '+winner)||!one('.rdCircuit').textContent.includes(winner+' 最小')||
            !one('.derivation').textContent.includes('选 '+winner)||!one('.effect').textContent.startsWith(winner)||
            !one('.explain').textContent.includes('TT_'+winner)||!one('.rpFormula').textContent.includes(' + '+lambda+' × ')||
            !one('.proof li:last-child').textContent.includes('选 '+winner))throw Error('λ '+lambda+' '+winner);
        }
      }
      figure().querySelectorAll('.calcPick button')[0].click();
      jump(23);
      for(const [i,css] of ['.rdSpace','.rdMath','.rdDecision','.rdTx','.rdCircuit','.rdWave','.rdPipeline','.rdControl'].entries()){
        pane(i);
        if(!one(css).clientWidth||one(css).scrollWidth>one(css).clientWidth+1||document.documentElement.scrollWidth>innerWidth)
          throw Error('layout '+css);
      }
      const panel=chapters.get(17).$('hardware'),ctrl=q=>panel.querySelector(q);
      for(const v of [1,0]){
        ctrl('[data-input="'+v+'"]').click();
        if(figure().dataset.scene!==(v?'horizontal':'vertical'))throw Error('control scene');
        for(const w of [0.56,2]){
          ctrl('label input').value=w;
          ctrl('label input').dispatchEvent(new Event('input'));
          for(const t of [142,150,151,152,168,175,142]){
            ctrl('.ctrlTime').value=t;
            ctrl('.ctrlTime').dispatchEvent(new Event('input'));
            if(+figure().dataset.tick!==t||+one('.rdTune input').value!==w||
               one('.ctrlSheet').innerHTML!==ctrl('.ctrlSheet').innerHTML||
               signal('p2_grant')!==String(+(t===152))||signal('done_q')!==(t<152?'001':'011')||
               signal('done_d')!==(t<151?'001':t<175?'011':'111'))throw Error('control T'+t);
            if(!v&&w===2&&t===142&&!ctrl('.ctrlExplain').textContent.includes('500 + 62 = 562'))throw Error('sum');
            for(const el of ctrl('.ctrlSheet').querySelectorAll('text')){
              const b=el.getBBox();
              if(b.x<0||b.x+b.width>1020||b.y<0||b.y+b.height>592)throw Error('control bounds '+el.textContent);
            }
          }
        }
      }
      if(!ctrl('.gateStatus').textContent.includes('缺 P1'))throw Error('missing dependency');
      if(innerWidth<500){
        ctrl('[data-pan="1"]').click();
        if(!ctrl('.ctrlSheet').scrollLeft)throw Error('pan');
        ctrl('[data-pan="0"]').click();
      }
      ctrl('[data-move="1"]').click();
      if(figure().dataset.tick!=='143')throw Error('mirror step');
      one('.rdControl [data-at="151"]').click();
      if(ctrl('.ctrlTime').value!=='151'||!ctrl('.gateStatus').textContent.includes('置 P1'))throw Error('control rewind');
      pane(6);
      jump(23);
      one('[data-projection="group"]').click();
      const trace=one('.pipelineSvg');
      const n=trace.querySelectorAll('[data-group="15"][data-unit]').length;
      if(trace.clientWidth>=769?n!==9:n<2)throw Error('group window '+n);
      for(const label of trace.querySelectorAll('g text')){
        const rect=label.parentNode.querySelector('rect').getBBox(),box=label.getBBox();
        if(box.x<rect.x||box.x+box.width>rect.x+rect.width)throw Error('cell overflow '+label.textContent);
      }
      one('.cycleControls').scrollIntoView();
    })()`);
  }
  if(process.env.TEACH_CAPTURE){
    if(fid==='p17-e0'){
      await inspect("chapters.get(17).hw.go(0);chapters.get(17).$('hardware').scrollIntoView()");
      const controlShot=await send('Page.captureScreenshot',{format:'png'});
      writeFileSync(new URL('../build/'+fid+'-'+width+'-control.png',import.meta.url),Buffer.from(controlShot.data,'base64'));
      for(const i of [6,7]){
        const projection=i===6?'stage':'group';
        const stop=i===6?'.plTools [data-at="40"]':'.rdStops [data-at="23"]';
        await inspect(`chapters.get(17).select('#p17-e0 [data-projection="${projection}"]').click()`);
        await inspect(`chapters.get(17).select('#p17-e0 ${stop}').click()`);
        await inspect("chapters.get(17).select('#p17-e0 .cycleControls').scrollIntoView()");
        const capture=await send('Page.captureScreenshot',{format:'png'});
        writeFileSync(new URL('../build/'+fid+'-'+width+'-pane'+i+'.png',import.meta.url),Buffer.from(capture.data,'base64'));
      }
      return;
    }
    if(fid!=='p17-e0')await inspect("chapters.get("+id+").$('"+fid+"').querySelector('.stepRail').scrollIntoView()");
    const shot=await send('Page.captureScreenshot',{format:'png'});
    writeFileSync(new URL('../build/'+fid+'-'+width+'.png',import.meta.url),Buffer.from(shot.data,'base64'));
  }
}

async function checkAll(send,inspect){
  const ids=subset??Array.from({length:22},(_,i)=>i+1);
  const routes=subset?await inspect('order.reduce((n,i)=>n+chapters.get(i).chapter.cycles.length,0)'):181;
  await inspect('loadLabs()');
  assert.deepEqual(await inspect(`[chapters.size,all('.lessonHost').length,
    order.reduce((n,i)=>n+chapters.get(i).all('.pathFigure').length,0),
    labIds.filter(id=>labRoot.getElementById(id).getBoundingClientRect().height>0).length]`),[ids.length,ids.length,routes,15]);
  if(ids.includes(6)&&ids.includes(17)){
    await inspect(`(()=>{
      const f=chapters.get(6).$('p6-e0').parentElement.load();
      f.querySelectorAll('.calcPick button')[1].click();
      const e=chapters.get(6).$('p6-e0');
      e.querySelector('[aria-label=下拍]').click();
      location.hash='p17-t142';
    })()`);
    await new Promise(r=>setTimeout(r,200));
    assert.ok(await inspect("chapters.get(17).select('.gateStatus').textContent.includes('缺 P1')"));
    if(process.env.LAB_CAPTURE){
      const snap=await send('Page.captureScreenshot',{format:'png'});
      writeFileSync(new URL('../build/arbiter.png',import.meta.url),Buffer.from(snap.data,'base64'));
    }
    await inspect("location.hash='p6'");
    await new Promise(r=>setTimeout(r,160));
    assert.ok(await inspect("chapters.get(6).$('p6-e0').dataset.scene==='b'&&chapters.get(6).$('p6-e0').dataset.tick==='1'"));
    assert.deepEqual(errors,[]);
  }
  for(const width of [375,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<500});
    const count=await inspect(`(async()=>{
      let count=0;
      for(const id of order){
        const c=chapters.get(id);
        if(!(c.$('reader').compareDocumentPosition(c.$('hardware'))&4))throw Error('order '+id);
        if(c.select('.tutorial,.walkControls'))throw Error('detached example '+id);
        for(const slot of c.all('.caseSlot')){
          const f=slot.load();
          if(f.querySelectorAll('.calcPick').length!==1||f.querySelectorAll('input').length!==(f.id==='p17-e0'?2:1)||
            !f.querySelector('.effect').textContent||!f.querySelector('.mapping').textContent||
            !f.querySelector('[data-case]').clientWidth)throw Error('incomplete '+f.id);
          for(const mode of ['debug','spec']){
            f.querySelector('.stripe [data-style="'+mode+'"]').click();
            const current=f.querySelector('.timingSvg .here'),svg=f.querySelector('.timingSvg svg');
            if(!current||current.dataset.time!==f.dataset.tick||getComputedStyle(current).backgroundColor!=='rgba(0, 0, 0, 0)'||
              !svg.querySelector('[data-signal]')||svg.clientWidth<215||f.querySelector('.stallPanel').dataset.mode!==mode||
              /NaN|undefined|Infinity/.test(svg.textContent))throw Error('waveform '+f.id+' '+mode+' '+svg.clientWidth);
          }
          const sets=f.querySelector('.pixelGroups');
          if(sets&&sets.scrollWidth>sets.clientWidth+1)throw Error('matrix width '+f.id);
          count++;
          const rect=slot.getBoundingClientRect();
          if(rect.bottom< -640||rect.top>innerHeight+640)slot.release();
        }
        await new Promise(r=>setTimeout(r,20));
      }
      return count;
    })()`);
    assert.equal(count,routes);
    console.log('Unified',width,count);
    if(!ids.includes(6)||!ids.includes(17))continue;
    await inspect("location.hash='p6-s1';chapters.get(6).$('lesson-1').scrollIntoView()");
    await new Promise(r=>setTimeout(r,150));
    await inspect("chapters.get(6).select('.cycleControls button').click()");
    await new Promise(r=>setTimeout(r,1350));
    assert.ok(await inspect("Number(chapters.get(6).select('.pathFigure').dataset.tick)>1"));
    await inspect("chapters.get(6).select('.cycleControls button').click()");
    assert.ok(await inspect("(()=>{const m=chapters.get(6).select('.pixelGroups');return m&&m.scrollWidth<=m.clientWidth+1})()"));
    if(process.env.TEACH_CAPTURE){
      await inspect("chapters.get(6).select('.stepRail').scrollIntoView()");
      const shot=await send('Page.captureScreenshot',{format:'png'});
      writeFileSync(new URL('../build/lesson-'+width+'.png',import.meta.url),Buffer.from(shot.data,'base64'));
    }
  }
  for(const width of [390,850,1320]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:width<500});
    for(const group of subset?[ids]:[ids.slice(0,11),ids.slice(11)]){
      const checked=await inspect(`(async()=>{
        let total=0;
        for(const id of ${JSON.stringify(group)}){
          location.hash='p'+id;
          await new Promise(resolve=>setTimeout(resolve,65));
          const {$,all,select,chapter}=chapters.get(id);
          chapters.get(id).prepare();
          const model=chapter.hardware;
          if(id===17){
            const slider=select('.ctrlTime');
            for(let t=142;t<160;t++){
              slider.value=t;slider.dispatchEvent(new Event('input'));
              if(+select('#hardware .rdControl').dataset.tick!==t||+$('p17-e0').dataset.tick!==t||
                 select('#hardware .ctrlSheet').innerHTML!==select('#p17-e0 .ctrlSheet').innerHTML||
                 document.documentElement.scrollWidth>innerWidth)throw Error('shared clock '+t);
              total++;
            }
            $('references').release();
            continue;
          }
          if(page!==id||all('.assembly').length!==model.nodes.length||all('.part').length!==model.signals.length||document.documentElement.scrollWidth>innerWidth)throw Error('hardware width '+id);
          const slider=select('.hwControls input');
          for(const [i,[data,active,why]] of model.frames.entries()){
            slider.value=i;slider.dispatchEvent(new Event('input'));
            if(!select('#hardware .reason').textContent.includes(why))throw Error('caption '+id);
            const drawn=all('.net.live').map(g=>+g.dataset.i);
            if(drawn.length!==active.length||active.some(j=>!drawn.includes(j)))throw Error('signals '+id);
            for(const [j,v] of Object.entries(data)){
              const el=select('.part[data-port="'+j+'"] .sample');
              if(!el.textContent.endsWith(String(v).replace(/^[!~=]/,''))) throw Error('value '+id);
            }
            total++;
          }
          for(const el of all('.part text')){
            const b=el.getBBox();
            const cell=model.nodes[Number(el.closest('.part').dataset.port)];
            if(b.x<0||b.x+b.width>(model.heading?cell.w:207))throw Error('label '+id+' '+el.textContent);
          }
          select('.part').dispatchEvent(new MouseEvent('click'));
          if(!select('.part.picked')||!select('.net.linked'))throw Error('probe '+id);
          if(!select('.portView svg')||!select('.portList [data-touch]'))throw Error('missing probe diagram '+id);
          select('.probe button').click();
          select('.steps button').click();
          if(+slider.value!==0)throw Error('scrub '+id);
          select('.anchors a[href="#hardware"]').click();
          if(Math.abs($('hardware').getBoundingClientRect().top)>30)throw Error('anchor '+id);
        }
        return total;
      })()`);
      console.log('Hardware',width,group[0],checked);
    }
  }
  if(ids.includes(15)){
    await inspect("location.hash='p15-t16'");
    await new Promise(r=>setTimeout(r,200));
    assert.ok(await inspect("page===15 && chapters.get(page).select('#hardware .reason b').textContent==='T16' && Math.abs(chapters.get(page).$('hardware').getBoundingClientRect().top)<30"));
    await inspect("chapters.get(page).select('.hwControls button').click()");
    await new Promise(r=>setTimeout(r,1700));
    assert.ok(await inspect("chapters.get(page).select('#hardware .reason b').textContent==='T17' && !!chapters.get(page).select('.hwControls.running')"));
    await inspect("chapters.get(page).select('.hwControls button').click()");
    assert.ok(await inspect("!chapters.get(page).select('.hwControls.running')"));
  }
  for(const width of [375,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:width<500});
    const tested=await inspect(`(async()=>{
      const report={switches:0,proofs:0,maps:0,steps:0,intervals:0,sections:0,routes:0,flows:0,scenes:0};
      for(const id of order){
        location.hash='p'+id;
        await new Promise(r=>setTimeout(r,60));
        const instance=chapters.get(id);
        instance.prepare();
        const {$,select,all,chapter,jump,visible,limit}=instance;
        if(page!==id || document.documentElement.scrollWidth>innerWidth) throw Error('page or width '+id);
        if(chapter.time){
          report.intervals+=all('.bar').length;
          $('nextEvent').click();
          if(!instance.tick) throw Error('edge '+id);
          for(const [a,b] of visible) if(a>=b||b>limit)throw Error('duration '+id);
        }else{
          report.maps++;
          report.steps+=chapter.trace.length;
          for(let t=0;t<=limit;t++){
            jump(t);
            if(select('#diagram .node.active .value').textContent!==chapter.trace[t][1])throw Error('token '+id);
          }
        }
        jump(limit);
        if(instance.timer || Number($('seek').value)!==limit)throw Error('end '+id);
        $('start').click();$('next').click();
        if(instance.tick!==1)throw Error('step '+id);
        if(!chapter.sections.length || all('.lessonText').length!==chapter.sections.length)throw Error('draft '+id);
        report.sections+=chapter.sections.length;
        report.routes+=all('.pathFigure').length;
        report.scenes+=all('.scope').length;
        if(all('article iframe,article img').length)throw Error('imported legacy material');
        for(const block of all('.lessonText')){
          const practice=block.querySelector('.practice');
          if(!practice.querySelector('.pathFigure'))throw Error('missing route '+id);
        }
        for(const [i,slot] of all('.caseSlot').entries()){
          const item=slot.load();
          if(!chapter.cycles[i].runs)item.querySelectorAll('.calcPick button')[2].click();
          const d=slot.querySelector('.demo');
          d.open=true;
          const drawing=d.querySelector('[data-case]');
          if(!drawing||drawing.dataset.case!==id+'/'+i||!drawing.children.length)throw Error('illustration '+id+'/'+i);
          const m=chapter.cycles[i],buttons=d.querySelectorAll('.marks button');
          const figure=d.closest('figure');
          if(!d.open||figure.querySelector('h3').textContent!==m.question||figure.querySelector('.derivation').textContent!==m.solution)throw Error('worked example '+id);
          if(!d.querySelector('summary').textContent.includes(m.title))throw Error('binding '+id);
          const premises=figure.querySelectorAll('.premises dd');
          if(premises[0].textContent!==m.given||premises[1].textContent!==m.rule)throw Error('input '+id+'/'+i);
          const proof=d.querySelector('.proof'),steps=proof.querySelectorAll('button');
          const checkStep=k=>{
            const [t,label,detail]=m.steps[k];
            if(+d.querySelector('input').value!==t||!d.querySelector('.reason b').textContent.includes(label)||
              d.querySelector('.reason b + div').textContent!==detail||!steps[k].closest('[aria-current]'))
              throw Error('step mismatch '+id+'/'+i+' T'+t);
            report.proofs++;
          };
          proof.open=true;
          if(steps.length!==m.steps.length)throw Error('step count '+id+'/'+i);
          steps[0].click();checkStep(0);
          for(let k=1;k<steps.length;k++){
            d.querySelector('[aria-label=下一步推导]').click();checkStep(k);
          }
          d.querySelector('[aria-label=上一步推导]').click();checkStep(steps.length-2);
          steps[0].click();
          proof.open=false;
          if(buttons.length===3){
            buttons[1].click();
            if(!d.querySelector('.explain [data-state=hold],.explain [data-state=bubble]'))throw Error('gap '+id);
          }
          buttons[buttons.length-1].click();
          if(!d.querySelector('.explain [data-state=out]'))throw Error('result '+id);
          const slider=d.querySelector('input');
          if(innerWidth===1440 && '1/5 1/6 2/3 3/0 4/1 6/3 7/10 8/4 8/5 9/0 10/2 11/9 19/1 20/2 20/20 21/7 22/4'.split(' ').includes(drawing.dataset.case)){
            slider.value=slider.max;slider.dispatchEvent(new Event("input"));
            const final=drawing.innerHTML;
            for(let t=0;t<=+slider.max;t++){
              slider.value=t;
              slider.dispatchEvent(new Event('input'));
              if(/undefined|NaN|Infinity/.test(drawing.textContent))throw Error('value '+drawing.dataset.case+' T'+t);
              const details=d.querySelector('.explain').textContent;
              for(const [a,b,, ,detail] of m.events){
                if(a<=t&&t<b&&!details.includes(detail))throw Error('event '+drawing.dataset.case+' T'+t+' '+detail);
              }
            }
            if(final!==drawing.innerHTML)throw Error('replay '+drawing.dataset.case);
          }
          slider.value=0;slider.dispatchEvent(new Event('input'));
          d.querySelector('[aria-label=下拍]').click();
          if(+slider.value!==Math.min(1,+slider.max))throw Error('step '+id);
          d.open=true;
          const fid='p'+id+'-e'+i;
          const f=$(fid);
          function checkLesson(f,model,variant){
            const story=storyFor(id+'/'+i,variant,model);
            for(const [css,value] of [['.effect',story.effect],['.mapping',story.hardware],['.motivation',story.why],
              ['.scenario',story.scene],['.premises dd',model.given],['.premises dd:last-child',model.rule],['.derivation',model.solution]]){
              if(f.querySelector(css).textContent!==value)throw Error('stale '+css+' '+fid);
            }
            const t=+f.dataset.tick,step=model.steps.findLastIndex(a=>a[0]<=t);
            if(+f.querySelector('.stepRail [aria-current=step]').dataset.jump!==model.steps[step][0]||
              f.querySelector('.reason b + div').textContent!==model.steps[step][2]||
              f.querySelector('.stripe button.here').textContent!=='T'+t||
              !f.querySelector('.timeBar b').textContent.startsWith('T'+t+' ·'))throw Error('clock '+fid);
          }
          if(m.runs){
            const slider=f.querySelector('.demo input');
            slider.value=slider.max;
            slider.dispatchEvent(new Event('input'));
            for(const [variant,scene] of [[1,m.alternate],[0,m]]){
              $(fid).querySelectorAll('.calcPick button')[variant].click();
              const changed=$(fid);
              checkLesson(changed,scene,variant);
              if(changed.querySelector('.derivation').textContent!==scene.solution ||
                 changed.querySelector('.demo input').value!==slider.max)throw Error('scene '+fid);
              const s=changed.querySelector('.rdScore');
              if(!s.textContent.includes(String(scene.runs.filter(r=>r.mode===scene.runs[0].mode).reduce((a,r)=>a+r.j,0))))throw Error('total '+fid);
              report.switches++;
            }
            const g=$(fid);
            g.querySelector('.rdJump button').click();
            if(!g.querySelector('.rdPipe .watch')||!g.querySelector('.rdFocus').textContent.includes('预测'))throw Error('probe '+fid);
            g.querySelector('.rdFocus button:last-child').click();
            if(!g.querySelector('.rdFocus').textContent.includes('等级码字'))throw Error('bits '+fid);
          }else{
            for(const variant of [1,0]){
              const before=$(fid);
              if(fid==='p15-e2'){
                // This case preserves the event offset across inputs. Start both runs at the first edge.
                const origin=before.querySelector('.demo input');
                origin.value=0;origin.dispatchEvent(new Event('input'));
              }
              before.querySelector('.cycleControls button').click();
              before.querySelectorAll('.calcPick button')[variant].click();
              const scene=$(fid),demo=scene.querySelector('.demo'),key=id+'/'+i;
              const expected=liveExample(key,variant),slider=demo.querySelector('input');
              if(before.querySelector('.running')||scene.querySelectorAll('input').length!==1||
                +slider.value!==0||+slider.max!==expected.trace.ticks.length-1||
                scene.querySelector('.premises dd').textContent!==expected.given||
                scene.querySelector('.derivation').textContent!==expected.solution)throw Error('switch '+fid);
              for(const t of [0,Math.floor(+slider.max/2),+slider.max,0]){
                slider.value=t;slider.dispatchEvent(new Event('input'));
                checkLesson(scene,expected,variant);
                const frame=expected.trace.ticks[t],area=demo.querySelector('.liveDiagram');
                const mirror=document.createElement('div');mirror.innerHTML=expected.trace.paint(t);
                if(+area.dataset.tick!==t||area.innerHTML!==mirror.innerHTML||
                  demo.querySelector('.reason b + div').textContent!==expected.steps[frame.step][2]||
                  !demo.querySelector('.stripe .here')||
                  !frame.events.every(e=>demo.querySelector('.explain').textContent.includes(e[2])))
                  throw Error('stale frame '+fid+' T'+t);
              }
              const jump=demo.querySelector('.stepRail button:last-child'),at=+jump.dataset.jump;
              jump.click();
              if(+slider.value!==at)throw Error('step jump '+fid);
              checkLesson(scene,expected,variant);
              demo.querySelector('.timeBar button').click();
              if(+slider.value!==Math.max(0,at-1))throw Error('rewind '+fid);
              checkLesson(scene,expected,variant);
              demo.querySelector('.stripe button').click();
              checkLesson(scene,expected,variant);
              report.switches++;
            }
          }
          slot.release();
        }
        for(const ctl of all('.scope .localControls input')){
          ctl.value=ctl.max;ctl.dispatchEvent(new Event('input'));
          if(ctl.closest('.scope').innerText.includes('undefined'))throw Error('scene '+id);
        }
        if(id===20){
          for(const b of all('#flowChoices button')){
            b.click();
            if(all('.signal').length!==8)throw Error('flow lane');
            report.flows+=all('.signal button').length;
            select('.signal button').click();
            if(!select('.signal output').textContent.includes('['))throw Error('flow start');
          }
          for(const b of all('#layoutChoices button')){
            b.click();
            if(!select('#addrCtrl input'))throw Error('layout controls');
            const slider=select('#addrCtrl input');
            slider.value=slider.max;slider.dispatchEvent(new Event('input'));
            if(!select('#special .scope .paint').textContent.includes('读出'))throw Error('readout');
          }
          const marks=all('#meter>button');
          marks[2].click();marks[1].click();marks[3].click();
          if(all('.signal .marker').length!==16)throw Error('markers');
          if(all('#matrixIndex button').length!==5)throw Error('matrices');
          select('#matrixIndex button:last-child').click();
          if(all('#coeffView td').length!==1024)throw Error('TU32');
        }
        if(document.documentElement.scrollWidth>innerWidth)throw Error('detail width '+id);
        $('references').release();
      }
      return report;
    })()`);
    assert.equal(tested.routes,routes);
    assert.equal(tested.switches,2*routes);
    if(subset)console.log('REPORT '+JSON.stringify({width,tested}));
    else for(const [k,v] of Object.entries(expected))assert.equal(tested[k],v,k);
  }
  if(ids.includes(13)){
    await inspect("location.hash='p13-e1-t71'");
    await new Promise(r=>setTimeout(r,180));
    assert.equal(await inspect("page===13 && chapters.get(page).$('p13-e1').querySelector('.demo input').value==='71' && chapters.get(page).$('p13-e1').querySelector('.algorithm').textContent.includes('108')"),true);
    await inspect("chapters.get(page).$('p13-e1').querySelector('[data-at=\"72\"]').click()");
    assert.equal(await inspect("chapters.get(page).$('p13-e1').querySelector('.algorithm').textContent.includes('已放行')"),true);
  }
  if(ids.includes(20)){
    await inspect("location.hash='p20-view'");
    await new Promise(r=>setTimeout(r,150));
    assert.equal(await inspect("page===20 && Math.abs(chapters.get(page).$('special').getBoundingClientRect().top)<30"),true);
  }
  if(ids.includes(11)){
    await inspect("location.hash='p11-s3'");
    await new Promise(r=>setTimeout(r,150));
    assert.equal(await inspect("page===11 && Math.abs(chapters.get(page).$('lesson-3').getBoundingClientRect().top)<35"),true);
  }
  if(process.env.LAB_CAPTURE){
    for(const id of [19,13,6,20,1,22,4,15,17,7].filter(id=>ids.includes(id))){
      await inspect('location.hash="p'+id+'"');
      await new Promise(r=>setTimeout(r,180));
      await inspect('chapters.get(page).jump(page===13?96:4)');
      if([19,4,15].includes(id))await inspect("(()=>{const s=chapters.get(page).select('.hwControls input');s.value=page===4?9:page===15?10:3;s.dispatchEvent(new Event('input'));chapters.get(page).$('hardware').scrollIntoView()})()");
      if(id===20||id===22)await inspect("chapters.get(page).$('special').scrollIntoView()");
      if(id===13)await inspect("const demo13=chapters.get(page).all('.demo')[1];demo13.open=true;demo13.querySelectorAll('.marks button')[1].click();demo13.closest('figure').scrollIntoView()");
      if(id===6)await inspect("chapters.get(page).all('.pathFigure')[3].scrollIntoView();chapters.get(page).all('.demo')[3].querySelector('.marks button:last-child').click()");
      if(id===1)await inspect("chapters.get(page).select('.lessonText').scrollIntoView();chapters.get(page).select('.demo').open=true");
      const selectedCase={19:'19-e4-t4',13:'13-e2-t208-b',17:'17-e0-t39',7:'7-e10-t7-b',20:'20-e17-t2-a',22:'22-e3-t3',4:'4-e4-t3-b',15:'15-e0-t10',1:'1-e10-t3'}[id];
      if(selectedCase)await inspect('location.hash="p'+selectedCase+'"');
      await new Promise(r=>setTimeout(r,200));
      const snap=await send('Page.captureScreenshot',{format:'png'});
      writeFileSync(new URL('../build/atlas-'+id+'.png',import.meta.url),Buffer.from(snap.data,'base64'));
    }
  }
  if(!ids.includes(13))return;
  await inspect("location.hash='p13'");
  await new Promise(r=>setTimeout(r,180));
  await inspect("chapters.get(page).prepare();chapters.get(page).$('play').click()");
  await new Promise(r=>setTimeout(r,300));
  assert.ok(await inspect("chapters.get(page).tick>0 && chapters.get(page).timer!==null"));
  await inspect("chapters.get(page).stop()");
  assert.deepEqual(errors,[]);
  await send('Page.navigate',{url:url.href});
  await new Promise(r=>setTimeout(r,500));
  assert.deepEqual(errors,[]);
  const links=await inspect('Array.from(document.querySelectorAll("a"),a=>a.href)');
  for(const link of links) if(link.startsWith('file:')) assert.ok(existsSync(fileURLToPath(link)),link);
  for(const width of [375,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<500});
    const tested=await inspect(`(async()=>{
      const tested=[];
      for(const link of document.querySelectorAll('nav a')){
        link.click();
        await new Promise(r=>setTimeout(r,50));
        const section=document.querySelector('.chapter:not([hidden])');
        if('#'+section.id!==link.hash) throw Error(link.hash);
        const verify=()=>{
          if(document.documentElement.scrollWidth>innerWidth || /NaN|undefined|Infinity/.test(section.innerText))
            throw Error(section.id+' invalid layout or result');
        };
        verify();
        for(const input of section.querySelectorAll('input[type=range]')){
          const original=input.value;
          for(const v of [input.min,input.max,original]){
            input.value=v;
            input.dispatchEvent(new Event('input'));
            verify();
          }
        }
        tested.push(section.id);
      }
      return tested;
    })()`);
    assert.equal(tested.length,15);
    console.log(width,tested.join(' '));
  }
  await inspect('document.querySelector("#query").focus()');
  await send('Input.insertText',{text:'hmvp'});
  assert.equal(await inspect('document.querySelectorAll("#links a:not([hidden])").length'),2);
  await inspect('document.querySelector("nav a").focus()');
  async function key(key,code){
    for(const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,windowsVirtualKeyCode:code});
  }
  await key('Tab',9);
  await key('Enter',13);
  await new Promise(r=>setTimeout(r,150));
  assert.equal(await inspect('location.hash'),'#intra');
  await inspect('document.querySelector("#intra input").focus()');
  const before=await inspect('document.activeElement.value');
  await key('ArrowRight',39);
  assert.notEqual(await inspect('document.activeElement.value'),before);
  assert.equal(await inspect(`(async()=>{
    document.querySelector('a[href="#scalar"]').click();
    await new Promise(r=>setTimeout(r,100));
    for(let i=0;i<7;i++) el('step').click();
    const last=el('out').textContent;
    el('reset').click();
    el('play').click();
    await new Promise(resolve=>{
      const observer=new MutationObserver(()=>{
        if(el('play').textContent==='播放'){
          observer.disconnect();
          resolve();
        }
      });
      observer.observe(el('play'),{childList:true});
    });
    return last.includes('1 → 0 → 0 → 2') && last===el('out').textContent;
  })()`),true);
  assert.deepEqual(errors,[]);
}

// Exercise the shipping document through normal scrolling, before faulting in
// individual cases for the exhaustive numerical checks. No chapter filtering.
async function checkReading(send,inspect){
  const stats=async label=>{
    const {usedSize}=await send('Runtime.getHeapUsage');
    const counts=await inspect(`(()=>{
      const roots=[...chapters.values()];
      const count=s=>roots.reduce((n,c)=>n+c.all(s).length,0);
      return {chapters:roots.length,sections:count('.lessonText'),slots:count('.caseSlot'),
        live:count('.demo'),boards:count('#hardware svg'),labs:!!labRoot.firstChild};
    })()`);
    console.log(label,counts,'JS heap MiB',Math.round(usedSize/1048576));
    assert.equal(counts.chapters,22);
    assert.equal(counts.sections,143);
    assert.equal(counts.slots,181);
    assert.ok(counts.live<=4);
    return counts;
  };
  const first=await stats('Initial');
  assert.ok(first.live>0&&!first.boards&&!first.labs);
  const navigate=async hash=>{
    await inspect("location.hash='"+hash+"'");
    await new Promise(resolve=>setTimeout(resolve,220));
  };
  await inspect(`(()=>{const box=$('find');box.value='缓冲';box.oninput();
    if(!select('nav [href="#p7"]'))throw Error('directory search');
    box.value='';box.oninput()})()`);
  const capture=async name=>{
    if(!process.env.SIGNAL_CAPTURE)return;
    const shot=await send('Page.captureScreenshot',{format:'png'});
    writeFileSync(new URL('../build/'+name+'.png',import.meta.url),Buffer.from(shot.data,'base64'));
  };
  for(const mode of ['spec','debug']){
    await navigate('p10-e1-t2-b-'+mode);
    const values=await inspect(`(()=>{
      const f=chapters.get(10).$('p10-e1'),svg=f.querySelector('.timingSvg svg');
      svg.scrollIntoView({block:'center'});
      const pins=Object.fromEntries(Array.from(svg.querySelectorAll('[data-signal]'),g=>[g.dataset.signal,g.dataset.value]));
      if('行列蝶形' in pins||'码长' in pins||'有输出' in pins)throw Error('unrelated lane');
      return [f.dataset.tick,f.querySelector('.stallPanel').dataset.mode,pins.余额Q,pins.比较使能,pins.准入,pins.旁路,pins.余额写使能,pins.判定有效];
    })()`);
    assert.deepEqual(values,['2',mode,'7','1','0','1','0','1']);
    await capture('wf8-'+mode);
    await inspect("chapters.get(10).$('p10-e1').querySelector('.stripe [data-input=\"0\"]').click()");
    assert.deepEqual(await inspect(`(()=>{
      const f=chapters.get(10).$('p10-e1');
      const get=n=>f.querySelector('[data-signal="'+n+'"]').dataset.value;
      return [f.dataset.tick,get('余额Q'),get('准入'),get('旁路')];
    })()`),['2','67','1','0']);
  }
  await navigate('p6-t5');
  assert.ok(await inspect(`(()=>{
    const pane=chapters.get(6).select('.schematic.intra');
    pane.scrollIntoView({block:'center'});
    return pane.scrollWidth<=pane.clientWidth+1&&pane.querySelector('[data-math=gate]').textContent.endsWith('EN=1');
  })()`));
  await capture('dm-t5');
  await navigate('p15-e2-t16-a-debug');
  assert.equal(await inspect("chapters.get(15).$('p15-e2').querySelector('.stallPanel').dataset.mode"),'debug');
  await navigate('p17-e0-t23-groups');
  assert.equal(await inspect("!!chapters.get(15).$('p15-e2').querySelector('.demo')"),false);
  await inspect("chapters.get(17).$('p17-e0').querySelector('[data-price=\"0.56\"]').click()");
  await navigate('p6-t3');
  await inspect("chapters.get(6).select('.part').dispatchEvent(new MouseEvent('click'))");
  await navigate('p15-e2');
  assert.deepEqual(await inspect(`(()=>{const f=chapters.get(15).$('p15-e2');
    return [f.dataset.tick,f.querySelector('.stallPanel').dataset.mode,!!chapters.get(6).select('.part')]})()`),['16','debug',false]);
  await navigate('p17-e0');
  assert.deepEqual(await inspect(`(()=>{const f=chapters.get(17).$('p17-e0');
    const state=f.snapshot();f.querySelector('[data-price="2"]').click();
    return [state.lambda,state.t,state.projection,+state.pane]})()`),[0.56,23,'group',6]);
  await inspect("chapters.get(6).$('references').scrollIntoView()");
  await new Promise(r=>setTimeout(r,250));
  assert.ok(await inspect("chapters.get(6).select('.part.picked')!==null&&chapters.get(6).hw.time===3"));
  // Finish the restore test with no port selected before the probe toggle test.
  await inspect("chapters.get(6).select('.probe button').click()");
  assert.equal(await inspect("!!chapters.get(6).select('.part.picked')"),false);
  await stats('Revisit');
  await navigate('scalar');
  assert.ok(await inspect("!!labRoot.getElementById('scalar')"));
  for(const width of [375,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:width<500});
    const peak=await inspect(`(async()=>{
      let peak=0;
      for(const id of order){
        const slot=chapters.get(id).select('.caseSlot');
        slot.scrollIntoView();
        for(let j=0;j<25&&!slot.querySelector('.demo');j++)await new Promise(r=>setTimeout(r,24));
        await new Promise(r=>setTimeout(r,60));
        if(!slot.querySelector('.timingSvg svg')||slot.getBoundingClientRect().bottom<=0||slot.getBoundingClientRect().top>=innerHeight)
          throw Error('lazy scroll '+id+' '+innerWidth);
        peak=Math.max(peak,order.reduce((n,i)=>n+chapters.get(i).all('.demo').length,0));
      }
      return peak;
    })()`);
    console.log('Scrolled all chapters',width,'peak live examples',peak);
    assert.ok(peak<=4);
  }
  await navigate('p6');
  await stats('After scroll');
}

// Run all custom floorplans on the actual one-page document. Use the hash to
// enter the waveform window so lazy attachment, origins and scrolling are tested.
async function checkSheets(send,inspect){
  const ids=await inspect('order.filter(i=>i!==6&&i!==17)');
  assert.equal(ids.length,20);
  for(const width of [390,850,1320]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:1070,deviceScaleFactor:1,mobile:width<500});
    let frames=0,probes=0;
    for(const id of ids){
      const offset=await inspect('chapters.get('+id+').chapter.hardware.origin||0');
      await inspect("location.hash='p"+id+"-t"+offset+"'");
      await new Promise(resolve=>setTimeout(resolve,165));
      const result=await inspect(`(()=>{
        const c=chapters.get(${id}),m=c.chapter.hardware,o=m.origin??0;
        const hw=c.$('hardware'),q=s=>hw.querySelector(s),all=s=>[...hw.querySelectorAll(s)];
        const fail=msg=>{throw Error(m.title+' '+innerWidth+' '+msg)};
        if(Math.abs(hw.getBoundingClientRect().top)>32)fail('anchor '+hw.getBoundingClientRect().top);
        if(document.documentElement.scrollWidth>innerWidth)fail('document overflow');
        if(all('.part').length!==m.signals.length||all('.net').length!==m.edges.length)fail('topology');
        const trace=q('.hwTrace'),slider=q('.hwControls input');
        function checkTime(t){
          if(+trace.dataset.tick!==o+t||+slider.value!==t||q('.reason b').textContent!=='T'+(o+t)||
            +q('.hwTrace .here').dataset.time!==o+t)fail('clock '+t);
          const [data,edges]=m.frames[t];
          const live=all('.net.live').map(n=>+n.dataset.i);
          if(live.length!==edges.length||!edges.every(x=>live.includes(x)))fail('edges '+t);
          const p=+trace.dataset.port;
          const hits=m.edges.flatMap(([a,b],i)=>(a===p||b===p)&&m.frames.some(([,live])=>live.includes(i))?[i]:[]);
          const rows=all('.hwTrace [data-signal]');
          if(hits.some((e,j)=>+rows[j].dataset.value!==+edges.includes(e)))fail('edge probe '+t);
          const v=data[p],expected=v==null?'—':String(v).replace(/^[!~=]/,'');
          const firstBus=hits.length+['!','~'].filter(tag=>m.frames.some(([d])=>String(d[p]).startsWith(tag))).length;
          if(rows[firstBus].dataset.value!==expected)fail('sample '+p+' T'+t);
          for(const [i,value] of Object.entries(data)){
            const text=q('.part[data-port="'+i+'"] .sample');
            if(!text.textContent.endsWith(String(value).replace(/^[!~=]/,'')))fail('value '+i+' T'+t);
            const b=text.getBBox();
            if(b.x<0||b.x+b.width>m.nodes[i].w+0.5||b.y+b.height>m.nodes[i].h+1)fail('sample boundary '+i+' '+text.textContent);
          }
        }
        for(const part of all('.part')){
          const i=Number(part.dataset.port),cell=m.nodes[i];
          const bounds=[...part.querySelectorAll('text')].map(el=>[el.getBBox(),el.textContent]);
          bounds.forEach(([b,text],j)=>{
            if(b.x<0||b.x+b.width>cell.w+.5||b.y<0||b.y+b.height>cell.h+1)fail('bounds '+i+' '+text);
            for(const [a,prev] of bounds.slice(0,j)){
              if(b.x<a.x+a.width-1&&a.x<b.x+b.width-1&&b.y<a.y+a.height-1&&a.y<b.y+b.height-1)
                fail('overlap '+i+' '+prev+'/'+text);
            }
          });
        }
        for(const [t] of m.frames.entries()){
          slider.value=t;slider.dispatchEvent(new Event('input'));checkTime(t);
        }
        for(const mode of ['debug','spec']){
          q('[data-format="'+mode+'"]').click();
          if(q('.hwTrace [aria-pressed=true]').dataset.format!==mode)fail('mode');
          const btn=q('.hwTrace [data-time]');
          btn.click();checkTime(+btn.dataset.time-o);
          if(trace.scrollWidth>trace.clientWidth+1)fail('wave width');
        }
        for(const el of all('.part')){
          const i=Number(el.dataset.port);
          el.dispatchEvent(new MouseEvent('click'));
          if(!el.classList.contains('picked')||!q('.net.linked')||+trace.dataset.port!==i)fail('probe '+i);
          checkTime(+slider.value);
          q('.probe button').click();
        }
        if(!q('.schematic').classList.contains('wide'))q('.zoom').click();
        if(q('.schematic').scrollWidth>q('.schematic').clientWidth+1)fail('fit');
        c.hw.go(Math.floor(m.frames.length/2));
        q('.schematic').scrollIntoView({block:'center'});
        return [m.frames.length,m.nodes.length];
      })()`);
      frames+=result[0];probes+=result[1];
      if(process.env.SHEET_CAPTURE&&width===1320&&[2,4,7,10,13,16,19,21].includes(id)){
        const shot=await send('Page.captureScreenshot',{format:'png'});
        writeFileSync(new URL('../build/sheet-'+id+'.png',import.meta.url),Buffer.from(shot.data,'base64'));
      }
    }
    assert.equal(probes,240);
    console.log('Circuit sweep',width,ids.length,frames,probes);
  }
  await inspect("location.hash='p13-t71'");
  await new Promise(r=>setTimeout(r,220));
  await inspect("chapters.get(13).select('.hwControls button').click()");
  await new Promise(r=>setTimeout(r,1660));
  assert.ok(await inspect("chapters.get(13).select('.hwTrace').dataset.tick==='72'"));
  await inspect("chapters.get(13).select('.hwControls button').click()");
}
