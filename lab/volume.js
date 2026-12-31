const chapters=new Map(),volume=$('volume');
let pause=()=>{};
function claimClock(halt){pause();pause=halt}
// Prefetch one reading window. Ignore obsolete notifications after a deep jump.
const nearby=new IntersectionObserver(entries=>{
  for(const {target} of entries){
    const rect=target.getBoundingClientRect();
    if(rect.bottom>=-640&&rect.top<=innerHeight+640)target.load();
    else target.release?.();
  }
},{rootMargin:'640px 0px'});
const sheet=new CSSStyleSheet();
sheet.replaceSync(select('style').textContent);
for(const id of order){
  const host=document.createElement('div');
  host.className='lessonHost';
  host.id='p'+id;
  host.setAttribute('aria-label',course[id][0]);
  volume.append(host);
  const root=host.attachShadow({mode:'open'});
  root.adoptedStyleSheets=[sheet];
  root.append($('lessonTemplate').content.cloneNode(true));
  chapters.set(id,mountChapter(root,id));
}
const labs=document.createElement('div');
labs.id='labs';
volume.append(labs);
const labRoot=labs.attachShadow({mode:'open'});
const labIds=['basics','intra','inter','transform','quant','scalar','scan','schedule','cabac','deblock','sao','alf','rc','system','library'];
function loadLabs(){
  if(labRoot.firstChild)return;
  labRoot.append($('labTemplate').content.cloneNode(true));
  mountLabs(labRoot);
  const labNav=document.createElement('div');
  labNav.className='grid';
  labRoot.prepend(labNav);
  for(const id of labIds){
    const lesson=labRoot.getElementById(id);
    lesson.hidden=false;
    labRoot.getElementById('lessons').append(lesson);
    const link=document.createElement('a');
    link.href='#'+id;
    link.textContent=lesson.querySelector('h1,h2').textContent;
    labNav.append(link);
  }
}
labs.load=loadLabs;
nearby.observe(labs);
directory();
function highlight(id){
  if(id===page)return;
  page=id;
  all('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#p'+page));
}
function locate(){
  const hash=location.hash.slice(1);
  if(labIds.includes(hash)){
    loadLabs();
    (hash==='basics'?labs:labRoot.getElementById(hash)).scrollIntoView();
    return;
  }
  const match=hash.match(/^p(\d+)(?:-(.*))?$/);
  if(!match||!chapters.has(+match[1]))return;
  const id=+match[1],suffix=match[2]||'',c=chapters.get(id);
  highlight(id);
  let target=c.root.host;
  const entry=suffix.match(/^e(\d+)(?:-|$)/);
  if(entry)c.$('p'+id+'-e'+entry[1])?.parentElement.load();
  if(suffix==='view')c.prepare();
  if(suffix==='view')target=c.$('special');
  if(/^s\d+$/.test(suffix))target=c.$('lesson-'+suffix.slice(1));
  if(/^t\d+$/.test(suffix)){
    target=c.$('hardware');
    c.hw.go(Number(suffix.slice(1))-(c.chapter.hardware.origin||0));
  }
  const detail=id===17&&suffix.match(/^e0-t(\d+)-(hw|wave|pipe|groups|ctrl)$/);
  if(detail){
    c.$('p17-e0').seekScene(null,+detail[1]);
    const f=c.$('p17-e0');
    f.querySelector('.demo').open=true;
    f.querySelectorAll('.rdTabs button')[{hw:4,wave:5,pipe:6,groups:6,ctrl:7}[detail[2]]].click();
    if(['groups','pipe'].includes(detail[2]))f.querySelector('[data-projection="'+(detail[2]==='groups'?'group':'stage')+'"]').click();
    f.querySelector('.cycleControls').scrollIntoView();
    return;
  }
  const timing=suffix.match(/^e(\d+)-t(\d+)-(a|b|ref|horizontal|vertical)-(spec|debug)$/);
  if(timing){
    const fid='p'+id+'-e'+timing[1];
    c.$(fid)?.seekScene(timing[3],+timing[2]);
    c.$(fid)?.showTiming(timing[4]);
    return;
  }
  const ex=suffix.match(/^e(\d+)(?:-t(\d+))?(?:-(a|b|horizontal|ref))?$/);
  if(ex){
    const fid='p'+id+'-e'+ex[1];
    if(ex[2]!=null)c.$(fid)?.seekScene(ex[3],+ex[2]);
    target=c.$(fid);
    if(target)target.querySelector('.demo').open=true;
  }
  target?.scrollIntoView();
}
let scheduled=false;
window.addEventListener('scroll',()=>{
  if(scheduled)return;
  scheduled=true;
  requestAnimationFrame(()=>{
    scheduled=false;
    const line=innerWidth<=860?180:55;
    const current=order.findLast(id=>chapters.get(id).root.host.getBoundingClientRect().top<=line);
    highlight(current||order[0]);
  });
},{passive:true});
window.addEventListener('hashchange',locate);
document.addEventListener('click',e=>{
  const a=e.composedPath().find(n=>n.tagName==='A');
  if(!e.defaultPrevented&&a?.hash&&a.hash===location.hash)locate();
});
locate();
