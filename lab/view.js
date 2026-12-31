const el = id => document.getElementById(id);
const fields = [
  ['变换系数 x',-32,32,5,1],['量化参数 QP',4,40,16,1],
  ['码率权重 λ',0,64,4,0.5],['非零概率 p',0.1,0.9,0.5,0.1]
].map(([name,min,max,value,step]) => {
  const label = document.createElement('label');
  label.innerHTML = name+'　<output></output><input type="range">';
  el('controls').append(label);
  const input = label.querySelector('input');
  Object.assign(input,{min,max,step,value,oninput:resetLab});
  return input;
});
let tick, data, timer, selected = 0;
const fmt = n => n.toFixed(2);
function resetLab(){
  stopPlay();
  tick = 0;
  const [x,qp,l,p] = fields.map(f => {
    f.previousElementSibling.value = f.value;
    return Number(f.value);
  });
  data = [x,-3,0,9].map(v => evaluate(v,qp,l,p));
  const {rows,best,delta} = data[0];
  el('result').textContent = best.level;
  el('costs').innerHTML = rows.map(r => '<tr class="'+(r===best?'win':'')+'">'+
    [r.level,fmt(r.d),fmt(r.r),fmt(r.j)].map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('');
  el('tip').textContent = '步长 '+fmt(delta)+'　·　重建值 '+fmt(best.level*delta)+'　·　按未舍入代价判决';
  draw();
}
function draw(){
  const stages = pipeline(data,tick);
  el('pipe').replaceChildren();
  ['候选生成','失真计算','码率估计','代价判决'].forEach((name,i)=>{
    const slot = stages[i], b = document.createElement('button');
    b.className = slot?'busy':'';
    b.setAttribute('aria-pressed',i===selected);
    b.innerHTML = name+'<br>'+(slot?'#'+(tick-i)+' · x='+slot.x:'空闲');
    b.onclick = ()=>{selected=i;draw();el('pipe').children[i].focus()};
    el('pipe').append(b);
  });
  const slot = stages[selected];
  el('probe').textContent = slot ? ['候选等级','D','R (bit)','J'][selected]+'　'+
    slot.rows.map(r=>[r.level,fmt(r.d),fmt(r.r),fmt(r.j)][selected]).join(' / ') : '选中阶段暂无有效输入';
  el('cycle').value = '第 '+tick+' / 7 拍';
  el('out').textContent = '已输出等级　'+(data.slice(0,Math.max(0,tick-3)).map(v=>v.best.level).join(' → ')||'等待首项');
}
function stopPlay(){
  clearInterval(timer);
  timer = null;
  el('play').textContent = '播放';
}
function advance(){
  tick = tick===7 ? 1 : tick+1;
  if(tick===7) stopPlay();
  draw();
}
el('play').onclick = ()=>{
  if(timer) return stopPlay();
  timer = setInterval(advance,650);
  el('play').textContent = '暂停';
};
el('step').onclick = ()=>{stopPlay();advance()};
el('reset').onclick = resetLab;
el('query').oninput = ()=>{
  let n = 0;
  for(const a of el('links').children){
    a.hidden = !(a.textContent+' '+a.getAttribute('href')).toLowerCase().includes(el('query').value.trim().toLowerCase());
    if(!a.hidden) n++;
  }
  el('count').textContent = n+' 篇匹配文档';
};
el('query').oninput();
resetLab();

function gridTable(headers,rows){
  const cells = (row,tag)=>row.map(s=>'<'+tag+'>'+s+'</'+tag+'>').join('');
  const wide=headers.length>5;
  return '<table class="'+(wide?'wide':'')+'"><thead><tr>'+cells(headers,'th')+'</tr></thead><tbody>'+
    rows.map(row=>'<tr>'+row.map((value,i)=>'<td><span class="key">'+headers[i]+'</span>'+value+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
function lesson(id,title,intro,fields,compute,source){
  const section=document.createElement('section');
  section.className='chapter';
  section.id=id;
  section.hidden=true;
  section.innerHTML='<h1>'+title+'</h1><div class="intro">'+intro+'</div>'+
    '<article><div class="params"></div><div class="answer"></div></article>'+
    '<div class="source"><small>依据与适用范围</small>'+source+'</div>';
  el('lessons').append(section);
  const inputs=fields.map(([label,min,max,value,step])=>{
    const node=document.createElement('label');
    node.innerHTML=label+' <output></output><input type="range">';
    const input=node.querySelector('input');
    Object.assign(input,{min,max,step,value,oninput:update});
    section.querySelector('.params').append(node);
    return input;
  });
  function update(){
    const params=inputs.map(input=>{
      input.previousElementSibling.value=input.value;
      return Number(input.value);
    });
    section.querySelector('.answer').innerHTML=compute(...params);
  }
  const defaults=document.createElement('button');
  defaults.textContent='恢复算例';
  defaults.onclick=()=>{inputs.forEach((v,i)=>v.value=fields[i][3]);update()};
  section.querySelector('.params').append(defaults);
  update();
}
