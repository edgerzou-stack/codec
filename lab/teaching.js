// The keys remain the original source numbers so bookmarks survive the reading order.
const course={
  6:['帧内预测怎样借邻居还原画面','想象一扇窗的斜边穿过当前块。沿边复制可以留下很小的残差，但如果复制的是解码端拿不到的原图，预测就无法重现。先用便宜的误差筛方向，再用重建邻居和真实代价定稿。'],
  3:['运动搜索怎样找到上一帧的同一块','一辆车在两帧间右移。用上一帧哪一块预测车门最省？匹配得更像，可能要多写几个矢量比特。沿着搜索范围、候选来源和位移精度，算清这笔账。'],
  4:['从运动矢量到预测像素','把参考位置向右移四分之一个像素，内存里没有这个采样点。沿相邻行列插值后才能计算残差；要比较多个模式，还要把同一候选的误差和码率配对。'],
  5:['一块编码还是分开编码','天空适合整块预测，树梢却可能需要四种方向。划分树要比较父块的代价和所有子块加划分标志的总代价。先看哪些分支能独立计算，再找必须等齐的结果。'],
  20:['残差怎样变成频率系数','平坦处的预测偏差常常同号，边缘两侧则可能相反。用和与差分离整体亮度和局部变化，再把二维问题拆成行、列两次一维运算。逆向恢复能检查符号、坐标和舍入。'],
  19:['量化时该保留哪一个系数','一个弱系数可以让局部重建更准，也可能让整段零串变长或缩短。把失真和编码长度换成同一单位，沿扫描顺序比较保留、减级和清零。'],
  10:['有限时间里怎样选出低代价模式','每多试一种预测就多一次改善画质的机会，也要为亮度和色度计算付出时间。先定义候选的总分，再问有限预算允许评估多少项。'],
  8:['运动历史何时可以参与预测','刚刚试过的矢量未必属于最后写进码流的模式。下一块若借到这个矢量，解码器就可能得到另一张列表。沿读表、试算、提交追踪可见历史。'],
  9:['分块次序怎样改变运动候选','历史表只能记住最近五项。沿四叉树遍历，观察新矢量把哪一项挤出列表，以及父块胜出时哪些试算记录应被撤回。'],
  11:['编码前怎样估算要花多少比特','两个模式的像素误差接近时，谁的描述更短？把语法拆成一连串二选一的问题，根据邻居和概率状态为每次选择计价。'],
  13:['先算返回顺序，再决定何时出发','两辆车先后进隧道，后车走的路更短，却不能抢先出站。把车换成变换块，分别记录输入和结果的可用边界，试算哪一次出发会破坏原顺序。'],
  14:['同样多的像素，换个顺序能省多少时间','把相同的十一项工作排成两列。固定样本数、计算规则和最后一项，再数大块切回小块的次数，就能把差距归因到排列。'],
  12:['从块面积预测输出空档','把一个区域按整块、二分、三分各试一次。面积决定每项要读多久，却不能直接告诉你结果何时到。先合计有效工作，再单独计算输出的空白。'],
  15:['把等待从计算时间里分出来','沿同一块残差从输入追到输出。哪些时间能和别的候选重叠，哪些停顿确实推迟了最后一次写回？用边界相减避免重复收费。'],
  16:['首个结果与整块完成差在哪里','同一块 8×8 区域有多种切法。把各组试验对齐到同一起点，你会看到小块较早产生结果，而最后一段可能同时开始。'],
  17:['四个候选为什么还会等最后一段','三分候选要把上、中、下三段的结果合起来。前几个候选能用彼此的计算填空，最后一个却可能只差自己的中段。追踪完成位，算出真正可继续的时刻。'],
  18:['交错五条分支要保存多少结果','横切和竖切都想尽早得出总代价。允许两种方向轮流前进，可以填补等待，却需要分别保留部分和。比较完成时刻和同时在途的候选数。'],
  1:['从划分树到二进制选择','发送一棵树时，双方约定访问顺序，就可以省去节点地址。沿一片叶子走一遍，分清哪些字段能推断、哪些需要写入，以及一次概率选择怎样缩小区间。'],
  21:['怎样从比特流找回残差','系数之间没有逗号。解码端用分块规则推断下一项语法，依次恢复非零位置、幅度和符号。一次错误的停止判断还会改变后续字段的读法。'],
  2:['怎样消除块边界又保住真实轮廓','两块墙面接缝处的小跳变可能来自量化，也可能是门框。用分块信息判断是否需要检查，再用两侧梯度决定能改哪些像素、最多改多少。'],
  22:['怎样用少量偏移修正成片误差','重建画面中，同一亮度带可能普遍偏暗。按亮度或边缘形状分组，统计误差，再比较修正带来的失真下降是否抵得过参数开销。'],
  7:['有限码率怎样分给每一帧','镜头从静止墙面切到人群，传输速度没有跟着变。先算缓冲还能承受多少比特，再把帧预算换成量化强度，最后用实际消耗修正下一帧。']
};
function lessonFor(page,i){
  const build=[2,3,4,6,22].includes(page)?teachPixels:[1,11,19,21].includes(page)?teachSyntax:
    [8,9,10,20].includes(page)?teachMatrix:page===7?teachRate:teachOrder;
  return build(page,i);
}
function teachPanel(m){
  const panel=document.createElement('div');
  panel.className='tutorial';
  panel.innerHTML='<p>'+esc(m.scene)+'</p><p>'+esc(m.why)+'</p>'+
    '<div class="walk"><div class="sketch"><div class="drawing"></div>'+
    '<div class="walkControls"><button>▶ 演示</button><button aria-label="算法上一步">←</button><output></output><button aria-label="算法下一步">→</button></div></div>'+
    '<ol>'+m.steps.map(([title,body],i)=>'<li><button><b>'+String(i+1).padStart(2,'0')+'　'+esc(title)+'</b><span>'+esc(body)+'</span></button></li>').join('')+'</ol></div>'+
    '<p class="outcome"><b>结果解读</b>　'+esc(m.effect)+'</p>'+
    '<p class="mapping"><b>硬件实现</b>　'+esc(m.hardware)+'</p>';
  const [play,back,next]=panel.querySelectorAll('.walkControls button');
  const buttons=[...panel.querySelectorAll('li button')],last=buttons.length-1;
  const drawing=panel.querySelector('.drawing');
  let k=0,timer;
  function halt(){
    clearInterval(timer);timer=null;
    play.textContent=k===last?'↺ 重播':'▶ 演示';
  }
  function show(step){
    k=step;
    drawing.innerHTML=m.draw(k);
    panel.querySelector('output').textContent=(k+1)+' / '+buttons.length;
    buttons.forEach((b,i)=>b.setAttribute('aria-current',i===k?'step':'false'));
    back.disabled=k===0;next.disabled=k===last;
    if(k===last)halt();
    else if(!timer)play.textContent='▶ 演示';
  }
  function seek(i){pause();halt();show(i)}
  buttons.forEach((b,i)=>b.onclick=()=>seek(i));
  back.onclick=()=>seek(k-1);
  next.onclick=()=>seek(k+1);
  play.onclick=()=>{
    if(timer)return halt();
    claimClock(halt);
    if(k===last)show(0);
    play.textContent='Ⅱ 暂停';
    timer=setInterval(()=>show(k+1),3200);
  };
  show(0);
  return panel;
}

if(typeof module!=='undefined')module.exports={course,lessonFor};
