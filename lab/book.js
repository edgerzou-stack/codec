'use strict';
const $=id=>document.getElementById(id);
const select=s=>document.querySelector(s);
const all=s=>[...document.querySelectorAll(s)];
const book=JSON.parse($('corpus').textContent);
const groups={'预测与残差':[6,3,4,5,20,19],'率失真决策':[10,8,9,11],'流水线对照':[13,14,12,15,16,17,18],'熵编码与环路':[1,21,2,22],'码率与缓冲':[7]};
const order=Object.values(groups).flat();
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const two=n=>String(n).padStart(2,'0');
let page=order[0];
const colors=['#74d5bd','#9dc2f2','#f6c279','#d7a6ed','#bcd992','#ff998c'];
const textIndex={};
for(const i of order){
  const scratch=document.createElement('template');
  scratch.innerHTML=book[i].sections.map(s=>s.name+' '+s.html+' '+s.paths.flat().join(' ')).join(' ');
  textIndex[i]=[book[i].title,book[i].intro,book[i].hardware.title,book[i].hardware.question,book[i].cycles.map(c=>c.question+' '+c.solution).join(' '),book[i].file,scratch.content.textContent].join(' ').toLowerCase();
}
function directory(){
  const q=$('find').value.trim().toLowerCase();
  select('nav').innerHTML=Object.entries(groups).map(([name,ids])=>{
    const list=ids.filter(i=>textIndex[i].includes(q));
    return list.length?'<h3>'+name+'</h3>'+list.map(i=>'<a class="'+(i===page?'on':'')+'" href="#p'+i+'">'+two(order.indexOf(i)+1)+'　'+esc(book[i].title)+'</a>').join(''):'';
  }).join('')||'无匹配章节';
  select('nav').insertAdjacentHTML('beforeend','<h3>配套实验</h3><a href="#basics">14 个交互实验</a><a href="#library">旧版文档库</a>');
}
$('find').oninput=directory;
