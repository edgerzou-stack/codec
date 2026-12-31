// Topic-specific diagrams. Indices indicate events rather than hardware cycles.
function board(columns,cells,hot=[],done=[]){
  return '<div class="plane" style="--cols:'+columns+'">'+cells.map((cell,i)=>
    '<div class="'+(hot.includes(i)?'focusCell':done.includes(i)?'pastCell':'')+'">'+esc(cell)+'</div>').join('')+'</div>';
}
function bank(label,values,hot){
  return '<div class="bankline"><b>'+esc(label)+'</b>'+board(values.length,values,[hot])+'</div>';
}
function operationView(){
  const box=$('special');
  const range=n=>Array.from({length:n},(_,i)=>i);
  function show(title,n,fn,ms=620){
    const panel=document.createElement('section');
    panel.className='scope';
    panel.innerHTML='<h3>'+title+'</h3><small>事件序号从 T=0 开始，表示图中操作顺序</small><div class="paint"></div>';
    box.append(panel);
    const clock=clockPanel(panel,n-1,t=>{
      panel.querySelector('.paint').innerHTML='<div class="sceneMeter"><i style="width:'+100*(t+1)/n+'%"></i></div>'+fn(t);
      panel.querySelector('small').textContent='事件 '+(t+1)+' / '+n+'　·　T 表示操作序号，多个操作可能落在同一硬件周期。';
    },ms);
    clock.go(0);
  }
  if(page===1){
    const leaves=[];
    function branch(x,y,w,ids){
      const path=ids.join('');
      if(['','1','2','11','20','23'].includes(path)){
        for(let k=0;k<4;k++)branch(x+(k%2)*w/2,y+(k>>1)*w/2,w/2,[...ids,k]);
      }else leaves.push({x,y,w,path:ids.join(' → ')});
    }
    branch(0,0,64,[]);
    show('四叉树　/　观察游标进位与叶子坐标',leaves.length,t=>{
      const r=leaves[t];
      return '<div class="quads">'+leaves.map(({x,y,w},i)=>'<div class="'+(i===t?'focusCell':i<t?'pastCell':'')+'" style="grid-area:'+(1+y/8)+' / '+(1+x/8)+' / span '+w/8+' / span '+w/8+'">'+(i+1)+'</div>').join('')+'</div>'+
        '<p>叶子 '+(t+1)+' / 19　·　路径 '+r.path+'　·　原点 ('+r.x+', '+r.y+')　·　边长 '+r.w+'。已覆盖 '+leaves.slice(0,t+1).reduce((s,v)=>s+v.w*v.w,0)+' / 4096 样本。</p>';
    });
  }
  if(page===2){
    show('跨边写回　/　原窗口和更新窗口',5,t=>{
      const rows=range(4).flatMap(i=>[96,96,i<t?99:96,i<t?105:108,108,108]);
      return bank('位置',['p₂','p₁','p₀','q₀','q₁','q₂'])+board(6,rows,t?[6*t-4,6*t-3]:[])+
        '<p>已写 '+t+' / 4 行。每次只更新 p₀ 和 q₀，原始增量 5 限幅至 3。末行写完后才可让依赖这些样本的水平边取数。</p>';
    });
  }
  if(page===3){
    show('两轮九点搜索　/　步长与坐标单位',18,t=>{
      const second=t>=9,step=second?.25:.5,cx=second?3.5:3;
      const points=range(9).map(i=>'('+(cx+(i%3-1)*step)+', '+(1+(Math.floor(i/3)-1)*step)+')');
      return board(3,points,[t%9],range(t%9))+'<p>按行枚举教学窗口，步长 '+step+' 像素。中心 ('+cx+', 1)，本次试算 '+points[t%9]+'。'+(t%9===8?'沿用算例指定的胜者 '+points[second?3:5]+'。':'本例未提供九点失真，遍历顺序仅作演示。')+'</p>';
    });
  }
  if(page===4){
    show('共享插值阵列　/　首行何时能交给后级',4,t=>bank('整块',['半 0','半 1','精 0','精 1'],t)+bank('交织',['半 0','精 0','半 1','精 1'],t)+
      '<p>行号从零起。该时隙结束后，整块次序已交付 '+Math.max(0,t-1)+' 行，交织次序已交付 '+Math.floor((t+1)/2)+' 行。假定支撑行齐备、每格一次服务。</p>');
  }
  if(page===6){
    show('粗选与终选　/　方向排序何时翻转',4,t=>bank('方向 10',['SAD 18','D 12','λR 16','J 28'],t)+bank('方向 26',['SAD 20','D 16','λR 8','J 24'],t)+
      '<p>'+['粗选若只保留一个方向，方向 26 到此即被丢弃。','重建参考改变了比较条件。此处的 D 使用平方误差。','乘子为 2。方向 26 比方向 10 节省 4 bit。','方向 26 总代价低 4。两条候选必须从相同入口状态试算。'][t]+'</p>');
  }
  if(page===7){
    let h=50,qp=25;
    const frames=[{h,qp,mode:'初始',read:0}];
    for(let t=1;t<=60;t++){
      const burst=t>=5&&t<18,still=t>=35&&t<48;
      qp+=h<25?3.5:h<45?1:h>80?-2.5:h>55?(qp>25?-2:-.5):h>45?(qp>26?-1:qp<24?1:0):0;
      qp=Math.max(10,Math.min(51,qp));
      const read=(burst?18:still?1:5)*Math.pow(.5,(qp-25)/6);
      h=Math.max(0,Math.min(100,h+5-read));
      frames.push({h,qp,read,mode:burst?'高复杂度':still?'静止':'普通'});
    }
    show('解码缓冲　/　突发与静止画面交替',61,t=>{
      const f=frames[t];
      const x=i=>41+i*9,y=v=>173-v*1.4;
      const line=(name,color)=>'<polyline points="'+frames.slice(0,t+1).map((v,i)=>x(i)+','+y(v[name])).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.5"/>'+
        '<circle cx="'+x(t)+'" cy="'+y(f[name])+'" r="4" fill="'+color+'"/>';
      return '<div class="plotFrame"><svg role="img" aria-label="缓冲水位与量化参数逐帧变化" viewBox="0 0 600 205">'+
        '<rect x="'+x(5)+'" y="32" width="117" height="141" fill="#fff0d9"/><rect x="'+x(35)+'" y="32" width="117" height="141" fill="#dcf3ee"/>'+
        '<g font-size="15" fill="#294c5f" text-anchor="middle"><text x="143" y="21">高复杂度</text><text x="414" y="21">静止画面</text>'+
        [0,25,50,75,100].map(v=>'<path d="M41 '+y(v)+'H581" stroke="'+(v===50?'#637988':'#c7d8dd')+'" stroke-dasharray="4 4"/><text x="18" y="'+(y(v)+5)+'">'+v+'</text>').join('')+
        range(7).map(i=>'<text x="'+x(i*10)+'" y="193">'+i*10+'</text>').join('')+'</g>'+
        '<path d="M'+x(t)+' 32V173" stroke="#507591"/>'+line('h','#007769')+line('qp','#b35403')+'</svg></div>'+
        '<p>'+f.mode+'　·　绿线 H '+f.h.toFixed(2)+'%　·　橙线 QP '+f.qp.toFixed(1)+'　·　抽取 '+f.read.toFixed(2)+' 个百分点。横轴为帧号，纵轴共用 0–100 刻度，深色虚线位于 50。</p>';
    },180);
    show('逐帧偿还　/　高开销帧如何影响后续预算',21,t=>{
      const debt=240000-12000*t;
      return '<div class="debt"><i style="width:'+debt/2400+'%"></i></div><p>已摊还 '+t+' 帧，尚余 '+debt+' bit。'+(t===20?'下一帧不再扣除这笔历史超额。':'下一帧扣除 12000 bit，水位反馈之前还剩 68000 bit。')+' 这里只跟踪该笔超额，未叠加新扰动。</p>';
    },280);
  }
  if(page===8){
    show('晚一块更新　/　运动矢量的读写时刻',3,t=>bank('开始读取',['CU0','CU1','CU2'],t)+bank('预测值',['4','4','7'],t)+bank('目标值',['7','9','9'],t)+bank('差分',['3','5','2'],t)+
      '<p>'+['一维教学例，从值 4 出发，CU0 最终选 7。','CU1 发射时 7 尚未提交。显式传 5 才能在预测值 4 下恢复 9。','CU2 已看到 CU0。相同目标值只需传 2。对 Merge 不能直接替换取样位置。'][t]+'</p>');
  }
  if(page===9){
    const snapshots=[
      ['32(32,0)','32(0,32)','16(32,32)','16(48,32)','16(32,48)'],
      ['16(32,32)','16(48,32)','16(32,48)','8(48,56)','8(56,56)'],
      null,['P1','P2','32(0,0)','32(32,0)','32(0,32)'],['P0','P1','P2','空','空']
    ];
    snapshots[2]=snapshots[0];
    const live=[snapshots[0],snapshots[1],snapshots[1],[...snapshots[1].slice(1),'16(48,48)'],[...snapshots[1].slice(2),'16(48,48)','32(32,32)']];
    show('五项历史表　/　先恢复再读与直接读工作表',5,t=>bank('入口或工作副本',snapshots[t])+bank('直接读工作表',live[t])+
      '<p>'+['进入 CU16(48,48)。左端最旧。','最后一个 CU8 试算完成，分支副本已改变。','恢复 CU16 入口。若直接读工作表会混入下层候选。','恢复 CU32 的入口，只剩此前三个同层区域及更早两项。','根节点读取 S0。空位不能作为候选。'][t]+'</p>');
  }
  if(page===10){
    show('四候选串行占用　/　WF4 亮度预算',4,t=>[48,18,50].map((b,i)=>bank(['60 fps','30 fps','15 fps'][i],range(4).map(k=>k>t?'待判':b>8*(k+1)?'余 '+(b-8*(k+1)):'旁路'),t)).join('')+
      '<p>每个候选分配 8 拍，按余量严格大于 8 才放行。初始预算依次是 48、18 和 50 拍。</p>');
  }
  if(page===11){
    show('同一候选两种地址　/　查表下标复核',4,t=>bank('旧例命中',['48','7303','+32768','40071'],t)+bank('校正命中',['64','4684','+32768','37452'],t)+bank('旧例未中',['49','91900','+163840','255740'],t)+bank('校正未中',['65','111610','+163840','275450'],t)+'<p>'+['状态字 65 与标志按位异或，命中翻转最低位。','按零基下标读取成本。','索引或剩余模式按旁路位数计费。','比较两组总价。表项错误没有改变本例胜者，但会影响决策裕量。'][t]+'</p>');
  }
  if(page===19){
    const diag=[15,14,11,13,10,7,12,9,6,3,8,5,2,4,1,0];
    const seq=[36,32,4,0].flatMap(base=>diag.map(v=>base+8*Math.floor(v/4)+v%4));
    show('逆扫描　/　从 8×8 坐标到 4×4 组边界',64,t=>{
      const pos=seq[t];
      return board(8,range(64).map(i=>seq.indexOf(i)+1),[pos],seq.slice(0,t))+
        '<p>格内数字为访问次序。第 '+(t+1)+' 个位置 ('+pos%8+', '+Math.floor(pos/8)+')，组内序号 '+(t%16+1)+'。'+(t===63?'完成组级复核后再判断整块有效性。':t%16===15?'已到组尾，比较整组保留与清零。':'本次只产生单点暂定结果。')+'</p>';
    },170);
  }
  if(page===21){
    const coef=[15,4,0,0,-2,1,0,0,1,0,0,0,0,0,0,0],addr=[5,8,1,4,0];
    show('五趟编码　/　同一组数据的不同读法',5,t=>board(4,coef,[addr,addr,[1],addr,[1,4,0]][t])+
      '<p>'+['显著性遍历按地址 5、8、1、4、0 倒推。已知末位可省略对应标志。','五个幅值依次为 1、1、4、2、15，大于一的标志串为 00111。','首个超过一的幅值 4 需再判断是否大于二。','禁用符号隐藏时，负号出现在第 4 项，得到 00010。','已编码基数为 3、2、2，余量分别为 1、0、13。'][t]+'</p>');
  }
  if(page===22){
    const pixels=[120,120,120,120,120,120,130,110,90,110,140,150,100,120,100,120,100,120,50,150,50,150,50,150,200,200,180,180,190,200,100,100,100,100,100,100];
    const seq=range(36).filter(i=>i%6>0&&i%6<5);
    show('水平 EO　/　左、中、右三点窗口',seq.length,t=>{
      const i=seq[t], s=Math.sign(pixels[i]-pixels[i-1])+Math.sign(pixels[i]-pixels[i+1]);
      return board(6,pixels,[i],[i-1,i+1])+'<p>橙色中心 '+pixels[i]+'，邻居 '+pixels[i-1]+'、'+pixels[i+1]+'。符号和 '+s+'，类别 '+[1,2,0,3,4][s+2]+'。每行跳过缺少邻居的首末列。</p>';
    },360);
    show('亮度分带　/　四个连续带的滑窗',29,t=>board(8,range(32),range(4).map(i=>i+t))+
      '<p>起点 '+t+'，窗口代价 '+(100+50*Math.abs(17-t))+'，当前最优起点 '+Math.min(17,t)+'。保留原演示不跨尾部的 29 个窗口，去掉随机扰动以便复算。实际代价由分类统计产生。</p>',270);
  }
}
