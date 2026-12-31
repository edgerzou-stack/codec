"""Authoring format and numerical appendices for the hardware reader."""
import json
from html import escape
import re
from pathlib import Path
from bs4 import BeautifulSoup

DRAFTS=Path(__file__).resolve().parents[1]/'lab'/'chapters'

def table(rows):
    assert len(rows)>1 and all(len(row)==len(rows[0]) for row in rows),rows
    result=['<div class="plate"><table>']
    for i,row in enumerate(rows):
        tag='td' if i else 'th'
        result.append('<tr>'+''.join(f'<{tag}>{escape(str(cell))}</{tag}>' for cell in row)+'</tr>')
    return ''.join(result)+'</table></div>'

def compose(n):
    source=(DRAFTS/f'{n:02}.txt').read_text()
    sections=[]
    for paragraph in re.split('^## ',source,flags=re.M):
        if not paragraph.strip():
            continue
        title,*lines=paragraph.strip().splitlines()
        name,ref=map(str.strip,title.split('|',1))
        html=[]
        paths=[]
        rows=[]
        for raw in lines+['']:
            line=raw.strip()
            if line.startswith('|'):
                rows.append([c.strip() for c in line.strip('|').split('|')])
                continue
            if rows:
                html.append(table(rows))
                rows=[]
            if not line:
                continue
            if line.startswith('> '):
                route=[c.strip() for c in line[2:].split('|')]
                assert 5<=len(route)<=13 and len(route)%2 and all(route),(n,name,line)
                paths.append(route)
            elif line.startswith('= '):
                html.append('<div class="math">'+escape(line[2:])+'</div>')
            else:
                html.append('<p>'+escape(line)+'</p>')
        assert paths and html and ref,(n,title)
        sections.append(dict(name=name,ref=ref,html=''.join(html),paths=paths))
    assert len(sections)>=3,n
    return sections

def flow_data(doc):
    flows={}
    for canvas in doc.select('[id^=gantt-canvas-flow]'):
        rows=[]
        for row in canvas.find_all('div',recursive=False)[1:]:
            bars=[]
            for node in row.select('[title]'):
                x,w=map(int,re.search(r'left:(\d+)px; width:(\d+)px',node['style']).groups())
                assert x%5==w%5==0 and w>0 and (not bars or bars[-1][1]<=x//5)
                bars.append([x//5,(x+w)//5,node['title']])
            rows.append(dict(name=row.div.get_text(strip=True),bars=bars))
        assert len(rows)==8
        flows[canvas['id'].split('-')[-1]]=rows
    assert [sum(len(r['bars']) for r in rows) for rows in flows.values()]==[336,516,504,288]
    return flows

def transform_data(text):
    doc=BeautifulSoup(text,'html.parser')
    matrices=[]
    for t in doc.select('table')[1:]:
        matrix=[[int(td.get_text(strip=True)) for td in tr.select('td,th')] for tr in t.select('tr')]
        assert all(len(row)==len(matrix) for row in matrix)
        matrices.append(matrix)
    assert [len(m) for m in matrices]==[2,4,8,16,32]
    interfaces=[]
    for pre in doc.select('pre'):
        declaration=pre.get_text()
        name=re.search(r'module\s+(\w+)',declaration)[1]
        rows=[['标识符','方向','位宽表达式或参数值']]
        for ln in declaration.splitlines():
            code=ln.split('//')[0].strip().rstrip(',').strip()
            port=re.fullmatch(r'(input|output)\s+logic\s*(\[.*?\])?\s*(\w+)',code)
            param=re.fullmatch(r'parameter\s+(\w+)\s*=\s*(.+)',code)
            if port:rows.append([port[3],port[1],port[2] or '1'])
            elif param:rows.append([param[1],'参数',param[2]])
            elif code.startswith(('input','output','parameter')):raise ValueError(code)
        interfaces.append('<details><summary>'+escape(name)+'</summary>'+table(rows)+'</details>')
    assert len(interfaces)==6
    layouts,_=json.JSONDecoder().raw_decode(text.split('const confs = ',1)[1])
    assert len(layouts)==6
    for layout in layouts.values():
        expected=list(range(sum(map(len,layout['sram']))))
        for key in ('sram','in','out'):
            assert sorted(x for row in layout[key] for x in row)==expected
    return dict(flows=flow_data(doc),matrices=matrices,interfaces=''.join(interfaces),layouts=layouts)
