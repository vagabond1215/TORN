"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const Store=require("../war-sale-store.js"),M=require("../war-settlement.js");
const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},sessions=new Map(),session={getItem:k=>sessions.get(k)??null,setItem:(k,v)=>sessions.set(k,v)};
const scope={owner:1,faction:2,connection:"first",rows:null};
const history=[{id:50,start:100000,end:200000,winner:2,factions:[{id:2,name:"Own"},{id:3,name:"Enemy"}]},{id:51,start:300000,end:400000,winner:2,factions:[{id:2,name:"Own"},{id:4,name:"Other"}]}];
function page(){
 const nodes=new Map(),events={};
 const workspace={dataset:{},querySelector(s){if(!nodes.has(s))nodes.set(s,{innerHTML:"",contains:()=>false,setAttribute(k,v){this[k]=v;},querySelector:()=>({})});return nodes.get(s);}};
 const view={dataset:{},addEventListener:(k,fn)=>events[k]=fn};
 const doc={visibilityState:"visible",activeElement:null,querySelector:()=>workspace};
 const api={factionAccess:()=>({snapshot:scope,stale:false}),state:{data:{factionRankedWars:{rankedwars:history}}}};
 const log={archive:()=>null,factionNames:()=>new Set(["own"])};
 const ui=new Function("tornWarSettlement","tornWarSaleStore","tornGuideApi","tornFactionLog","localStorage","sessionStorage","window","document","location",read("war-settlement-ui.js")+"\nreturn tornWarSettlementUi;")(M,Store,api,log,storage,session,{addEventListener(){}},doc,{hash:"#faction-management"});
 ui.wire(view);
 const input=(attr,value,dataset={})=>events.input({target:{value,dataset,selectionStart:value.length,setSelectionRange(){},hasAttribute:k=>k===attr}});
 const click=attr=>events.click({target:{closest:selector=>selector.split(",").some(x=>x.trim()==="["+attr+"]")?{dataset:{},hasAttribute:k=>k===attr}:null}});
 const select=value=>events.change({target:{value,dataset:{},hasAttribute:k=>k==="data-war-history-select"}});
 return {ui,input,click,select};
}
async function run(){
const a=page();a.ui.render();a.select("50");
a.input("data-war-sale","2200000000");await a.click("data-war-set-sale");
a.input("data-war-tax","18.5");await a.click("data-war-add");a.input("data-war-adjust","500",{warAdjust:"0:amount"});a.input("data-war-adjust","Fee",{warAdjust:"0:why"});
assert.equal(Store.load(storage,scope,50).gross,2200000000);
assert.equal(Store.load(storage,scope,50).tax,"18.5");
assert.equal(Store.load(storage,scope,50).adjustments[0].why,"Fee");
a.input("data-war-sale","123"); // unconfirmed replacement must not persist
assert.equal(Store.load(storage,scope,50).gross,2200000000);
scope.connection="reload";
const b=page(),html=b.ui.render();
assert.ok(html.includes('value="2,200,000,000"'));
assert.ok(html.includes('value="18.5"'));
assert.ok(html.includes('value="Fee"'));
assert.ok(html.includes('value="50" selected'));
b.select("51");assert.ok(b.ui.render().includes('value="20"'));
b.select("50");assert.ok(b.ui.render().includes('value="2,200,000,000"'));
console.log("War payout event-to-storage-to-fresh-render regression passed without roster or API calls.");

}
run().catch(e=>{console.error(e);process.exitCode=1;});
