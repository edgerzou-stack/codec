"""One checked numeric example per diagram in chapter order."""
def bind(book, pages):
    for n,cases in pages.items():
        lesson=book[str(n)]
        paths=[path for section in lesson['sections'] for path in section['paths']]
        assert len(paths)==len(cases),(n,len(paths),len(cases))
        assert len({c['title'] for c in cases})==len(cases)
        for path,c in zip(paths,cases):
            nodes=path[::2]
            ends=[-1]*len(nodes)
            assert c['note'] and c['title']
            events=c['events']
            events.sort(key=lambda row:row[0])
            covered=0
            for a,b,i,value,detail,state in events:
                assert all(type(x)==int for x in (a,b,i)) and 0<=a<b and 0<=i<len(nodes),(n,c['title'],a,b,i)
                assert ends[i]<=a and str(value) and detail,(n,c['title'],i,ends[i],a)
                assert a<=covered,(n,c["title"],covered,a)
                covered=max(b,covered)
                ends[i]=b
                assert state in ('work','hold','bubble','out')
            assert min(ends)>0 and any(row[-1]=='out' for row in events),(n,c['title'],ends)
            c['nodes']=nodes
        lesson['cycles']=cases


def attach(book):
    from . import schedule,core,entropy,front
    for pages in (schedule.build(book),core.build(),entropy.build(),front.build()):
        bind(book,pages)
    assert sum(len(item['cycles']) for item in book.values())==181


def add_examples(book):
    from . import alg_examples,other_examples
    questions={**alg_examples.build(),**other_examples.build()}
    assert set(questions)==set(range(1,23))
    seen=set()
    for n,items in questions.items():
        cases=book[str(n)]['cycles']
        assert len(items)==len(cases),n
        for (question,solution),case in zip(items,cases):
            assert question not in seen and question and solution,(n,question)
            seen.add(question)
            case.update(question=question,solution=solution)
    from . import derive_core,derive_entropy,derive_front,derive_schedule
    remaining=set(questions)
    for pages in (derive_schedule.build(book),derive_core.build(),derive_entropy.build(),derive_front.build()):
        for n,rows in pages.items():
            remaining.remove(n)
            cases=book[str(n)]['cycles']
            assert len(rows)==len(cases),n
            for i,((given,rule,steps),case) in enumerate(zip(rows,cases)):
                ticks=[t for t,label,text in steps]
                last=max(row[1] for row in case['events'])-1
                assert given and rule and all(type(t)==int and label and text for t,label,text in steps),(n,i)
                assert ticks==sorted(set(ticks)) and ticks[0]==0 and ticks[-1]==last,(n,i,ticks,last)
                case.update(given=given,rule=rule,steps=steps)
    assert not remaining

    # Both scenes run the same forward model with identical reference windows.
    from .rd import cost_trace,summary
    from .schedule import candidates
    for n,indices in ((15,[1]),(17,[0,1])):
        lesson=book[str(n)]
        variants=candidates(lesson['time']['tracks'],n,1)
        for i in indices:
            main=lesson['cycles'][i]
            alt=variants[i]
            alt['events'].sort(key=lambda e:e[0])
            alt.update(nodes=main['nodes'],question=main['question'])
            for m in (alt,main):
                given,rule,steps=cost_trace(m['runs'],n==17 and i==1)
                m.update(given=given,rule=rule,steps=steps,solution=main['solution']+summary(m['runs']))
            main['alternate']=alt
