"""Chapter questions and checks for independent architecture plans."""
from . import plans, wiring, sheet_route, syntax_sheets, scheduler_sheets, pixel_sheets


def attach_hardware(book):
    from . import datapath,frontarch,timingarch
    layouts={**syntax_sheets.build(),**scheduler_sheets.build(),**pixel_sheets.build()}
    assert set(layouts)==set(range(1,23))-{6,17}
    pages={**datapath.build(),**frontarch.build(),**timingarch.build()}
    assert set(pages)==set(range(1,23))
    for number,m in pages.items():
        assert m['nodes'] and m['note'] and m['title']
        assert all(k in ('reg','alu','mem','mux','ctl') and name and role for k,name,role in m['nodes'])
        assert {i for a,b,_ in m['edges'] for i in (a,b)}==set(range(len(m['nodes']))),number
        for values,active,why in m['frames']:
            assert why and values and all(0<=int(i)<len(m['nodes']) for i in values)
            assert all(0<=k<len(m['edges']) for k in active)
            assert all(a in values and b in values for a,b,_ in (m['edges'][k] for k in active))
        assert any(str(v).startswith(('!','~')) for values,_,_ in m['frames'] for v in values.values())
        m['question']=QUESTIONS[number-1]
        if number==17:
            wiring.arbiter(m)
        elif number==6:
            wiring.draw(plans.build()[6],m)
        else:
            sheet_route.draw(layouts[number],m)
        book[str(number)]['hardware']=m


QUESTIONS = [
    '运动差分是 +1。两个阈值判断和一个符号位，会把初始宽度 510 改成多少？',
    '平坦边界左侧是 96，右侧是 108。修正量最多为 3，两个像素各往哪边改？',
    '原像素是 110。候选 1 比候选 0 多花 22 bit，预测更准能否抵消这笔开销？',
    '八个参考点都是 100。插到半像素位置后，与原像素 110 还差多少？',
    '四个 CU8 的代价为 18、21、17、20。它们都算完了，为什么第 5 个还不能读？',
    '亮度样本 104、色度样本 99。亮度选出方向 26 后，色度直接复用它划算吗？',
    '视频以每秒 25 帧发送，目标每秒 200 万 bit。队列里已经压了 260 万 bit，这一帧该分多少？',
    '搜索终点固定不动。换两个预测向量，谁要编码的运动差分更小？',
    '五个槽装着 1、2、3、4、5。记录 3 再次出现，接着又来一项，谁会被挤出去？',
    '剩余预算 10 拍，增强一次要 8 拍。两个候选如何在预算内完成决选？',
    '左邻是 10，上邻是 26。当前块试模式 10 和 15，分别要编码哪些标志？',
    '窄块最后一组在 T236 写完。中块已经开始读，为什么写口仍要空 24 拍？',
    '第 5 项要经过 37 拍才能写。上笔到 T109 才让出端口，T66 能发吗？',
    '两个队列处理相同面积。到第 10 项时，哪一队会多等 24 拍？',
    'H0 的 64 个残差都是 2。读 V0 的同时，H0 的直流量化值如何得到？',
    '从同一个 T0 开始，三分、二分和整块的最后一项都在 T37 开写，谁先结束？',
    'C3 的 P0 已到，P1 正在返回。为什么 P2 要等到 T152 才能发？',
    '整块还在写回，横向三分的尾段已经就绪。它为什么还要等二分任务？',
    '系数 15 除以步长 26 后最接近 1。把码率也算上，保留 1 还是清零？',
    '4×4 残差块的四行依次填满 1、2、3、4。如何从行和得到纵向前两个系数？',
    '当前区间宽 510，码值 300。先判断父块是否划分，再用更新后的码值判断左上子块。',
    '两个重建像素都是 140，误差分别为 4 和 5。同拍命中带 17，怎样避免漏加一笔？'
]
