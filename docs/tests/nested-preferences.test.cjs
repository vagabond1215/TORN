"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),E=require("../education-planner.js");
const source=fs.readFileSync(path.join(__dirname,"..","activity-workspace.js"),"utf8");
const store=new Map();let readFail=false,writeFail=false;
const storage={getItem:k=>{if(readFail)throw Error("read");return store.get(k)??null;},setItem:(k,v)=>{if(writeFail)throw Error("write");store.set(k,v);}};
const tabs=[["overview","Overview"],["planner","Planner"]],defaults={tab:"overview",queue:[],manual:[],targets:{},spend:{E:0,D:15,C:63,B:130}};
function instance(id=1,route="education",initial=defaults,available=tabs){const api={state:{identity:{id}}},W=vm.runInNewContext(source+"\n;tornWorkspace;",{tornGuideApi:api,localStorage:storage});return {api,p:W.preference(route,available,initial)};}
// VM objects have different prototypes. Clone only returned data into this
// realm before strict comparison, preserving undefined, numeric types and shape.
const equalValue=(actual,expected)=>assert.deepEqual(structuredClone(actual),expected);
const add=id=>v=>({queue:E.normalized([...E.normalized(v.queue),id])}),remove=id=>v=>({queue:E.normalized(v.queue).filter(x=>x!==id)}),mark=(id,on)=>v=>{const s=new Set(E.normalized(v.manual));if(on)s.add(id);else s.delete(id);return {manual:[...s]};};
const target=(id,n)=>v=>{const t={...v.targets};if(n===null)delete t[id];else t[id]=n;return {targets:t};};
const spend=(k,n)=>v=>({spend:{...v.spend,[k]:n}});
const a=instance(),b=instance();a.p.get();b.p.get();
a.p.update(add("1"));b.p.update(add("2"));equalValue(instance().p.get().queue,["1","2"]);
a.p.update(add("3"));b.p.update(v=>({queue:E.move(v.queue,"2",1)}));equalValue(instance().p.get().queue,["1","3","2"]);
a.p.update(remove("1"));equalValue(instance().p.get().queue,["3","2"]);
a.p.update(mark("5",true));b.p.update(mark("6",true));a.p.update(mark("5",false));equalValue(instance().p.get().manual,["6"]);
a.p.update(target("10",3));b.p.update(target("11",6));a.p.update(target("10",null));equalValue(instance().p.get().targets,{"11":6});
a.p.update(spend("E",10));b.p.update(spend("D",20));equalValue(instance().p.get().spend,{E:10,D:20,C:63,B:130});
writeFail=true;assert.equal(a.p.update(add("4")),false);assert.equal(a.p.get().queue.includes("4"),true);writeFail=false;b.p.update(add("5"));assert.equal(a.p.patch({tab:"planner"}),true);equalValue(instance().p.get().queue,["3","2","5","4"]);assert.equal(instance().p.get().tab,"planner");
readFail=true;assert.equal(a.p.update(mark("7",true)),false);readFail=false;b.p.update(mark("8",true));a.p.update(mark("9",true));equalValue(instance().p.get().manual,["6","8","7","9"]);
writeFail=true;a.p.update(add("99"));a.api.state.identity={id:2};a.p.get();writeFail=false;a.p.update(add("10"));equalValue(instance(2).p.get().queue,["10"]);equalValue(instance(1).p.get().queue,["3","2","5","4"]);
const cats=[["All","All"],["Drug","Drug"],["Candy","Candy"]];const inv=instance(1,"inventory",{tab:"All"},cats);inv.p.patch({tab:"Drug"});assert.equal(instance(1,"inventory",{tab:"All"},cats).p.get().tab,"Drug");assert.equal(instance(2,"inventory",{tab:"All"},cats).p.get().tab,"All");
console.log("Nested preference and inventory isolation regression checks passed.");
