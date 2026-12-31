"""Physical placement for the six arithmetic and syntax demonstrations.

Port numbers follow datapath.py. Coordinates are independent of the order
in which ports fire. The third and fourth numbers are width and height.
"""


def build():
    return {
        # Shift/add runs along the top, bypassing the context read-modify-write
        # cycle at bottom left. Both branches terminate at the interval register.
        1: (
            'CABAC　·　普通位与符号旁路',
            '两次阈值判断共享区间反馈。符号位只更新 Low ← 2 × Low + sign × Range。',
            [
                (52, 120, 188, 108, 'FIFO|MVD', '有符号分量'),
                (302, 120, 196, 108, 'CMP|>0|>1', '幅值双比较'),
                (565, 120, 181, 108, 'REG|sign|V', '符号暂存'),
                (812, 120, 210, 108, 'ALU|≪1|+R·s', '旁路移位加'),
                (52, 315, 188, 110, 'CTRL|0|1|BP', '字段调度'),
                (52, 514, 188, 120, 'MEM|R|W', '上下文状态表'),
                (52, 716, 188, 114, 'ALU|NEXT|MPS', '概率状态转移'),
                (812, 315, 210, 110, 'REG|R|Low', '区间寄存器'),
                (302, 315, 196, 110, 'MUX|b0|b1', '普通位二选一'),
                (302, 514, 196, 120, 'LUT|state|R', 'LPS 段宽'),
                (565, 514, 181, 120, 'ALU|−|+', '低段宽与偏移'),
                (812, 514, 210, 120, 'ALU|<256|≪1', '区间归一化'),
            ],
        ),
        # Separate the budget loop (left) from the service loop (upper
        # right). The lower route can reach the score table before Q finishes.
        10: (
            'WF4　·　预约、服务与按号决选',
            'B > Q 才扣减预算。增强核忙时基础候选可先写槽，但必须等两笔同批代价齐备。',
            [
                (52, 120, 180, 105, 'REG|WF|Y', '工作流配置'),
                (52, 502, 180, 112, 'ACC|−Q|B', '预算余额'),
                (52, 303, 180, 122, 'LUT|WF|Q', '服务时长'),
                (297, 400, 175, 112, 'CMP|B>Q', '严格准入'),
                (297, 609, 175, 116, 'FIFO|ID|J', '待评队列'),
                (547, 395, 181, 122, 'MUX|Q|BP', '预约与分流'),
                (547, 120, 181, 118, 'ALU|RDOQ', '增强量化核'),
                (813, 120, 210, 118, 'REG|ID|J₀', '增强代价'),
                (813, 692, 210, 118, 'MEM|ID|WE', '早到结果表'),
                (547, 692, 181, 118, 'REG|ID|J₁', '基础代价'),
                (297, 120, 175, 118, 'CTRL|−1|=0', '服务倒计时'),
                (813, 395, 210, 122, 'CMP|<|SEL', '候选决选'),
            ],
        ),
        # An MPM hit supplies two different controls: the probability ROM
        # address and the number of equiprobable bypass bits.
        11: (
            'SCABAC　·　信令费用的两条支路',
            '普通位查表与旁路位定标并行。J = ROM[state ⊕ hit] + (旁路位数 ≪ 15)，仅比较信令费用。',
            [
                (57, 126, 188, 106, 'MEM|L|U', '邻居模式'),
                (309, 126, 198, 106, 'ALU|≠|SEL', 'MPM 去重补项'),
                (309, 312, 198, 119, 'CMP|=|=|=', '三项并行匹配'),
                (57, 312, 188, 119, 'REG|ID|mode', '试算模式'),
                (57, 504, 188, 110, 'MEM|state', '上下文快照'),
                (309, 504, 198, 110, 'ALU|⊕', '命中位寻址'),
                (578, 312, 181, 119, 'MUX|idx|rem', '旁路位数'),
                (578, 504, 181, 110, 'ALU|≪15', '旁路定标'),
                (309, 691, 198, 119, 'LUT|128|1R', '普通位费用'),
                (578, 691, 181, 119, 'ALU|+', '合计定点费用'),
                (836, 691, 184, 119, 'REG|WE|J', '当前最小费用'),
                (836, 504, 184, 110, 'CMP|<|SEL', '保优反馈'),
            ],
        ),
        # Matched columns give the nonzero and zero cases equal register
        # boundaries. The bit estimator fans out between their cost stages.
        19: (
            'RDOQ　·　保留与清零双路试算',
            '两路共用邻点上下文。J = 1024 × (系数 − 重建值)² + 60000 × R，回写后才放行下一点。',
            [
                (54, 345, 166, 110, 'REG|EN|X', '当前系数'),
                (54, 530, 166, 118, 'ALU|÷26|Q', '量化去重'),
                (822, 123, 202, 116, 'MEM|R|W', '邻点等级缓存'),
                (54, 123, 166, 116, 'CTRL|RAW|EN', '同址依赖检查'),
                (285, 345, 182, 110, 'ALU|×26', '非零重建'),
                (530, 345, 203, 110, 'ALU|−|x²|≪10', '保留失真'),
                (822, 345, 202, 110, 'ALU|λR|+', '保留代价'),
                (822, 530, 202, 118, 'MUX|<|SEL', '等级决选'),
                (285, 729, 182, 110, 'ALU|0', '清零旁路'),
                (530, 729, 203, 110, 'ALU|x²|≪10', '清零失真'),
                (822, 729, 202, 110, 'ALU|λR|+', '清零代价'),
                (530, 530, 203, 118, 'LUT|R₁|R₀', '估算位数'),
            ],
        ),
        # Horizontal DC flows right. The transpose bank turns the column
        # path back to the left, exposing the even and odd units separately.
        20: (
            '4 × 4 DCT　·　行蝶形与同频读列',
            '行点积右移 6 位后按行写入四个 bank。满四行后同拍读列，奇频与偶频并行保留原始点积。',
            [
                (53, 224, 170, 115, 'MEM|4×4|R', '残差行缓存'),
                (276, 224, 183, 115, 'REG|4×D', '四点行输入'),
                (529, 120, 200, 114, 'ALU|x₀+x₃', '外对和'),
                (529, 326, 200, 114, 'ALU|x₁+x₂', '内对和'),
                (805, 224, 218, 115, 'ALU|+|×64|≫6', '横向直流点积'),
                (805, 510, 218, 142, 'BANK|0|1|2|3', '转置存储'),
                (276, 530, 183, 114, 'ALU|−|−', '奇频镜像差'),
                (276, 768, 183, 114, 'ALU|+|+', '偶频镜像和'),
                (805, 768, 218, 114, 'CTRL|+1|=4', '行有效计数'),
                (529, 649, 200, 114, 'REG|EN|4×D', '同频列寄存'),
                (53, 530, 170, 114, 'ALU|×83|×36|+', '奇频点积'),
                (53, 768, 170, 114, 'ALU|×64|+', '偶频点积'),
            ],
        ),
        # Two loops meet at the bin decision: code/range renormalization
        # returns leftward while tree traversal selects the next context.
        21: (
            'CABAC 解码　·　区间与树状态反馈',
            'V ≥ R − LPS 时选高段并扣去低段宽。码值与宽度一起归一化，子地址另行选择下一上下文。',
            [
                (55, 699, 175, 120, 'FIFO|bit', '输入补位'),
                (55, 316, 175, 114, 'REG|V', '相对码值'),
                (304, 316, 185, 114, 'CMP|V≥cut', '区间边界比较'),
                (564, 316, 186, 114, 'MUX|MPS|LPS', '恢复划分位'),
                (55, 508, 175, 114, 'ALU|≪1|+b', '双路归一化'),
                (304, 508, 185, 114, 'ALU|−|SEL', '相对量修正'),
                (304, 123, 185, 112, 'ALU|R−LPS', '低段宽'),
                (828, 123, 192, 112, 'MEM|ctx|MPS', '概率状态表'),
                (55, 123, 175, 112, 'REG|R', '区间宽度'),
                (564, 123, 186, 112, 'LUT|ctx|R', 'LPS 宽度表'),
                (564, 508, 186, 114, 'CTRL|split|leaf', '树遍历控制'),
                (828, 508, 192, 114, 'REG|push|pop', '子块坐标栈'),
            ],
        ),
    }
