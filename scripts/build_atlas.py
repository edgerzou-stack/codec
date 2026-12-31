"""Compile the detailed reader, retaining technical text in document order."""
import json
import sys
from pathlib import Path
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
LAB = ROOT / 'lab'
sys.path.insert(0, str(LAB))
from timing import timeline, chapters

def reader(path, text):
    doc = BeautifulSoup(text,'html.parser')
    body = doc.select_one('.main-content') or doc.body
    for node in body.select('script,style,noscript,nav,.sidebar'):
        node.decompose()
    # Keep even nested div-only annotations. Strip presentation rules and event
    # handlers so hidden panels and print-only content are accessible together.
    def words():
        return ''.join(body.get_text().split())
    original = words()
    counts = {tag:len(body.find_all(tag)) for tag in ('h2','h3','img','svg','table','pre')}
    for node in body.find_all(True):
        if node.find_parent('svg') or node.name == 'svg':
            continue
        if node.name == 'img':
            asset = (path.parent / node['src']).resolve()
            assert asset.is_file()
            node.attrs = dict(src=asset.relative_to(ROOT).as_posix(),alt=node.get('alt','技术图'),loading='lazy')
        else:
            node.attrs = {k:v for k,v in node.attrs.items() if k in ('colspan','rowspan')}
            if node.name in ('button','a','label','select','option','textarea'):
                node.name='span'
            if node.name in ('input','canvas','iframe'):
                node.decompose()
    assert words()==original
    for node in body.select('table,svg,pre'):
        box=doc.new_tag('div',attrs={'class':'plate'})
        node.wrap(box)
    assert all(len(body.find_all(tag))==n for tag,n in counts.items())
    return body.decode_contents(),counts,len(original)

def build():
    data = {}
    for name in ['front','core']:
        data.update(json.loads((LAB/(name+'.json')).read_text()))
    extra = chapters()
    paths = sorted((ROOT/'modules').rglob('*.html'))
    assert len(paths)==22
    totals={}
    for n,path in enumerate(paths,1):
        text=path.read_text()
        if n in extra:
            title,intro,example,check=extra[n]
            data[str(n)] = dict(title=title,intro=intro,example=example,check=check,time=timeline(n,text))
        item=data[str(n)]
        content,counts,length=reader(path,text)
        item.update(file=path.relative_to(ROOT).as_posix(),content=content)
        counts['text']=length
        for k,v in counts.items():
            totals[k]=totals.get(k,0)+v
        if 'time' in item:
            tracks=item['time']['tracks']
            assert tracks and all(b>a>=0 for t in tracks for a,b,label in t['bars'])
        else:
            assert 6<=len(item['nodes'])<=9 and len(item['trace'])>=7
            for a,b,label in item['links']:
                assert 0<=a<len(item['nodes']) and 0<=b<len(item['nodes'])
            for a,token,desc in item['trace']:
                assert 0<=a<len(item['nodes']) and token and desc
    print('Atlas',len(data),totals)
    payload=json.dumps(data,ensure_ascii=False,sort_keys=True).replace('<','\\u003c')
    return (LAB/'atlas.tpl').read_text().replace('<!--css-->',(LAB/'atlas.css').read_text()).replace('<!--js-->',(LAB/'atlas.js').read_text()).replace('<!--data-->',payload)

if __name__=='__main__':
    print('Generating hardware atlas')
    out=ROOT/'index.html'
    page=build().encode()
    if '--check' in sys.argv:
        if out.read_bytes()!=page:
            sys.exit('Atlas out of date')
    else:
        out.write_bytes(page)
