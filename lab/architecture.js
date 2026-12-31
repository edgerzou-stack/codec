'use strict';
// Each path expands the actual arithmetic of a numbered port. A chain denotes
// combinational sub-operations, not additional pipeline stages.
function arithmeticPath(chapter){
  return ({
    1:{1:'>0|>1',3:'×2|+',6:'LUT',10:'−|+',11:'≪'},
    2:{6:'−|×9',7:'clip',10:'±',11:'−|×3'},
    3:{2:'−|x²',3:'+',6:'λ×R',10:'−|x²',11:'+'},
    4:{5:'×|Σ',6:'×|Σ',7:'+',8:'≫|sat|−',9:'×|Σ',10:'×|Σ',11:'+'},
    5:{2:'J₈',5:'J₁₆',10:'J₃₂',11:'J₆₄'},
    6:{1:'MUX',2:'−|x²|+',9:'Σ|÷2',10:'−|x²|+'},
    7:{1:'÷',2:'÷',3:'±|max',5:'−|÷',7:'÷|+|log',8:'+|−',9:'×',10:'×7|+|÷8'},
    8:{2:'−|abs|Σ',6:'−|abs|Σ',10:'−|x²',11:'λR|+'},
    9:{5:'=×3',6:'=×2',7:'ENC'},
    10:{3:'>',6:'Q',11:'<|SEL'},
    11:{1:'≠|SEL',2:'=×3',5:'⊕',7:'≪15',9:'+',11:'<|SEL'},
    12:{1:'+8',3:'+L',5:'×3|+13',7:'−'},
    13:{1:'×|÷8',2:'×3|+13',5:'−',10:'+L|≥'},
    14:{2:'÷8|×3|+13',5:'−',7:'+8',10:'−|max'},
    15:{2:'Σ8',6:'+',10:'≫4'},
    16:{1:'×3|+13|+S',5:'×3|+13|+S',9:'×3|+13|+S'},
    18:{3:'−37',4:'÷8',5:'×3|+13'},
    19:{1:'Q|≠',4:'×',5:'−|x²',6:'λR|+',8:'0',9:'x²',10:'λR|+'},
    20:{2:'+',3:'+',4:'×64|≫6',6:'−',7:'+',10:'×|Σ',11:'×64|Σ'},
    21:{2:'≥',4:'≪|+',5:'−',6:'−'},
    22:{1:'≫3,−',2:'=|Σ',5:'≫3,−',6:'ΔD|+R',8:'+|sat',10:'ΔD|+R'}
  })[chapter];
}

function intraCircuit(model,drawWire,lib){
  const {box,path,label,op,wire,mux}=lib;
  const ink='#183e57',blue='#145891',ctrl='#754b97',green='#006d61';
  // Top and bottom data paths have their own prediction and cost ports.
  // Inter-lane connections carry mode / enable, never luma sample values.
  const xy=[[48,115],[274,115],[503,115],[752,115],[48,17],[274,312],[503,312],
    [752,573],[48,438],[274,438],[503,438],[752,438]];
  const routes=[
    [[56,81],[56,115]],[[48,48],[25,48],[25,486],[48,486]],
    [[238,49],[255,49],[255,352],[274,352]],
    [[238,163],[274,163]],[[464,163],[503,163]],[[693,163],[752,163]],
    [[935,211],[935,352],[693,352]],[[503,352],[464,352]],
    [[362,392],[362,438]],[[238,486],[274,486]],[[464,486],[503,486]],
    [[693,486],[752,486]],[[598,534],[598,613],[752,613]],
    [[936,534],[936,573]],[[942,613],[962,613],[962,8],[213,8],[213,17]]
  ];
  const sizes=[96,96,96,96,64,80,80,80,96,96,96,96];
  const strokes=routes.map(drawWire).join('');
  const part=i=>{
    const [x,y]=xy[i],h=sizes[i],name=model.signals[i][1];
    let shape='M0 0H190V'+h+'H0Z',inside='';
    if(i===5||i===7)shape='M0 0L190 10V70L0 80Z';
    if(i===0||i===8){
      inside=path('M9 35H181M95 35V64M9 64H181',blue,1.4)+
        label(50,55,i?'左 90':'左 96',15,blue)+label(139,55,i?'上 98':'上 102',15,blue);
    }else if(i===1||i===9){
      inside=label(52,43,i===1?'左 → 10':'左或上',14,blue)+label(52,61,i===1?'上 → 26':'Σ ÷ 2',14,blue)+
        wire([94,38,121,38],blue)+wire([94,57,121,57],blue)+mux(121,48,37,39,'P',blue);
    }else if(i===2||i===10){
      inside=op(30,47,'−',blue,15)+wire([45,47,76,47],blue)+op(92,47,'x²',blue,16)+
        wire([108,47,139,47],blue)+op(155,47,'+',blue,15)+wire([170,47,190,47],blue);
    }else if(i===3||i===11){
      inside=op(30,47,'<',blue,15)+wire([45,47,69,47],blue)+mux(69,47,33,35,'',blue)+
        wire([102,47,126,47],blue)+box(126,31,46,32,blue)+label(150,53,'Q',16,blue)+
        path('M129 63l6 -7 6 7',blue)+wire([172,47,181,47,181,68,30,68,30,62],blue);
    }else if(i===6){
      inside=path('M8 80l8 -10 8 10',blue)+label(95,44,'Y.done ∧ req_DM',15,ctrl);
    }else if(i===5||i===7){
      inside=label(95,44,i===5?'H / DC / DM':'J_DM < J_min ?',15,ctrl);
    }
    return '<g class="part" data-port="'+i+'" transform="translate('+x+','+y+')" role="button" tabindex="0" aria-label="'+name+'">'+
      '<path class="shell" d="'+shape+'"/>'+label(95,21,name,16,ink,700)+inside+
      '<text x="95" y="'+(h-9)+'" class="sample" text-anchor="middle"></text></g>';
  };
  const layers=model.nodes.map(({ids})=>'<g class="assembly">'+ids.map(part).join('')+'</g>').join('');
  const labels=label(542,42,'Y 与 C 并发试算　·　J = (X − P)² + λR',20,ink,700)+
    label(548,68,'λ = 2　｜　方向取自亮度，预测值取自色度',16,ctrl)+
    label(144,104,'Y   输入 X = 104',16,blue)+label(144,427,'C   输入 X = 99',16,blue)+
    label(94,262,'候选顺序',16,ink)+label(147,288,'Y　水平 → 垂直',16,ink)+
    label(143,316,'C　水平 → DC',16,ink)+label(143,344,'　　　 → DM',16,ink)+
    label(777,335,'方向＋有效',15,ctrl)+label(670,600,'DM 代价',15,blue)+
    label(217,616,'比较器反馈旧最优值，首项直接写入',16,ink)+
    label(460,682,'沿后更新 Q　·　下一拍才能用新方向　·　最右侧反馈释放块号',16,ctrl);
  const live=(i,x,y,w)=>'<text data-math="'+i+'" x="'+x+'" y="'+y+'" font-weight="650" font-size="16" fill="'+green+'" text-anchor="middle" data-measure="'+w+'"></text>';
  const equations=live('Y',523,246,295)+live('YQ',830,246,162)+live('gate',485,287,322)+
    live('C',391,568,296)+live('CQ',830,563,164)+live('result',408,646,294);
  return box(38,90,910,178,'#d6e4ec','#f5f9fc',7)+box(38,405,910,170,'#d6e4ec','#f5f9fc',7)+
    '<g class="routing">'+strokes+'</g>'+layers+labels+equations;
}

function intraMath(model,t){
  const driven=i=>model.frames[t][1].includes(i);
  const sample=(i,k=t)=>model.frames[k][0][i];
  const score=(i,X)=>{
    if(!driven(i===2?4:10))return '未发出估价运算';
    // Inputs in the trace are snapshots at the end of the displayed cycle.
    const p=Number(sample(i-1,t-1).split(' ').at(-1));
    const bits=t===2||t===6?1:2;
    const cost=(X-p)**2+2*bits;
    if(!Number.isFinite(p)||sample(i)!=='J='+cost)throw Error('Inconsistent intra score T'+t);
    return '('+X+' − '+p+')² + 2 × '+bits+' = '+cost;
  };
  // The two candidates arrive on successive accepted J transfers. The first
  // initializes the register. The second can only consume the old Q.
  const compare=(edge,inPort,outPort,channel)=>{
    let best=null,updated=false,line=channel+' 有效位 0';
    const history=[];
    for(let k=0;k<=t;k++){
      if(!model.frames[k][1].includes(edge))continue;
      const j=Number(sample(inPort,k-1).split('=')[1]);
      updated=best==null||j<best;
      line=best==null?'首项写入 '+j:j+' < '+best+' · WE='+Number(updated);
      if(updated)best=j;
      if(Number(sample(outPort,k).split(' ').at(-1))!==best)throw Error('Invalid winner '+channel);
      history.push({k,best});
    }
    const last=history.at(-1);
    if(last&&last.k<t)line='Q 保持 '+sample(outPort,last.k);
    return {line,j:best,ready:history.length===2&&last.k<t};
  };
  const y=compare(5,2,3,'Y'),c=compare(11,10,11,'C');
  const pending=String(sample(5)).startsWith('!'),request=pending||driven(7);
  const enable=request&&y.ready;
  const dm=driven(12)?Number(sample(10).split('=')[1]):null;
  if(driven(7)!==enable)throw Error('DM dependencies T'+t);
  return {Y:score(2,104),C:score(10,99),YQ:y.line,CQ:c.line,
    gate:'Y.done='+Number(y.ready)+'　req_DM='+Number(request)+'　EN='+Number(enable),
    result:dm!=null?(dm<c.j?dm+' < '+c.j+'　DM 胜出':c.j+' ≤ '+dm+'　独立项胜出')+'，提交块 0':
      pending?'方向在拍末锁存，插入气泡':'等待 DM 代价与独立项齐备'};
}
if(typeof module!=='undefined')module.exports={arithmeticPath,intraCircuit,intraMath};
