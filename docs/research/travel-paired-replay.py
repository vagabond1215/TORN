"""Paired historical full-load proxy replay, standard-library only.
Usage: python docs/research/travel-paired-replay.py xanax.json blossom.json output.json
No network. Timestamps UTC; output includes every departure and arrival classification.
"""
import json,sys,bisect,datetime as dt,collections,hashlib
from pathlib import Path

def load(p):
 raw=Path(p).read_bytes(); groups=collections.defaultdict(set)
 for r in json.loads(raw)['analysis']['stockTimeline']:
  t=int(dt.datetime.fromisoformat(r['time'].replace('Z','+00:00')).timestamp()); groups[t].add(r['quantity'])
 times=sorted(groups); bounds=[(min(groups[t]),max(groups[t])) for t in times]
 return times,bounds,hashlib.sha256(raw).hexdigest()
def label(data,t,load=28):
 ts,bs,_=data;i=bisect.bisect_left(ts,t);j=bisect.bisect_left(ts,t+15)
 if i==0 or j>=len(ts):return None
 if any(ts[k+1]-ts[k]>300 for k in range(i-1,j)):return None
 vals=bs[i-1:j+1]
 if all(lo>=load for lo,hi in vals):return True
 if all(hi<load for lo,hi in vals):return False
 return None
def current(data,t,load=28):
 ts,bs,_=data;i=bisect.bisect_right(ts,t)-1
 if i<0 or t-ts[i]>300:return None
 lo,hi=bs[i];return True if lo>=load else False if hi<load else None
def replay(x,c):
 start=max(x[0][0],c[0][0]);end=min(x[0][-1],c[0][-1]);start=(start+899)//900*900
 results={}; rows=[]
 for h in [48,64,80,107,112,149,160,213]:
  counts=collections.Counter();selected=collections.Counter()
  for t in range(start,end-h*60-15,900):
   a=label(x,t+h*60);b=label(c,t+h*60);f=current(c,t)
   k='primary' if a is True else 'fallback' if a is False and b is True else 'neither-full' if a is False and b is False else 'combined-only' if b is True else 'unknown'
   counts[k]+=1
   if f is True:selected[k]+=1
   rows.append(dict(departure=t,flightMinutes=h,primary=a,fallback=b,fallbackCurrent=f,outcome=k))
  results[h]={'all':dict(counts),'currentFallback':dict(selected)}
 return results,rows
if __name__=='__main__':
 x,c=map(load,sys.argv[1:3]);res,rows=replay(x,c)
 out={'hashes':[x[2],c[2]],'results':res,'rows':rows}
 print(json.dumps({'hashes':out['hashes'],'results':res},indent=2))
 Path(sys.argv[3]).write_text(json.dumps(out))
