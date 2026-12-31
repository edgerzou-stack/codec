<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Codec Lab · 视频编码算法与实现</title><style><!--css--></style></head>
<body><header><a href="#p6" class="brand">▥　CODEC <b>LAB</b></a><span>视频编码算法与实现</span><a href="#basics">14 个实验 ↓</a><a href="legacy.html">旧版目录</a></header>
<div class="shell"><aside><label for="find">22 篇算法讲义</label><input id="find" type="search" placeholder="检索章节和正文"><nav></nav></aside>
<main id="volume"></main></div>
<template id="lessonTemplate">
<div id="eyebrow"></div><h1></h1>
<div id="summary"></div><p id="intro"></p>
<div class="anchors"><a href="#reader">开始推导 ↓</a><a href="#special" id="jumpSpecial">专项动画</a><a href="#hardware">原始架构</a><a href="#scene">概览与时序</a><a href="#worked">算例与约束</a><a href="#legacy">查阅原件</a></div>
<section id="reader"><details class="contents"><summary><b id="readerTitle"></b> · <span id="readerCount"></span></summary><div id="toc"></div></details><article></article></section>
<h2 class="endTitle">本章架构参考 · 原始配置</h2><p id="engineering"></p><div id="references"><div id="special"></div>
<section id="hardware" aria-label="算法与硬件逐拍演示"></section>
<section id="scene">
<div class="cap"><b id="kind"></b><span id="clock"></span></div>
<div id="diagram"></div>
<div class="transport"><button id="play">▶ 播放</button><button id="back" aria-label="后退一步">◀</button><button id="next" aria-label="前进一步">▶</button><button id="start">复位</button><input aria-label="进度" type="range" min="0" id="seek"><select aria-label="速度" id="speed"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select></div>
<div id="caption"></div></section>
<div id="detail"></div></div>
<section id="worked"><h2>跟着数据走一遍</h2><p id="example"></p><div class="call"><b>设计复核</b><p id="check"></p></div></section>
<section id="legacy"><h2>原始资料</h2><a id="source" target="_blank" rel="noopener">查看历史版本与原始控件 ↗</a></section>
<footer><a href="#hardware">↑ 返回架构图</a><a id="nextPage"></a></footer></template>
<template id="labTemplate"><!--experiments--></template>

<script id="corpus" type="application/json"><!--data--></script>
<script><!--js--></script></body></html>
