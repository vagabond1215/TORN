import json, sys, statistics as s, collections as c, datetime as dt
from pathlib import Path

def replay(path):
    rows=json.loads(Path(path).read_text())['analysis']['stockTimeline']
    groups=c.defaultdict(set)
    for r in rows: groups[dt.datetime.fromisoformat(r['time'].replace('Z','+00:00')).timestamp()/60].add(r['quantity'])
    events=[]; durations=[]; delays=[]; prev=None; zero=None; start=None
    for t,qs in sorted(groups.items()):
        state=0 if qs=={0} else 1 if min(qs)>0 else None
        if prev is None or t-prev[0]>5 or state is None or prev[1] is None:
            zero=t if state==0 else None; start=None
        elif state!=prev[1]:
            mid=(t+prev[0])/2
            if state==0:
                if start is not None: durations.append((t,mid-start))
                start=None; zero=t; sell=mid
            else:
                if zero is not None and prev[0]-zero>=5:
                    events.append((t,mid))
                    if last_sell is not None and last_sell[0]==zero: delays.append((t,mid-last_sell[1]))
                    start=mid
                else: start=None
                zero=None
        if state==0 and prev is not None and prev[1]==1 and t-prev[0]<=5: last_sell=(t,(t+prev[0])/2)
        elif state is None or prev is None or t-prev[0]>5: last_sell=None
        prev=(t,state)
    errors=c.defaultdict(list); n=0
    for i in range(8,len(events)-6):
        issue,anchor=events[i]; a=[v for t,v in durations if t<=issue]; b=[v for t,v in delays if t<=issue]
        if min(len(a),len(b))<8: continue
        n+=1
        for w in (5,8,10,20,40):
            if min(len(a),len(b),i)<w: continue
            intervals=[events[j][1]-events[j-1][1] for j in range(i-w+1,i+1)]
            for model,step in [('median',s.median(intervals)),('mean',s.mean(intervals)),('split_median',s.median(a[-w:])+s.median(b[-w:])),('split_mean',s.mean(a[-w:])+s.mean(b[-w:]))]:
                for h in range(1,7): errors[(w,model,h)].append(issue+h*step-events[i+h][1])
    print(Path(path).name,len(events),len(durations),len(delays),n)
    for w in (5,8,10,20,40):
        for m in ('median','mean','split_median','split_mean'):
            es=[errors[w,m,h] for h in range(1,7)]
            if es[0]: print(w,m,len(es[0]),'MAE',*[round(s.mean(map(abs,e)),1) for e in es],'bias',*[round(s.mean(e),1) for e in es],'SD',*[round(s.pstdev(e),1) for e in es])
if __name__=='__main__':
    for p in sys.argv[1:]: replay(p)
