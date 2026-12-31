;(()=>{
  const pages=[
    ['basics','重建与标准'],['intra','帧内预测'],['inter','帧间搜索'],
    ['transform','变换'],['quant','量化'],['scalar','RDOQ 单系数'],
    ['scan','块扫描与反馈'],['schedule','流水调度'],['cabac','CABAC'],
    ['deblock','去块滤波'],['sao','SAO'],['alf','ALF'],['rc','码率控制'],
    ['system','整机预算'],['library','旧版文档库']
  ];
  const nav=document.querySelector('nav');
  nav.innerHTML=pages.map(([id,name],i)=>'<a href="#'+id+'"><span>'+
    String(i+1).padStart(2,'0')+'</span>'+name+'</a>').join('');
  function route(){
    stopPlay();
    const index=Math.max(0,pages.findIndex(([id])=>id===location.hash.slice(1)));
    pages.forEach(([id],i)=>{
      el(id).hidden=index!==i;
      nav.children[i].setAttribute('aria-current',index===i?'page':'false');
    });
    const [id,name]=pages[index];
    document.title=name+' · Codec Lab';
    el('position').textContent='CODEC　 /　 '+(index+1)+' OF '+pages.length+'　 /　 '+name;
    el('pager').innerHTML=[index-1,index+1].map(i=>pages[i]?
      '<a href="#'+pages[i][0]+'">'+(i<index?'← ':'')+pages[i][1]+(i>index?' →':'')+'</a>':'<span></span>').join('');
    const heading=el(id).querySelector('h1,h2');
    heading.tabIndex=-1;
    if(location.hash) heading.focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',route);
  route();
})();
