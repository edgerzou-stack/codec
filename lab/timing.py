"""Decode original cycle intervals without loading Plotly or executing page scripts."""

import json
import re


def _gantt(text):
    # Derive the chart scale from its ticks. The 4 px control marker is
    # decorative and terminates at the first bar, not a four-cycle event.
    ticks = re.findall(r'class="axis-label" style="left: ([\d.]+)px;[^>]+>T=(\d+)', text)
    (x0, t0), (x1, t1) = [(float(x), int(t)) for x, t in ticks[:2]]
    scale = (x1 - x0) / (t1 - t0)

    def clock(x):
        if abs(x - round(x)) > 1e-6:
            raise ValueError("甘特图坐标未落在整数周期")
        return round(x)

    rows = text.split('<div class="row-container">')[1:]
    if len(rows) != 8:
        raise ValueError("预期两组各四种尺寸")
    for i, row in enumerate(rows):
        name, count = re.search(r'>(CU\d+) \((\d+) 组\)', row).groups()
        blocks = re.findall(r'class="wf-bar" style="left: ([\d.]+)px; width: ([\d.]+)px;', row)
        if len(blocks) != int(count):
            raise ValueError("甘特图事件数量变化")
        bars = []
        for index, (x, width) in enumerate(blocks, 1):
            start = clock((float(x)-x0)/scale + t0)
            end = start + clock(float(width)/scale)
            bars.append([start, end, f"{name} 第 {index} 组"])
        yield {"name": ("双约束 " if i < 4 else "理想 ") + name, "bars": bars}


def _compare(text):
    # Refuse formula changes instead of silently applying old coefficients.
    formula = re.sub(r'\s+', '', text)
    for term in ('in_dur=area/8;', 'delay=in_dur*3+13;', 'out_dur=in_dur;',
                 'in_start=Math.max(t,last_out_end-delay);', 'out_start=in_start+delay;',
                 'out_end=out_start+out_dur;', 'last_out_end=out_end;', 't=in_start+in_dur;'):
        if term not in formula:
            raise ValueError("比较页调度定义已变更，需重新核对 " + term)
    for number in (1, 2):
        start = re.search(rf'const s{number}_data\s*=\s*', text).end()
        sequence, _ = json.JSONDecoder().raw_decode(text, start)
        input_bars, output_bars = [], []
        sent = received = 0
        for index, (shape, area) in enumerate(sequence, 1):
            if area % 8:
                raise ValueError("子块不能按每拍八样本整除")
            duration = area // 8
            delay = duration * 3 + 13
            issue = max(sent, received - delay)
            ready = issue + delay
            if issue > sent:
                input_bars.append([sent, issue, "输入停顿"])
            sent = issue + duration
            received = ready + duration
            label = f"#{index} {shape}"
            input_bars.append([issue, sent, label])
            output_bars.append([ready, received, label])
        yield {"name": f"序列 {number} 输入", "bars": input_bars}
        yield {"name": f"序列 {number} 输出", "bars": output_bars}


def _plot(text):
    start = re.search(r'Plotly\.newPlot\(\s*"[^"]+",\s*', text).end()
    traces, _ = json.JSONDecoder().raw_decode(text, start)
    lanes = {}
    for trace in traces:
        if trace["type"] != "bar" or trace["orientation"] != "h":
            raise ValueError("仅处理水平分段时序图")
        if not len(trace["base"]) == len(trace["x"]) == len(trace["y"]):
            raise ValueError("时序数组长度不一致")
        phase = trace["name"]
        for lane, start, width in zip(trace["y"], trace["base"], trace["x"]):
            if width:
                lanes.setdefault(lane, []).append([start, start + width, phase])
    # Some historical Delay bars intentionally occupy the same x range as
    # Output. Give Delay its own lane so playback never clips either interval.
    for name, bars in sorted(lanes.items(), key=lambda item: min(item[1])[0]):
        delays = [b for b in bars if 'Delay' in b[2]]
        yield {"name": name, "bars": sorted(b for b in bars if b not in delays)}
        if delays:
            yield {"name": name + " · 潜伏期", "bars": delays}


def timeline(number, text):
    """Return integer, half-open clock intervals for the eight timing pages."""
    if number == 5:
        tracks = list(_gantt(text))
        note = "由原图刻度与条带坐标还原，首条左端即控制到达点。两组并列比较。"
    elif number in (13, 14):
        tracks = list(_compare(text))
        note = "读取原页两组尺寸，按 calculateSchedule 重算输入、气泡和输出。显示单位为时钟周期。"
    elif number in (12, 15, 16, 17, 18):
        tracks = list(_plot(text))
        note = "按原图 base 起点和 x 宽度回放，空白代表原图无条带。"
        if number in (15, 17):
            note += "潜伏期与输出重叠，另列伴随轨道，不能直接累加。"
        if number == 16:
            note += "原图 37 拍标线并非三组首输出的共同起点。"
    else:
        raise ValueError(f"第 {number} 页无原始时序图")
    return {"title": chapters()[number][0], "note": note, "tracks": tracks}


def chapters():
    """Chapter title, datapath, quantitative walkthrough and limits."""
    return {
        5: [
            "CTU 多尺度启动与决选屏障",
            "把一个最大编码单元的决策工作分到四条尺寸通道。最小单元按空间顺序发射，相邻四个子块与覆盖同一位置的父块构成一组。父块必须等到前两个子块完成才能启动，下一组又要等到本组父子结果全部可见。前者约束读控制信息的时间，后者约束何时可以提交决选并复用该组状态。",
            "前四个 CU8 各占 64 拍，第 128 拍启动 CU16，至 384 拍才完成。于是第 256 拍起小块通道空等 128 拍。把同一规则递推到更大尺寸，首个 CU32 从 768 拍运行到 1792 拍，CU64 在 3584 拍启动，结束边界是 7680 拍。",
            "下半组让四条通道从零同时运行，每条累计 4096 拍。差出的 3584 拍给出在这组假设下可能压缩的等待量。评估能否提前发射时，要检查分支状态能否独立保存、谁读取旧结果以及最后一次读取以后才可释放的缓存容量。"
        ],
        12: [
            "连续送块与输出端的空洞",
            "按原图的四叉、二叉、三叉分组顺序，观察同一条亮度通路如何串行接收十一项工作。每行依次标出接收样本、内部处理以及送出结果的时间。相邻行可以一个在输入、另一个在输出。只有占用同一端口的区间才需要互斥，不能把所有行的长度加起来当作处理总时间。",
            "首块在前 32 拍接收，内部等待 77 拍，输出覆盖第 109 到 141 拍之前。首个二叉子块在第 80 拍开始接收，恰好把输出接在 141 拍。第 205 拍转入三叉小块，最后一个小块在 237 拍结束，而首个三叉大块到 261 拍才输出。",
            "这个 24 拍空洞表明分组之间对齐仍不能保证组内连续。末次写回止于 293 拍。请分开统计输入空闲与输出空闲，两者可能与其他计算重叠。图中没有缓存读写端口和子块就绪信号，无法据此断定全部等待的实际成因。"
        ],
        13: [
            "跟随发送指针找出气泡",
            "将相同的十一块按两种队列次序送入流水线。输入指针记录上一个块的结束边界，输出指针记录结果端最早可用的时刻。若下一个小块按当前时间立即接收，结果可能抢先到达仍在输出大块的通路。调度器将输出可用时刻减去小块的启动延迟，以此限制最早发射时间。",
            "第一组前四块合计输入 48 拍。第四块从第 32 拍开始，经过 61 拍到达输出端，写到第 109 拍。第五块仅需 37 拍就能抵达输出端，最早只能在 72 拍启动。把播放进度停在第 48 至 71 拍，观察输入被阻塞而输出仍可继续。",
            "旧动画按每拍十毫秒安排元素出现，气泡文字还会额外延后两百毫秒。阅读硬件行为时以这里的时钟边界为准。新增输出轨用原函数的延迟式复算，可通过同一编号追踪发送与返回，不代表新增了一组波形测量。"
        ],
        14: [
            "固定工作量比较两种次序",
            "先把每个矩形块的宽高相乘，再除以每拍八个样本，得到输入占用拍数 d。输出也占用 d 拍，从首次输入到首次输出间隔三倍 d 再加十三拍。两种排列都含四个小块、六个中块与一个末尾大块，保持面积和输出资源不变，因而适合比较发送次序引起的停顿。",
            "四个小块输入用 32 拍，六个中块用 96 拍，末块用 32 拍，合计 160 拍。中块换小块时启动延迟从 61 降到 37 拍。序列一增加一次 24 拍等待，序列二增加两次。末块的排空再占 109 拍，所以最后输出分别止于 293 和 317 拍。",
            "从输入轨末端量到输出轨末端，才能看到最后一块尚未排空的时间。这个调度只保证输入串行、输出有序且不冲突。实际更换块次序还要核对子块依赖以及候选上下文是否允许重排，不能直接据此更改发送策略。"
        ],
        15: [
            "拆开输入停顿与计算潜伏期",
            "该图将三叉水平、垂直子块放在前面，然后处理二叉子块，最后接收完整块。每一行先查有没有显式等待，再看输入区间和输出区间。图中潜伏期条带从输入结束处开始，却会覆盖该块的输出。因此在回放中把它单独列出，防止将并行发生的工作重复计时。",
            "从第 16、56、72、120 拍开始的四次输入停顿各持续 8 拍。有效输入共 160 拍，加上这 32 拍等待，输入端在第 192 拍结束。末块潜伏期标为第 192 至 232 拍，实际绘制的输出从第 200 拍起持续 32 拍，恰好也在 232 拍结束。",
            "这里可以核对每个子块的发送边界和总跨度。原图将尺寸切换与依赖等待合并标记，缺少分别记录的就绪条件。若要定位瓶颈，应同时采集上游有效、下游允许和依赖解除的时刻，不能仅凭条带颜色归因。"
        ],
        16: [
            "核查 CU8 的首输出对齐",
            "把三种划分当作从同一时间原点开始的独立试验，分别寻找各组最早的输出条带。四叉组一次接收整个面积，二叉组分成四项，三叉组先安排较小的项。输入颗粒越细，单项接收越早结束，第一项抵达结果端的时刻也会变化。分组间共享时间坐标并不表示它们可同时占用一个写口。",
            "四叉块接收 8 拍再等待 29 拍，首次输出在第 37 拍。二叉首项是 4 加 21，在第 25 拍输出。三叉首项是 2 加 17，在第 19 拍输出。第 37 拍恰好又是二叉第四项和三叉第六项开始输出的时间。",
            "原图标注把第 37 拍解释为所有模式输出起点，这一点与原数组不符。按末项输出结束比较，四叉止于 45 拍，另外两组止于 41 拍。对齐判据必须明确针对首项、末项还是整组完成，并限定在本页尺寸和吞吐配置内。"
        ],
        17: [
            "四候选交织下的尾部等待",
            "把候选编号和子块编号一起看，才能区分同一候选的不同部分与相同位置的不同候选。四个三叉候选先各自送入第一部分，然后前三个候选继续处理较大部分，最后一个候选稍后跟进。这样可以利用其他候选填充等待，但必须分别保留部分代价和返回结果对应的标签。",
            "前四个小块共占 32 拍，接下来的三个中块将输入推到第 80 拍。图中显式停顿依次为 8、24、24、24 和 32 拍，合计 112 拍。三叉、二叉和完整块各自有效输入 128 拍，最后一次输入在第 496 拍结束，输出延续到 536 拍。",
            "末次完整块的潜伏期从 496 拍延续到 536 拍，与最后 32 拍输出相交。对比其他调度时要固定候选数和每个候选的分块集合。只有在确认并存状态的容量、写回冲突以及结果释放时机后，才能判断交织是否值得。"
        ],
        18: [
            "交叠调度的两处输入空档",
            "这条调度把水平和垂直方向的首个小块放在前面，紧接二叉首块与三叉中块，随后插入完整块，最后补齐剩余子块。跟踪每个方向的分块编号，可以看到同一候选的部分结果跨过了其他候选的处理区间。分支代价因此需要保留到最后一个相关子块返回。",
            "完整块从第 80 拍接收到 112 拍，结果覆盖第 189 到 221 拍之前。接下来的水平二叉块首输出延迟为 61 拍，若紧跟输入会过早抵达，因此从 160 拍才接收。它结束输入后，下一小块又要等到第 200 拍。两处空档分别为 48 和 24 拍。",
            "合计 160 拍有效输入、72 拍输入等待，末块另有 61 拍排空，最终为 293 拍。这个总数与另一种排列相同，但末块大小和中途空档不同。回放可核对输出顺序，不能从中恢复未记录的队列深度或各子块实际依赖信号。"
        ]
    }
