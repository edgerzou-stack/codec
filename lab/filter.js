;(() => {
  const clip = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const pixel = x => clip(x, 0, 255);
  const ff = (path, label) =>
    '<a href="https://github.com/FFmpeg/FFmpeg/blob/n7.1/libavcodec/' + path + '">' + label + '</a>';

  // Four identical rows. Interior template: [96+texture,96,96 | q,q,q].
  function edge(available, intra, residual, motion, q, texture, tc) {
    const bs = !available ? 0 : intra ? 2 : residual || motion ? 1 : 0;
    const d = 2 * texture;
    const raw = (6 * (q - 96) + 8) >> 4;
    const reason = !available ? '禁止跨界' : !bs ? '强度为零' : d >= 24 ? '梯度过大'
      : Math.abs(raw) >= 10 * tc ? '差值超限' : '进入弱滤波';
    const delta = reason === '进入弱滤波' ? clip(raw, -tc, tc) : 0;
    return {bs, d, raw, reason, delta, p:pixel(96 + delta), q:pixel(q - delta)};
  }

  function sao(left, x, right, available, start, offset) {
    const band = x >> 3;
    const bands = [0,1,2,3].map(k => (start + k) % 32);
    const bo = bands.includes(band) ? offset : 0;
    const score = Math.sign(x - left) + Math.sign(x - right);
    const category = available ? [1,2,0,3,4][2 + score] : null;
    const eo = available ? [0,4,2,-2,-4][category] : 0;
    return {bands, band, bo, score, category, eo, edge:pixel(x + eo), bandOut:pixel(x + bo)};
  }

  function alf(center, left, right, weight, limit) {
    const a = clip(left - center, -limit, limit);
    const b = clip(right - center, -limit, limit);
    const sum = (a + b) * weight;
    const change = (sum + 64) >> 7;
    return {a, b, sum, change, y:pixel(center + change)};
  }

  // Fluid queue. Apply a one-frame impulse before the next occupancy measurement.
  function buffer(initial, drain, burst, gain) {
    let level = initial;
    return Array.from({length:6}, (_, i) => {
      const target = Math.max(0, drain + Math.round((500 - level) * gain / 100));
      const bits = Math.max(0, target + (i === 0 ? burst : 0));
      const raw = level + bits - drain;
      const from = level;
      level = clip(raw, 0, 1000);
      return {from, target, bits, raw, level, spill:Math.max(0,raw - 1000), deficit:Math.max(0,-raw)};
    });
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {edge, sao, alf, buffer};
    return;
  }

  lesson('deblock','去块滤波 · 哪些边界可以改写？',
    '<p>HEVC 亮度 TU 边界两侧记作 P 和 Q。先确认邻块存在且允许跨界。任一侧帧内预测时 bS = 2，否则有亮度残差或满足运动差异条件时为 1，其余为 0。运动条件直接给定，不展开参考列表判别。</p>' +
    '<p>仅考察弱滤波分支。四行相同，每行取 [96+t, 96, 96 | q, q, q]，t 为纹理。首尾行两侧二阶差绝对值合计 d = 2t。要求 d &lt; β = 24，再检查 |δ| &lt; 10tC。δ = ⌊(9(q₀−p₀)−3(q₁−p₁)+8)/16⌋。把 t 调到 12 观察等号边界。</p>',
    [['允许跨界（1 是）',0,1,1,1],['帧内（1 是）',0,1,0,1],['非零残差',0,1,1,1],
     ['运动差异成立',0,1,0,1],['Q 侧亮度 q',0,255,108,1],['纹理 t',0,16,4,1],['限幅 tC',1,6,3,1]],
    (...args) => {
      const v = edge(...args);
      return '<p>门控结果 · '+v.reason+'。下表保留旁路时的试算值，实际增量限制在 ±tC。</p>' +
        gridTable(['bS','d','δ','增量'],[[v.bs,v.d,v.raw,v.delta]]) +
        gridTable(['样本','输入','写回'],[['p₀',96,v.p],['q₀',args[4],v.q]]) +
        '<p>垂直边先写回，水平边必须读到更新值。以 8 bit 计，保存 P 侧 3 列 × 4 行需 12 B。若每拍同时读出一行六个样本、另有写口，四行占 4 个输入拍。禁止跨界时无需读取邻块。此处不推导 QP 阈值、强滤波或次外层写回。</p>';
    },
    'FFmpeg n7.1 · '+ff('hevc/filter.c#L780-L790','边界强度')+' / '+ff('hevc/dsp_template.c#L840-L862','梯度门控')+' / '+ff('h26x/h2656_deblock_template.c#L63-L75','弱滤波'));

  lesson('sao','SAO · 同一像素的两种分类',
    '<p>去块后的系统偏差可以按边缘形状或亮度区间补偿。对同一个 8 bit 样本 x 独立试算两种模式，只能选其一。水平 EO 取 s = sign(x−L) + sign(x−R)，将 −2 到 2 映射为类别 1、2、0、3、4。邻居缺失则跳过。BO 按 ⌊x/8⌋ 分带，从起点连续取四带，越过 31 回绕。</p>',
    [['左邻 L',0,255,220,1],['中心 x',0,255,254,1],['右邻 R',0,255,230,1],
     ['两邻均可用',0,1,1,1],['首带',0,31,30,1],['四带共用偏移',-7,7,4,1]],
    (...args) => {
      const v = sao(...args);
      const x = args[1];
      const line = (name,k,d,y) => [name,k,d,x+d,y];
      return '<p>EO 的 s 为 '+(args[3]?v.score:'不可用')+'。BO 选中带 '+v.bands.join('、')+'。比较加法和 8 bit 饱和输出。</p>' +
        gridTable(['模式','类/带','偏移','和','输出'],[
          line('EO',v.category ?? '跳过',v.eo,v.edge),line('BO',v.band,v.bo,v.bandOut)]) +
        '<p>以 [L, x, R] 三点为统计窗，BO 四带命中计数依次为 '+v.bands.map(b=>args.slice(0,3).filter(n=>(n>>3)===b).length).join('、')+'（统计窗独立于 EO 可用位）。EO 类 0 至 4 的偏移固定为 0、4、2、−2、−4。未搜索最优偏移。</p>'+
        '<p>水平 EO 保留两个原始样本，第三个样本到达才能分类。连续输入时填充后每拍一项，不能把刚补偿的结果送回比较器。BO 只需本点和四项偏移。</p>';
    },
    'FFmpeg n7.1 · '+ff('h26x/h2656_sao_template.c#L26-L75','BO 与 EO 分类')+' / '+ff('h26x/h2656_sao_template.c#L90-L126','不可用边界'));

  lesson('alf','VVC ALF · 为什么先裁剪差值？',
    '<p>VVC 亮度自适应环路滤波按局部分类与方向选择系数。远离虚拟边界时，菱形支撑域内的 24 个邻点组成 12 对。此处只启用水平最近一对，观察远离中心亮度的邻点怎样影响输出。其余权重设零，省略分类、转置、色度和跨分量滤波。</p>'+
    '<p>分别把 L−x 和 R−x 限到 [−T,T] 得 a、b。累加 S = w(a+b)，输出 clip₈(x+⌊(S+64)/128⌋)。提高 T，查看强边缘对修正量的影响。T 是实验参数，不映射码流索引。</p>',
    [['中心 x',0,255,100,1],['左邻 L',0,255,96,1],['右邻 R',0,255,220,1],
     ['系数 w',-32,32,16,1],['裁剪阈值 T',1,255,16,1]],
    (...args) => {
      const v = alf(...args);
      const plain = alf(...args.slice(0,4),255);
      const row = (name,m) => [name,m.a,m.b,m.sum,m.change,m.y];
      return gridTable(['路径','a','b','S','增量','输出'],[row('限幅',v),row('放开',plain)])+
        '<p>只算一对时，需要两次差值裁剪、一次加法和一次乘法。完整 12 对若每拍处理一对，乘加占 12 拍/点。若并行展开则每拍需 12 个乘法与归约树，前提是窗口齐备。按行流入 7 行窗口，缓存前 6 行 8 bit 亮度需 6 × 图宽 B，未计边界填充。</p>';
    },
    'FFmpeg n7.1 · '+ff('vvc/filter_template.c#L38-L129','亮度差值裁剪与移位')+' / '+ff('vvc/filter.c#L996-L1048','分类与系数选择'));

  lesson('rc','码率控制 · 突发之后怎样回稳？',
    '<p>自定义编码端发送队列，容量 1000 kbit，目标水位 500 kbit。每帧按帧初水位 B 计算预算 A = max(0, D + round((500−B) × g/100))。D 是每帧计划发送量，g 是反馈百分比，半整数向正无穷舍入。首帧引入扰动，此后假定编码量恰好符合预算。</p>'+
    '<p>按帧净流量结算。实际写入 W 不低于零，帧末原值 B′ = B + W − D，超出容量的部分记溢出，低于零的部分记欠载，限幅后反馈。把 g 调为 0，对比有无反馈时的收敛性。</p>',
    [['初始水位 / kbit',0,1000,500,10],['发送量 D / kbit 每帧',50,500,200,10],
     ['首帧扰动 / kbit',-1000,1000,650,10],['反馈 g / %',0,150,50,5]],
    (...args) => {
      const result = buffer(...args);
      const rows = result.map((r,i) => [i+1,r.from,r.target,r.bits,r.level]);
      return gridTable(['帧','帧初','预算','写入','帧末'],rows)+
        '<p>各量单位为 kbit。'+result.map((r,i)=>r.spill?'第 '+(i+1)+' 帧溢出 '+r.spill:r.deficit?'第 '+(i+1)+' 帧欠载 '+r.deficit:'').filter(Boolean).join('，').concat(result.some(r=>r.spill||r.deficit)?'。':'六帧均未越界。')+'</p>'+
        '<p>以 30 帧/秒计，计划发送速率为 '+(args[1]*30/1000).toFixed(1)+' Mbit/s。水位寄存器至少 10 bit，净流量运算需保留符号与越界余量。每帧更新一次，假设反馈在下一帧预算下发前可用。帧内峰值、QP 到比特的响应及 HRD 一致性未建模。</p>';
    },
    '背景 · <a href="modules/rate_control/html/rate_control_dashboard.html">旧版码控 §2 帧级预算</a>。反馈公式为本课设定，可按逐帧收支复算。');
})();
