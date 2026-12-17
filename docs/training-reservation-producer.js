"use strict";
/* Dormant reservation boundary. Host supplies authenticated coverage and
 * exact reviewed bytes; no production enrollment, requests or writes. */
const tornTrainingReservations=(()=>{
  const AGE=120000,LEASE=5000;
  const exact=(v,ks)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
  const int=(v,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const text=(v,n=120)=>typeof v==="string"&&v.length>0&&v.length<=n&&v.trim()===v;
  const copy=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const freeze=v=>{if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
  const purpose={training:"Training",war:"War",crime:"Crime",travel:"Travel",racing:"General",rehab:"General",events:"Events",oc:"Organized Crime",general:"General"};
  const domainKinds={training:["training"],war:["war","chain"],crime:["personal"],travel:["travel"],racing:["racing"],rehab:["rehab","travel","health"],events:["event","collection"],oc:["oc"],general:["personal","education","health","collection"]};
  const add=(a,b)=>{const n=a+b;if(!int(n))throw Error("Reservation total overflow");return n;};
  function produce(c,at){
    const {playerId:id,record,sources,workspace,coverage}=c;
    if(!exact(record,["version","playerId","generation","bundle","trainingState"])||record.version!==1||record.playerId!==id||
      !int(record.generation,1)||!exact(record.trainingState,["kind","stageRaw"])||record.trainingState.kind!=="active"||record.trainingState.stageRaw!==null||
      !Array.isArray(record.bundle?.records)||!Array.isArray(record.bundle?.markers)||!Array.isArray(record.bundle?.omitted)||record.bundle.omitted.length)
      throw Error("Exact active account bundle required");
    tornAccountStorage.validRecords(record.bundle.records,id);
    function section(k,required=false){
      const r=record.bundle.records.find(x=>x.section===k);
      if(record.bundle.markers.includes(k)||required&&!r)throw Error("Missing or deleted reservation section: "+k);
      return r?.value??null;
    }
    const s=JSON.parse(section("training-session-review",true)),calendar=JSON.parse(section("calendar-events",true));
    section("activity-spend",true);
    if(!tornTrainingRecovery.validSession(s,at,id)||s.index>=s.actions.length||s.observationBaseline||s.unresolvedResources)
      throw Error("Unresolved training review");
    if(calendar.some(e=>e.kind==="rehab"&&!Object.hasOwn(e,"completedAt")&&(e.recoveryReview||e.rehabBaseline&&e.start<=at)))
      throw Error("Unresolved rehabilitation reservation");
    const manualWar=section("manual-war");section("war-settings");
    const day=Math.floor(at/86400000)*86400000;
    let expiry=Math.min(at+LEASE,day+86400000-1);
    const readSource=k=>{
      const v=sources?.[k];
      if(!exact(v,["playerId","at","origin","cached","error","failure","coverage","data"])||v.playerId!==id||
        v.origin!=="API"||v.cached!==false||v.error!==false||v.failure!==false||v.coverage!=="complete"||
        !int(v.at,1,at)||at-v.at>AGE)throw Error("Fresh reservation source required: "+k);
      expiry=Math.min(expiry,v.at+AGE);return v.data;
    };
    // Once a protected target record exists, only its generation-bound
    // bytes are authoritative. Legacy workspace cannot override it.
    const durable=section("inventory-reserve-targets");
    let w;
    if(durable!==null){
      if(workspace!==null)throw Error("Legacy workspace conflicts with durable reservation authority");
      w=JSON.parse(durable);
    }else{
    if(!exact(workspace,["playerId","generation","key","raw"])||workspace.playerId!==id||workspace.generation!==record.generation||
      workspace.key!=="torn-guide:workspace:v1:inventory-reserves:"+id||typeof workspace.raw!=="string"||workspace.raw.length>500000)
      throw Error("Exact inventory reserve workspace required");
    w=JSON.parse(workspace.raw);
    if(!w||typeof w!=="object"||Array.isArray(w)||w.tab!=="review"||
      Object.keys(w).some(k=>!["tab","targets","scope","sort","query"].includes(k))||
      !Array.isArray(w.targets)||w.targets.length>200)throw Error("Complete explicit inventory targets required");
    }
    const floors=new Map(),alloc=new Map(),pair=(item,p)=>JSON.stringify([item,p]);
    for(const x of w.targets){
      if(!exact(x,["id","purpose","target"])||!int(x.id,1)||!Object.values(purpose).includes(x.purpose)||!int(x.target,1)||
        floors.has(pair(x.id,x.purpose)))throw Error("Invalid or duplicate inventory target");
      floors.set(pair(x.id,x.purpose),x.target);
    }
    // Host must exclude the currently reviewed head, never assume missing
    // domains are empty, and attest distinct commitments.
    if(!exact(coverage,["playerId","generation","started","index","domains"])||coverage.playerId!==id||
      coverage.generation!==record.generation||coverage.started!==s.started||coverage.index!==s.index||
      !exact(coverage.domains,Object.keys(purpose)))throw Error("Complete generation-bound activity coverage required");
    const seen=new Set(),windows=new Set(),intervals=[],pointsByDomain=new Map();
    for(const [domain,p] of Object.entries(purpose)){
      const d=coverage.domains[domain];
      if(!exact(d,["complete","at","claims","intervals"])||d.complete!==true||!int(d.at,1,at)||at-d.at>AGE||
        !Array.isArray(d.claims)||d.claims.length>200||!Array.isArray(d.intervals)||d.intervals.length>100)
        throw Error("Incomplete activity reservation domain: "+domain);
      expiry=Math.min(expiry,d.at+AGE);
      for(const claim of d.claims){
        if(!exact(claim,["id","itemId","quantity"])||!text(claim.id)||seen.has(claim.id)||
          !(claim.itemId===null||int(claim.itemId,1))||!int(claim.quantity,1))
          throw Error("Invalid or duplicate reservation claim");
        seen.add(claim.id);
        if(claim.itemId===null)pointsByDomain.set(domain,add(pointsByDomain.get(domain)??0,claim.quantity));
        else{const key=pair(claim.itemId,p);alloc.set(key,add(alloc.get(key)??0,claim.quantity));}
      }
      for(const v of d.intervals){
        if(!exact(v,["id","kind","start","end","calendarId"])||!text(v.id)||seen.has(v.id)||
          !domainKinds[domain].includes(v.kind)||!int(v.start,1,8640000000000000)||
          !int(v.end,v.start+1,8640000000000000)||!(v.calendarId===null||text(v.calendarId,160)))
          throw Error("Invalid external reservation interval");
        seen.add(v.id);
        const win=JSON.stringify([v.kind,v.start,v.end]);
        if(windows.has(win))throw Error("Duplicate reservation interval");
        windows.add(win);
        if(v.calendarId!==null){
          const e=calendar.find(x=>x.id===v.calendarId);
          if(!e||!e.blocking||e.kind!==v.kind||e.start!==v.start||e.end!==v.end||v.end<=at)
            throw Error("Conflicting retained calendar reference");
          continue; // already enforced from calendarRaw
        }
        if(calendar.some(e=>e.id===v.id||e.blocking&&e.kind===v.kind&&e.start===v.start&&e.end===v.end))
          throw Error("Unlinked duplicate retained reservation");
        if(v.kind==="war")throw Error("External war must use canonical war evidence");
        if(v.end<=at)throw Error("Elapsed external commitment needs explicit disposition");
        intervals.push({id:v.id,kind:v.kind,start:v.start,end:v.end});
      }
    }
    if(intervals.length>100||seen.size>500)throw Error("Reservation coverage exceeds reviewed bounds");
    const war=readSource("factionWars");
    if(!exact(war,["ranked"]))throw Error("Invalid ranked war evidence");
    const wars=calendar.filter(e=>e.kind==="war"&&e.end>at).map(e=>({start:e.start,end:e.end}));
    if(war.ranked!==null){
      const v=war.ranked;
      if(!exact(v,["start","end"])||!int(v.start,1,8640000000000000)||
        !(v.end===null||int(v.end,v.start+1,8640000000000000)&&v.end>at))throw Error("Invalid ranked war evidence");
      wars.push(v);
    }
    if(manualWar!==null){
      const start=Number(manualWar);
      if(start>0&&!calendar.some(e=>e.kind==="war"&&e.start===start&&e.end<=at))wars.push({start,end:null});
    }
    const keys=new Set([...floors.keys(),...alloc.keys()]);
    if(keys.size||wars.length){
      const cat=readSource("itemCatalog");
      if(!exact(cat,["rows"])||!Array.isArray(cat.rows)||cat.rows.length>10000||
        cat.rows.some(x=>!exact(x,["id","name","type"])||!int(x.id,1)||!text(x.name,160)||!text(x.type,160))||
        new Set(cat.rows.map(x=>x.id)).size!==cat.rows.length)throw Error("Invalid reservation catalog");
      const items=tornInventoryPlanner.catalog(cat.rows);
      for(const key of keys)if(!items.some(x=>x.id===JSON.parse(key)[0]))throw Error("Unknown reserved item identity");
      if(wars.length){
        const xanax=items.filter(x=>x.name.toLowerCase()==="xanax");
        if(xanax.length!==1||xanax[0].name!=="Xanax"||xanax[0].category!=="Drug")
          throw Error("Exact Xanax identity required for war reserve");
        const key=pair(xanax[0].id,"War");
        floors.set(key,Math.max(4,floors.get(key)??0));keys.add(key);
      }
    }
    // Distinct claims sum; a workspace target is a floor, not an
    // additional commitment. Never automatically release Training targets.
    const items=[...keys].map(key=>{const [id,purpose]=JSON.parse(key);return {id,purpose,quantity:Math.max(floors.get(key)??0,alloc.get(key)??0)};})
      .sort((a,b)=>a.id-b.id||a.purpose.localeCompare(b.purpose));
    if(items.length>200)throw Error("Too many item reservations");
    const totals=new Map();
    for(const x of items)totals.set(x.id,add(totals.get(x.id)??0,x.quantity));
    if(wars.some(v=>v.start<day+86400000&&(v.end===null||v.end>day)))pointsByDomain.set("war",Math.max(30,pointsByDomain.get("war")??0));
    const points=[...pointsByDomain.values()].reduce(add,0);
    return {reservations:{playerId:id,generation:record.generation,complete:true,intervals:intervals.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id)),items,points},expiry};
  }
  function create({read,guard,now=Date.now}){
    if(typeof read!=="function"||typeof guard!=="function"||typeof now!=="function")throw Error("Reservation host reader and guard required");
    function capture(id){
      if(guard()!==true)throw Error("Reservation account epoch changed");
      const raw=read();
      if(!exact(raw,["playerId","record","journalPending","sources","workspace","coverage"])||raw.playerId!==id||raw.journalPending!==false)
        throw Error("Foreign account or pending journal");
      const c=copy(raw);
      if(guard()!==true)throw Error("Reservation account epoch changed");
      return c;
    }
    function prepare(id,reviewed){
      if(typeof id!=="string"||!/^[1-9][0-9]{0,14}$/.test(id))throw Error("Verified owner required");
      const at=now(),c=capture(id);
      if(!int(at,1)||!same(c,reviewed))throw Error("Reservation context changed; review again");
      const {reservations,expiry}=produce(c,at);
      const assertCurrent=()=>{
        const time=now();
        if(!int(time,at,expiry)||!same(capture(id),c))throw Error("Reservation context changed or expired; review again");
        return true;
      };
      assertCurrent();
      return Object.freeze({context:freeze({playerId:id,record:copy(c.record),journalPending:false,sources:copy(c.sources),reservations}),expiresAt:expiry,assertCurrent});
    }
    return Object.freeze({prepare});
  }
  function forProduction(){throw Error("Complete reservation host not installed");}
  return Object.freeze({create,forProduction});
})();
if(typeof module!=="undefined")module.exports=tornTrainingReservations;
