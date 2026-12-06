"use strict";
/* Synthetic transport only; actual legacy adapter uses this global.
 * UUID-only run namespace, no credentials, fetch or production DB.
 */
const fixtureRun=new URL(location.href).searchParams.get("run");
if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(fixtureRun??""))throw Error("Explicit synthetic fixture UUID required");
const fixtureName="torn-log-native-host:"+fixtureRun;
const fixtureTransport=(()=>{
 let epoch=1,verified=false,connected=true,time=Date.now(),hold=null,waiting=null,calls=[],cancels=0;
 const tab=crypto.randomUUID();
 const open=()=>tornLogArchive.open({name:fixtureName});
 const api={
   state:{identity:{id:1}},isConnected:()=>connected,
   idleLogSession:()=>{
     if(!connected)return null;
     const e=epoch,valid=()=>connected&&epoch===e;
     return {playerId:"1",isCurrent:valid,isVerified:()=>valid()&&verified};
   },
   cancelIdleLog:()=>{cancels++;},
   idleLogPage:async(cursor,authorization)=>{
     const current=()=>authorization?.isCurrent()===true;
     if(!current())return {status:"changed"};
     calls.push({cursor,verifyOnly:authorization.verifyOnly===true});
     if(hold){waiting=hold;hold=null;waiting.entered=true;await waiting.promise;waiting=null;}
     if(!current())return {status:"changed"};
     if(!verified||authorization.verifyOnly){verified=true;return {status:"verified"};}
     let store;
     try{
       store=await open();const s=await store.state("1",current);
       if(!current())return {status:"changed"};
       const row=(id,at)=>({id,timestamp:Math.floor(at/1000),details:{id:123,category:"Fixture",title:"Synthetic event"},data:{quantity:1},params:{}});
       return {status:"ok",payload:{log:[row(tab+":"+calls.length,time),...(s.checkpoint.head?[row(s.checkpoint.head.id,s.checkpoint.head.at)]:[])],_metadata:{links:{prev:null,next:null}}}};
     }finally{store?.close();}
   }
 };
 return {api,open,clock:()=>time,advance:async()=>{let s;try{s=await open();const a=await s.state("1",()=>true);time=Math.max(time,a.checkpoint.lastPageAt??0)+600000;return time;}finally{s?.close();}},
   hold:()=>{if(hold||waiting)throw Error("Already held");let resolve;const promise=new Promise(r=>resolve=r);hold={promise,resolve,entered:false};},
   held:()=>waiting?.entered===true,
   resume:()=>{waiting?.resolve();hold?.resolve();hold=null;},
   reconnect:()=>{epoch++;verified=false;window.dispatchEvent(new Event("torn-guide-sync"));},
   stats:()=>({calls:calls.slice(),cancels,verified})};
})();
const tornGuideApi=fixtureTransport.api;
