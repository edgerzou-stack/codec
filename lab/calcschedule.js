'use strict';
function calcSchedule(key,v){
  const [page,id]=key.split('/').map(Number);
  const data={},steps=[],push=(name,expr,hw,values)=>steps.push([name,expr,hw,values]);
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const finish=(title,input,rule,result)=>({title,input,rule,steps,result,data});
  const lanes=v?4:8;
  data.width=lanes;
  if(page===5){
    const size=v?4:8,area=size*size,parent=4*area,trigger=2*area,unlock=trigger+parent;
    Object.assign(data,{size,area,parent,trigger,unlock});
    if(id===2){
      const edge=size*8,scales=[size,size*2,size*4,edge];
      const times=scales.map(s=>{
        const blocks=(edge/s)**2,cycles=s*s*blocks;
        push('边长 '+s,'('+edge+'÷'+s+')²='+blocks+' 块，每块 '+s*s+' 拍，共 '+cycles+' 拍。','独立通道完成一个块后才切换地址。',[blocks,s*s,cycles]);
        return cycles;
      });
      push('同步点','max('+times+')='+Math.max(...times),'四个完成位都到达后启动决选。',times);
      return finish('四个尺寸何时全部写完',edge+'×'+edge+' 区域，边长 '+scales,'独立通道每拍一点，不插入气泡。','T'+Math.max(...times)+' 边界读齐四路。');
    }
    for(let k=1;k<=4;k++)push('子块 '+k,'第 '+k+' 块范围 ['+(k-1)*area+','+k*area+')，有效位 '+((1<<k)-1).toString(2).padStart(4,'0'),
      k===2?'第二位到达，父块在下一拍启动。':k===4?'子块齐备，仍需检查父级。':'子块完成寄存器置位。',[k*area,trigger]);
    if(id)push('检查区域锁','父块从 '+trigger+' 拍开始，需要 '+parent+' 拍。锁到 '+unlock+'，多等 '+(unlock-parent)+' 拍。','第五块与父级复用表项，等释放才写。',[parent,unlock]);
    return finish(id?'第五块的最早发射时刻':'从完成位判断父块启动',size+'×'+size+' 子块四个，各通道每拍一点。','父级等两个子块，释放等父子全部完成。',id?'第五块 T'+unlock+' 发射':'父级在 T'+trigger+' 启动。');
  }
  if(key==='15/0'){
    const pred=Array.from({length:8},(_,x)=>80+x*3),source=pred.map(x=>x+(v?-3:2));
    const e=source.map((x,i)=>x-pred[i]),row=sum(e),dc=row*8,q=Math.round(dc/16),r=q*16/64;
    Object.assign(data,{pred,source,e,row,dc,q,r});
    push('预测相减',source+' 减去 '+pred+' 得 '+e,'八个减法器锁存首行残差。',e);
    push('行列求和',e.join('+')+'='+row+'，8×'+row+'='+dc,'转置缓存按列读取八行的直流项。',[row,dc]);
    push('量化与逆量化',dc+'÷16='+q+'，乘回 16 再除 64，得到 '+r,'仅保留直流项，广播到全块。',[q,r]);
    const rec=pred.map(x=>x+r);
    push('重建',pred+' 逐点加 '+r+' 得 '+rec,'加法器输出重建首行。',rec);
    return finish('整块直流与重建','每行均为 '+source+'，上邻为 '+pred,'垂直复制，八行重复，未归一化直流，量化步长 16。','直流等级 '+q+'，重建首点 '+rec[0]+'。');
  }
  if(page===15||page===17){
    const n=page===17?4:1,patterns=n===4?[8,24,24,24,32]:[8,8,8,8],count=n===4?3:5;
    Object.assign(data,{n,count,patterns});
    let work=0,wait=0;
    for(const [method,num] of [['TT',n===4?1:2],['BT',n===4?1:2],['QT',1]]){
      const cycles=n*num*256/lanes;
      work+=cycles;
      push(method+' 有效读',n+'×'+num+'×256÷'+lanes+'='+cycles+' 拍。','只累计 valid 与 ready 同时置位的输入。',[cycles,work]);
    }
    for(const gap of patterns){
      wait+=gap;
      push('计入冻结','再停 '+gap+' 拍，累计 '+wait+' 拍。','模拟外部暂停，有效计数保持。',[work,wait]);
    }
    const end=work+wait,tail=8+256/lanes;
    push('最后一项','读完 '+end+'，再等 8 拍并写 '+256/lanes+' 拍。','写回和排空重叠，尾部只计一次。',[end,tail]);
    return finish('核对总跨度与利用率',n+' 候选，每个 '+count+' 份 256 点工作量，吞吐 '+lanes+' 点/拍。冻结 '+patterns+' 拍。',
      '这里独立注入指定暂停，变更吞吐时冻结时长保持不变。','总计 '+(end+tail)+' 拍，有效占比 '+(100*work/(end+tail)).toFixed(2)+'%。');
  }
  if(page===16){
    const groups=[[16,16,16,16,32,32],[32,32,32,32],[64]];
    const answers=groups.map((sizes,i)=>{
      let addr=0;
      const tasks=sizes.map(a=>{
        const start=addr/lanes,d=a/lanes,first=start+3*d+13;
        const item={addr,first,end:first+d};addr+=a;
        return item;
      });
      if(id===0&&i===0)tasks.forEach(({addr,first,end},k)=>push('TT 第 '+(k+1)+' 段',
        '地址 '+addr+'～'+(addr+sizes[k]-1)+'，首写 '+addr/lanes+'+3×'+sizes[k]/lanes+'+13='+first,
        '写口预约 ['+first+','+end+')。',[addr,first,end]));
      if(id){
        const k=id===1?0:sizes.length-1,r=tasks[k];
        push(['TT','BT','QT'][i]+(id===1?' 首项':' 末项'),r.addr/lanes+'+3×'+sizes[k]/lanes+'+13='+r.first+'，结束于 '+r.end,'按通道独立锁存，首写与完成分开。',[r.first,r.end]);
      }
      return tasks;
    });
    data.answers=answers;
    return finish(['连续地址与写口间隙','三个首写时刻','末组完成边界'][id],'TT、BT、QT 点数依次为 '+groups.map(x=>x.join('/')).join('；')+'。每拍 '+lanes+' 点。','各自连续读，读 d 拍，延迟 3d+13 后写 d 拍。',id===0?'第五段在 T'+answers[0][4].first+' 首写，间隔 '+(answers[0][4].first-answers[0][3].end)+' 拍。':
      id===1?'首写拍 '+answers.map(x=>x[0].first):'三路写完边界 '+answers.map(x=>x.at(-1).end));
  }
  const orders={
    12:[32,16,16,16,16,8,8,8,8,16,16],
    13:[8,8,16,16,8,8,16,16,16,16,32],
    14:[8,16,16,16,8,8,16,16,16,8,32],
    18:[8,8,16,16,16,16,32,16,8,8,16]
  };
  const pages=key==='14/1'?[13,14]:[key==='13/2'?14:page];
  data.rows=[];
  const results=pages.map(n=>{
    const jobs=[];data.rows.push(jobs);
    let i=0,o=0,work=0,mask=0;
    const writes=[];
    for(const [k,size] of orders[n].entries()){
      const d=size*8/lanes,l=3*d+13,start=Math.max(i,o-l),a=start+l,end=a+d;
      jobs.push({k,i,o,d,l,start,a,end});
      const expr='d='+d+'，L=3×'+d+'+13='+l+'，S=max('+i+','+o+'−'+l+')='+start;
      const action='读 ['+start+','+(start+d)+')，写 ['+a+','+end+')。';
      const read='入口等 '+(start-i)+' 拍，',gap='写口'+(k?'空档':'填充')+' '+(a-o)+' 拍。';
      mask|=1<<k;
      push((pages.length>1?(n===13?'甲':'乙'):'')+'第 '+(k+1)+' 项',expr,action+read+gap+(key==='18/2'?' 末组写后有效位 0x'+mask.toString(16):''),[i,start,a,end]);
      work+=d;i=start+d;o=end;writes.push(end);
    }
    const pending=writes.filter(b=>b>i).length;
    if(key==='18/2')push('读完释放','T'+o+' 掩码 '+mask.toString(16)+'，T'+(o+1)+' 清零。','读者确认后才可回收。',[mask,0]);
    const result=['输入结束 T'+i,'有效 '+work+'，停发 '+(i-work),'写完 T'+o+'，写口利用率 '+(work*100/o).toFixed(2)+'%'][id];
    return result+'，停读时还有 '+pending+' 项，排空 '+(o-i)+' 拍。';
  });
  return finish(({12:['QT 后接 BT','末写反推许可','有效写与空档'],13:['从小块到中块','第五项与写冲突','发射与返回配对'],14:['面积减半的代价','同工作量换序','拆开写口尾段'],18:['交叠五分支','两次回推','完成掩码与释放']})[page][id],
    pages.map(n=>orders[n].map(d=>d*8).join('、')).join(' 对比 ')+' 点，吞吐 '+lanes+' 点/拍。',
    '单读口、单写口。I 与 O 为上次读写结束边界，初值均为 0。L=3d+13，S=max(I,O−L)。每步预约一项，数列为 I、S、首写、末写边界。',results.join(' / '));
}
if(typeof module!=='undefined')module.exports=calcSchedule;
