"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict"),H=require("../faction-money-history.js"),M=require("../faction-ledger-model.js");
const now=Date.now(),at=now-120000,scope={owner:1,faction:2,connection:"a",rows:[]},people=[{id:5,name:"Alice",current:true}],coverage={depositFunds:{from:0,through:now},giveFunds:{from:0,through:now}};
const cash={id:"cash",text:"Alice was given $100 by Officer",at,source:"giveFunds"},debit={id:"debit",text:"Officer decreased Alice's money balance by $100 from $200 to $100",at:at-1000,source:"giveFunds"};
let rows=[cash,debit],locked=true,approve=true,promptValue="Reviewed",changed=false,nextId=0;
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},api={state:{identity:{id:1}},factionAccess:()=>({snapshot:scope,stale:false})};
const notice={textContent:""},view={querySelector:s=>s==="[data-ledger-review-notice]"?notice:null},doc={querySelector:()=>view};
const nav={locks:{request:async(name,opt,fn)=>{assert.equal(name,'torn-guide:war-earmarks:[1,2]');assert.equal(opt.ifAvailable,true);if(changed)rows=[cash];return fn(locked?{}:null);}}};
const win={addEventListener(){},prompt:()=>promptValue,confirm:()=>approve},log={rowsFor:type=>type==="funds"?rows:[]};
const src=fs.readFileSync(path.join(__dirname,"..","faction-ledger-ui.js"),"utf8").replace("return {render,wire,tick,accountNames,warAllocationStatus,applyWarAllocation};","return {render,wire,tick,accountNames,warAllocationStatus,applyWarAllocation,transactions,changeLink,setEvidence:()=>{current();snapshot={members:people,liquid:900};historyCoverage=coverage;}};");
const ui=new Function("tornFactionLedgerModel","tornFactionMoneyHistory","tornGuideApi","tornFactionLog","localStorage","navigator","window","document","location","crypto","people","coverage",src+"\nreturn tornFactionLedger;")(M,H,api,log,storage,nav,win,doc,{hash:"#faction-management"},{randomUUID:()=>"id"+(++nextId)},people,coverage);
ui.setEvidence();
const pair=JSON.stringify([H.reviewKey(cash),H.reviewKey(debit)]);
async function run(){
 assert.ok(ui.transactions().includes("Confirm pair"));
 assert.ok(ui.transactions().includes("Unmarked transactions (2)"));
 approve=false;await ui.changeLink("confirm",pair);assert.equal(map.size,0);
 approve=true;promptValue="";await ui.changeLink("confirm",pair);assert.ok(notice.textContent.includes("reason"));assert.equal(map.size,0);
 promptValue="Reviewed";locked=false;await ui.changeLink("confirm",pair);assert.equal(map.size,0);assert.ok(notice.textContent.includes("retry"));
 locked=true;changed=true;await ui.changeLink("confirm",pair);assert.equal(map.size,0);assert.ok(notice.textContent.includes("evidence"));
 changed=false;rows=[cash,debit];await ui.changeLink("confirm",pair);
 assert.equal(M.linkedWithdrawals(storage,scope).length,1);const id=M.linkedWithdrawals(storage,scope)[0].id;
 const html=ui.transactions();assert.ok(html.includes("Unmarked transactions (0)"));assert.ok(html.includes("Confirmed withdrawal history (1)"));assert.ok(html.includes("Confirmed linked withdrawal (balance decrease)"));assert.ok(html.includes("Linked cash evidence (vault movement)"));assert.ok(!html.includes("Confirm pair"));
 rows=[cash];assert.ok(ui.transactions().includes("Other evidence unavailable; effects withheld"));
 await ui.changeLink("unlink",id);assert.equal(M.linkedWithdrawals(storage,scope).length,0);assert.ok(ui.transactions().includes("Unlinked:"));
 rows=[cash,debit];assert.ok(ui.transactions().includes("Unmarked transactions (2)"));assert.ok(ui.transactions().includes("Confirm pair"));
 console.log("Linked withdrawal UI: confirmation, cancellation, lock refusal, stale evidence, display and correction passed.");
}
run().catch(e=>{console.error(e);process.exitCode=1;});
