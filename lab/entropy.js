;(() => {
  const base = 'https://github.com/videolan/x265/blob/419182243fb2e2dfbe91dfc45a51778cf704f849/source/';
  const scanNames = ['对角', '水平', '垂直'];
  function addresses(mode) {
    const out = [];
    for (let i = 0; i < 16; ++i) {
      const x = i % 4, y = i >> 2;
      out.push(mode === 2 ? 4*x+y : i);
    }
    if (!mode) {
      const diagonal = i => i%4 + (i>>2);
      out.sort((a,b) => diagonal(a)-diagonal(b) || b-a);
    }
    return out;
  }

  const block = [18,-7,4,0, 9,5,-3,0, -6,4,3,2, 0,0,1,0];
  function scan(mode, lambda, feedback, pe) {
    let nz = 0, cycles = 0;
    return addresses(mode).reverse().map((addr, i) => {
      const p = feedback ? (1+nz)/(2+i) : 0.5;
      const {rows,best} = evaluate(block[addr],16,lambda,p);
      const start = cycles+1;
      cycles += Math.ceil(rows.length/pe);
      if (best.level) nz++;
      return {addr,p,start,cycles,best,nz,count:rows.length};
    });
  }

  // Six ordinary bins from state zero can consult only states 0 through 5.
  const widths = [
    [128,176,208,240], [128,167,197,227], [128,158,187,216],
    [123,150,178,205], [116,142,169,195], [111,135,160,185]
  ];
  function cabac(word, initialMps) {
    let low = 0, range = 510, state = 0, mps = initialMps;
    const trace = [];
    for (let i=5; i>=0; i--) {
      const bin = word >> i & 1;
      const lps = widths[state][Math.floor(range/64)-4];
      const rare = bin !== mps;
      range -= lps;
      if (rare) {
        low += range;
        range = lps;
        if (!state) mps ^= 1;
        state = [0,0,1,2,2,4][state];
      } else state++;
      let shift = 0;
      while (range < 256) {
        range *= 2;
        low *= 2;
        shift++;
      }
      trace.push({bin,rare,lps,shift,low,range,state,mps});
    }
    return trace;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {addresses,scan,cabac};
    return;
  }

  lesson('scan','块扫描与上下文反馈',
    '两个相同的系数为什么会选出不同等级？沿选定的扫描表倒序读取，先前的非零判决会改变下一笔码率。固定 QP = 16，沿用标量实验的候选与代价。<p>地址按行从 0 编到 15。输入系数如下，可切换扫描方式观察访问顺序。</p>'+
    gridTable(['列 0','列 1','列 2','列 3'],[0,4,8,12].map(i=>block.slice(i,i+4)))+
    '<p>扫描方式 0 对角、1 水平、2 垂直。开启反馈时，已处理 i 项、其中 k 项非零，则下一项非零概率 p = (k+1)/(i+2)。关闭时 p 恒为 ½。</p>',
    [['扫描方式',0,2,0,1],['码率权重 λ',0,32,4,0.5],['反馈开关',0,1,1,1],['候选计算单元数',1,3,2,1]],
    (mode,l,feedback,pe) => {
      const rows = scan(mode,l,feedback,pe);
      const total = key => rows.reduce((s,r)=>s+r.best[key],0).toFixed(2);
      const cost = n => rows.reduce((s,r)=>s+Math.ceil(r.count/n),0);
      const fmt = n => n.toFixed(2);
      return '<h3>'+scanNames[mode]+'逆序 · '+rows[15].nz+' 项非零</h3>'+
        '<p>总失真 '+total('d')+'，估计 '+total('r')+' bit，总 J = '+total('j')+'。表内数值四舍五入，判决使用完整精度。</p>'+
        gridTable(['拍','地址','p','等级','D','R','J'],rows.map(r=>[
          r.start===r.cycles?r.start:r.start+'–'+r.cycles,r.addr,fmt(r.p),r.best.level,fmt(r.best.d),fmt(r.best.r),fmt(r.best.j)
        ]))+
        '<h3>候选并行能省多少拍？</h3><p>每拍每单元算一个候选，组内归约与概率更新在末拍完成，下一系数从下一拍启动。为隔离并行度影响，关闭反馈也保持相同调度。每个系数仅读一次，按 16 位输入缓存计，共 32 B。</p>'+
        gridTable(['单元','块延迟 / 拍','系数 / 拍','平均读 B / 拍'],[1,2,3].map(n=>[n===pe?n+' ✓':n,cost(n),fmt(16/cost(n)),fmt(32/cost(n))]))+
        '<p>读口 → 候选阵列 → 最小值选择 → 非零计数回写。增设单元会增加归约扇入，反馈依赖仍限制跨系数并行。</p>';
    },
    '<a href="'+base+'common/constants.cpp#L380-L385">x265 · g_scan4x4</a> 提供三组正序地址。实验仅对照地址，反向遍历完整块，概率更新与逐点贪心为教学假设，未实现最后有效位置搜索或标准上下文。');

  lesson('cabac','CABAC 普通二元符号的区间更新',
    '为什么前一个 bin 会挡住下一个？同一上下文连续编码时，下次查表同时依赖新概率状态与新区间宽度。输入 6 位整数，从最高位开始读，初始下界 L = 0、宽度 R = 510、概率状态 s = 0。MPS 是当前较可能的值，LPS 是另一值。<p>按 s 和 ⌊R/64⌋−4 查得 LPS 宽度 q。MPS 保留下段，宽度 R−q。LPS 取上段，下界加 R−q，宽度变为 q。同步左移下界和宽度，直到宽度至少为 256。状态 0 遇 LPS 时翻转 MPS。</p>',
    [['六位输入',0,63,38,1],['初始 MPS',0,1,0,1]],
    (word,mps)=>{
      const rows = cabac(word,mps);
      const shifts = rows.reduce((v,r)=>v+r.shift,0);
      return '<h3>输入 '+word.toString(2).padStart(6,'0')+' · 共左移 '+shifts+' 位</h3>'+
        '<p>每行是一次更新后的寄存器，末列为概率状态 / MPS。星号表示本次走 LPS。</p>'+
        gridTable(['拍','bin','q','移位','L','R','s/MPS'],rows.map((r,i)=>[i+1,r.bin+(r.rare?'*':''),r.lps,r.shift,r.low,r.range,r.state+'/'+r.mps]))+
        '<p>状态与宽度查表 → 区间选择 → 归一化 → 状态回写。假设查表和桶形移位在一拍完成，单通路需 6 拍。若复用单比特移位器、每移一位额外占一拍，则需 '+(6+shifts)+' 拍。两者都需保存下界、9 位宽度及上下文，未计存储端口等待。</p>';
    },
    '<a href="'+base+'encoder/entropy.cpp#L2454-L2500">x265 · encodeBin</a>、<a href="'+base+'common/constants.cpp#L484-L491">LPS 宽度</a>与<a href="'+base+'encoder/entropy.cpp#L2624-L2628">状态转移</a>。仅覆盖 HEVC 单上下文的六个普通 bin，移位总量未到首次字节写出阈值。省略语法二值化、旁路、终止与码流封装。');
})();
