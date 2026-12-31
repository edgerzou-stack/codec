// Node 22+ and a local Chromium. Use a private pipe, no listening socket.
import {spawn} from 'node:child_process';
import {existsSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const url=new URL('../experiments.html',import.meta.url);
const profile=fileURLToPath(new URL('../build/lab-browser',import.meta.url));
const chrome=spawn(process.env.CHROME || 'chromium',[
  '--headless','--disable-gpu','--disable-background-networking','--no-first-run',
  '--user-data-dir='+profile,'--remote-debugging-pipe','about:blank'
],{stdio:['ignore','ignore','inherit','pipe','pipe']});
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
    const timer=setTimeout(()=>reject(Error(method+' timeout')),5000);
    pending.set(id,m=>{
      clearTimeout(timer);
      pending.delete(id);
      if(m.error) reject(Error(m.error.message)); else resolve(m.result);
    });
    chrome.stdio[3].write(JSON.stringify({method,params,id,sessionId})+'\0');
  });
}
try{
  const {targetId}=await call('Target.createTarget',{url:'about:blank'});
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
  await send('Page.navigate',{url:new URL('../index.html',import.meta.url).href});
  await new Promise(r=>setTimeout(r,650));
  assert.deepEqual(errors,[]);
  for(const width of [375,1440]){
    await send('Emulation.setDeviceMetricsOverride',{width,height:960,deviceScaleFactor:1,mobile:width<500});
    const tested=await inspect(`(async()=>{
      const report={maps:0,steps:0,intervals:0,images:0};
      for(const id of order){
        location.hash='p'+id;
        await new Promise(r=>setTimeout(r,60));
        if(page!==id || document.documentElement.scrollWidth>innerWidth) throw Error('page or width '+id);
        if(chapter.time){
          report.intervals+=all('.bar').length;
          $('nextEvent').click();
          if(!tick) throw Error('edge '+id);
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
        if(timer || Number($('seek').value)!==limit)throw Error('end '+id);
        $('start').click();$('next').click();
        if(tick!==1)throw Error('step '+id);
        report.images+=all('article img').length;
      }
      return report;
    })()`);
    assert.equal(tested.maps,14);
    assert.equal(tested.intervals,477);
    console.log('Atlas',width,tested);
  }
  if(process.env.LAB_CAPTURE){
    for(const id of [19,13,6]){
      await inspect('location.hash="p'+id+'"');
      await new Promise(r=>setTimeout(r,180));
      await inspect('jump(page===13?96:4)');
      const snap=await send('Page.captureScreenshot',{format:'png'});
      writeFileSync(new URL('../build/atlas-'+id+'.png',import.meta.url),Buffer.from(snap.data,'base64'));
    }
  }
  await inspect("location.hash='p13'");
  await new Promise(r=>setTimeout(r,180));
  await inspect("$('play').click()");
  await new Promise(r=>setTimeout(r,300));
  assert.ok(await inspect("tick>0 && timer!==null"));
  await inspect("stop()");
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
  console.log('PASS offline, links, search, keyboard');
}finally{
  if(chrome.exitCode===null){
    const closed=new Promise(resolve=>chrome.once('close',resolve));
    await call('Browser.close');
    assert.equal(await closed,0);
  }
}
