"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"..","activity-workspace.js"),"utf8");
const tabs=[["overview","Overview"],["history","History"]],initial={tab:"overview",query:"",filter:"all"};
const store=new Map();let failRead=false,failWrite=false;
const localStorage={getItem:k=>{if(failRead)throw Error("unavailable");return store.get(k)??null;},setItem:(k,v)=>{if(failWrite)throw Error("quota");store.set(k,v);}};
function instance(id=1,route="crime"){
 const api={state:{identity:id===null?null:{id}}};
 const W=vm.runInNewContext(source+"\n;tornWorkspace;",{tornGuideApi:api,localStorage});
 return {api,pref:W.preference(route,tabs,initial)};
}
const key=(id,route="crime")=>"torn-guide:workspace:v1:"+route+":"+id;
const saved=(id,route)=>JSON.parse(store.get(key(id,route)));
let a=instance(),b=instance();a.pref.get();b.pref.get();
assert.equal(a.pref.patch({tab:"history",query:"first"}),true);
assert.equal(b.pref.patch({filter:"success"}),true);
assert.deepEqual(saved(1),{tab:"history",query:"first",filter:"success"});
assert.equal(b.pref.get().tab,"overview","other tabs must not unexpectedly navigate the current view");
assert.equal(instance().pref.get().tab,"history");assert.equal(instance().pref.get().query,"first");
assert.equal(instance().pref.get().filter,"success");
// A later explicit edit to the same field wins, rather than implicit stale fields.
b.pref.patch({query:"second"});assert.equal(saved(1).query,"second");assert.equal(saved(1).tab,"history");
// Account and route isolation, including guest preferences and switching back.
a.api.state.identity={id:2};assert.equal(a.pref.get().query,"");a.pref.patch({query:"other"});
a.api.state.identity=null;a.pref.patch({query:"guest"});assert.equal(saved("guest").query,"guest");
a.api.state.identity={id:1};assert.equal(a.pref.get().query,"second");assert.equal(saved(2).query,"other");
instance(1,"racing").pref.patch({filter:"racing"});assert.equal(saved(1,"racing").filter,"racing");assert.equal(saved(1).filter,"success");
// Read and write failures keep current changes in memory and never destroy stored fields.
failRead=true;assert.equal(a.pref.patch({query:"pending"}),false);assert.equal(a.pref.get().query,"pending");assert.equal(saved(1).query,"second");
failRead=false;b.pref.patch({filter:"failed"});failWrite=true;assert.equal(a.pref.patch({tab:"overview"}),false);assert.equal(saved(1).tab,"history");
failWrite=false;assert.equal(a.pref.patch({extra:1}),true);assert.deepEqual(saved(1),{tab:"overview",query:"pending",filter:"failed",extra:1});
// Pending edits from an old account are not carried into a new account.
failWrite=true;a.pref.patch({query:"unsaved"});a.api.state.identity={id:2};a.pref.get();failWrite=false;a.pref.patch({filter:"other"});assert.equal(saved(2).query,"other");assert.equal(saved(1).query,"pending");
// Invalid persisted or patched tabs fall back to the default.
store.set(key(3),'{"tab":"invalid","query":"retained"}');const c=instance(3);assert.equal(c.pref.get().tab,"overview");assert.equal(c.pref.get().query,"retained");c.pref.patch({tab:"bad"});assert.equal(saved(3).tab,"overview");
store.set(key(4),"malformed");const d=instance(4);assert.equal(d.pref.get().tab,"overview");assert.equal(d.pref.patch({query:"recovered"}),true);assert.equal(saved(4).query,"recovered");
console.log("Workspace preference reload, cross-tab merge, account/route isolation and storage failure checks passed.");
