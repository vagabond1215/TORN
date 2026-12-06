"use strict";
(()=>{
 const status=document.getElementById("result"),view=document.getElementById("topic-view");
 if(!isSecureContext||!navigator.locks?.request||!indexedDB||!crypto.subtle){status.textContent="FAIL: secure native browser APIs unavailable";return;}
 const T=fixtureTransport,visible=()=>document.visibilityState==="visible";
 const locks={request:(key,opts,cb)=>navigator.locks.request(fixtureName+":"+key,opts,cb)};
 let model,worker,viewer,encrypted=null,deliveryCount=0;
 const host=tornLogHost.create({enabled:true,legacy:tornLogGuide,api:tornGuideApi,visible,build:onChange=>{
   worker=tornLogOwnedWorker.create({api:tornGuideApi,legacy:tornLogGuide,openArchive:T.open,locks,visible,clock:T.clock});
   viewer=tornDurableLogView.create({api:tornGuideApi,openArchive:T.open,visible,encode:tornLogFileCodec.encode});
   model=tornLogOwnedUi.create({worker,viewer,onChange,deliver:text=>{
     encrypted=text;deliveryCount++;
     const url=URL.createObjectURL(new Blob([text],{type:"application/json"})),a=document.createElement("a");
     a.href=url;a.download="synthetic-host.tornlog";document.body.append(a);
     try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
   }});
   return {model,mount:tornLogOwnedUi.mount};
 }});
 const route=name=>{
   host.beforeRoute(name);history.replaceState(null,"","#"+name);
   if(name==="log"){view.innerHTML=tornLogGuide.render();tornLogGuide.wire(view);host.mount(view);}
   else view.textContent="Synthetic non-Log route";
 };
 window.addEventListener("torn-guide-sync",host.lifecycle);
 document.addEventListener("visibilitychange",host.lifecycle);
 window.addEventListener("pagehide",host.pageHide);
 window.addEventListener("pageshow",host.lifecycle);
 const read=async fn=>{let s;try{s=await T.open();return await fn(s);}finally{s?.close();}};
 // Expose synthetic fixture controls to the local Playwright driver only.
 window.logHostFixture={
   route,state:()=>model.snapshot(),action:(name,credentials)=>model.action(name,credentials),
   verify:host.verify,tick:async()=>host.tick(await T.advance()),
   hold:T.hold,held:T.held,resume:T.resume,reconnect:T.reconnect,stats:T.stats,
   metadata:()=>read(s=>s.reviewSources("1",()=>true)),
   seedCompanion:(rows)=>read(async s=>{const before=await s.reviewSources("1",()=>true),now=Date.now();return s.importCompanion(1,before,{version:1,playerId:1,capturedAt:now,rows:rows??[{at:now,text:"Synthetic companion observation"}]},true,()=>true,{now});}),
   decode:(pass)=>tornLogFileCodec.decode(encrypted,"1",pass,true,()=>true),
   decodeSaved:(text,pass)=>tornLogFileCodec.decode(text,"1",pass,true,()=>true),
   exactRows:()=>read(async s=>({api:(await s.readPage("1",()=>true)).records,companion:(await s.readCompanionPage("1",()=>true)).records})),
   deliveries:()=>deliveryCount,clearCiphertext:()=>{encrypted=null;},
   pageHide:host.pageHide,pageShow:host.lifecycle,release:()=>model.leave(),
   cleanup:async()=>{T.resume();await model.leave();viewer.close();encrypted=null;}
 };
 route("log");status.textContent="READY: synthetic host; native acceptance not yet run.";
})();
