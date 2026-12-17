"use strict";
/* Dormant diagnostics: no caller-supplied claims or partial promotion. */
const tornTrainingActivityCoverage=(()=>{
  const AGE=120000,LEASE=5000,section="inventory-reserve-targets";
  const exact=(v,ks)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
  const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const freeze=v=>{if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
  const domains=["training","war","crime","travel","racing","rehab","events","oc","general"];
  const kindDomain={training:"training",war:"war",chain:"war",travel:"travel",racing:"racing",rehab:"rehab",event:"events",oc:"oc",personal:"general",education:"general",health:"general",collection:"general"};
  function create({readContext,lease,now=Date.now,verifyOptions={}}){
    if(typeof readContext!=="function"||!lease||typeof lease.read!=="function"||typeof lease.readActivity!=="function"||
      typeof lease.isCurrent!=="function"||typeof now!=="function")throw Error("Verified activity host required");
    function capture(id){
      if(lease.playerId!==id||lease.isCurrent()!==true)throw Error("Verified account epoch changed");
      const c=readContext();
      if(!exact(c,["playerId","record","journalPending",...(Object.hasOwn(c??{},"eventWorkspaceRaw")?["eventWorkspaceRaw"]:[])])||
        c.playerId!==id||c.journalPending!==false||Object.hasOwn(c,"eventWorkspaceRaw")&&
        !(c.eventWorkspaceRaw===null||typeof c.eventWorkspaceRaw==="string"&&c.eventWorkspaceRaw.length<=250000))
        throw Error("Foreign account or recovery hold");
      const out=copy(c);
      if(lease.isCurrent()!==true)throw Error("Verified account epoch changed");
      return out;
    }
    async function inspect(id,reviewed){
      const at=now(),c=capture(id),record=c.record;
      if(!int(at,1)||!same(c,reviewed))throw Error("Activity review context changed");
      if(record?.trainingState?.kind!=="active"||record.trainingState.stageRaw!==null)throw Error("Active training record required");
      await tornAccountTransactionStore.verifyTrainingRecord(record,id,verifyOptions);
      if(!same(capture(id),c))throw Error("Activity review context changed");
      function value(k){
        const r=record.bundle.records.find(x=>x.section===k);
        if(!r||record.bundle.markers.includes(k))throw Error("Missing authoritative section: "+k);
        return JSON.parse(r.value);
      }
      value(section);value("activity-spend");
      const s=value("training-session-review"),events=value("calendar-events");
      if(s.index>=s.actions.length||s.observationBaseline||s.unresolvedResources)throw Error("Unresolved training review");
      const result=Object.fromEntries(domains.map(k=>[k,{complete:false,at,claims:[],intervals:[],reason:null}]));
      const seen=new Map();
      let expiresAt=at+LEASE;
      function source(k,activity=false){
        const label=(activity?"activity:":"source:")+k;
        const v=(activity?lease.readActivity(k):lease.read(k));
        if(!exact(v,["playerId","at","origin","cached","error","failure","coverage","data"])||v.playerId!==id||
          v.origin!=="API"||v.cached!==false||v.error!==false||v.failure!==false||v.coverage!=="complete"||
          !int(v.at,1,at)||at-v.at>AGE)throw Error("Fresh activity receipt required: "+k);
        seen.set(label,copy(v));expiresAt=Math.min(expiresAt,v.at+AGE);return v;
      }
      function complete(k,work){
        const d=result[k];
        try{work(d);d.complete=true;}catch(e){d.complete=false;d.claims=[];d.reason=String(e.message??e);}
      }
      for(const e of events){
        if(!e.blocking||e.end<=at)continue;
        const k=kindDomain[e.kind];
        if(!k)throw Error("Unmapped retained calendar activity");
        result[k].intervals.push({id:"calendar:"+e.id,kind:e.kind,start:e.start,end:e.end,calendarId:e.id});
        expiresAt=Math.min(expiresAt,e.end-1);
      }
      complete("training",d=>{
        const names={xanax:["Xanax","Drug"],ecstasy:["Ecstasy","Drug"],dvd:["Erotic DVD","Booster"]};
        let catalog=null;
        for(let i=s.index+1;i<s.actions.length;i++){
          const a=s.actions[i];
          if(a.type==="train")continue;
          if(a.type==="refill"){
            if(a.quantity!==1)throw Error("Unresolved future refill quantity");
            d.claims.push({id:"training:"+i,itemId:null,quantity:30});continue;
          }
          if(!Object.hasOwn(names,a.type))throw Error("Future training item identity unresolved: "+a.type);
          if(!catalog){const v=source("itemCatalog");d.at=Math.min(d.at,v.at);catalog=v.data.rows;}
          const [name,type]=names[a.type],rows=catalog.filter(x=>x.name?.toLowerCase()===name.toLowerCase());
          if(rows.length!==1||rows[0].name!==name||rows[0].type!==type||!int(rows[0].id,1))
            throw Error("Exact future training item identity required");
          d.claims.push({id:"training:"+i,itemId:rows[0].id,quantity:a.quantity});
        }
      });
      complete("war",d=>{const v=source("war",true);d.at=v.at;
        if(!exact(v.data,["factionId","ranked"])||!int(v.data.factionId,1))throw Error("Unresolved faction scope");
      });
      complete("travel",d=>{
        const v=source("travel"),p=source("profile");d.at=Math.min(v.at,p.at);
        if(v.data.home!==true||!["okay","ok"].includes(p.data.status))throw Error("Travel or player status unresolved");
      });
      complete("racing",d=>{
        const v=source("races");d.at=v.at;if(v.data.idle!==true)throw Error("Race commitment active or unresolved");
      });
      complete("rehab",d=>{
        const v=source("travel");d.at=v.at;
        if(v.data.home!==true||events.some(e=>e.kind==="rehab"&&!Object.hasOwn(e,"completedAt")&&
          (e.recoveryReview||e.start<=at)))throw Error("Unresolved rehabilitation commitment");
      });
      complete("oc",d=>{
        const v=source("oc",true);d.at=v.at;
        if(!exact(v.data,["assignment","claims"])||!(v.data.assignment===null||int(v.data.assignment,1))||
          !Array.isArray(v.data.claims)||v.data.claims.length>100||v.data.assignment===null&&v.data.claims.length||
          v.data.claims.some(x=>!exact(x,["id","itemId","quantity"])||typeof x.id!=="string"||!x.id.startsWith("oc-"+v.data.assignment+"-")||!int(x.itemId,1)||!int(x.quantity,1))||
          new Set(v.data.claims.map(x=>x.id)).size!==v.data.claims.length)
          throw Error("Incomplete own OC assignment");
        d.claims=copy(v.data.claims);
      });
      // The remaining domains are manual reviewed commitments, not API
      // observations. Never mark absence or advisory event forecasts complete.
      const reviewRow=record.bundle.records.find(x=>x.section==="activity-commitment-review");
      let manual=null,manualReason="Explicit manual commitment review required";
      if(reviewRow&&!record.bundle.markers.includes("activity-commitment-review")&&Object.hasOwn(c,"eventWorkspaceRaw")){
        try{
          const v=JSON.parse(reviewRow.value);
          if(v.reviewedAt>at||v.expiresAt<=at)throw Error("Manual commitment review expired or future-dated");
          const basis=await tornAccountTransactionStore.activityReviewBasis(record.bundle,c.eventWorkspaceRaw,verifyOptions);
          if(!same(basis,v.basis))throw Error("Reviewed commitment basis changed");
          if(!same(capture(id),c))throw Error("Activity review context changed");
          expiresAt=Math.min(expiresAt,v.expiresAt-1);
          manual=v;
        }catch(e){manualReason=String(e.message??e);}
      }
      for(const k of ["crime","events","general"]){
        if(!manual){result[k].reason=manualReason;continue;}
        complete(k,d=>{
          const claims=manual.domains[k].claims;
          if(claims.some(x=>x.itemId!==null)){
            const v=source("itemCatalog");d.at=Math.min(d.at,v.at);
            if(!Array.isArray(v.data.rows)||claims.some(x=>x.itemId!==null&&v.data.rows.filter(y=>y.id===x.itemId).length!==1))
              throw Error("Unknown reviewed commitment item identity");
          }
          d.claims=claims.map(x=>({id:"manual:"+x.id,itemId:x.itemId,quantity:x.quantity}));
          d.reason="Explicit manual review (not API observation)";
        });
      }
      const assertCurrent=()=>{
        const time=now();
        if(!int(time,at,expiresAt)||!same(capture(id),c))throw Error("Activity review context changed or expired");
        for(const [key,old] of seen){
          const [kind,name]=key.split(":");
          const next=kind==="activity"?lease.readActivity(name):lease.read(name);
          if(!same(next,old))throw Error("Activity receipt changed");
        }
        if(lease.isCurrent()!==true)throw Error("Verified account epoch changed");
        return true;
      };
      assertCurrent();
      const report=freeze({playerId:id,generation:record.generation,started:s.started,index:s.index,domains:result});
      return Object.freeze({report,expiresAt,assertCurrent});
    }
    async function prepare(id,reviewed){
      const candidate=await inspect(id,reviewed);
      if(Object.values(candidate.report.domains).some(d=>!d.complete))throw Error("Incomplete activity domain coverage; review required");
      // Adapter-compatible shape; diagnostics retain manual provenance.
      const {playerId,generation,started,index,domains}=candidate.report;
      const coverage=freeze({playerId,generation,started,index,domains:Object.fromEntries(Object.entries(domains).map(([k,d])=>[k,{complete:true,at:d.at,claims:copy(d.claims),intervals:copy(d.intervals)}]))});
      return Object.freeze({...candidate,coverage});
    }
    return Object.freeze({inspect,prepare});
  }
  function forProduction(){throw Error("Authenticated activity coverage host not installed");}
  return Object.freeze({create,forProduction});
})();
if(typeof module!=="undefined")module.exports=tornTrainingActivityCoverage;
