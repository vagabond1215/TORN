"use strict";
// Isolated, read-only collection contract. No network, storage, credentials,
// automatic alias approval, or financial/inventory materialization.
const tornFactionNewsReconciliation=(()=>{
  const categories=new Set(["membership","armoryAction","armoryDeposit"]);
  const MAX=100,MAX_WINDOW=86400;
  const validId=x=>Number.isSafeInteger(x)&&x>0;
  const stableId=x=>typeof x==="string"&&/^[A-Za-z0-9:_-]{1,120}$/.test(x);
  const time=x=>Number.isSafeInteger(x)&&x>=1072915200&&x<=4102444800;
  function windowBounds(job,now){
    if(!job||!validId(job.faction)||!categories.has(job.source)||!time(job.from)||!time(job.to)||job.from>job.to||job.to-job.from>=MAX_WINDOW||!time(now)||job.to>now)throw Error("Invalid faction news window");
    return {from:job.from,to:job.to};
  }
  // Do not accept arbitrary URLs or follow API-supplied pagination links.
  // The coordinator adds its own API key, never the lease or another key.
  function requestPath(job,now){
    const {from,to}=windowBounds(job,now);
    return "faction/news?cat="+job.source+"&from="+from+"&to="+to+"&sort=ASC&limit="+MAX+"&striptags=true";
  }
  function cleanText(x){
    if(typeof x!=="string"||x.length>4000||/<\/?[A-Za-z][^>]*>/.test(x)||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x))throw Error("Unexpected faction news text");
    // Text remains untrusted plain text and must be escaped when displayed.
    // Reject rather than preserve unexpected credential-bearing content.
    if(/\b(?:api[ _-]?key|access[ _-]?token|session[ _-]?token|password)\s*[:=]\s*\S+/i.test(x))throw Error("Sensitive-looking news text");
    const value=x.replace(/\s+/g," ").trim();
    if(!value)throw Error("Missing faction news text");
    return value;
  }
  function observation(raw){
    if(!raw||!validId(raw.faction)||!categories.has(raw.category)||!["api","dom"].includes(raw.source)||!stableId(raw.id)||!time(raw.timestamp))throw Error("Invalid faction news observation");
    const text=cleanText(raw.text);
    return {faction:raw.faction,category:raw.category,source:raw.source,id:raw.id,timestamp:raw.timestamp,text};
  }
  const key=x=>JSON.stringify([x.faction,x.category,x.source,x.id]);
  const signature=x=>JSON.stringify([x.faction,x.category,x.timestamp,x.text]);
  function normalizePage(job,payload,now){
    const {from,to}=windowBounds(job,now);
    if(payload?.error||!Array.isArray(payload?.news)||payload.news.length>MAX)throw Error("Invalid faction news page");
    const links=payload._metadata?.links;
    if(!links||!Object.hasOwn(links,"next")||!(links.next===null||typeof links.next==="string"&&links.next.length>0&&links.next.length<=2048))throw Error("Missing pagination evidence");
    const map=new Map();
    for(const row of payload.news){
      const obs=observation({faction:job.faction,category:job.source,source:"api",id:row?.id,timestamp:row?.timestamp,text:row?.text});
      if(obs.timestamp<from||obs.timestamp>to)throw Error("News timestamp outside requested window");
      const prior=map.get(key(obs));
      if(prior&&signature(prior)!==signature(obs))throw Error("Conflicting API event identity");
      map.set(key(obs),obs);
    }
    const rows=[...map.values()].sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id));
    // Saturated pages are not evidence of complete coverage even if next
    // is absent. Subdivide inclusive second windows; never skip a second.
    const uncertain=payload.news.length===MAX||links.next!==null;
    const middle=Math.floor((from+to)/2);
    const followups=uncertain&&from<to?[{from,to:middle},{from:middle+1,to}]:[];
    return {rows,window:{from,to},pageComplete:!uncertain,followups,gap:uncertain&&from===to?"saturated-second":null,verifiedCoverage:false};
  }
  // Client output is NEVER independently verified coverage. Server must
  // establish authority before persisting a coverage watermark.
  function reconcile({faction,observations,approvedAliases=[]}){
    if(!validId(faction)||!Array.isArray(observations)||!Array.isArray(approvedAliases))throw Error("Invalid reconciliation input");
    const byKey=new Map(),conflicts=new Map();
    for(const raw of observations){
      const x=observation(raw);
      if(x.faction!==faction)throw Error("Cross-faction observation");
      const k=key(x),prior=byKey.get(k);
      if(prior&&signature(prior)!==signature(x)){conflicts.set(k,{key:k,reason:"identity-conflict"});continue;}
      if(!prior)byKey.set(k,x);
    }
    const groups=new Map(),domAliases=new Map(),apiAliases=new Map();
    // These links must originate from reviewed server evidence, never
    // from submitted observer metadata. Keep the canonical DOM key for
    // existing accepted effects; this prototype never writes effects.
    for(const a of approvedAliases){
      if(a?.faction!==faction||a.approved!==true||typeof a.domKey!=="string"||typeof a.apiKey!=="string")throw Error("Invalid approved alias");
      const d=byKey.get(a.domKey),p=byKey.get(a.apiKey);
      if(!d||!p||d.source!=="dom"||p.source!=="api"||conflicts.has(a.domKey)||conflicts.has(a.apiKey)||signature(d)!==signature(p)||domAliases.has(a.domKey)||apiAliases.has(a.apiKey))throw Error("Conflicting approved alias");
      domAliases.set(a.domKey,a.apiKey);apiAliases.set(a.apiKey,a.domKey);
    }
    for(const [k,x] of byKey){
      if(conflicts.has(k)||domAliases.has(k)||apiAliases.has(k))continue;
      const sig=signature(x),group=groups.get(sig)??{api:[],dom:[]};
      group[x.source].push(k);groups.set(sig,group);
    }
    const review=[],unmatched=[],linked=[];
    for(const [domKey,apiKey] of domAliases)linked.push({domKey,apiKey,canonicalEffectKey:domKey,materialize:false});
    for(const g of groups.values()){
      if(g.api.length&&g.dom.length)review.push({...g,reason:g.api.length===1&&g.dom.length===1?"possible-match":"ambiguous-match"});
      else for(const k of [...g.api,...g.dom])unmatched.push({key:k,source:byKey.get(k).source,materialize:false});
    }
    // Same text and timestamp do not prove identity. Multiple distinct API
    // IDs remain separate even if they describe identical actions.
    return {uniqueObservations:byKey.size,conflicts:[...conflicts.values()],linked,review,unmatched,materialize:false};
  }
  return {requestPath,normalizePage,observation,key,reconcile};
})();
if(typeof module!=="undefined")module.exports=tornFactionNewsReconciliation;
