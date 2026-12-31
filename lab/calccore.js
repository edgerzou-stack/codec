'use strict';
// Each step is a local teaching operation. No values come from the fixed trace.
function calcCore(key,v){
  const [page,id]=key.split('/').map(Number),steps=[];
  const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
  const sum=a=>a.reduce((s,x)=>s+x,0);
  const trace=[];
  const add=(label,formula,action,data,meta={})=>{
    trace.push(meta);
    steps.push(data?[label,formula,action,data]:[label,formula,action]);
  };
  const finish=(title,input,rule,result)=>({title,input,rule,steps,result,trace});
  const fmt=a=>'['+a.join('，')+']';
  const minus=(a,b)=>a.map((x,i)=>x-b[i]);
  const round=x=>Math.sign(x)*Math.round(Math.abs(x));
  const pair=([a,b,c,d])=>[a+b,a-b,c+d,c-d];
  const transpose=([a,b,c,d])=>[a,c,b,d];
  const transform=x=>transpose(pair(transpose(pair(x))));
  // 2x2 toy residual coder. Signed Exp-Golomb mapping covers zero.
  const bits=x=>1+2*Math.floor(Math.log2(1+(x>0?2*x-1:-2*x)));
  const rdRule='每个 2×2 小块单独演示。行列分别求和差，除 8 就近量化。逆变换除 4，半值向外取整。等级 x 映射为 x>0 时 2x−1，否则 −2x，映射值加 1 后二进制位数的两倍减 1 为码长。另加 2 位模式，J=SSE+2R。';
  function score(label,src,pred){
    const e=minus(src,pred),h=pair(e),f=transform(e),q=f.map(x=>round(x/8)),inv=q.map(x=>x*8);
    const recon=transform(inv).map((x,i)=>Math.max(0,Math.min(255,pred[i]+round(x/4))));
    const err=minus(src,recon),sq=err.map(x=>x*x),d=sum(sq),length=q.map(bits),r=2+sum(length);
    const rd={label,src,pred,e,h,f,q,inv,recon,sq,d,length,r,j:d+2*r};
    add(label+' 预测',fmt(src)+' − '+fmt(pred)+' = '+fmt(e),'参考口取预测块，四路相减，行优先排列',e,{rd,stage:0});
    add('正变换','行和差 '+fmt(h)+' → 列和差 '+fmt(f),'蝶形加减器经转置寄存器复用',f,{rd,stage:1});
    add('量化','取整('+fmt(f)+' ÷ 8) = '+fmt(q),'等级同时送码长器和反量化器',q,{rd,stage:2});
    add('重建','反量化 '+fmt(inv)+'，逆蝶形 '+fmt(transform(inv))+' ÷ 4 后加预测得 '+fmt(recon),'逆变换结果加回预测，限幅至 0～255',recon,{rd,stage:3});
    add('测失真','逐点误差 '+fmt(err)+'，平方求和 '+sq.join('+')+'='+d,'乘法器阵列和加法树交付 SSE',sq,{rd,stage:4});
    add('合并码率','R=2+'+length.join('+')+'='+r+' bit，J='+d+'+2×'+r+'='+(d+2*r),'模式标签与等级码长对齐，锁存 '+label+' 代价',length,{rd,stage:5});
    return d+2*r;
  }
  const pixels=v?[86,92,90,96]:[80,86,88,90];
  const refs=[[80,84,82,89],[85,90,90,94],[80,89,84,95],[88,88,88,88]];
  if(page===8){
    if(id===0){
      const mv=['(0,0)','(1,0)'],j=mv.map((m,k)=>score(m,pixels,refs[k]));
      const win=j[0]<=j[1]?0:1,write=1+38,read=write+1,request=16;
      add('比较并写表','min'+fmt(j)+'='+j[win]+'，运动向量 '+mv[win],'发射 1 拍加后端 38 拍，T'+write+' 末写历史表',j);
      add('消除相关','T'+read+' 起可见，CU1 等 '+read+'−'+request+'='+(read-request)+' 拍','读口解除阻塞，读取新队尾',j,{mv,win,write,read,request});
      return finish('以重建代价更新运动表','CU0 原块 '+fmt(pixels)+'，位移 (0,0)、(1,0) 取 '+fmt(refs[0])+'、'+fmt(refs[1])+'。CU1 在 T16 请求。',rdRule+' 两片在后端顺序计分，T39 末才更新历史。','写入 '+mv[win]+'，两项 J 为 '+fmt(j)+'，等待 '+(read-request)+' 拍');
    }
    if(id===1){
      const target=v?[8,1]:[12,-3],m=[[10,-2],[7,-2]];
      const costs=m.map(p=>{
        const d=minus(target,p),cost=sum(d.map(Math.abs));
        add('差分',fmt(target)+'−'+fmt(p)+'='+fmt(d),'横纵减法器共用目标位移',d,{target,p});
        add('费用','|'+d[0]+'|+|'+d[1]+'|='+cost,'取绝对值后加总',[cost],{target,p});
        return cost;
      });
      const w=costs[0]<=costs[1]?0:1;
      add('比较','min'+fmt(costs)+'='+costs[w],'保留编号 '+w,costs);
      return finish('预测器选择','目标 '+fmt(target)+'，预测器 '+m.map(fmt).join('、'),'比较 MVD 的曼哈顿长度，忽略索引费。','选 '+fmt(m[w])+'，费用 '+fmt(costs));
    }
    if(id===2||id===3){
      const src=v?[50,57]:[40,60],row=[38,61,52,48,56],base=id===2?32:22;
      const costs=(id===2?[12]:[2,5]).map(dx=>{
        const start=20+dx,ref=row.slice(start-base,start-base+2);
        add('生成地址','列 20+'+dx+'='+start+'，行 10−3='+(10-3),id===2?'向参考缓存发起相邻两列读取':'索引 0 取本版横移 '+dx,[start,7],{row,base,src,start});
        add('取邻点','缓存偏移 '+(start-base)+'、'+(start-base+1)+' → '+fmt(ref),'读口返回两个邻接像素',ref);
        const e=minus(src,ref).map(Math.abs);
        add('求 SAD',fmt(src)+' 与 '+fmt(ref)+' 逐点作差取绝对值，'+e.join('+')+'='+sum(e),'部分和寄存器完成本次请求',e);
        return sum(e);
      });
      if(id===3)add('换表影响','新−旧='+costs[1]+'−'+costs[0]+'='+(costs[1]-costs[0]),'两版历史使用同一索引，地址不同',costs);
      return finish(id===2?'参考地址与残差':'同一索引的两版预测','原点 (20,10)，原行 '+fmt(src)+'，参考第 7 行从列 '+base+' 起为 '+fmt(row),id===2?'位移 (12,−3)，以 SAD 度量。':'两版索引 0 各给横移 2、5，纵移均为 −3。','SAD '+fmt(costs));
    }
    if(id===4||id===5){
      const block=seq(16,i=>78+2*(i%4)+Math.floor(i/4)+(v?i%4>=2:i>=8)*10);
      const names=['横分','竖分'],parts=['上下','左右'],totals=[];
      for(const axis of [id-4,5-id]){
        let total=0;
        for(let k=0;k<2;k++){
          const name=parts[axis][k]+'块',idx=seq(16,i=>i).filter(i=>(axis?i%4>=2:i>=8)===Boolean(k));
          const pred=idx.map(i=>78+2*(i%4)+Math.floor(i/4)+10*k);
          add(name+' 取参考','源地址 '+fmt(idx)+'，参考亮度偏移 '+10*k,k?'读取本分支上一块的偏移 0，再加 10':'复制父级参考，偏移 0',pred,{block,idx,axis});
          const tileIndex=[[0,1,4,5],[2,3,6,7]];
          for(const [j,ids] of tileIndex.entries()){
            const lanes=axis?seq(4,i=>4*j+i):ids;
            total+=score(name+j,lanes.map(i=>block[idx[i]]),lanes.map(i=>pred[i]));
          }
          add('本地提交','累计 '+total,'本分支保留偏移 '+10*k+'，另一路副本不变',[total]);
        }
        totals[axis]=total;
      }
      const w=totals[0]<=totals[1]?0:1;
      add('分支决选','横、竖代价 '+fmt(totals)+'，取 '+totals[w],'只发布'+names[w]+'的参考记录',totals);
      return finish(names[id-4]+'的局部历史','4×4 原块 '+fmt(block)+'，参考平面 78+2x+y；各方向前半用原平面，后半整体加 10。',rdRule+' 两个方向都切为四片后相加。',names[w]+'胜，横、竖 '+fmt(totals));
    }
    const base=6,delta=v?[-2,3]:[2,-1],visible=[7,11],values=delta.map(d=>base+d);
    delta.forEach((d,k)=>add('CU'+k+' 细化',base+'+('+d+')='+values[k]+'，T'+(4*k)+'+7=T'+visible[k]+' 可读','两次查询均早于首次更新，沿用旧表',[values[k]],{values,visible,base}));
    const out=[8,12].map(t=>{
      const k=visible.findLastIndex(x=>x<=t);
      add('T'+t+' 查询','T'+visible[k]+'≤T'+t+'，读取 '+values[k],'选择最近可见的 CU'+k+' 版本');
      return values[k];
    });
    return finish('读旧表后细化','横移基准 '+base+'，两次修正 '+fmt(delta),'块间隔 4 拍，细化后决选、写表共至发射后第 7 拍可见。','CU2、CU3 依次读取 '+fmt(out));
  }
  if(page===9){
    const push=(a,x)=>(a.replace(x,'')+x).slice(-5);
    const seed=['ABCDE','012','012','BCDEF','012'][id];
    const stream=(v?['BF','AXF','AXDEFG','aCbe','ADEBFCG']:['CF','ABC','ABCDEF','abcd','ABCDEFG'])[id];
    let q=seed;
    const enqueue=x=>{
      const before=q;
      q=push(q,x);
      add('写 '+x,before+' 去重后 '+before.replace(x,'')+'，追加并截尾得 '+q,before.includes(x)?'命中同项，压紧并移至队尾':before.length===5?'移出最旧的 '+before[0]:'仍有空槽，追加到末端',null,{before,q,x});
    };
    let result;
    if(id===1){
      const snapshots=[];
      for(const p of [1,3]){
        const z=4*p+1;
        add('父区 '+p,'z=4×'+p+'+0+1='+z,'首子块只读此前 '+p+' 个已提交父区',null,{q:seed,z});
        q=seed;
        for(const x of stream.slice(0,p))enqueue(x);
        snapshots.push(q);
        add('查询','z'+z+' 队尾 '+q.at(-1),'读取版本 '+q,null,{q,z});
      }
      result='两次快照 '+snapshots.join('、');
    }else if(id===2){
      const stack=[q],popped=[];
      for(const chunk of [stream.slice(0,3),stream.slice(3)]){
        for(const x of chunk)enqueue(x);
        stack.push(q);
        add('压栈','深度 '+stack.length+'，保存 '+q,'复制入口，隔离子树试算',null,{q,stack:stack.slice()});
      }
      while(stack.length){
        q=stack.pop();popped.push(q.at(-1));
        add('恢复入口','还原 '+q+'，最新为 '+q.at(-1),'弹出栈顶，剩 '+stack.length+' 层',null,{q,stack:stack.slice()});
      }
      result='逐层试选首项 '+popped.join('、');
    }else{
      if(id===4)add('撤销 NS','回到根快照 '+seed,'锁住公共表，重放 QT 叶序',null,{q});
      for(const x of stream){
        const prev=q;enqueue(x);
        if(id===3)add('旁路','读出级仍见 '+prev.at(-1)+'，工作表已见 '+q.at(-1),'新值可转发，读寄存器落后一拍',null,{before:prev,q});
      }
      const reverse=[...q].reverse().join('');
      add('发布','由新到旧 '+reverse,'全部提交完成，读取队尾 '+q.at(-1),null,{q,reverse});
      result='表 '+q+'，试选顺序 '+reverse;
    }
    return finish(['去重与淘汰','父区快照寻址','多层快照恢复','子块更新与转发','重放胜出叶序'][id],'旧到新 '+seed+'，提交序列 '+stream,'字符代表不同运动记录。先删重复项，再追加并仅保留最新五项。',result);
  }
  if(page===10){
    const profiles=[
      [['WF8 亮度',128,126,25,3]],[['WF8 色度',136,61,8,1]],
      [['WF4 亮度',34,16,8,4]],[['WF32 亮度',2048,1941,304,4],['WF32 色度',2048,1617,93,4]],
      [['WF64 亮度',16384,10837,1216,4]],[['WF16 亮度',512,498,93,2]]
    ][id];
    const outputs=[],given=[];
    for(const [name,normal,base,cost,n] of profiles){
      const window=normal+(v?[32,-68,16,-96,-1024,16][id]:0);
      given.push(name+' 窗口 '+window+' 拍、基线 '+base+'、单次 '+cost+'、申请 '+n+' 项');
      let left=window-base,used=0;
      add('读取档位',name+' 全开需 '+n+'×'+cost+'='+n*cost+' 拍','锁存本分量需求，不能借用别路额度',[window,base],{name,window,base,cost,n});
      add('初始余额',window+'−'+base+'='+left,'扣除基线，初始化可分配计数器',[left]);
      let winner=-1,best=Infinity;
      for(let k=id===5?-1:0;k<n;k++){
        const admit=k>=0&&left>cost;
        if(k>=0){
          const before=left;
          if(admit){used++;left-=cost;}
          add('申请 '+k,before+(admit?'>':'≤')+cost+'，余 '+left+' 拍',admit?'减去服务预算，当前只完成预留':'关闭增强，保留基础路径',[before,left],{admit,k});
        }
        if(id>=4){
          if(admit)add('串行服务','第 '+used+' 次预约，服务累计 '+(used-1)*cost+'+'+cost+'='+used*cost+' 拍','增强单元服务完整 '+cost+' 拍后再比较',[cost],{k});
          const label=k<0?'原寄存器':'候选 '+k;
          const j=score(label,pixels,refs[k<0?3:k]);
          const update=j<best;
          if(update){winner=k;best=j;}
          add('写回最低值',label+' 得 '+j+'，当前最低 '+best,'保留 '+(winner<0?'原寄存器':'候选 '+winner),[j,best],{winner,update});
        }
      }
      outputs.push(name+' 准入 '+used+' 项，余 '+left+' 拍'+(id>=4?'，最低 J='+best+'（'+(winner<0?'原项':'候选 '+winner)+'）':''));
    }
    if(id>=4)given.push('取服务出口的代表像素块 '+fmt(pixels)+'，参考块 '+(id===5?[refs[3],refs[0],refs[1]]:refs).map(fmt).join('、')+(id===5?'，第一块为原寄存器的预测':''));
    return finish(['亮度基线约束','色度增强申请','逐项预留','独立分量预算','服务结束再比较','旁路仍参加决选'][id],given.join('。'),'剩余严格大于单项开销时准入。乙组改变教学窗口。'+(id>=4?'以小块示范计分，服务时长采用档位表。'+rdRule:''),outputs.join('。'));
  }
  if(page!==20)throw Error('未知算例 '+key);
  if(id===0){
    const src=v?107:103,pred=100,e=src-pred,row=16*e,dc=8*row,q=round(dc/8);
    add('计算残差',src+'−'+pred+'='+e,'16 点并行减预测',[src,pred,e]);
    add('行核','16×'+e+'×64÷64='+row,'写八个相同行直流',Array(8).fill(row));
    add('列核','8×'+row+'×64÷64='+dc,'转置后沿列累加',[dc]);
    add('量化',dc+'÷8='+q,'仅写直流，其余位置清零',[q]);
    return finish('常量块的直流量化','16×8，原值 '+src+'，预测 '+pred,'行列直流均乘 64 后除 64，步长 8。','直流等级 '+q);
  }
  if(id===1){
    const orig=v?3:1,dc=[128,256];
    const errors=dc.map(x=>{
      const col=x/8,y=col/16,sse=128*(orig-y)**2;
      add('逆列',x+'÷8='+col,'八行写入相同横频零项',[x,col]);
      add('逆行',col+'÷16='+y,'并行复制到每列',[y]);
      add('统计误差','128×('+orig+'−'+y+')²='+sse,'重建完成后锁存 SSE',[sse]);
      return sse;
    });
    return finish('两组直流的重建误差','16×8，原值 '+orig+'，预测 0，仅直流为 '+fmt(dc),'教学逆变换按高、宽依次均分。','两块 SSE '+fmt(errors)+'，选第 '+(errors.indexOf(Math.min(...errors))+1)+' 块');
  }
  if(id===2||id===25){
    const width=id===2&&v?16:32,height=32,pred=v?92:100,dc=v?[2,-1,3]:[1,0,-1],out=[];
    let x=0;
    [1,2,1].forEach((weight,i)=>{
      const w=width*weight/4,end=x+w-1;
      add('第 '+(i+1)+' 段',width+'×'+weight+'÷4='+w+'，列 '+x+'～'+end,'选择行核 H'+w+'，列核 H'+height,[x,end,w],{width,height,i});
      if(id===25){
        const z=pred+dc[i]*64/64;
        add('逆算端点',pred+'+('+dc[i]+')×64÷64='+z,'同步写镜像列 '+x+'、'+end,[z,z]);
        out.push(z);
      }else out.push(w);
      x+=w;
    });
    return finish(id===2?'竖三分的核长':'竖三分的端点重建',width+'×'+height+' 竖三分'+(id===25?'，预测 '+pred+'，直流 '+fmt(dc):''),'宽按 1∶2∶1 划分，高不变。'+(id===25?'仅保留直流，按 64 归一。':''),(id===2?'行核长度 ':'三个端点对的值 ')+fmt(out));
  }
  if([3,4,5,10,14].includes(id)){
    const cb=v?[132,130,128,129]:[126,124,126,127],cr=[127,125,130,126],p=Array(4).fill(128);
    const vertical=[10,14].includes(id);
    const shape=vertical?'4×16':'16×4';
    const input='亮度切出 '+shape+'，Cb、Cr 各 8×8。代表块 Y '+fmt(pixels)+'，预测 '+refs.slice(0,[5,10].includes(id)?2:1).map(fmt).join('、')+'。Cb '+fmt(cb)+'、Cr '+fmt(cr)+' 均预测 128。';
    if([3,14].includes(id)){
      add('划分','16÷4=4，首条为 '+shape,'亮度按 1∶2∶1 分段，色度整块绑定',[64,64,64],{vertical});
      add('共享口','每块 64÷4=16 拍，三次占用共 '+(3*64/4)+' 拍','先取 Cb、Cr，再读亮度',[16,16,16],{vertical});
    }
    const cj=score('Cb',cb,p)+score('Cr',cr,p);
    add('缓存色度','两项合计 '+cj,'按区域号存一次，读取不清除',[cj]);
    const totals=[];
    for(let k=0;k<([5,10].includes(id)?2:1);k++){
      const yj=score('亮度 '+k,pixels,refs[k]);
      if(id===10)add('等色度','亮度暂存 '+yj+'，色度通路晚 2 拍','保持候选标签，禁止提前决选',[yj]);
      totals.push(yj+cj);
      add('合并 '+k,yj+'+'+cj+'='+(yj+cj),'每个候选只加一次色度，按同区标签取数',[yj,cj,yj+cj]);
    }
    if(totals.length>1)add('决选','min'+fmt(totals)+'='+Math.min(...totals),'比较齐备的亮色总代价',totals);
    return finish(({3:'横分共享色度口',4:'只加一次色度',5:'两次复用色度',10:'等色度到齐',14:'竖条绑定整块色度'})[id],input,'4:2:0。时长按完整块，计分只比较各分量左上 2×2。'+rdRule,'色度 '+cj+'，亮色合计 '+fmt(totals));
  }
  if(id===6){
    const ppc=v?4:8,col=32/ppc,first=4,read=16/4;
    add('求列批数','32÷'+ppc+'='+col,'行 0 已有 15 项，首批含缺失末列',[ppc,col,read]);
    add('写末列','T3 末有效点 15+1=16','行 0 就绪，T4 可读');
    add('重叠','读一行需 16÷4='+read+' 拍。列写到 T'+(3+col-1)+' 末','行读与末列续写使用独立端口');
    const overlap=Math.min(read,col-1);
    add('核对并行','重叠 min('+read+','+(col-1)+')='+overlap+' 拍','行 0 读至 T'+(first+read-1)+' 末',[overlap]);
    return finish('行就绪与整列完成','16×32，末列每拍 '+ppc+' 点，行口每拍 4 点','首批 T3 写完，下一拍能读。','列写 '+col+' 批，行列并行 '+overlap+' 拍');
  }
  if(id===7){
    const lines=v?[[3,4,4,4],[1,0,2,2]]:[[2,2,2,2],[3,3,3,3]];
    const out=lines.map(line=>{
      const dc=sum(line),q=round(dc/4);
      add('行求和',line.join('+')+'='+dc,'将行直流写到转置列',line);
      add('列求和',dc+'+0+0+0='+dc,'零行不贡献直流',[dc]);
      add('量化回环',dc+'÷4 取整得 '+q+'，反量化为 '+q*4,'重建直流回写',[q,q*4]);
      return q*4;
    });
    return finish('直流量化往返','4×4 两块首行 '+lines.map(fmt).join('、')+'，其余行补 0','只看行列直流和，步长 4，就近取整。','重建直流 '+fmt(out));
  }
  if(id===8){
    const q=v?[2,-1,3,1]:[1,2,3,4],coeff=q.map(x=>x*4),f=coeff.map(x=>x/4),w=[64,83,64,36],products=f.map((x,i)=>x*w[i]);
    add('反量化',fmt(q)+'×4='+fmt(coeff),'分别送入四列',coeff);
    add('逆列',fmt(coeff)+'÷4='+fmt(f),'列直流均分四行，行缓冲等待全部横频',f);
    add('逆行',fmt(f)+' 与 '+fmt(w)+' 逐项相乘得 '+fmt(products),'四路乘法器共享频率顺序',products);
    add('归一化',sum(products)+'÷256='+sum(products)/256,'保留未取整的首位置',[sum(products)/256]);
    return finish('逆行首点','四列直流等级 '+fmt(q)+'，权重 '+fmt(w),'步长 4，仅追踪逆行第一个点。','首点 '+sum(products)/256);
  }
  if(id===9){
    const lines=v?[3,-1]:[1,2],dc=[];
    lines.forEach((x,i)=>{
      dc.push(8*x*64);
      add('接收行 '+i,'8×'+x+'×64='+dc[i],'八点常量仅直流非零',[x,dc[i]]);
      for(let j=0;j<2;j++)add('写组 '+j,'地址 '+(8*i+j*4)+'～'+(8*i+j*4+3),'每拍四频点，第二组完成才释放该行',[j?0:dc[i],0,0,0]);
    });
    return finish('TU8 分组输出','两行分别填 '+fmt(lines),'直流乘 64，四路输出。','两行直流 '+fmt(dc));
  }
  if(id===11||id===12){
    const inv=id===12,offset=inv?48:1,c=offset+6,y=(inv?66:18)+2*v,len=16/4,end=c+2*len,gap=y-end;
    add('校准','首个色度起点 '+c+'−'+offset+'=T'+(c-offset),'将轨迹坐标转换为本地拍',[c-offset,2*len,gap,8]);
    add('色度','2×4×4÷4='+2*len+' 拍，结束边界 '+end,'连续传输 Cb 与 Cr 两块');
    add('测空档',y+'−'+end+'='+gap+' 拍','检查第 3 轨未传样本的时段');
    add('亮度','8×4÷4=8 拍，结束于 T'+(y-offset+8),'亮度占用同一轨道');
    return finish((inv?'逆':'正')+'向的轨间测量','第 3 轨色度起点 '+c+'，亮度起点 '+y+'，原点 '+offset,'4 点/拍。第二组让亮度推迟两拍，仅测空档，不假设原因。','空档 '+gap+' 拍，总跨度 '+(y+8-c)+' 拍');
  }
  if(id===13){
    const keep=v?8:16,groups=keep/4,rows=16,beats=rows*groups;
    add('裁频','每行丢弃 32−'+keep+'='+(32-keep)+' 项','只写低频端',[keep,beats]);
    add('写转置','16×'+keep+'÷4='+beats+' 拍','整块写完方能读列');
    add('按列读','每列 16÷4=4 拍，共 '+keep+' 列','读完第一列才启动量化');
    add('排空','列读和量化重叠，'+beats+'+'+beats+'+4='+(2*beats+4)+' 拍','末列再用四拍量化');
    return finish('转置缓存吞吐','32×16，每行保留 '+keep+' 项','写、读、量化均 4 项/拍，独立量化口，忽略此前的行核填充。','保留 '+rows*keep+' 项，跨度 '+(2*beats+4)+' 拍');
  }
  if(id===15){
    const input=[11,13],stall=v?4:2,done=[];
    add('装载','T2 寄存标签 '+input[0],'后一项停留在上游',[input[0],input[1]],{stall});
    for(let t=3;t<5+stall;t++){
      const ok=Number(t>=3+stall),tag=input[0];
      if(ok)done.push(input.shift());
      add('T'+t,'标签 '+tag+'，valid × ready = 1×'+ok+'='+ok,ok?'交付 '+tag+(input.length?' 并装载 '+input[0]:'，寄存器转空'):'保持输出标签和有效位',[tag,ok],{queue:input.slice(),done:done.slice()});
    }
    return finish('下游反压与换入','标签 11、13，从 T3 起 ready 连续 '+stall+' 拍为 0，之后为 1','输出级允许同拍交付并补入。','交付 '+fmt(done)+'，末次在 T'+(4+stall));
  }
  if(id===16){
    const line=v?[8,6,3,1]:[1,2,3,4];
    const ac=[line,[...line].reverse()].map(a=>{
      const d=[a[0]-a[3],a[1]-a[2]],val=83*d[0]+36*d[1];
      add('配对',fmt(a)+' → 外、内差 '+fmt(d),'镜像地址 0/3、1/2 同取',d,{a});
      add('奇频','83×('+d[0]+')+36×('+d[1]+')='+val,'两个常数乘积相加',[83*d[0],36*d[1],val]);
      add('直流','64×'+sum(a)+'='+64*sum(a),'行和送移位器',[64*sum(a)]);
      return val;
    });
    return finish('正反行的奇偶分解','正序 '+fmt(line)+' 及其翻转','DC 权重 64，AC1 权重为 83、36、−36、−83，保留缩放前值。','DC '+64*sum(line)+'，AC1 '+fmt(ac));
  }
  if(id===17||id===18){
    const a=seq(32,i=>1+i*(v+1)),odd=[];
    let even=seq(16,i=>a[i]+a[31-i]);
    if(id===17){
      for(let i=0;i<16;i++){
        const x=a[i],y=a[31-i];odd.push(x-y);
        add('配对 '+i+' / '+(31-i),x+'+'+y+'='+even[i]+'，'+x+'−'+y+'='+(x-y),'和送偶支路，差送奇支路',[even[i],x-y],{a});
      }
      return finish('32 点镜像寻址','样本值 1+j×'+(v+1)+'，j 从 0 到 31','位置 j 与 31−j 配对。','首对和差 '+fmt([even[0],odd[0]])+'，末对和差 '+fmt([even.at(-1),odd.at(-1)]));
    }
    add('镜像和','首对 '+a[0]+'+'+a[31]+'='+even[0]+'，共 '+even.length+' 项','镜像和写回偶支路',even);
    for(let tick=3;even.length>1;tick+=4){
      const next=seq(even.length/2,i=>even[2*i]+even[2*i+1]);
      add('T'+tick+' 反馈',even[0]+'+'+even[1]+'='+next[0]+'，共 '+next.length+' 项','压缩一半后复用加法器',next);
      even=next;
    }
    return finish('共享阵列逐级归并','32 点，样本值 1+j×'+(v+1),'偶支路每轮两两相加，四拍后可反馈。','最终行和 '+even[0]);
  }
  if(id===19){
    const u=v?[6,-4]:[-3,5],b=v?2:-1;
    const out=u.map(x=>{
      const base=87*x,sub=x*4,z=base-sub+36*b;
      add('复用乘积','87×('+x+')='+base+'，左移两位得 '+sub,'移位分支保持符号',[x,base,sub]);
      add('修正常数',base+'−('+sub+')='+(base-sub),'差分产生 83 倍输入',[base-sub]);
      add('点积',base-sub+'+36×('+b+')='+z,'对齐第二路并写回',[36*b,z]);
      return z;
    });
    return finish('常数乘法复用','u 依次 '+fmt(u)+'，另一输入 '+b,'利用 83=87−4，保留全精度。','两次点积 '+fmt(out));
  }
  if(id===20){
    const a=seq(16,i=>i*(v+1)+v),out=[];
    for(let r=0;r<4;r++)add('写第 '+r+' 行','基址 4×'+r+'='+4*r,'四路并行写入',a.slice(r*4,r*4+4));
    for(let c=0;c<4;c++){
      const addr=seq(4,r=>4*r+c),data=addr.map(i=>a[i]);
      out.push(sum(data));
      add('读第 '+c+' 列','地址 '+fmt(addr)+'，'+data.join('+')+'='+sum(data),'按列选通，输出寄存器接收列和',data);
    }
    return finish('逐行写逐列读','4×4，值=地址×'+(v+1)+'+'+v,'地址为 4×行号+列号。','列和 '+fmt(out));
  }
  if(id===21){
    const cols=v?[[2,-1],[4,3]]:[[5,-3],[2,1]];
    const out=cols.map(([a,b])=>{
      const f=[a+b,a-b],coeff=f.map(x=>64*x);
      add('蝶形',fmt([a,b])+' 的和与差是 '+fmt(f),'只开两条通路',f,{a,b});
      add('变换',fmt(f)+'×64='+fmt(coeff),'两个结果进入量化器',coeff);
      const q=coeff.map(x=>x/64);
      add('量化',fmt(coeff)+'÷64='+fmt(q),'写回两个等级',q);
      return q;
    });
    return finish('双通道 TU2','输入两列 '+cols.map(fmt).join('、'),'变换权重和量化步长均为 64。','等级 '+out.map(fmt).join('、'));
  }
  if(id===22||id===24){
    const dc=v?3:2,ac=v?-2:1,e=64*dc,a=83*ac,b=36*ac,values=[e+a,e+b,e-b,e-a];
    add('偶项','64×'+dc+'='+e,'直流贡献复制到上下半部',[e]);
    add('奇项','外侧 83×('+ac+')='+a+'，内侧 36×('+ac+')='+b,'镜像端反号',[a,b,-b,-a]);
    for(const i of [0,1])add('镜像对 '+i,e+'±('+(i?b:a)+') → '+fmt([values[i],values[3-i]]),'双口写行 '+i+' 和 '+(3-i),[values[i],values[3-i]]);
    if(id===24)values.forEach((x,i)=>add('行读 '+i,'地址 '+i+' → '+x,'按行号读出已就绪数据，忽略到达次序',[x]));
    return finish(id===22?'逆列镜像输出':'重排镜像写入','逆列为 '+fmt([dc,ac,0,0]),'偶项权重 64，奇项外 83 内 36，保留缩放前值。','按行排列 '+fmt(values));
  }
  if(id===23){
    const x=v?-3:2,w=[83,89,90,90];
    const out=w.map((coef,k)=>{
      const y=x*coef;
      add('TU'+(4<<k),x+'×'+coef+'='+y+'，镜像为 '+(-y),'长度标签选择首个奇频常数',[y,-y]);
      return y;
    });
    return finish('四种长度连续切换','TU4、8、16、32，第一奇频各为 '+x,'端点权重 '+fmt(w)+'，其他系数均为 0。','正端 '+fmt(out)+'，镜像逐项取反');
  }
  if(id===26){
    const tags=v?[13,11]:[11,13],dims={11:[32,16],13:[16,32]},lanes={16:4,32:8};
    const out=tags.map(t=>{
      const [w,h]=dims[t],pair=[lanes[h],lanes[w]];
      add('解析 '+t,w+'×'+h+'='+w*h+' 点','保存宽高，标签独立于面积',[w,h],{t});
      add('选择核','逆列按 '+h+'、逆行按 '+w+' 查得 '+fmt(pair),'将两次查表结果绑定到标签 '+t,pair);
      return pair;
    });
    return finish('宽高与方向标签','标签顺序 '+fmt(tags)+'，11 为 32×16，13 为 16×32','核长 16 用 4 路、32 用 8 路，先逆列再逆行。','按到达顺序的列行并行度 '+out.map(fmt).join('、'));
  }
  if(id===27){
    const samples=v?[3,1]:[2,2],terms=[2,5].map((j,i)=>{
      const p=3*(2*j+1),r=p%32,b=Math.min(r,32-r),idx=Math.min(b,16-b),coef=(b>8?-1:1)*({1:89})[idx];
      add('折叠位置 '+j,'3×(2×'+j+'+1)='+p+'，模 32 得 '+r+'，折回 '+b,'取索引 '+idx+'，查带符号权重 '+coef,[p,r,b,idx,coef],{j,x:samples[i]});
      add('乘积',samples[i]+'×('+coef+')='+samples[i]*coef,'按镜像位置送累加器',[samples[i]*coef]);
      return samples[i]*coef;
    });
    add('合并',terms[0]+'+'+terms[1]+'='+sum(terms),'仅交付两个位置的贡献',terms);
    return finish('奇频折叠查表','TU8，k=3，位置 2、5 的值为 '+fmt(samples),'模 32 后取距 0 或 32 的较小值 b，按 min(b,16−b) 查表，索引 1 幅度 89。b>8 取负。','两点合贡献 '+sum(terms));
  }
  throw Error('未实现算例 '+key);
}
if(typeof module!=='undefined')module.exports=calcCore;
