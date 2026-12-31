"""Check provenance, numeric appendices, event counts and prose independence."""
import json
from pathlib import Path
import re
from bs4 import BeautifulSoup
from chapter_source import DRAFTS,compose

root=DRAFTS.parents[1]
source=sorted((root/'modules').rglob('*.html'))
payload=BeautifulSoup((root/'index.html').read_text(),'html.parser')
book=json.loads(payload.find(id='corpus').string)
assert len(book)==len(source)==22
expected={5:(170,7680),12:(33,293),13:(47,317),14:(47,317),15:(37,232),
          16:(33,45),17:(77,536),18:(33,293)}
words=sections=paths=0
for n,path in enumerate(source,1):
    lesson=book[str(n)]
    assert lesson['file']==str(path.relative_to(root))
    text=(DRAFTS/f'{n:02}.txt').read_text()
    old=BeautifulSoup(path.read_text(),'html.parser')
    original=''.join(old.get_text().split())
    # Numeric tables, signal identifiers and quoted ranges may legitimately coincide.
    for line in text.splitlines():
        if line.startswith(('|','>','=','##')):continue
        clean=''.join(line.split())
        for i in range(0,len(clean)-59,10):
            segment=clean[i:i+60]
            if len(re.findall('[一-鿿]',segment))>=25:
                assert segment not in original,(n,segment)
    assert lesson['sections']==compose(n)
    for section in lesson['sections']:
        assert section['ref'] and section['paths'] and '<p>' in section['html']
        assert '<iframe' not in section['html'] and '<img' not in section['html']
    if n in expected:
        bars=[]
        for t in lesson['time']['tracks']:
            bars.extend(t['bars'])
            assert all(left[1]<=right[0] for left,right in zip(t['bars'],t['bars'][1:]))
        assert (len(bars),max(b[1] for b in bars))==expected[n]
    if n==11:
        lookup=[int(h,16) for h in re.findall('0x([0-9a-f]+)',old.pre.get_text(),re.I)]
        written=[int(h,16) for h in re.findall(r'\b[0-9a-f]{5}\b',text.split('| 起始地址')[1].split('> ')[0])]
        assert lookup==written and len(lookup)==128
        trace=lesson['trace']
        assert int(trace[5][1])==lookup[65^1]+32768
        assert int(trace[9][1])==lookup[65]+5*32768
    if n==20:
        sizes=[2,4,8,16,32]
        assert [len(m) for m in lesson['matrices']]==sizes
        for matrix,t in zip(lesson['matrices'],old.select('table')[1:]):
            assert [int(td.text) for td in t.select('td,th')]==sum(matrix,[])
        assert lesson['interfaces'].count('<summary>')==6
        for key,end in [('flow8',282),('flow16',1128),('flow32',2985),('flow64',2729)]:
            tracks=lesson['flows'][key]
            assert max(t['bars'][-1][1] for t in tracks)==end
    words+=len(text)
    sections+=len(lesson['sections'])
    paths+=sum(len(s['paths']) for s in lesson['sections'])
print('PASS',len(source),'chapters',sections,'sections',paths,'routes',words,'source characters including markup')
