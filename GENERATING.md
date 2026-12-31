# Regenerating documentation assets

All commands below are intended to run from the repository root. The scripts
resolve inputs and outputs relative to their own files, so they do not depend on
the caller's current working directory or on an author's home directory.

## Prerequisites

1. Install Python 3.9 or later and the pinned Python dependencies:

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   python3 -m pip install --upgrade pip
   python3 -m pip install -r requirements.txt
   ```

2. Install the Graphviz `dot` executable for SVG generators.
3. Install Chromium or Google Chrome for `html_to_png.py`.

Verify the two external executables before generating assets:

```bash
dot -V
chromium --version  # or google-chrome --version
```

## Generation commands

| Command | Output |
|---|---|
| `python3 modules/inter_pred/scripts/create_inter_svg.py` | `modules/inter_pred/assets/cu64_inter_inference_strategy.svg` |
| `python3 modules/inter_pred/scripts/generate_rdo_diagrams.py` | `modules/inter_pred/assets/diagram_{1,3,4}_*.svg` |
| `python3 modules/inter_pred/scripts/generate_timing_gantt.py` | `modules/inter_pred/html/inter_rdo_timing_gantt.html` |
| `python3 modules/inter_pred/scripts/html_to_png.py` | `modules/inter_pred/assets/inter_rdo_timing_gantt.png` |
| `python3 draw_vvc_hazard.py` | `modules/rdo/html/rdoq_data_hazard_py.png` |
| `python3 modules/rdo/gen_flow.py` | `modules/rdo/html/rc_arch_flow.svg` |
| `python3 modules/rdo/html/generate_diagrams.py` | Six RDO SVG files beside the script |
| `python3 modules/rdo/html/generate_rc_diagrams.py` | Three rate-control SVG files beside the script |
| `python3 modules/sao/generate_cabac_arch_diagram.py` | `modules/sao/cabac_arch_diagram.svg` |
| `python3 modules/sao/generate_coeff_anim.py` | `modules/sao/cabac_coeff_anim.gif` |
| `python3 modules/sao/generate_range_anim.py` | `modules/sao/cabac_range_anim.gif` |

The remaining Python files in `modules/sao/` are one-time HTML migration tools.
They now locate `cmodel_emc_dashboard.html` beside the script, but should only be
run when deliberately replaying that migration because they edit the dashboard
in place.

After regenerating assets, review the diff before committing:

```bash
git status --short
git diff --check
git diff --stat
```

## 架构图册首页

安装 requirements.txt 后执行 `python3 scripts/build_atlas.py` 生成 index.html。
lab/core.json 与 lab/front.json 描述节点、端口、状态和举例。lab/timing.py
按原图数组、坐标轴或比较页公式还原半开区间。变更旧页时核对按路径排序的页号。
正文只从 lab/chapters 下的独立讲义生成。每节以两个井号、标题、竖线、原资料定位开头。
每个自然段一行，公式行以等号和空格开头，表格逐行以竖线分列。大于号加空格标记一条局部路径，
用竖线交替分隔模块名与连线标签。生成器校验分节、表宽、路径长度和非空字段。
lab/cycles/ 按各篇路径顺序构造数值算例。每个事件记录起拍、结束边界、节点序号、短值、计算说明和状态，区间左闭右开。调整路径时应同步核对节点与算例的对应关系。lab/reader.js 负责逐拍窗口和 FLOW 读写，lab/observations.js 负责各章专项动画。
变换附录复用原始数值矩阵、接口声明、转置映射和条带坐标。旧正文不参与渲染。
check_chapters.py 以源页为对照，检查长段复制、时序区间、成本表与矩阵。此检查无法证明全部语义等价。

## 离线实验页

修改 lab/ 下的模板、样式、模型或视图后执行 `python3 scripts/build_lab.py`，
再用 `python3 scripts/build_lab.py --check` 比较生成结果。旧页标题按路径排序，
更名或增减时同步核对 scripts/build_lab.py 中的映射。运行
`node scripts/test_lab.js` 检查代价与流水。打开 experiments.html 的“RDOQ 单系数”，
在旧版文档库搜索 HMVP 应有两项。回到单系数页，默认播放至第七拍应输出 1、0、0、2，修改 λ 到 12
应回到第零拍且最优等级变为零。

### 只复查一个算例

修复局部问题时，先保留失败的输入、拍号、视口及期望结果。确认 index.html 对应当前代码。浏览器与资源保护配置沿用本机要求，下面列出测试入口。

```sh
node scripts/test_browser.mjs --case p6-e0 --width 375
```

使用页面定位链接中的算例编号和屏宽（320 至 1920 像素）。两个参数须一起提供。脚本只在内存副本中缩小课程目录，确认仅挂载目标章节。对所选算例切换两组输入，检查首拍、T2（短序列取末拍）、中间拍、末拍及回到首拍。p6-e0 在 T2 检查八组矩阵与宽度，末拍检查代价比较。局部验收不覆盖跨章导航、整页负载和全部算例。涉及共享计算、回放或布局时按影响补查，正式交付前在最终页面集中执行下方全套验收。

保留页面标识、检查范围、浏览器和脚本退出状态及外层回执。Assertions complete 表示已执行的断言通过，Browser closed cleanly 表示浏览器正常关闭。还要核对脚本和外层退出码。外层异常时保存首错与回执，按资源规则处理，不自动重投。相同页面、测试和环境的有效检查结果可按项目要求复用。

### 四候选联动样板

在 p17-e0 切换边界方向、拍号、八点组与视图。λ 取 0 到 4，按百分位定价。固定量化下只重算各级 J、说明与排名，写回窗口保持原样。全块预测、残差、重建和 RD 散点为完整输入的预演，已提交段和候选表按当前拍显示。只核此例时可在同一浏览器中重复指定屏宽。

```sh
node scripts/test_rd_datapath.js
node scripts/test_browser.mjs --case p17-e0 --width 1320 --width 850 --width 390
```

### 全套课程验收

在仓库根目录运行以下命令。浏览器测试使用 Node 22 或更新版本，并通过 CHROME 环境变量指定 Chrome 可执行文件，默认调用 chromium。浏览器配置保存在忽略的 build 目录下。在线对照仅通过已配置的 gh 读取固定版本的公开表。

```sh
python3 scripts/build_atlas.py --check
python3 scripts/check_chapters.py
python3 scripts/build_lab.py --check
node --test --test-concurrency=1 scripts/test_*.js
node scripts/test_browser.mjs
node scripts/test_entropy.js --reference
```

前四项可离线运行。浏览器检查在禁网条件下切换章节，检查本地链接、参数上下界、布局、检索和键盘。最后一项需要联网。原始页面无需重新生成。

### 章节硬件实例

在 lab/cycles/datapath.py、frontarch.py 和 timingarch.py 维护各篇的场景。lab/cycles/hardware.py 绑定提问。源编号 6、17 保留专用电路。其余 20 章在 pixel_sheets.py、scheduler_sheets.py、syntax_sheets.py 逐端口定义器件、内部运算和坐标。sheet_route.py 仅计算正交布线，禁穿框和共线覆盖，交叉点没有电气连接。每条有向边带信号名。帧由节点数值、活动边号和算法说明组成。数值前缀 ! 表示等待，~ 表示气泡，= 表示输出。缺省表示当拍未标注，不推断为清零。origin 是窗口首拍。链接 #p15-t16 表示在第 15 个源文件所对应的章节跳到 T16。

用 node scripts/test_sheet_routes.js 检查端口、布线和逐拍探针。用 node scripts/test_browser.mjs --sheets 在 390、850、1320 像素离线核对这 20 章的帧值、活动线、锚点、波形与播放。lab/sheets.js 从同一帧提取所选单元的连线活动位、等待、气泡和相邻采样值。活动位仅表示本拍发生记录，不能当成接口握手。原甘特图表示完整区间，教学窗口只展开其中选定的连续周期。局部算例可独立使用不同输入。

分节问题和解法保存在 lab/cycles/alg_examples.py 与 other_examples.py，按对应章的 cycles 顺序绑定。lab/worked.js 的专用视图使用源文件编号和从零开始的算例序号定位。改变顺序时请同步检查问题、图和时序。专用动态图由 lab/worked.js 分派至原有场景和 coreviews.js、frontviews.js、entropyviews.js、scheduleviews.js。缺少场景会报错。scripts/test_visuals.js 逐拍验证新增场景的渲染与复位。浏览器测试同时覆盖原有例题。链接 #p13-e1-t71 定位第 13 个源文件中的第二个算例，局部时钟 T71。

### 从同一份输入贯通算法和硬件

每个分节算例只有一个播放器。普通算例在 lab/calculator.js 中调用对应的 calc 函数一次。teach 系列函数从此次计算的中间量提取比较项，replay 系列函数将同一批操作映射到各拍。部分调度模型会按实际握手边界重建步骤，先取效果说明再生成时序。修改输入或算法时请同时检查操作数、单位、舍入、评价基准和等待条件。

分段 RD 算例按当前边界方向读取 runs，按模式累计各段的 D、R 和 J。参考资料保持原参数，旧链接与带后缀的复算链接分别定位原题和指定输入。新增算例需要在 scripts/test_teaching.js、scripts/test_replay.js 和 scripts/test_browser.mjs 中验证结果、切换、逐拍跳转与回退。

### 逐拍图与信号图

先核对算例的数据源。算法图用 lab/algorithmDrawing.js 和各组 replay 函数展示中间计算。硬件图在 lab/hardware.js 中按章绑定器件和连线，探针应能从端口追到当拍的数据。只有模型给出级间延迟和分组时才画流水级占用图。分组视角与流水级视角须能指向同一笔写回。

时序图在 lab/reader.js 中跟随算例的播放器。显式停顿走 stallTiming，其余事件经 lab/eventTiming.js 投影到 lab/timingSvg.js。Spec 与调试视图共享采样记录。空白表示缺少观测，不能据此补零或虚构握手。长值在图内使用短编号，查图例还原。以 #p6-e0-t2-a-spec 和 #p6-e0-t2-a-debug 为例，后缀只改变显示方式，输入和当前拍相同。

用 scripts/test_event_timing.js 核对各输入的采样和边界，再用浏览器检查切换时的游标、探针、回退和文字布局。更新配套实验图后先生成 experiments.html，再生成 index.html，最后对两个构建脚本分别执行 --check。

浏览器内存有限时可用 `node scripts/test_browser.mjs --chapter 15` 单独验收第 15 章。每次只挂载指定章节，等待浏览器退出再验下一章。核对各章 REPORT，375 和 1440 像素各应合计 143 节、181 例、362 次切换。硬件探针另测 390、850、1320 像素。单章检查不覆盖跨章状态保留和整书同时挂载的内存峰值。

### 整书加载与回访

正文、目录、检索索引和算例锚点在初次加载时生成。lab/volume.js 用 IntersectionObserver 提前 640 像素加载算例、章末参考区和配套实验。lab/reader.js 的 caseSlot 只保存复算选项和拍号等值，离屏时停止播放器、断开观察器并保留实测高度。新增控件时同步检查 snapshot、恢复逻辑与 dispose，不要让保存的对象继续引用播放器、SVG 或逐拍数组。第 17 章的控制图与算例共享时钟，控制图在屏内时仍需保留源算例。

整书验收使用不带章节过滤的 scripts/test_browser.mjs。先通过原生滚动、链接和回访检查按需加载，再依次检查各算例的完整数据。首屏和滚动记录中的 JS 堆只计脚本内存，进程树峰值另计。滚动采样只代表测试路径。

### 算例信号自检

[信号核对表](SIGNAL_AUDIT.md)逐例列出控制行与采样范围。使用 `node scripts/test_event_timing.js --inventory` 从当前教材重新生成。先在各组 replay 中按运算和调度定义 signals、covered 和 signalNote。in 表示采样沿前稳定的输入或组合条件，q 表示采样沿后的状态。寄存器未写时保留上一值，未初始化数据用 null。禁止把最后一个教学事件推断为接口握手。只有提供了两端条件才分别展示 valid、ready 并校验 fire。原题只有操作区间时，如实标明事件来源。

在 lab/architecture.js 中按信号索引维护组合运算链。新增专用拓扑时同步核对连线两端、控制许可、寄存器反馈和下一拍的可见性。用 scripts/test_architecture.js 检查全部章节，用 SIGNAL_CAPTURE=1 运行浏览器验收可保存 WF8 两种视图和 DM 放行帧。波形时间偏移用于区分沿前、沿后，不表示物理延时。
