;(function(){
  const standard = (name, date, clauses) =>
    '<a href="https://www.itu.int/dms_pubrec/itu-t/rec/h/T-REC-H.'+name+'-'+date+'%21%21TOC-HTM-E.htm">H.'+name+' · '+date.slice(0,6)+' §'+clauses+' ↗</a>';
  function reconstruct(x,p,q){
    const residual=x-p;
    const level=Math.sign(residual)*Math.round(Math.abs(residual)/q);
    const value=Math.max(0,Math.min(255,p+level*q));
    return {residual,level,value,error:(value-x)**2};
  }
  function budget(width,height,mhz,lanes,banks,stride,reads){
    const cols=Math.ceil(width/64), rows=Math.ceil(height/64), n=cols*rows;
    // A bank accepts one access per cycle. The next group starts after the busiest bank drains.
    const hits=Array(banks).fill(0);
    for(let i=0;i<lanes;i++) hits[i*stride%banks]++;
    const service=Math.max(...hits);
    const cycles=Math.ceil(4096/lanes)*service;
    const available=mhz*1e6/(60*n);
    return {cols,rows,n,hits,service,cycles,available,fps:mhz*1e6/(n*cycles),
      bandwidth:n*60*4096*(reads+1)/1e9};
  }
  function fifo(depth){
    let q=0, stalls=0, used=0, sent=0;
    return [1,1,1,1,0,0,0,0].map((ready,i)=>{
      const pop=Number(i>=3 && q>0);
      q-=pop;sent+=pop;
      const push=Number(ready && q<depth);
      stalls+=ready-push;
      q+=push;used+=push;
      return [i+1,ready,pop,push,q,stalls,used-sent];
    });
  }
  if(typeof module!=='undefined'){module.exports={budget,fifo,reconstruct};return}
  lesson('basics','预测、残差与重建',
    '为什么编码端也要重建图像？下一个块只能依赖解码端同样拿得到的样本。试着增大量化步长，看原值和重建值何时分离。',
    [['原始亮度 X',0,255,151,1],['预测 P',0,255,140,1],['量化步长 Q',1,32,8,1]],
    (x,p,q)=>{
      const r=reconstruct(x,p,q);
      return '<div class="flow">'+[['输入',x],['减预测',r.residual],['量化',r.level],['重建',r.value]].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div>'+
        '<p>残差 = X − P。幅值除以 Q 后四舍五入，恢复符号，再乘 Q、加 P、裁到 [0,255]。平方误差为 <b>'+r.error+'</b>。残差需要 9 位有符号数；若减法、量化、反量化加预测各一级，首样本 3 拍，之后每拍 1 个。</p>'+
        '<h3>三代标准如何改变硬件调度</h3>'+gridTable(['标准与依据','划分入口','环路处理与缓存'],[
          [standard('264','202108-S','7.3.5 / 8.7'),'宏块','去块需要跨边界样本'],
          [standard('265','202108-S','7.3.8.2–4 / 8.7.2–3'),'CTU 与四叉树','去块后可做 SAO，需保留分类邻居'],
          [standard('266','202601-I','6.3.2 / 8.8.3–5'),'四叉树与多类型树','可继续做 ALF，需更大的邻域']
        ])+'<p>块的尺寸和先后关系会改变参考样本何时可用。表中列出工具及可能的依赖，具体启用条件由码流决定。</p>';
    },'重建顺序参考 '+standard('265','202108-S','8.6.7')+'。本例使用单个 8 位样本、恒等变换和自定量化规则，未模拟标准定点缩放。');
  lesson('system','整机吞吐与存储预算',
    '增加计算通道后，为什么帧率可能不变？假设一个请求组内各通道同时读一次单端口存储，地址以步距递增。每个 Bank 每拍只服务一个请求，最忙的 Bank 决定整组时长。',
    [['时钟 MHz',100,1000,500,25],['并行通道',1,32,8,1],['Bank 数',1,16,8,1],['地址步距',1,16,1,1],['片外读次数 / 样本',1,8,2,1],['FIFO 深度',1,6,3,1]],
    (mhz,lanes,banks,stride,reads,depth)=>{
      const run=(w,h,l)=>budget(w,h,mhz,l,banks,stride,reads);
      const a=run(3840,2160,lanes),b=run(7680,4320,lanes);
      const row=(name,t)=>[name,t.cols+' × '+t.rows,t.available.toFixed(2),t.cycles,
        (t.available>=t.cycles?'余 ':'缺 ')+Math.abs(t.available-t.cycles).toFixed(2),t.fps.toFixed(2),t.bandwidth.toFixed(3)];
      return '<h3>每组读请求 · '+a.service+' 拍</h3><div class="banks">'+a.hits.map((v,i)=>
        '<div style="--load:'+100*v/a.service+'%">B'+i+'<b>'+v+'</b></div>').join('')+'</div>'+
        '<p>Bank = (通道号 × 步距) mod Bank 数。下一组首地址变化只会轮换 Bank 编号。每 CTU 需要 ⌈4096 / 通道数⌉ × 最忙 Bank 的请求数。</p>'+
        gridTable(['60 fps','CTU 列×行','预算 拍/块','需求 拍/块','余缺 拍/块','上限 fps','读写 GB/s'],[
          row('4K 单路',run(3840,2160,1)),row('4K 当前',a),row('8K 单路',run(7680,4320,1)),row('8K 当前',b)])+
        '<p>3840×2160 和 7680×4320 分别向上补齐到 '+a.n+'、'+b.n+' 个 64×64 块。预算 = 时钟 Hz ÷ 60 ÷ 块数。单缓冲 4 KiB，乒乓缓冲 8 KiB，按当前分组每块占用 '+a.cycles+' 拍（'+(a.cycles/mhz).toFixed(3)+' μs）。加倍缓冲仅在独立端口下允许覆叠搬运。</p>'+
        '<p>带宽按每个补齐亮度样本 1 字节、读 '+reads+' 次写 1 次计算，十进制 GB/s。上限只计片内读冲突，假设片外搬运完全隐藏，忽略色度、上下文依赖和流水填排。</p>'+
        '<h3>突发输入会在哪一拍受阻？</h3><p>独立的请求队列示例，每项 32 位，共 '+depth*4+' 字节。前四拍各有一次入队请求，第 4 拍起消费者就绪。先出后入，无空队列直通。满时拒绝该次请求，表中不重试；真实上游须保留并重试。</p>'+
        gridTable(['拍','请求','出队','入队','占用','累计拒绝','累计入−出'],fifo(depth))+
        '<p>消费者启动前已到达三项。深度 3 可以无损接收此序列，缩到 2 时第 3 拍就要反压。</p>';
    },'本页所有时序和容量均由列出的假设推导。分块术语见 '+standard('265','202108-S','7.3.8.2')+'。没有代入具体 SRAM 宏或外部总线实测。');
})();
