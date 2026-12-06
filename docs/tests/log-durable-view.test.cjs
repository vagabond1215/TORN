"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const V=new Function("tornLogRecords","tornLogArchive","tornLogExportPreview",read("log-durable-view.js")+"\nreturn tornDurableLogView;")({text:r=>r.title},{},{});
async function run(){
 const at=Date.UTC(2026,11,5),apiRows=Array.from({length:2001},(_,i)=>({source:"api-log",sourceId:"a"+i,occurredAt:at-i*1000,title:"API "+i,category:"Crime",fields:{nerve:3}})),comp={source:"companion-log",sourceId:"c",occurredAt:at,text:"Companion"};
 let epoch=1,verified=false,visible=true,player="1",opens=0,closed=0,abort=0,fail=false,revision=1,delay=null;
 const review=()=>({api:{playerId:player,checkpoint:{olderState:"more",gap:null},blocked:null,revision},companion:{playerId:player,revision:1}});
 const api={idleLogSession:()=>{const e=epoch,p=player;return {playerId:p,isCurrent:()=>e===epoch&&p===player,isVerified:()=>verified};}};
 const openArchive=async()=>{opens++;return {reviewSources:async()=>review(),abortPending:()=>{abort++;},close:()=>{closed++;}};};
 const preview=async(store,p,r,approved,g)=>{if(delay)await delay;if(fail)throw Error("failed");return {playerId:p,source:"unified-log",review:r,evictionAllowed:false,count:2002,sourceCounts:{api:2001,companion:1},coverage:"Stored only",chunks:[{records:apiRows},{records:[comp]}]};};
 const make=()=>V.create({api,openArchive,visible:()=>visible,preview}),v=make();
 const load=async()=>{const inspected=await v.inspect();assert.equal(inspected.status,"ready");return v.refresh(true,inspected.review);};
 assert.equal((await v.refresh(false)).status,"review-required");assert.equal((await v.inspect()).status,"verification-required");assert.equal((await v.refresh(true)).status,"verification-required");assert.equal(opens,0);
 verified=true;assert.equal((await v.refresh(true)).status,"review-required");
 const first=await v.inspect();assert.equal(first.status,"ready");assert.equal(v.view().total,null);first.review.api.revision=999;assert.equal((await v.refresh(true,first.review)).status,"review-required");
 const stale=await v.inspect();revision++;assert.equal((await v.refresh(true,stale.review)).status,"review-changed");assert.equal(v.view().total,null);
 assert.equal((await load()).count,2002);assert.equal(v.view().total,2002);assert.equal(v.view().rows.length,50);assert.equal(v.view({page:999}).rows.length,2);
 assert.equal(v.view({source:"companion"}).matching,1);assert.equal(v.view({query:"API 2000"}).matching,1);assert.equal(v.view({date:"2026-12-05"}).matching,2);
 const x=v.view();x.rows[0].text="mutated";assert.notEqual(v.view().rows[0].text,"mutated");
 assert.equal((await v.checkCurrent()).status,"current");fail=true;assert.equal((await load()).retained,true);assert.equal(v.view().total,2002);fail=false;
 revision++;assert.equal((await v.checkCurrent()).status,"changed");assert.equal(v.view().status,"not-loaded");
 assert.equal((await load()).status,"loaded");epoch++;assert.equal(v.view().total,null);
 assert.equal((await load()).status,"loaded");visible=false;assert.equal(v.view().rows.length,0);visible=true;
 let release;delay=new Promise(r=>release=r);const selected=await v.inspect();const pending=v.refresh(true,selected.review);await Promise.resolve();await Promise.resolve();epoch++;v.lifecycle();release();assert.equal((await pending).status,"cancelled");assert.equal(v.view().total,null);delay=null;
 const old=await v.inspect();player="2";assert.equal((await v.refresh(true,old.review)).status,"review-required");assert.equal((await load()).status,"loaded");assert.equal(v.view().playerId,"2");v.close();assert.equal(v.view().total,null);assert.ok(closed>0&&abort>0);
 console.log("Staged durable viewer: explicit verified review, >2k rows, filters, immutable projections, refresh failure, stale snapshot and lifecycle cancellation passed.");
}
module.exports=run;if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
