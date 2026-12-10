"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const M=require("../faction-ledger-model.js"),H=require("../faction-money-history.js");
const scope={owner:1,faction:2,connection:"first",rows:[]};
const api={state:{identity:{id:1}},factionAccess:()=>({snapshot:scope,stale:false})};
const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
const withdrawal={source:"giveFunds",id:"withdrawal",text:"Alice was given $100 by Manager",at:2000};
const deposit={source:"depositFunds",id:"deposit",text:"Alice deposited $200",at:1000};
const log={rowsFor:kind=>kind==="funds"?[withdrawal,deposit]:[]};
const source=fs.readFileSync(path.join(__dirname,"..","faction-ledger-ui.js"),"utf8");
const start="return {render,wire,tick,";
assert.ok(source.includes(start),"Expected Ledger UI exports");
function openLedger(){
 const code=source.replace(start,"return {transactionsForTest:()=>{current();return transactions();},render,wire,tick,");
 return new Function("tornFactionLedgerModel","tornFactionMoneyHistory","tornFactionLog","tornGuideApi","localStorage","window",code+"\nreturn tornFactionLedger;")(M,H,log,api,storage,{addEventListener(){}});
}

const initial=openLedger().transactionsForTest();
assert.match(initial,/Alice was given \$100/);
assert.match(initial,/data-ledger-review=/);
assert.match(initial,/Alice deposited \$200/); // unmarked queue retains ordinary deposits
assert.doesNotMatch(initial.split("<h3>Observed faction fund movements</h3>")[1],/Alice deposited \$200/);

const reason="Cash from Alice’s own balance";
const key=H.reviewKey(H.transaction(withdrawal));
M.saveReview(storage,scope,{key,text:withdrawal.text,at:withdrawal.at,category:"Player withdrawal",account:"Player account",note:reason,amount:100,reviewedAt:3000,release:0},[],1000);

// Start a fresh renderer with the same storage, as on reload.
const restored=openLedger().transactionsForTest();
assert.match(restored,/Alice was given \$100/);
assert.match(restored,/Player withdrawal · Player account · Cash from Alice’s own balance/);
assert.match(restored,/<td>−\$100<\/td><td>−\$100<\/td><td>\$0<\/td>/);
assert.match(restored,/Alice deposited \$200/);
assert.doesNotMatch(restored.split("<h3>Observed faction fund movements</h3>")[1],/Alice deposited \$200/);
assert.equal(M.readReviews(storage,scope).length,1);
console.log("Reviewed personal withdrawal remains visible after a fresh Ledger render; ordinary personal deposit stays in the unmarked queue but out of faction-owned movement rows.");
