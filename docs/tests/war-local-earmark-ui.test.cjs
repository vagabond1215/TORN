"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8"),M=require("../faction-ledger-model.js");
const scope={owner:1,faction:2,connection:"a",rows:[]},api={state:{identity:{id:1}},factionAccess:()=>({snapshot:scope,stale:false})};
const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
let allow=true,lockAvailable=true;
const nav={locks:{request:async(name,opt,fn)=>{assert.equal(name,'torn-guide:war-earmarks:[1,2]');assert.equal(opt.ifAvailable,true);return fn(lockAvailable?{}:null);}}};
const lsrc=read("faction-ledger-ui.js").replace("return {render,wire,tick,accountNames,warAllocationStatus,applyWarAllocation};","return {render,wire,tick,accountNames,warAllocationStatus,applyWarAllocation,accountRows,allocation,setBalance:s=>snapshot=s};");
const make=()=>new Function("tornFactionLedgerModel","tornGuideApi","localStorage","navigator","window",lsrc+"\nreturn tornFactionLedger;")(M,api,store,nav,{addEventListener(){}});
const wsrc=read("war-settlement-ui.js").replace("return {render,wire,sync,tick,formatSale,","return {localAllocationQuote,render,wire,sync,tick,formatSale,");
const war=new Function("tornWarSettlement","window",wsrc+"\nreturn tornWarSettlementUi;")({}, {addEventListener(){}});
const d={budgetDirty:false,budgetsAt:200000,savedBudgets:[{name:"Armory",mode:"percent",value:1000},{name:"Events",mode:"percent",value:1000}],xanaxBasis:{end:100000},gross:950000000,sale:"950,000,000"};
const a={provisional:false,rules:d.savedBudgets,alloc:{available:19796062,allocations:[{name:"Armory",amount:1979606},{name:"Events",amount:1979606}]}},c={id:50,end:100000};
const q=war.localAllocationQuote(a,d,c);
assert.deepEqual(q,{warId:50,end:100000,rulesAt:200000,pool:19796062,rows:[{name:"Armory",amount:1979606},{name:"Events",amount:1979606}]});
for(const [aa,dd,cc] of [[{...a,provisional:true},d,c],[a,{...d,budgetDirty:true},c],[a,{...d,sale:"1"},c],[a,d,{...c,local:true}],[a,d,{...c,end:null}],[a,{...d,xanaxBasis:{end:123}},c],[{...a,rules:[{name:"Armory",mode:"percent",value:999}]},d,c],[{...a,rules:a.rules.slice(0,1)},d,c]])assert.equal(war.localAllocationQuote(aa,dd,cc),null);
async function run(){
 const l=make();l.accountNames();l.setBalance({liquid:377463275});
 assert.equal(l.warAllocationStatus(q),"new");assert.equal(await l.applyWarAllocation(scope,q,()=>allow),"applied");
 assert.equal(l.allocation().general,373504063);assert.ok(l.accountRows().includes("1,979,606"));assert.equal(l.warAllocationStatus(q),"applied");
 assert.equal(await l.applyWarAllocation(scope,q,()=>allow),"applied");
 const reload=make();reload.accountNames();reload.setBalance({liquid:377463275});assert.equal(reload.allocation().general,373504063);
 allow=false;await assert.rejects(()=>l.applyWarAllocation(scope,{...q,warId:51},()=>allow),/Verified/);
 lockAvailable=false;allow=true;await assert.rejects(()=>l.applyWarAllocation(scope,{...q,warId:51},()=>allow),/another tab/);
 assert.equal(M.readWarEarmarks(store,scope).length,1);
 map.set([...map.keys()][0],"bad");assert.equal(reload.allocation().warKnown,false);assert.ok(reload.accountRows().includes("—"));
 console.log("Reviewed war quote, local Ledger application, replay, scope guard, lock refusal and corrupt-storage display passed.");
}
run().catch(e=>{console.error(e);process.exitCode=1;});
