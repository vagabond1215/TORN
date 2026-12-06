"use strict";
// Stable synthetic row shape and head overlap across independent windows.
function ownedFixturePage(id,now,head){
 const row=(id,at)=>({id,timestamp:Math.floor(at/1000),details:{id:123,category:"Fixture",title:"Synthetic event"},data:{quantity:1},params:{}});
 return {log:[row(id,now),...(head?[row(head.id,head.at)]:[])],_metadata:{links:{prev:null,next:null}}};
}
if(typeof module!=="undefined"&&module.exports)module.exports=ownedFixturePage;
if(typeof document!=="undefined")(()=>{
 const $=id=>document.getElementById(id),result=$("result"),evidence=$("evidence");
 const url=new URL(location.href);let run=url.searchParams.get("run");
 if(!run){run=crypto.randomUUID();url.searchParams.set("run",run);history.replaceState(null,"",url);}
 if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(run)){result.textContent="FAIL: invalid fixture run";return;}
 if(!navigator.locks?.request||!indexedDB){result.textContent="FAIL: native Web Locks or IndexedDB unavailable";return;}
 const name="torn-log-owned-ui-fixture:"+run;
 $("run").textContent="Open this exact URL in a second visible window: "+url.href;
 const openArchive=()=>tornLogArchive.open({name});
 const locks={request:(key,opts,cb)=>navigator.locks.request(name+":"+key,opts,cb)};
 const visible=()=>document.visibilityState==="visible";
 const tab=crypto.randomUUID(),messages=[];
 let epoch=1,time=Date.now(),requests=0,hold=null,pending=null;
 const note=(label,value)=>{messages.push(label+" "+JSON.stringify(value));evidence.textContent=messages.slice(-40).join("\n");};
 const api={idleLogSession:()=>{const e=epoch;return {playerId:"1",isCurrent:()=>e===epoch,isVerified:()=>e===epoch};},
 cancelIdleLog:()=>note("UNEXPECTED shared cancellation",true),
 idleLogPage:async(c,g)=>{
   if(!g?.isCurrent())return {status:"changed"};
   requests++;note("Synthetic request",{requests,c});
   if(hold){pending=hold;hold=null;note("Response held",true);await pending.promise;pending=null;}
   if(!g.isCurrent())return {status:"changed"};
   let store;try{store=await openArchive();const s=await store.state("1",g.isCurrent);if(!g.isCurrent())return {status:"changed"};return {status:"ok",payload:ownedFixturePage(tab+":"+requests,time,s.checkpoint.head)};}finally{store?.close();}
 }};
 // Legacy adapter is synthetic here; real legacy adapter is tested by
 // log-owned-worker.test.cjs. It never sends a request in this fixture.
 const legacy={manageApiWorker:async()=>({status:"managed"}),retireApiWorker:async()=>({status:"retired"}),tick:()=>({status:"idle"})};
 const worker=tornLogOwnedWorker.create({api,legacy,openArchive,locks,visible,clock:()=>time,onStatus:s=>note("Worker",s)});
 const viewer=tornDurableLogView.create({api,openArchive,visible,encode:tornLogFileCodec.encode});
 let panel;const model=tornLogOwnedUi.create({worker,viewer,deliver:text=>{const url=URL.createObjectURL(new Blob([text],{type:"application/json"})),a=document.createElement("a");a.href=url;a.download="synthetic-log-archive.tornlog";document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}},onChange:()=>panel?.render()});
 panel=tornLogOwnedUi.mount($("controls"),model);
 const observe=()=>model.lifecycle();
 document.addEventListener("visibilitychange",observe);window.addEventListener("pagehide",()=>{void worker.release();});
 $("step").onclick=async()=>{let store;try{store=await openArchive();const s=await store.state("1",()=>true);time=Math.max(time,s.checkpoint.lastPageAt??0)+600000;}catch(e){note("Fixture clock error",e.message);return;}finally{store?.close();}const p=model.tick(time);panel.render();note("Tick",await p);panel.render();};
 $("hold").onclick=()=>{if(hold||pending)return;let resolve;const promise=new Promise(r=>resolve=r);hold={promise,resolve};note("Next response will be held",true);};
 $("resume").onclick=()=>{pending?.resolve();hold?.resolve();hold=null;};
 $("reconnect").onclick=()=>{epoch++;observe();note("Connection epoch",epoch);};
 $("check").onclick=async()=>{let store;try{store=await openArchive();note("Native metadata",await store.reviewSources("1",()=>true));}catch(e){note("Storage error",e.message);}finally{store?.close();}};
 $("cleanup").onclick=async()=>{
   if(!confirm("Delete only this synthetic run database? Close the other fixture window first."))return;
   pending?.resolve();hold?.resolve();hold=null;await worker.release();viewer.close();
   const req=indexedDB.deleteDatabase(name);req.onsuccess=()=>{result.textContent="Fixture database deleted. Close this window.";};req.onerror=()=>{result.textContent="FAIL: fixture deletion failed";};req.onblocked=()=>{result.textContent="Blocked: close other fixture windows.";};
 };
 result.textContent="READY: native APIs available. Follow acceptance steps; readiness is not a pass.";
})();
