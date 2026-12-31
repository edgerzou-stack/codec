"""Build the engineering handbook from independently written lesson sources."""
import json
import sys
from pathlib import Path
from chapter_source import compose, transform_data

ROOT = Path(__file__).resolve().parents[1]
LAB = ROOT / 'lab'
sys.path.insert(0, str(LAB))
from timing import timeline, chapters
from cycles import attach,add_examples
from cycles.hardware import attach_hardware

def build():
    data = {}
    for name in ['front','core']:
        data.update(json.loads((LAB/(name+'.json')).read_text()))
    extra = chapters()
    paths = sorted((ROOT/'modules').rglob('*.html'))
    assert len(paths)==22
    totals={'sections':0,'routes':0}
    for n,path in enumerate(paths,1):
        text=path.read_text() if n in extra or n==20 else ''
        if n in extra:
            title,intro,example,check=extra[n]
            data[str(n)] = dict(title=title,intro=intro,example=example,check=check,time=timeline(n,text))
        item=data[str(n)]
        item.update(file=path.relative_to(ROOT).as_posix(),sections=compose(n))
        totals['sections']+=len(item['sections'])
        totals['routes']+=sum(len(s['paths']) for s in item['sections'])
        if n==20:
            item.update(transform_data(text))
        if 'time' in item:
            tracks=item['time']['tracks']
            assert tracks and all(b>a>=0 for t in tracks for a,b,label in t['bars'])
        else:
            assert 6<=len(item['nodes'])<=9 and len(item['trace'])>=7
            for a,b,label in item['links']:
                assert 0<=a<len(item['nodes']) and 0<=b<len(item['nodes'])
            for a,token,desc in item['trace']:
                assert 0<=a<len(item['nodes']) and token and desc
    attach(data)
    attach_hardware(data)
    add_examples(data)
    print('Atlas',len(data),totals)
    payload=json.dumps(data,ensure_ascii=False,sort_keys=True).replace('<','\\u003c')
    def sources(*names):
        return '\n'.join((LAB/(name+'.js')).read_text() for name in names)

    # One copy of the algorithms, distinct chapter controls and SVG namespaces.
    scripts=[sources('teachPixels','teachSyntax','teachMatrix','teachOrder','teachRate','teaching','book','calccore','calcfront','calcentropy','calcschedule',
                     'algorithmDrawing','replaycore','replayfront','replayentropy','replayschedule','calculator','timingSvg','stallTiming','eventTiming',
                     'rdDecision','rdPixels','rdTimeline','circuitSvg','signalWave','rdSchematic','rdWave','rdControl','pipelineSvg','rdPipeline','rdDatapath','scheduleviews','coreviews','frontviews','entropyviews','worked'),
             'function mountChapter(root,page){',
             sources('reader','observations','architecture','sheets','hardware','atlas'),'}',
             'function mountLabs(root){',
             sources('model','view','system','predict','entropy','filter').replace(
                 'const el = id => document.getElementById(id);','const el = id => root.getElementById(id);'),
             '}',sources('volume')]
    script='\n'.join(scripts)
    lab_html=(ROOT/'experiments.html').read_text().split('<main>',1)[1].split('</main>',1)[0]
    labs='<style>'+(LAB/'style.css').read_text()+'</style>'+lab_html
    return ((LAB/'atlas.tpl').read_text().replace('<!--css-->','\n'.join((LAB/name).read_text() for name in ('atlas.css','algorithmDrawing.css','overview.css')))
            .replace('<!--experiments-->',labs).replace('<!--js-->',script).replace('<!--data-->',payload))

if __name__=='__main__':
    print('Generating hardware atlas')
    out=ROOT/'index.html'
    page=build().encode()
    if '--check' in sys.argv:
        if out.read_bytes()!=page:
            sys.exit('Atlas out of date')
    else:
        out.write_bytes(page)
