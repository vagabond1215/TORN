"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),H=require("../faction-money-history.js"),E=require("../war-payout-evidence.js"),W=require("../war-settlement.js");
const now=Date.now(),w={id:42,end:Math.floor(now/1000)-1000},member={id:5,name:"Alice"},scope={owner:1,faction:2,connection:"test",rows:[member]},credit={id:"credit",source:"giveFunds",at:now-600000,text:"Officer increased Alice's money balance by $100 from $0 to $100 as war payout"},cash={id:"cash",source:"giveFunds",at:now-300000,text:"Alice was given $100 by Officer"},debit={id:"debit",source:"giveFunds",at:now-301000,text:"Officer decreased Alice's money balance by $100 from $100 to $0"};
const leg=x=>({key:H.reviewKey(x),at:x.at,text:x.text}),link={id:"link1",memberId:5,member:"Alice",amount:100,cash:leg(cash),debit:leg(debit)};
let rows=[credit],links=[],prompts=[],approve=true,locked=true,change=false,nextId=0,amount=100;
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},api={factionAccess:()=>({snapshot:scope,stale:false})},view={};
const win={addEventListener(){},prompt:()=>prompts.shift()??null,confirm:()=>approve},nav={locks:{request:async(name,opt,fn)=>{assert.equal(name,'torn-guide:war-earmarks:[1,2]');assert.equal(opt.ifAvailable,true);if(change)rows=[];return fn(locked?{}:null);}}};
const cache={getNews:async(s,source)=>({rows:source==="giveFunds"?rows:[]})},log={rowsFor:(channel,map)=>[...map.values()].flat()},ledger={linkedWithdrawals:()=>links};
const src=fs.readFileSync(path.join(__dirname,"..","war-settlement-ui.js"),"utf8")
 .replace("function observed(){","function originalObserved(){")
 .replace("function payout(o){","function originalPayout(o){")
 .replace("function paint(){","function originalPaint(){")
 .replace("const chosen=()=>history?.find(x=>String(x.id)===selected);","const chosen=()=>testWar;")
 .replace("return {render,wire,sync,tick,formatSale,","function observed(){return {official:true};} function payout(){return {result:{members:[{id:5,payout:testAmount()}]}};} function paint(){} return {reviewPayout,payoutReview,payoutReviewAudit,notice:()=>saleNotice,render,wire,sync,tick,formatSale,");
const ui=new Function("tornWarSettlement","tornWarPayoutEvidence","tornFactionLedgerModel","tornFactionMoneyHistory","tornGuideApi","tornFactionDataCache","tornFactionLog","localStorage","navigator","window","document","location","crypto","testWar","testAmount",src+"\nreturn tornWarSettlementUi;")(W,E,ledger,H,api,cache,log,storage,nav,win,{querySelector:()=>view},{hash:"#faction-management"},{randomUUID:()=>"id"+(++nextId)},w,()=>amount);
const status=()=>ui.payoutReview(5,amount).state;
async function run(){
 assert.equal(status(),"unreviewed");
 prompts=["1","1","reason"];approve=false;await ui.reviewPayout(5);assert.equal(map.size,0);
 approve=true;locked=false;prompts=["1","1","reason"];await ui.reviewPayout(5);assert.equal(map.size,0);assert.ok(ui.notice().includes("retry"));
 locked=true;change=true;prompts=["1","1","reason"];await ui.reviewPayout(5);assert.equal(map.size,0);assert.ok(ui.notice().includes("Evidence changed"));
 change=false;rows=[credit];prompts=["1","1","reason"];await ui.reviewPayout(5);assert.equal(status(),"credit-reviewed");
 assert.ok(ui.payoutReviewAudit().includes("credit attributed"));
 prompts=["1"];await ui.reviewPayout(5);assert.ok(ui.notice().includes("No eligible exact linked withdrawal"));
 links=[link];rows=[credit,cash,debit];prompts=["1","1","cash review"];await ui.reviewPayout(5);assert.equal(status(),"cash-reviewed");assert.ok(ui.payoutReviewAudit().includes("cash attributed"));
 links=[];assert.equal(status(),"cash-conflict");prompts=["1","correct cash"];await ui.reviewPayout(5);assert.equal(status(),"credit-reviewed");
 amount=101;assert.equal(status(),"discrepancy");prompts=["2","correct credit"];await ui.reviewPayout(5);assert.equal(status(),"unreviewed");assert.ok(ui.payoutReviewAudit().includes("Corrected credit"));
 assert.equal(E.reviews(storage,scope).length,4);
 console.log("War attribution review dialog flow, stale source refusal, separate cash review and corrections passed.");
}
run().catch(e=>{console.error(e);process.exitCode=1;});
