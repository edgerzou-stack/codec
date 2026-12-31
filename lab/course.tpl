<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Codec Lab · 视频编码架构实验室</title>
<style><!--style.css--></style>
<header><a href="#basics"><b>▥　CODEC LAB</b></a><a href="index.html">架构图册 ↗</a></header>
<div class="shell"><aside><small>视频编码架构实验室</small><nav aria-label="实验目录"></nav></aside>
<main>
<small id="position"></small>
<section id="scalar" class="chapter">
<h1>这个系数，值得保留吗？</h1>
<p>量化把系数映射到有限的等级。把它舍成零能少写几个比特，却会增大重建误差。拖动 λ，观察哪一刻节省的码率足以抵消失真。</p>
<section class="grid">
<article id="controls"><h2>输入条件</h2></article>
<article><small>最优等级　 /　 LEVEL</small><strong id="result"></strong>
<table><thead><tr><th>等级</th><th>失真 D</th><th>码长 R</th><th>J = D + λR</th></tr></thead><tbody id="costs"></tbody></table>
<p id="tip"></p></article>
</section>
<details open><summary>如何复算这笔代价</summary>
<p>取步长 Δ = 2^((QP−4)/6)，只比较 0、⌊|x|/Δ⌋ 和它的下一个整数，恢复原符号后计算 D = (x−等级 × Δ)²。重复候选只算一次，同分优先小幅值。</p>
<p>假定非零概率为 p。零的码长为 −log₂(1−p)，非零为 −log₂p + 1 个符号位 + ⌊log₂|等级|⌋ + 1 个幅值位。这里用幅值的二进制长度估价，未计边界信息。</p>
<p>试一试默认的 x = 5、Δ = 4、p = ½。等级 1 的失真比零少 24，却多花 2 bit。把 λ 调到 12，两者打平。这里的 λ 表示每 bit 可接受的失真。</p></details>
<article><small>微架构　 /　 4 STAGES</small><h2>跟踪四个系数穿过流水线</h2>
<p>输入顺序为 x、−3、0、9。每拍最多接收一个系数，候选并行计算，无反压。点击阶段查看该拍寄存器中的数据。</p>
<div id="pipe"></div><p id="probe"></p>
<button id="play">播放</button> <button id="step">单步</button> <button id="reset">复位</button>　<output id="cycle"></output>
<p id="out"></p></article>
<p>模型边界　这是独立标量教学模型。概率固定，未模拟扫描位置、CABAC 状态反馈或标准整数变换。周期来自假定的四级流水，未做 RTL 或综合验证。</p>
<p>推导与输入均列在本页。用下节块扫描实验观察独立概率假设的影响。</p></section>
<div id="lessons"></div><section id="library" class="chapter"><small>原始资料　 /　 07 MODULES</small><h2>旧版文档库</h2>
<input type="search" id="query" placeholder="搜索模块、标题或文件名，如 HMVP" aria-label="检索旧文档"><p id="count"></p>
<div class="grid" id="links"><!--library--></div></section>
<div id="pager"></div><footer>Codec Lab　·　CC BY-NC 4.0　·　新版实验可离线使用，部分旧页依赖网络。</footer>
</main></div><script><!--model.js-->
<!--view.js-->
<!--system.js-->
<!--predict.js-->
<!--entropy.js-->
<!--filter.js-->
<!--router.js--></script></html>
