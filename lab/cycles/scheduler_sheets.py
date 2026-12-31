"""Per-port floorplans for the seven scheduling and transform examples.

The tuple index is the signal number in the chapter's cycle trace. Coordinates
describe top-left corners, so the routes can attach to the actual pin edges.
"""


def build():
    return {
        # The child path forks at CU8. Its sum reaches the comparator directly,
        # but the valid mask must also launch CU16 before we can free the slot.
        5: ('四尺度记分板与区域复用',
            '两子齐备启动 CU16，四子和父项都完成后比较并释放区域',
            [
                (60, 120, 180, 110, 'REG|EN|ID', '区域与子号'),
                (310, 120, 190, 110, 'CTRL|FREE|EN', '区域切换'),
                (580, 120, 180, 110, 'ALU|Σ64|J₈', 'CU8 点代价'),
                (820, 120, 200, 130, 'BANK|4×J|Σ', '四子代价表'),
                (560, 320, 220, 110, 'REG|SET|V[3:0]', '子完成位图'),
                (290, 320, 200, 110, 'ALU|Σ256|J₁₆', 'CU16 点代价'),
                (290, 510, 200, 110, 'REG|WE|J₁₆', '父项结果'),
                (710, 510, 250, 110, 'MUX|<|MIN', '父项与四子和'),
                (580, 720, 180, 110, 'CMP|≥2|EN', '双父许可'),
                (810, 720, 210, 110, 'ACC|+1|Q', '父完成计数'),
                (300, 720, 210, 110, 'ALU|Σ1024|J₃₂', 'CU32 核'),
                (60, 720, 180, 110, 'ALU|Σ4096|J₆₄', 'CU64 核'),
            ]),
        # A sample travels around the upper right corner. The reservation math
        # follows a separate path below it. They meet only at the valid gate.
        12: ('窄块与中块共用一个写口',
             '下一中块首写 T200 + (3 × 16 + 13) = T261，空档不递增有效写计数',
             [
                 (60, 120, 200, 130, 'FIFO|TT|RD', '输入任务队列'),
                 (320, 130, 180, 110, 'ALU|+8', '组地址前进'),
                 (560, 130, 190, 110, 'REG|EN|8×Q', '并行样本'),
                 (810, 120, 210, 130, 'ALU|T|+L', '返回拍计算'),
                 (810, 320, 210, 120, 'MEM|ID|S,d', '中块预约表'),
                 (550, 320, 200, 120, 'ALU|×3|+13', '延迟 L'),
                 (310, 320, 180, 120, 'REG|S+L|Q', '首写时刻'),
                 (60, 320, 180, 120, 'ALU|−T', '距首写拍数'),
                 (810, 540, 210, 130, 'FIFO|ID|GRP', '返回队列'),
                 (340, 540, 240, 130, 'CTRL|DUE|AND|WE', '到期与有效'),
                 (60, 550, 210, 110, 'MUX|EN|8×W', '共享写端口'),
                 (60, 740, 210, 110, 'ACC|+1|WE|Q', '有效写累计'),
             ]),
        # The shape and its tag separate at the input. An old result may still
        # reach the independent exit on a cycle when the issue path is frozen.
        13: ('队首发射与写口日历',
             '首组需满足 T + L ≥ O。T72 发射后，八组连续读，旧结果独立返回',
             [
                 (60, 120, 190, 130, 'FIFO|TAG|W,H', '形状队列'),
                 (310, 130, 190, 110, 'ALU|W×H|÷8', '占用拍数 d'),
                 (570, 130, 190, 110, 'ALU|×3|+13', '估算延迟'),
                 (830, 130, 180, 110, 'REG|WE|L', '队首延迟 L'),
                 (60, 370, 190, 110, 'REG|HOLD|ID', '第五项标签'),
                 (780, 360, 230, 130, 'ALU|O−L|S', '最早启动拍'),
                 (830, 580, 180, 110, 'REG|WE|O', '末写边界'),
                 (570, 570, 200, 130, 'MEM|RD|WR', '写口日历'),
                 (60, 580, 200, 110, 'MUX|EN|8×R', '八点读口'),
                 (330, 580, 180, 110, 'CTRL|GO|+1', '首组与续读'),
                 (320, 360, 230, 130, 'CMP|T+L|≥O', '首写冲突检查'),
                 (60, 780, 200, 110, 'REG|V|ID', '旧任务出口'),
             ]),
        # The two streams are independent. Only their waiting totals converge.
        14: ('同面积任务的两种发射顺序',
             '甲与乙分别回送换项信号。正延迟差计入冻结，额外等待 = 乙累计 − 甲累计',
             [
                 (60, 130, 180, 110, 'LUT|ID|ROM', '甲任务序列'),
                 (300, 130, 180, 110, 'REG|W|H', '甲形状锁存'),
                 (540, 120, 220, 130, 'ALU|÷8|×3|+13', '甲读写延迟'),
                 (820, 130, 200, 110, 'MUX|V|GRP', '甲有效组'),
                 (550, 500, 200, 110, 'ACC|+1|EN|Q', '甲冻结累计'),
                 (810, 500, 210, 110, 'ALU|B−A', '乙多等拍数'),
                 (550, 310, 200, 120, 'REG|L₀|L₁', '甲前后延迟'),
                 (820, 310, 200, 120, 'ALU|+8', '甲读地址'),
                 (60, 720, 180, 110, 'LUT|ID|ROM', '乙任务序列'),
                 (300, 720, 180, 110, 'REG|W|H', '乙形状锁存'),
                 (540, 710, 220, 130, 'ALU|L₀−L₁|max0', '乙停发拍数'),
                 (820, 720, 200, 110, 'CTRL|DEC|GO', '乙冻结与发射'),
             ]),
        # Fold across the H/V banks. The column accumulator has a local Q
        # feedback, different from the long segment-completion dependency.
        15: ('分库转置与直流归约',
             'V 写入与 H 读出并行。列和反馈八次，H0 末组写回后才复用 H 库',
             [
                 (60, 120, 190, 130, 'FIFO|H,V|ID', '方向与分段'),
                 (310, 130, 180, 110, 'MUX|SEL|8×R', '亮度读口'),
                 (550, 120, 200, 130, 'ALU|Σ4|Σ2|+', '八点行加法树'),
                 (810, 120, 210, 150, 'BANK|H|V', '转置双缓冲'),
                 (60, 350, 190, 110, 'REG|TAG|CLR', '归约方向'),
                 (310, 350, 180, 110, 'REG|WE|Q', '列部分和'),
                 (550, 330, 200, 150, 'ACC|+Σ|Q', '列累加反馈'),
                 (810, 350, 210, 110, 'MUX|H|V', '异库行和读出'),
                 (60, 580, 190, 110, 'REG|EN|TAG', '输出标签'),
                 (310, 580, 180, 110, 'REG|DC|AC', '频域系数'),
                 (550, 580, 200, 110, 'ALU|≫4', '步长十六量化'),
                 (810, 570, 210, 130, 'MEM|WE|DONE', '分段写回'),
             ]),
        # Three physically separate example lanes share a time axis only.
        16: ('三种分割的独立写回路径',
             '各路首写 A = S + 3d + 13，写满 d 组后才换项。末项同在 T37 起写',
             [
                 (70, 120, 230, 130, 'MEM|S|d', 'TT 分段表'),
                 (70, 320, 230, 120, 'ALU|×3|+13|+S', 'TT 首写拍'),
                 (70, 520, 230, 110, 'MUX|DUE|V', 'TT 组有效'),
                 (70, 710, 230, 120, 'REG|A|A+d', 'TT 写边界'),
                 (430, 120, 230, 130, 'MEM|S|d', 'BT 分段表'),
                 (430, 320, 230, 120, 'ALU|×3|+13|+S', 'BT 首写拍'),
                 (430, 520, 230, 110, 'MUX|DUE|V', 'BT 组有效'),
                 (430, 710, 230, 120, 'REG|A|A+d', 'BT 写边界'),
                 (780, 120, 230, 130, 'MEM|S|d', 'QT 整块参数'),
                 (780, 320, 230, 120, 'ALU|×3|+13|+S', 'QT 首写拍'),
                 (780, 520, 230, 110, 'MUX|DUE|V', 'QT 组有效'),
                 (780, 710, 230, 120, 'REG|A|A+d', 'QT 写边界'),
             ]),
        # The TT dependency test and the projected write meet at the issue
        # gate. The lower QT return path advances during TT backpressure.
        18: ('尾段依赖与共享写口预约',
             'TT_H 需等 BT_H 在 T237 释放写口，最早 T200 发射。QT 同时继续写回',
             [
                 (60, 240, 180, 130, 'FIFO|H,V|P2', '分支队列'),
                 (310, 120, 180, 110, 'REG|P0|P1', '前段完成位'),
                 (550, 120, 210, 110, 'MEM|O|WE', '预约快照'),
                 (810, 120, 210, 110, 'ALU|O−L', '首读下界'),
                 (310, 390, 180, 110, 'ALU|÷8', '分组数 d'),
                 (550, 390, 210, 110, 'ALU|×3|+13', '尾段延迟 L'),
                 (550, 570, 210, 110, 'REG|T+L|Q', '预计首写'),
                 (810, 380, 210, 130, 'CTRL|≥O|GO', '尾段读许可'),
                 (60, 760, 190, 130, 'BANK|QT|RD', '整块结果库'),
                 (320, 770, 180, 110, 'ACC|+1|WE|Q', 'QT 写组计数'),
                 (550, 770, 210, 110, 'MUX|V|8×W', '八点共享写口'),
                 (810, 570, 210, 110, 'MUX|EN|8×R', 'TT 尾段读口'),
             ]),
    }
