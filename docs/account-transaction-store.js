"use strict";
/* Isolated authoritative-generation prototype; NOT loaded by index.html.
 * One IDB record per verified owner, one readwrite transaction for CAS.
 * Explicit reviewed initialization, allowlisted preference edits and
 * V4/V5 calendar, V7 planning, V6 completion and reviewed manual
 * expense appends and reviewed dormant training lifecycle. No localStorage
 * mirror, downgrade, automatic migration, general expense authority,
 * deletion/reset, API request or production activation.
 */
const tornAccountTransactionStore=(()=>{
  const DB_NAME="torn-city-guide:account-state",VERSION=1,STORE="accounts";
  const exact=(v,ks)=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
  const clone=v=>JSON.parse(JSON.stringify(v)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const owner=id=>tornAccountStorage.owner(id);
  const allowed=section=>tornAccountStorage.mergePreference(section);
  const check=guard=>{if(typeof guard!=="function"||guard()!==true)throw Error("Verified account epoch changed");};
  const safeSize=(raw,max)=>typeof raw==="string"&&raw.length<=max;
  // The raw manifest and lineage bytes are retained, not reconstructed.
  // The snapshot contains all registry records; no arbitrary storage keys.
  function shape(bundle,id,training=false){
    if(!exact(bundle,["records","omitted","markers","manifestRaw","lineageRaw"])||
      !Array.isArray(bundle.omitted)||bundle.omitted.length||
      !Array.isArray(bundle.markers)||bundle.markers.length>1500||new Set(bundle.markers).size!==bundle.markers.length||
      bundle.markers.some(s=>!tornAccountStorage.knownSection(id,s))||
      !safeSize(bundle.manifestRaw,2000000)||!safeSize(bundle.lineageRaw,1000000))throw Error("Invalid or incomplete reviewed account bundle");
    tornAccountStorage.validRecords(bundle.records,id);
    const manifest=tornAccountRevisions.validate(JSON.parse(bundle.manifestRaw),id);
    if(!training&&(bundle.records.some(r=>r.section==="training-session-review")||manifest.entries.some(e=>e.section==="training-session-review"&&e.digest!==null)))throw Error("Held or active training requires separate review");
    for(const s of ["calendar-events","activity-spend"]){
      if(bundle.markers.includes(s)||!bundle.records.some(r=>r.section===s)||!manifest.entries.some(e=>e.section===s&&e.digest!==null))throw Error("Missing or deleted protected section: "+s);
    }
    if(bundle.markers.some(s=>!manifest.entries.some(e=>e.section===s)))throw Error("Untracked deletion marker");
    return manifest;
  }
  async function verifyBundle(bundle,id,options={},training=false){
    const manifest=shape(bundle,id,training);
    await tornAccountRevisions.verify(manifest,bundle.records,id,options);
    await tornCalendarLineage.verify(JSON.parse(bundle.lineageRaw),{records:bundle.records,omitted:[],manifest},id,options);
    return manifest;
  }
  const verify=(bundle,id,options={})=>verifyBundle(bundle,id,options);
  function readLegacy(store,id,guard){
    check(guard);
    if(tornAccountStorage.journalPending(store,id))throw Error("Account recovery journal pending");
    if(store.getItem("torn-city-guide:training-session:"+id)!==null||store.getItem(tornTrainingRecovery.reviewKey(id))!==null)throw Error("Active or held training requires review");
    const snap=tornAccountStorage.snapshot(store,id);
    const bundle={...snap,markers:tornAccountStorage.deletionMarkers(store,id),manifestRaw:store.getItem(tornAccountRevisions.key(id)),lineageRaw:store.getItem("torn-city-guide:calendar-lineage:v1:"+id)};
    shape(bundle,id);check(guard);return bundle;
  }
  // Review a fully tracked existing V8-compatible source. Read-only;
  // localStorage is NOT a transactional source and this is not cutover.
  async function reviewLegacy(store,playerId,guard,{digest}={}){
    const id=owner(playerId),before=readLegacy(store,id,guard);
    await verify(before,id,digest?{digest}:{});
    if(!same(readLegacy(store,id,guard),before))throw Error("Legacy source changed; review again");
    return {playerId:id,bundle:clone(before)};
  }
  // Device-local receipt uses a disjoint key in the same IDB store;
  // never part of a portable account bundle or a runnable authority flag.
  const migrationKey=id=>"migration:"+owner(id);
  const buildOK=v=>typeof v==="string"&&/^[0-9a-f]{40}$/.test(v);
  const digestOK=v=>typeof v==="string"&&/^[0-9a-f]{64}$/.test(v);
  function checkedMigration(v,id){
    if(v===undefined)return null;
    if(!exact(v,["playerId","owner","version","schema","build","phase","sourceDigest","generation","reviewedAt"])||
      v.playerId!==migrationKey(id)||v.owner!==id||v.version!==1||v.schema!==VERSION||
      !buildOK(v.build)||v.phase!=="reviewed-copy"||!digestOK(v.sourceDigest)||v.generation!==1||
      !Number.isSafeInteger(v.reviewedAt)||v.reviewedAt<=0)throw Error("Invalid migration receipt; recovery review required");
    return v;
  }
  function migrationSource(store,id,guard){
    const b=readLegacy(store,id,guard);
    // Workspaces are not all registered in the legacy bundle. Until
    // explicit import authority exists, do not silently discard them.
    for(let i=0;i<store.length;i++){
      const k=store.key(i);
      if(typeof k!=="string")throw Error("Legacy key enumeration changed");
      if(k.startsWith("torn-guide:workspace:v1:")&&k.endsWith(":"+id))
        throw Error("Unmigrated owner workspace requires separate review");
    }
    check(guard);return b;
  }
  const record=(id,generation,bundle)=>({version:VERSION,playerId:id,generation,bundle});
  function checked(value,id,training=false){
    if(value===undefined)return null;
    const hasState=training&&Object.hasOwn(value??{},"trainingState");
    if(!exact(value,["version","playerId","generation","bundle",...(hasState?["trainingState"]:[])])||value.version!==VERSION||value.playerId!==id||!Number.isSafeInteger(value.generation)||value.generation<1)throw Error("Invalid authoritative account record; review required");
    shape(value.bundle,id,hasState);
    if(hasState){
      const state=value.trainingState,raw=value.bundle.records.find(r=>r.section==="training-session-review")?.value;
      if(!exact(state,["kind","stageRaw"])||raw===undefined)throw Error("Missing exact training state");
      tornTrainingRecovery.retirementSession({playerId:id,kind:state.kind,sessionRaw:raw,stageRaw:state.stageRaw},id);
    }
    return value;
  }
  // Read-only verification for the dedicated retirement boundary. Ordinary
  // verification, legacy copy, and all other writers still refuse sessions.
  async function verifyTrainingRecord(value,id,options={}){
    id=owner(id);
    if(!checked(value,id,true)?.trainingState)throw Error("Exact active or held training required");
    return verifyBundle(value.bundle,id,options,true);
  }
  // Portable validation preserves the exact active/held state.
  async function verifyPortableRecord(value,id,options={}){
    id=owner(id);
    if(!value)throw Error("Complete authoritative account record required");
    const snapshot=clone(value);
    checked(snapshot,id,true);
    if(snapshot.trainingState)await verifyTrainingRecord(snapshot,id,options);
    else await verify(snapshot.bundle,id,options);
    return snapshot;
  }
  // Pure transition builder. No generic caller-controlled after snapshot.
  // A preference can be created, replaced or deleted by exact reviewed
  // value. All other sections, tombstones and lineage remain unchanged.
  async function preparePreference(before,id,change,options={}){
    checked(before,id);
    if(!exact(change,["section","before","after"])||!allowed(change.section)||!tornAccountStorage.knownSection(id,change.section)||
      ![change.before,change.after].every(v=>v===null||typeof v==="string")||change.before===change.after)throw Error("Explicit changed preference required");
    const b=before.bundle,prior=await verify(b,id,options);
    const old=b.records.find(r=>r.section===change.section)?.value??null;
    if(old!==change.before)throw Error("Preference changed; review again");
    const records=b.records.filter(r=>r.section!==change.section);
    if(change.after!==null)records.push({section:change.section,value:change.after});
    records.sort((a,b)=>a.section.localeCompare(b.section));
    const markers=[...new Set([...b.markers,...(change.after===null?[change.section]:[])])].sort();
    const manifest=await tornAccountRevisions.observe(prior,{records,omitted:[],deleted:markers},id,options);
    for(const e of prior.entries)if(e.section!==change.section&&!same(e,manifest.entries.find(x=>x.section===e.section)))throw Error("Unrelated revision changed");
    const bundle={records,omitted:[],markers,manifestRaw:JSON.stringify(manifest),lineageRaw:b.lineageRaw};
    await verify(bundle,id,options);
    if(before.generation===Number.MAX_SAFE_INTEGER)throw Error("Account generation exhausted; review required");
    return record(id,before.generation+1,bundle);
  }
  // Separate protected reservation mutation. Legacy workspace is read-only
  // evidence for the first reviewed import, never the ongoing authority.
  async function prepareInventoryReserves(playerId,reviewed,change,approved,readContext,guard,options={}){
    const id=owner(playerId),section="inventory-reserve-targets";
    if(approved!==true||typeof readContext!=="function")throw Error("Explicit reservation review required");
    const review=clone(reviewed),d=clone(change);
    const capture=()=>{
      check(guard);
      const c=readContext();
      if(!exact(c,["playerId","record","journalPending","legacyRaw"])||c.playerId!==id||c.journalPending!==false||
        !(c.legacyRaw===null||safeSize(c.legacyRaw,500000)))throw Error("Foreign account or recovery hold");
      const result=clone(c);check(guard);return result;
    };
    const assertCurrent=()=>{if(!same(capture(),review))throw Error("Reservation review context changed");return true;};
    assertCurrent();
    const before=review.record;checked(before,id);
    if(!before)throw Error("Existing authoritative account required");
    const b=before.bundle,prior=await verify(b,id,options);
    const old=b.records.find(x=>x.section===section);
    if(b.markers.includes(section)||prior.entries.some(x=>x.section===section&&x.digest===null))
      throw Error("Deleted reservation authority requires separate recovery");
    let targets;
    if(exact(d,["kind"])&&d.kind==="import"){
      if(old||review.legacyRaw===null)throw Error("First explicit legacy import required");
      const w=JSON.parse(review.legacyRaw);
      if(!w||typeof w!=="object"||Array.isArray(w)||w.tab!=="review"||
        Object.keys(w).some(k=>!["tab","targets","scope","sort","query"].includes(k))||!Array.isArray(w.targets))
        throw Error("Invalid legacy inventory workspace");
      targets=w.targets;
    }else if(exact(d,["kind"])&&d.kind==="initialize-empty"){
      if(old||review.legacyRaw!==null)throw Error("Explicit empty initialization requires absent legacy workspace and authority");
      targets=[];
    }else if(exact(d,["kind","targets"])&&d.kind==="replace"){
      if(!old||!Array.isArray(d.targets))throw Error("Existing reservation authority required");
      targets=d.targets;
    }else throw Error("Unsupported reservation mutation");
    const value=JSON.stringify({version:1,targets});
    tornAccountStorage.validRecords([{section,value}],id);
    const normalized=JSON.stringify({version:1,targets:[...targets].sort((a,b)=>a.id-b.id||a.purpose.localeCompare(b.purpose))});
    if(old?.value===normalized||old&&same(JSON.parse(old.value).targets.slice().sort((a,b)=>a.id-b.id||a.purpose.localeCompare(b.purpose)),JSON.parse(normalized).targets))
      throw Error("Reservation targets unchanged");
    const records=b.records.filter(x=>x.section!==section).concat({section,value:normalized}).sort((a,b)=>a.section.localeCompare(b.section));
    const manifest=await tornAccountRevisions.observe(prior,{records,omitted:[],deleted:b.markers},id,options);
    for(const e of prior.entries)if(e.section!==section&&!same(e,manifest.entries.find(x=>x.section===e.section)))throw Error("Unrelated revision changed");
    const bundle={records,omitted:[],markers:clone(b.markers),manifestRaw:JSON.stringify(manifest),lineageRaw:b.lineageRaw};
    await verify(bundle,id,options);
    if(before.generation===Number.MAX_SAFE_INTEGER)throw Error("Account generation exhausted");
    assertCurrent();
    return {before,after:record(id,before.generation+1,bundle),assertCurrent};
  }
  // Bind manual commitment review to all non-session revision identities
  // and exact seasonal workspace bytes, not a permissive UI normalization.
  async function activityReviewBasis(bundle,eventWorkspaceRaw,options={}){
    if(eventWorkspaceRaw!==null){
      if(!safeSize(eventWorkspaceRaw,250000))throw Error("Seasonal workspace observation required");
      const parsed=JSON.parse(eventWorkspaceRaw);
      if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error("Invalid seasonal workspace");
    }
    const revisions=JSON.parse(bundle.manifestRaw).entries.filter(e=>!["activity-commitment-review","training-session-review"].includes(e.section))
      .map(e=>({section:e.section,revision:e.revision})).sort((a,b)=>a.section.localeCompare(b.section));
    const eventDigest=eventWorkspaceRaw===null?null:await (options.digest??tornAccountRevisions.hash)(eventWorkspaceRaw);
    if(eventDigest!==null&&(typeof eventDigest!=="string"||!/^[0-9a-f]{64}$/.test(eventDigest)))throw Error("Invalid seasonal workspace digest");
    return {revisions,eventDigest};
  }
  async function prepareActivityCommitments(playerId,reviewed,change,approved,readContext,guard,options={}){
    const id=owner(playerId),section="activity-commitment-review",now=options.now??Date.now;
    if(approved!==true||typeof readContext!=="function"||typeof now!=="function")throw Error("Explicit activity commitment review required");
    const review=clone(reviewed),d=clone(change),at=now();
    if(!Number.isSafeInteger(at)||at<=0||!exact(d,["domains","expiresAt"])||!Number.isSafeInteger(d.expiresAt)||
      d.expiresAt<=at||d.expiresAt>at+86400000)throw Error("Bounded explicit activity review required");
    const capture=()=>{
      check(guard);const c=readContext();
      if(!exact(c,["playerId","record","journalPending","eventWorkspaceRaw"])||c.playerId!==id||c.journalPending!==false||
        !(c.eventWorkspaceRaw===null||safeSize(c.eventWorkspaceRaw,250000)))throw Error("Foreign account or recovery hold");
      const result=clone(c);check(guard);return result;
    };
    const assertCurrent=()=>{
      const time=now();
      if(!Number.isSafeInteger(time)||time<at||time>=d.expiresAt||!same(capture(),review))
        throw Error("Activity commitment review changed or expired");
      return true;
    };
    assertCurrent();
    const before=review.record;checked(before,id);
    if(!before)throw Error("Existing authoritative account required");
    const b=before.bundle,prior=await verify(b,id,options);
    if(b.markers.includes(section)||prior.entries.some(x=>x.section===section&&x.digest===null))
      throw Error("Deleted activity review requires separate recovery");
    if(b.markers.includes("inventory-reserve-targets")||!b.records.some(x=>x.section==="inventory-reserve-targets"))
      throw Error("Protected inventory reserve authority required");
    // Manual attestations must be explicit, including an empty domain.
    // Claims are not derived from event projections or prices.
    const basis=await activityReviewBasis(b,review.eventWorkspaceRaw,options);
    const v={version:1,reviewedAt:at,expiresAt:d.expiresAt,basis,domains:d.domains};
    tornAccountStorage.validRecords([{section,value:JSON.stringify(v)}],id);
    v.domains=Object.fromEntries(["crime","events","general"].map(k=>[k,{attested:true,claims:v.domains[k].claims.slice().sort((a,b)=>a.id.localeCompare(b.id))}]));
    const value=JSON.stringify(v),old=b.records.find(x=>x.section===section);
    if(old?.value===value)throw Error("Activity commitments unchanged");
    const records=b.records.filter(x=>x.section!==section).concat({section,value}).sort((a,b)=>a.section.localeCompare(b.section));
    const manifest=await tornAccountRevisions.observe(prior,{records,omitted:[],deleted:b.markers},id,options);
    for(const e of prior.entries)if(e.section!==section&&!same(e,manifest.entries.find(x=>x.section===e.section)))throw Error("Unrelated revision changed");
    const bundle={records,omitted:[],markers:clone(b.markers),manifestRaw:JSON.stringify(manifest),lineageRaw:b.lineageRaw};
    await verify(bundle,id,options);
    if(before.generation===Number.MAX_SAFE_INTEGER)throw Error("Account generation exhausted");
    assertCurrent();
    return {before,after:record(id,before.generation+1,bundle),assertCurrent};
  }
  function open({indexedDB=globalThis.indexedDB,name=DB_NAME,reviewOnly=false}={}){
    if(!indexedDB)return Promise.reject(Error("IndexedDB unavailable"));
    return new Promise((resolve,reject)=>{
      let blocked=false;const req=indexedDB.open(name,VERSION);
      req.onupgradeneeded=e=>{if(reviewOnly||e.oldVersion!==0){req.transaction.abort();return;}req.result.createObjectStore(STORE,{keyPath:"playerId"});};
      req.onblocked=()=>{blocked=true;reject(Error("Account database upgrade blocked"));};
      req.onerror=()=>reject(req.error??Error("Account database open failed"));
      req.onsuccess=()=>{if(blocked){req.result.close();return;}resolve(connection(req.result,reviewOnly));};
    });
  }
  function connection(db,reviewOnly=false){
    let closed=false;const pending=new Set();
    const checkLive=guard=>{if(closed)throw Error("Account database closed");check(guard);};
    const abortPending=()=>{for(const tx of pending)try{tx.abort();}catch{}};
    const close=()=>{closed=true;abortPending();db.close();};
    db.onversionchange=close;
    function run(id,mode,guard,work,training=false){
      return new Promise((resolve,reject)=>{
        let tx;try{checkLive(guard);if(reviewOnly&&mode!=="readonly")throw Error("Authority review connection is read-only");tx=db.transaction(STORE,mode);}catch(e){reject(e);return;}
        pending.add(tx);let result,failure;
        const abort=e=>{failure=e;try{tx.abort();}catch{}};
        tx.onabort=()=>{pending.delete(tx);reject(failure??tx.error??Error("Account transaction aborted"));};
        // A completed transaction is committed even if the epoch has just
        // rotated. Report committed vs current separately; never tell the
        // caller to blindly retry an already committed write.
        tx.oncomplete=()=>{pending.delete(tx);let current=false;try{checkLive(guard);current=true;}catch{}resolve({...result,current});};
        const on=(request,fn)=>{request.onsuccess=()=>{try{checkLive(guard);fn(request.result);}catch(e){abort(e);}};};
        const done=v=>{checkLive(guard);result=v;};
        try{
          checkLive(guard);const store=tx.objectStore(STORE);
          on(store.get(id),v=>work(checked(v,id,training),store,on,done));
        }catch(e){abort(e);}
      });
    }
    async function read(playerId,guard,{digest}={}){
      const id=owner(playerId),out=await run(id,"readonly",guard,(value,store,on,done)=>done({status:value?"ready":"absent",record:value}));
      if(!out.current)throw Error(closed?"Account database closed":"Verified account epoch changed");
      if(out.record)await verify(out.record.bundle,id,digest?{digest}:{});
      checkLive(guard);return out;
    }
    async function initialize(store,playerId,review,approved,guard,{digest}={}){
      const id=owner(playerId);
      if(approved!==true||!exact(review,["playerId","bundle"])||review.playerId!==id)throw Error("Explicit owner-bound initialization approval required");
      const proposed=clone(review.bundle),options=digest?{digest}:{};
      await verify(proposed,id,options);
      check(guard);
      // Check again INSIDE the IDB transaction. This is a reviewed copy
      // only; a noncooperating legacy tab can still change localStorage.
      return run(id,"readwrite",guard,(current,dest,on,done)=>{
        const checkSource=()=>{
          if(!same(readLegacy(store,id,guard),proposed))throw Error("Legacy source changed; review again");
        };
        checkSource();
        if(current){
          const match=current.generation===1&&same(current.bundle,proposed);
          done({status:match?"already-initialized":"stale",generation:current.generation});return;
        }
        const next=record(id,1,proposed);
        on(dest.get(migrationKey(id)),receipt=>{
          if(receipt!==undefined)throw Error("Migration receipt exists; missing account requires recovery");
          checkSource();
          on(dest.add(next),()=>{checkSource();done({status:"committed",generation:1});});
        });
      });
    }
    // A point-in-time migration check against the original reviewed source.
    // No cutover, downgrade, fallback or claim of atomicity with Web Storage.
    async function inspectCopy(store,playerId,review,guard){
      const id=owner(playerId),baseline=clone(review);
      if(!exact(baseline,["playerId","bundle"])||baseline.playerId!==id)throw Error("Owner-bound migration review required");
      checkLive(guard);
      await verify(baseline.bundle,id);
      const {record:current}=await read(id,guard);
      const legacy=readLegacy(store,id,guard);
      if(!same(legacy,baseline.bundle))return {status:"legacy-diverged"};
      if(!current)return {status:"missing"};
      if(current.generation!==1)return {status:"advanced",generation:current.generation};
      return {status:same(current.bundle,baseline.bundle)?"matched":"copy-diverged",generation:1};
    }
    // Dormant reviewed-copy authority. No activation phase exists.
    function migrationReviews(store,build,guard,options={}){
      if(!buildOK(build)||!store||typeof store.key!=="function"||typeof store.getItem!=="function")
        throw Error("Exact migration build and legacy source required");
      checkLive(guard);
      const now=options.now??Date.now,digest=options.digest??tornAccountRevisions.hash,approvals=new WeakMap();
      const clock=()=>{const t=now();if(!Number.isSafeInteger(t)||t<=0)throw Error("Invalid migration clock");return t;};
      const freeze=v=>{if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
      async function fingerprint(b){
        const d=await digest(JSON.stringify(b));
        if(!digestOK(d))throw Error("Invalid migration source fingerprint");
        return d;
      }
      async function pair(id,g=guard){
        const out=await run(id,"readonly",g,(value,dest,on,done)=>{
          on(dest.get(migrationKey(id)),v=>done({record:value,receipt:checkedMigration(v,id)}));
        },true);
        if(!out.current)throw Error("Verified account epoch changed");
        if(out.record)await verifyPortableRecord(out.record,id,options);
        checkLive(g);return {record:out.record,receipt:out.receipt};
      }
      async function inspect(playerId){
        const id=owner(playerId),before=await pair(id),r=before.receipt,v=before.record;
        if(!r)return {status:v?"unreceipted-account":"uninitialized",generation:v?.generation??null};
        if(!v)return {status:"missing-account",receipt:clone(r)};
        if(r.build!==build)return {status:"build-mismatch",generation:v.generation,receipt:clone(r)};
        if(r.reviewedAt>clock())throw Error("Future-dated migration receipt");
        let b;
        try{b=migrationSource(store,id,guard);await verify(b,id,options);}
        catch(e){checkLive(guard);return {status:"legacy-unresolved",generation:v.generation,receipt:clone(r)};}
        const sourceDigest=await fingerprint(b),copyDigest=await fingerprint(v.bundle);
        if(!same(migrationSource(store,id,guard),b)||!same(await pair(id),before))throw Error("Migration inspection changed; review again");
        const status=sourceDigest!==r.sourceDigest?"legacy-diverged":
          v.generation!==r.generation?"destination-advanced":
          v.trainingState||copyDigest!==r.sourceDigest?"copy-diverged":"reviewed-copy";
        return {status,generation:v.generation,receipt:clone(r)};
      }
      async function preview(playerId){
        const id=owner(playerId),b=clone(migrationSource(store,id,guard)),before=await pair(id);
        if(before.receipt)throw Error("Migration receipt already exists; inspect recovery state");
        if(before.record&&(before.record.trainingState||before.record.generation!==1||!same(before.record.bundle,b)))
          throw Error("Destination differs from reviewed legacy copy");
        await verify(b,id,options);
        const sourceDigest=await fingerprint(b);
        if(!same(migrationSource(store,id,guard),b)||!same(await pair(id),before))throw Error("Migration preview changed");
        const at=clock(),expiresAt=at+120000;
        if(!Number.isSafeInteger(expiresAt))throw Error("Migration clock exhausted");
        const receipt={playerId:migrationKey(id),owner:id,version:1,schema:VERSION,build,phase:"reviewed-copy",sourceDigest,generation:1,reviewedAt:at};
        const display=freeze({playerId:id,source:clone(b),destination:before.record?"matching-copy":"absent",receipt:clone(receipt),expiresAt});
        approvals.set(display,{id,b,before,receipt,at,expiresAt});
        return display;
      }
      async function commit(review,approved){
        if(approved!==true||!review||!approvals.has(review))throw Error("Explicit exact migration approval required");
        const c=approvals.get(review);approvals.delete(review);
        const start=clock(),limit=Math.min(c.expiresAt,start+5000);
        const live=()=>{
          checkLive(guard);
          const t=clock();if(t<c.at||t<start||t>=limit)throw Error("Migration review expired");
          if(!same(migrationSource(store,c.id,guard),c.b))throw Error("Migration source changed");
          return true;
        };
        live();await verify(c.b,c.id,options);
        if(await fingerprint(c.b)!==c.receipt.sourceDigest)throw Error("Migration fingerprint changed");
        live();
        return run(c.id,"readwrite",live,(value,dest,on,done)=>{
          on(dest.get(migrationKey(c.id)),raw=>{
            const receipt=checkedMigration(raw,c.id);
            if(receipt||!same(value,c.before.record)){done({status:"stale",generation:value?.generation??null});return;}
            const writeReceipt=()=>on(dest.add(clone(c.receipt)),()=>{
              live();done({status:"committed",generation:1,phase:"reviewed-copy"});
            });
            if(value)writeReceipt();
            else on(dest.add(record(c.id,1,clone(c.b))),writeReceipt);
          });
        },true);
      }
      return Object.freeze({inspect,preview,commit});
    }
    async function editPreference(playerId,review,change,approved,guard,options={}){
      const id=owner(playerId);
      if(approved!==true)throw Error("Explicit preference approval required");
      check(guard);
      const before=clone(review),mutation=clone(change);
      checked(before,id);
      const next=await preparePreference(before,id,mutation,options);
      check(guard);
      return run(id,"readwrite",guard,(current,store,on,done)=>{
        // Generation AND full exact reviewed bytes are compared within
        // the same authoritative transaction as the write. No await here.
        if(!current||current.generation!==before.generation||!same(current,before)){done({status:"stale",generation:current?.generation??null});return;}
        on(store.put(next),()=>done({status:"committed",generation:next.generation}));
      });
    }
    async function editInventoryReserves(playerId,reviewed,change,approved,readContext,guard,options={}){
      const id=owner(playerId);checkLive(guard);
      const candidate=await prepareInventoryReserves(id,reviewed,change,approved,readContext,guard,options);
      return run(id,"readwrite",guard,(current,store,on,done)=>{
        if(!current||!same(current,candidate.before)){done({status:"stale",generation:current?.generation??null});return;}
        candidate.assertCurrent();
        on(store.put(candidate.after),()=>{candidate.assertCurrent();done({status:"committed",generation:candidate.after.generation});});
      });
    }
    async function reviewActivityCommitments(playerId,reviewed,change,approved,readContext,guard,options={}){
      const id=owner(playerId);checkLive(guard);
      const candidate=await prepareActivityCommitments(id,reviewed,change,approved,readContext,guard,options);
      return run(id,"readwrite",guard,(current,store,on,done)=>{
        if(!current||!same(current,candidate.before)){done({status:"stale",generation:current?.generation??null});return;}
        candidate.assertCurrent();
        on(store.put(candidate.after),()=>{candidate.assertCurrent();done({status:"committed",generation:candidate.after.generation});});
      });
    }
    // Narrow V7 entrypoint. Never accept an arbitrary caller-built
    // candidate or expose a generic write callback. The scheduler module
    // generates the candidate internally from explicit reviewed evidence.
    async function planRehab(playerId,reviewed,change,approved,readContext,guard,options={}){
      const id=owner(playerId);
      checkLive(guard);
      if(typeof tornSchedulerPersistence==="undefined")throw Error("Scheduler policy adapter unavailable");
      const candidate=await tornSchedulerPersistence.prepare(id,reviewed,change,approved,readContext,guard,options);
      const before=candidate.before,next=candidate.after;
      checkLive(guard);
      return run(id,"readwrite",guard,(current,store,on,done)=>{
        if(!current||current.generation!==before.generation||!same(current,before)){done({status:"stale",generation:current?.generation??null});return;}
        candidate.assertCurrent();
        on(store.put(next),()=>{
          // The request has succeeded, but the transaction has not
          // committed yet. Abort if policy or authorization changed.
          candidate.assertCurrent();
          done({status:"committed",generation:next.generation});
        });
      });
    }
    // Narrow V6-style completion: exact calendar and expense evidence
    // advance together or not at all. Never accept an after bundle.
    async function completeRehab(playerId,reviewed,decision,approved,readContext,guard,options={}){
      const id=owner(playerId);checkLive(guard);
      if(typeof tornRehabTransaction==="undefined")throw Error("Rehab completion adapter unavailable");
      const candidate=await tornRehabTransaction.prepare(id,reviewed,decision,approved,readContext,guard,options);
      checkLive(guard);
      if(candidate.status!=="candidate")return candidate;
      return commitRehabCandidate(id,candidate,guard);
    }
    function commitRehabCandidate(id,candidate,guard){
      const before=candidate.before,next=candidate.after;
      return run(id,"readwrite",guard,(current,store,on,done)=>{
        if(!current||current.generation!==before.generation||!same(current,before)){done({status:"stale",generation:current?.generation??null});return;}
        candidate.assertCurrent();
        on(store.put(next),()=>{
          candidate.assertCurrent();
          done({status:"committed",generation:next.generation,eventId:candidate.eventId,cost:candidate.cost,attribution:candidate.attribution});
        });
      });
    }
    async function completeEarlyRehab(playerId,reviewed,decision,approved,readContext,lease,options={}){
      const id=owner(playerId),guard=()=>lease?.isCurrent()===true;
      checkLive(guard);
      if(typeof tornRehabTransaction==="undefined")throw Error("Rehab completion adapter unavailable");
      const candidate=await tornRehabTransaction.prepareEarly(id,reviewed,decision,approved,readContext,lease,options);
      checkLive(guard);
      return candidate.status==="candidate"?commitRehabCandidate(id,candidate,guard):candidate;
    }
    // Narrow ordinary calendar mutations, distinct from imported merges
    // and the V6/V7 rehab evidence paths. No generic after-state writer.
    async function calendarMutation(playerId,reviewed,change,approved,readContext,guard,options,mode){
      const id=owner(playerId);checkLive(guard);
      if(typeof tornCalendarTransaction==="undefined")throw Error("Calendar transaction adapter unavailable");
      const candidate=await tornCalendarTransaction.prepare(id,reviewed,change,approved,readContext,guard,mode,options);
      const before=candidate.before,next=candidate.after;
      checkLive(guard);
      return run(id,"readwrite",guard,(current,store,on,done)=>{
        if(!current||current.generation!==before.generation||!same(current,before)){done({status:"stale",generation:current?.generation??null});return;}
        candidate.assertCurrent();
        on(store.put(next),()=>{
          candidate.assertCurrent();
          done({status:"committed",generation:next.generation,eventId:candidate.eventId});
        });
      });
    }
    const mutateCalendar=(id,review,change,approved,readContext,guard,options={})=>calendarMutation(id,review,change,approved,readContext,guard,options,"ordinary");
    const mutateOperationalCalendar=(id,review,change,approved,readContext,guard,options={})=>calendarMutation(id,review,change,approved,readContext,guard,options,"operational");
    async function appendExpense(playerId,reviewed,approved,readContext,guard,section){
      const id=owner(playerId);
      checkLive(guard);
      const candidate=await tornExpenseTransaction.prepare(id,reviewed,approved,readContext,guard,section);
      const {before,after}=candidate;
      return run(id,"readwrite",guard,(current,store,on,done)=>{
        if(!current||!same(current,before)){done({status:"stale",generation:current?.generation??null});return;}
        candidate.assertCurrent();
        on(store.put(after),()=>{
          candidate.assertCurrent();
          done({status:"committed",generation:after.generation});
        });
      });
    }
    // Dedicated reviewed session read/lifecycle. There is intentionally no
    // production import/migration or runnable UI activation route.
    async function readTrainingRetirement(playerId,guard,options={}){
      const id=owner(playerId),out=await run(id,"readonly",guard,(value,store,on,done)=>done({status:value?"ready":"absent",record:value}),true);
      if(!out.current)throw Error("Verified account epoch changed");
      if(out.record){
        if(out.record.trainingState)await verifyTrainingRecord(out.record,id,options);
        else await verify(out.record.bundle,id,options);
      }
      checkLive(guard);return out;
    }
    // Read-only reviewed export; never substitute a later generation.
    async function readPortableBackup(playerId,reviewed,guard,options={}){
      const id=owner(playerId),expected=clone(reviewed);
      checkLive(guard);
      await verifyPortableRecord(expected,id,options);
      const out=await readTrainingRetirement(id,guard,options);
      if(!out.record||!same(out.record,expected))throw Error("Portable backup record changed; review again");
      checkLive(guard);
      return {playerId:id,record:clone(out.record)};
    }
    // Dormant, intentionally restrictive recovery into a fresh destination.
    // Actual browser authority and old-client isolation are separate gates.
    function portableRestoration(store,guard,options={}){
      if(typeof tornAccountBackup==="undefined"||!store||typeof store.getItem!=="function"||typeof store.key!=="function")
        throw Error("Transactional backup codec and fresh legacy storage required");
      checkLive(guard);
      const codec=tornAccountBackup.createTransactionalCodec(),reviews=new WeakMap(),now=options.now??Date.now;
      const clock=()=>{const t=now();if(!Number.isSafeInteger(t)||t<=0)throw Error("Invalid restore clock");return t;};
      const freeze=v=>{if(v&&typeof v==="object"){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
      const emptyLegacy=id=>{
        checkLive(guard);
        // First slice refuses even unrelated legacy keys; absence of
        // registered sections alone cannot establish a fresh destination.
        if(store.length!==0||store.key(0)!==null||tornAccountStorage.journalPending(store,id)||
          tornAccountStorage.snapshot(store,id).records.length||
          tornAccountStorage.deletionMarkers(store,id).length||
          store.getItem(tornAccountRevisions.key(id))!==null||
          store.getItem("torn-city-guide:calendar-lineage:v1:"+id)!==null||
          store.getItem("torn-guide:workspace:v1:events:"+id)!==null||
          store.getItem("torn-guide:workspace:v1:inventory-reserves:"+id)!==null)
          throw Error("Fresh empty legacy destination required; existing data or recovery history");
        checkLive(guard);
      };
      async function preview(playerId,text,secret){
        const id=owner(playerId);
        emptyLegacy(id);
        const inspectDestination=()=>run(id,"readonly",guard,(value,dest,on,done)=>{
          on(dest.get(migrationKey(id)),receipt=>done({record:value,receipt:receipt!==undefined}));
        },true);
        const before=await inspectDestination();
        if(!before.current)throw Error("Verified account epoch changed");
        if(before.record!==null)throw Error("Authoritative destination already occupied");
        if(before.receipt)throw Error("Migration receipt exists; missing account requires recovery");
        const decoded=await codec.decrypt(text,id,secret);
        checkLive(guard);
        if(!exact(decoded,["playerId","createdAt","record"])||decoded.playerId!==id||
          !Number.isSafeInteger(decoded.createdAt)||decoded.createdAt<0||decoded.createdAt>clock()+1000)
          throw Error("Invalid authenticated restore envelope");
        const proposed=await verifyPortableRecord(decoded.record,id,options);
        if(proposed.trainingState)throw Error("Active or held backup requires separate recovery review");
        emptyLegacy(id);
        const after=await inspectDestination();
        if(!after.current)throw Error("Verified account epoch changed");
        if(after.record!==null)throw Error("Authoritative destination already occupied");
        if(after.receipt)throw Error("Migration receipt exists; missing account requires recovery");
        emptyLegacy(id);
        const at=clock(),expiresAt=at+120000;
        if(!Number.isSafeInteger(expiresAt))throw Error("Restore clock exhausted");
        // This is the exact immutable authenticated record the user reviews.
        const display=freeze({playerId:id,createdAt:decoded.createdAt,record:clone(proposed),
          destination:"empty",reviewedAt:at,expiresAt});
        reviews.set(display,{id,proposed:clone(proposed),at,expiresAt});
        return display;
      }
      async function commit(review,approved){
        if(approved!==true||!review||typeof review!=="object"||!reviews.has(review))
          throw Error("Explicit exact portable restore approval required");
        const c=reviews.get(review);reviews.delete(review);
        const start=clock(),limit=Math.min(c.expiresAt,start+5000);
        const currentGuard=()=>{
          checkLive(guard);
          const t=clock();
          if(t<c.at||t<start||t>=limit)throw Error("Portable restore review expired");
          emptyLegacy(c.id);return true;
        };
        currentGuard();
        // Revalidate before opening the short-lived write transaction.
        await verifyPortableRecord(c.proposed,c.id,options);
        currentGuard();
        return run(c.id,"readwrite",currentGuard,(current,dest,on,done)=>{
          currentGuard();
          if(current!==null){done({status:"stale",generation:current.generation});return;}
          // add, never put: even a same-generation or identical existing
          // record is an occupied destination. Preserve all source bytes.
          on(dest.get(migrationKey(c.id)),receipt=>{
            if(receipt!==undefined)throw Error("Migration receipt exists; missing account requires recovery");
            currentGuard();
            on(dest.add(c.proposed),()=>{
              currentGuard();
              done({status:"committed",generation:c.proposed.generation});
            });
          });
        },true);
      }
      return Object.freeze({preview,commit});
    }
    async function retireTraining(playerId,reviewed,approved,readContext,guard,options={},uncertain=false){
      const id=owner(playerId);checkLive(guard);
      if(typeof tornTrainingRetirement==="undefined")throw Error("Training retirement adapter unavailable");
      const candidate=await tornTrainingRetirement.prepare(id,reviewed,approved,readContext,guard,options,uncertain);
      const {before,after}=candidate;
      return run(id,"readwrite",guard,(current,store,on,done)=>{
        if(!current||!same(current,before)){done({status:"stale",generation:current?.generation??null});return;}
        candidate.assertCurrent();
        on(store.put(after),()=>{
          candidate.assertCurrent();
          done({status:"committed",generation:after.generation,started:candidate.started,estimateAdded:candidate.estimateAdded});
        });
      },true);
    }
    const retireUncertainTraining=(id,reviewed,approved,read,guard,options={})=>retireTraining(id,reviewed,approved,read,guard,options,true);
    // Narrow lifecycle decisions, including a reviewed observation
    // baseline and evidence pair; no generic replacement or after-state.
    async function trainingMutation(playerId,reviewed,approved,readContext,guard,options,mode){
      const id=owner(playerId);checkLive(guard);
      if(typeof tornTrainingLifecycle==="undefined")throw Error("Training lifecycle adapter unavailable");
      const candidate=await tornTrainingLifecycle.prepare(id,reviewed,approved,readContext,guard,mode,options);
      const {before,after}=candidate;
      return run(id,"readwrite",guard,(current,store,on,done)=>{
        if(!current||!same(current,before)){done({status:"stale",generation:current?.generation??null});return;}
        candidate.assertCurrent();
        on(store.put(after),()=>{
          candidate.assertCurrent();
          done({status:"committed",generation:after.generation,started:candidate.started,index:candidate.index});
        });
      },true);
    }
    const createTraining=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"create");
    const confirmTrainingAction=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"confirm");
    const armTrainingObservation=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"baseline");
    const confirmObservedTrainingAction=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"observe");
    const replanTraining=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"replan");
    const recoverTrainingCheckpoint=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"recover");
    const resumeHeldTraining=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"resume");
    const reviewTrainingSchedule=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"schedule");
    // Dormant internal composition: the exact reviewed decision reaches
    // the same full-record CAS, never a caller-supplied after-bundle.
    function guardedTrainingReviews({readContext,lease,now=Date.now},options={}){
      if(typeof tornTrainingGuardedReview==="undefined")throw Error("Guarded scheduling composition unavailable");
      return tornTrainingGuardedReview.create({readContext,lease,now,verifyOptions:options,
        write:(id,review,approved,read,guard)=>trainingMutation(id,review,approved,read,guard,options,"schedule")});
    }
    const resumeHeldTrainingSchedule=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"resumeSchedule");
    const recoverTrainingResource=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"recoverResource");
    const retainUnresolvedTrainingResource=(id,review,approved,read,guard,options={})=>trainingMutation(id,review,approved,read,guard,options,"unresolvedResource");
    const appendManualSpend=(id,review,approved,read,guard)=>appendExpense(id,review,approved,read,guard,"activity-spend");
    const appendTrainingEstimate=(id,review,approved,read,guard)=>appendExpense(id,review,approved,read,guard,"training-spend-estimates");
    return Object.freeze({isOpen:()=>!closed,read,initialize,inspectCopy,migrationReviews,editPreference,editInventoryReserves,reviewActivityCommitments,planRehab,completeRehab,completeEarlyRehab,mutateCalendar,mutateOperationalCalendar,
      appendManualSpend,appendTrainingEstimate,readTrainingRetirement,readPortableBackup,portableRestoration,createTraining,confirmTrainingAction,armTrainingObservation,confirmObservedTrainingAction,replanTraining,recoverTrainingCheckpoint,resumeHeldTraining,reviewTrainingSchedule,guardedTrainingReviews,resumeHeldTrainingSchedule,recoverTrainingResource,retainUnresolvedTrainingResource,retireTraining,retireUncertainTraining,abortPending,close});
  }
  // Inspection only. No active phase, operational data or fallback route.
  async function openAuthorityReview({indexedDB=globalThis.indexedDB,store,readContext,guard,legacyOrigin,build,now=Date.now},options={}){
    const originOK=v=>typeof v==="string"&&/^https:\/\/[a-z0-9.-]+(?::[0-9]{1,5})?$/.test(v);
    if(!originOK(legacyOrigin)||!buildOK(build)||typeof readContext!=="function"||typeof now!=="function")
      throw Error("Exact authority review host required");
    check(guard);
    let closed=false,db=null;
    function invalidate(){if(!closed){closed=true;db?.close();}}
    function capture(){
      check(guard);
      const c=readContext();
      if(!exact(c,["playerId","build","origin","epoch","visible"])||c.playerId!==owner(c.playerId)||
        c.build!==build||!originOK(c.origin)||typeof c.epoch!=="string"||!c.epoch.length||c.epoch.length>128||c.visible!==true)
        throw Error("Verified visible account and build required");
      const snapshot=clone(c);check(guard);return snapshot;
    }
    const initial=capture();
    const current=()=>{
      if(closed)throw Error("Authority review invalidated");
      try{
        if(!db?.isOpen())throw Error("Authority review database closed");
        if(!same(capture(),initial))throw Error("Authority review context changed");
        return true;
      }catch(e){invalidate();throw e;}
    };
    // Never initialize/upgrade on startup inspection; no write transaction
    // can be opened even if an internal caller misroutes an operation.
    db=await open({indexedDB,reviewOnly:true});
    let inspector;
    try{current();inspector=db.migrationReviews(store,build,current,{...options,now});}
    catch(e){invalidate();throw e;}
    const hold=(status,generation=null)=>Object.freeze({playerId:initial.playerId,build,
      origin:initial.origin,legacyOrigin,status,generation,
      isolation:initial.origin===legacyOrigin?"same-origin-unfenced":"separate-origin-unverified",
      mode:"hold",canReadOperational:false,canWrite:false,allowLegacyFallback:false});
    async function inspect(){
      try{
        current();
        // A separate origin cannot directly inspect the old localStorage.
        // A caller-provided proxy is not transfer or isolation proof.
        if(initial.origin!==legacyOrigin)return hold("cross-origin-transfer-unverified");
        const v=await inspector.inspect(initial.playerId);
        current();
        return hold(v.status,v.generation??null);
      }catch{return hold("authority-unresolved");}
    }
    async function requireOperational(){
      const result=await inspect();
      throw Error("Account authority HOLD: "+result.status);
    }
    return Object.freeze({inspect,requireOperational,invalidate});
  }
  return Object.freeze({open,openAuthorityReview,reviewLegacy,verify,verifyTrainingRecord,verifyPortableRecord,preparePreference,prepareInventoryReserves,prepareActivityCommitments,activityReviewBasis,DB_NAME,VERSION});
})();
