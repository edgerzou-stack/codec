// Pure kernels keep the teaching datapaths independent from the controls.
(() => {
  const array = (length, f) => Array.from({length}, (_, i) => f(i));
  const matrix = f => array(4, y => array(4, x => f(x, y)));
  const sum = a => a.reduce((x,y) => x+y, 0);
  const ff = 'https://github.com/FFmpeg/FFmpeg/blob/n7.1/libavcodec/hevc/';
  const hm = 'https://github.com/listenlink/HM/blob/382e0a040c7f0189670c4aad9716d45db977b319/source/Lib/TLibCommon/';
  const cite = (url, label) => '<a href="'+url+'">'+label+' ↗</a>';

  function angular(mode, count) {
    const angle = [0,2,5,9,13,17,21,26,32][mode-26];
    const refs = array(8, i => count ? 16+24*Math.min(i,count-1) : 128);
    const pixels = matrix((x,y) => {
      const delta = angle*(y+1), i = x+Math.floor(delta/32), f = delta%32;
      if (!f) return refs[i];
      return Math.floor(((32-f)*refs[i]+f*refs[i+1]+16)/32);
    });
    return {angle, refs, pixels};
  }

  const taps = [-1,4,-11,40,40,-11,4,-1];
  function half(samples) {
    const dot = sum(taps.map((k,i) => k*samples[i]));
    return Math.max(0, Math.min(255, Math.floor((dot+32)/64)));
  }
  function search(n,r) {
    const sample = (x,y) => (37*x+19*y+x*y+4096)%256;
    let best = {sad:Infinity};
    for(let dy=-r;dy<=r;dy++) for(let dx=-r;dx<=r;dx++) {
      let sad = 0;
      for(let y=0;y<n;y++) for(let x=0;x<n;x++)
        sad += Math.abs(sample(x+2,y-1)-sample(x+dx,y+dy));
      if(sad<best.sad) best = {dx,dy,sad};
    }
    const samples = array(8, k => sample(best.dx+k-3,best.dy));
    const candidates = (2*r+1)**2;
    return {...best,samples,filtered:half(samples),candidates,
      reads:n*n*candidates, window:(n+2*r)**2, mc:n*(n+7)};
  }

  const T = [[64,64,64,64],[83,36,-36,-83],[64,-64,-64,64],[36,-83,83,-36]];
  function pass(input,shift) {
    return matrix((x,y) => {
      const dot = sum(T[y].map((c,i)=>c*input[x][i]));
      return Math.floor((dot+2**(shift-1))/2**shift);
    });
  }
  function transform(bg,corner) {
    const residual = matrix((x,y)=>x+y===0 ? corner : bg);
    const tmp = pass(residual,1);
    return {residual,tmp,coeff:pass(tmp,8)};
  }
  function quant(c,qp,intraSlice) {
    const scale = [26214,23302,20560,18396,16384,14564][qp%6];
    const shift = 19+Math.floor(qp/6);
    const bias = (intraSlice ? 171 : 85)*2**(shift-9);
    const product = Math.abs(c)*scale;
    const level = Math.sign(c)*Math.floor((product+bias)/2**shift) || 0;
    return {scale,shift,bias,product,level};
  }

  const orders = [
    [64,64,128,128,64,64,128,128,128,128,256],
    [64,128,128,128,64,64,128,128,128,64,256]
  ];
  function schedule(order,lanes) {
    let inputEnd = 0, outputEnd = 0, stalls = 0;
    const trace = orders[order].map(area => {
      const d = Math.ceil(area/lanes), latency = 3*d+13;
      const start = Math.max(inputEnd,outputEnd-latency);
      const wait = start-inputEnd;
      stalls += wait;
      inputEnd = start+d;
      const out = start+latency;
      outputEnd = out+d;
      return {area,d,start,out,wait};
    });
    return {trace,stalls,total:outputEnd,active:inputEnd-stalls,drain:outputEnd-inputEnd};
  }

  if (typeof module !== 'undefined') {
    module.exports = {angular,half,search,transform,quant,schedule};
    return;
  }
  const tile = values => gridTable([0,1,2,3].map(i=>'x'+i),values);
  lesson('intra','帧内预测 · 把方向投到上边界',
    '右上角没有重建样本时，沿方向取值会读到什么？选取 HEVC 的 4×4、8 位、模式 26～34，观察角度核本身。T 从左到右每次增加 24，起点 16。右端缺失就复制最后一项，数量为零表示所有邻居缺失。只演示连续前缀，不含参考滤波、垂直模式首列修正、MPM 或跨分量预测。',
    [['模式',26,34,30,1],['可用上边样本数',0,8,5,1],['观察行 y',0,3,1,1]],
    (mode,n,y)=>{
      const {angle,refs,pixels} = angular(mode,n);
      const delta = (y+1)*angle, i = Math.floor(delta/32), f = delta%32;
      return '<p>每行偏移 '+angle+'/32 个像素。补齐后 T = ['+refs.join(', ')+']。</p>'+
        '<p>第 '+y+' 行左端投影 (y+1) × '+angle+' / 32 = '+i+' + '+f+'/32。'+
        (f ? '⌊('+ (32-f)+' × '+refs[i]+' + '+f+' × '+refs[i+1]+' + 16) / 32⌋' : '直接取 T['+i+']')+
        ' = <b>'+pixels[y][0]+'</b>。同一行向右移动时仅增加整数下标。</p>'+tile(pixels)+
        '<p>8 B 参考寄存器 → 相邻两点选择 → 加权舍入。每拍广播一组权重，四路并行需最多五个不同样本，4 拍发完，单路需 16 拍。未计装载和排空。</p>';
    },cite(ff+'pred_template.c#L433-L475','FFmpeg n7.1 · 方向表与插值')+' · '+
      cite(ff+'pred_template.c#L169-L179','末端扩展')+' · '+cite('modules/intra_pred/index.html','旧版帧内架构'));

  lesson('inter','帧间预测 · 搜索与插值分开算',
    '整数搜索让同一参考像素被读几次？用 8 位合成纹理 F(x,y) = (37x + 19y + xy) mod 256。当前块取 F(x+2,y−1)。在 [−r,r]² 内逐行枚举，最小化逐像素绝对差之和 SAD，同分保留先到者。再演示胜者向右半像素的水平滤波，未重新决选。',
    [['边长 N',4,16,8,4],['搜索半径 r',0,8,2,1],['每拍处理样本数',1,8,4,1]],
    (n,r,w)=>{
      const a = search(n,r);
      return '<p>'+a.candidates+' 个候选中，位移 <b>('+a.dx+', '+a.dy+')</b> 的 SAD 最小，为 '+a.sad+'。尝试把 r 调到 1，观察真值移出窗口后的误差。</p>'+
        gridTable(['阶段','逐次读 / B','去重读 / B'],[
          ['整数搜索',a.reads,a.window],['水平半像素',8*n*n,a.mc]])+
        '<p>搜索逐次读 N²(2r+1)²，缓存整个 (N+2r)² 窗口后每个位置只装一次。插值独立读取 N 行，每行左右多 3、4 点，共 N(N+7) B。两阶段分开计，不含当前块与写回。</p>'+
        '<p>左上点的八个输入为 ['+a.samples.join(', ')+']。与 ['+taps.join(', ')+'] 点乘，加 32 后右移 6 位，裁剪至 0～255 得 <b>'+a.filtered+'</b>。</p>'+
        '<p>按候选独占通道，搜索发射需 '+a.candidates*Math.ceil(n*n/w)+' 拍。插值行内并行需 '+n*Math.ceil(n/w)+' 拍，需 '+8*w+' 个抽头运算通道及每拍最多 '+(w+7)+' 个相邻样本。假设缓存读带宽充足，结果另有 '+w+' B/拍写口，最后一次读取后才能复用缓存。</p>'+
        '<p>此处没有历史运动矢量。扩展到 HMVP 时，建议各分支读取同一快照，仅按编码顺序提交胜者，并限定重置范围。旧页的滞后一拍方案须另验下一块的可见性。</p>';
    },cite(ff+'dsp.c#L105-L110','FFmpeg n7.1 · 半像素滤波系数')+' · '+
      cite('modules/inter_pred/html/inter_prediction_architecture.html','旧版搜索架构')+' · '+
      cite('modules/rdo/html/VVC_CTU_HMVP_List.html','旧版 HMVP'));

  lesson('transform','整数变换 · 为什么需要转置缓存',
    '观察平坦残差和孤立突变的能量分布。采用 HM 普通精度的 4×4 整数 DCT，8 位输入、动态范围参数 15。每遍将一行与变换矩阵的四行分别点乘，结果按列写入。第一遍加 1 后算术右移 1 位，第二遍加 128 后算术右移 8 位。这里只讨论 DCT 路径。',
    [['背景残差',-255,255,8,1],['左上角残差',-255,255,8,1]],
    (bg,corner)=>{
      const {tmp,coeff} = transform(bg,corner);
      return '<p>变换矩阵 T</p>'+tile(T)+'<p>第一遍转置缓存 · 左上项 = ⌊(64 × ('+corner+' + 3 × '+bg+') + 1) / 2⌋</p>'+tile(tmp)+
        '<p>第二遍输出 · 非零 '+coeff.flat().filter(Boolean).length+'/16，常量输入只可能留下直流分量。</p>'+tile(coeff)+
        '<p>行点积绝对值上界 256 × 255 = 65,280，需有符号 17 位。转置后至多 32,640，16 × 16 bit = 32 B。第二遍累加含偏置不超过 8,355,968，需 24 位。四路点积核每拍处理一行，复用两遍共发射 8 拍，未计级间等待。转置存储需支持按列写四项、按行读四项。</p>';
    },cite(hm+'TComRom.cpp#L489-L493','HM · 普通精度矩阵')+' · '+
      cite(hm+'TComTrQuant.cpp#L864-L904','HM · 两遍移位')+' · '+cite('modules/rdo/html/vvc_rdo_transform_dashboard_interactive.html','旧版变换核心'));

  lesson('quant','整数标量量化 · 什么时候归零',
    '沿用上节 4×4 的精度条件，取单个亮度变换系数 c。关闭缩放列表、RDOQ 和符号隐藏。HM 乘数 S 按 QP 除以 6 的余数依次取 26214、23302、20560、18396、16384、14564。右移位数 b = 19 + ⌊QP/6⌋，偏置为切片常数 × 2^(b−9)。',
    [['系数 c',-32640,32640,1024,1],['QP',0,51,22,1]],
    (c,qp)=>{
      const rows = [1,0].map(i=>{
        const q = quant(c,qp,i);
        return [i?'I':'非 I',q.bias,Math.ceil((2**q.shift-q.bias)/q.scale),q.level];
      });
      const q = quant(c,qp,1);
      return '<p>|c| × '+q.scale+' = '+q.product+'，加偏置后右移 '+q.shift+' 位，再恢复符号。门限为首次非零所需的最小 |c|。</p>'+
        gridTable(['切片','偏置','门限','等级'],rows)+
        '<p>对比两行可见 I 切片偏置更大，较小的系数也可能留下。固定 QP 时可共享乘数和移位控制，每路一个乘加及移位单元，单路需 16 个发射拍，四路需 4 拍。此处未计熵编反馈。</p>';
    },cite(hm+'TComRom.cpp#L354-L357','HM · 量化乘数')+' · '+cite(hm+'TComTrQuant.cpp#L1205-L1236','HM · xQuant'));

  lesson('schedule','RDO 调度 · 同样工作量为何相差 24 拍',
    '固定 11 个亮度候选块，共 1280 个样本，只改变顺序。输入和输出各独占一条总线。块占用 d = ⌈面积 / 每拍样本数⌉ 拍，首输出延迟 L = 3d + 13。输入起点取上一输入结束与上一输出结束减 L 的较大值。所有区间左闭右开。',
    [['每拍样本数',4,16,8,4],['展开次序 · 0 为 A，1 为 B',0,1,0,1]],
    (lanes,order)=>{
      const runs = [schedule(0,lanes),schedule(1,lanes)];
      return gridTable(['次序','输入','停顿','排空','总拍'],runs.map((s,i)=>[i?'B':'A',s.active,s.stalls,s.drain,s.total]))+
        '<p>次序 '+(order?'B':'A')+' 的输入和输出起点如下。前一大块仍占输出时，小块要推迟输入。多一次 128 → 64 切换就多等 '+(runs[1].total-runs[0].total)+' 拍。</p>'+
        gridTable(['面积','输入','输出','等候'],runs[order].trace.map(s=>[s.area,s.start,s.out,s.wait]))+
        '<p>假定每样本 16 bit，读写总线各需 '+lanes*2+' B/拍。仅每拍 8 样本时直接复现旧页，其他宽度沿用延迟式做推演。未加入亮色共享、子块依赖、FIFO 容量或外部反压。不能凭相同总拍数认定其他交织方案等价。</p>';
    },cite('modules/rdo/html/pipeline_comparison_static.html','原始 calculateSchedule')+' · '+
      cite('modules/rdo/html/pipeline_comparison_animation.html','同输入动画'));
})();
