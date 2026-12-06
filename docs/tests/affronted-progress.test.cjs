"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
console.log((function run(assert,source){
 const map=new Map(),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const api={state:{identity:{id:123}},isConnected:()=>true};
 const safe=x=>String(x??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;");
 const at=Date.now(),load=()=>new Function("tornGuideApi","safe","globalThis",source.replace("return {render,wire,currentTab,tick,recommendations,model,affrontedDetails,","return {mark,status,affrontedAnswer,syncAffronted,render,wire,tick,recommendations,model,affrontedDetails,")+"\nreturn tornMeritGuide;")(api,safe,{localStorage:storage});
 let m=load();const render=scope=>m.affrontedDetails("The Affronted",scope);
 assert.equal((render("rail").match(/data-affronted-status="unchecked"/g)||[]).length,6);
 assert.ok(m.affrontedAnswer("army").includes("Mark complete"));
 assert.equal(m.mark("123","army",true,at),true);
 for(const scope of ["rail","catalog","shortlist"]){assert.ok(render(scope).includes('data-affronted-job="army" data-affronted-status="complete"'));assert.ok(render(scope).includes('aria-label="Army: Marked complete"'));assert.ok(render(scope).includes("✓ "));}
 assert.ok(m.affrontedAnswer("army").includes("Undo completion"));
 const glyph={textContent:""},button={dataset:{affrontedJob:"army",affrontedStatus:"unchecked"},setAttribute(k,v){this[k]=v;},querySelector:()=>glyph};
 const panel={dataset:{affrontedProgress:"army",affrontedStatus:"unchecked"},contains:()=>false,innerHTML:""};
 const root={dataset:{affrontedOwner:"123"},querySelectorAll:()=>[button],querySelector:()=>panel};
 m.syncAffronted(at,{querySelectorAll:()=>[root]});assert.equal(glyph.textContent,"✓ ");assert.equal(button["aria-label"],"Army: Marked complete");assert.ok(panel.innerHTML.includes("Undo completion"));
 m.syncAffronted(at+72*3600000,{querySelectorAll:()=>[root]});assert.equal(glyph.textContent,"! ");assert.ok(panel.innerHTML.includes("Confirm again"));
 m=load();assert.equal(m.status("123","army",at),"complete");
 api.state.identity.id=456;assert.ok(render("rail").includes('data-affronted-job="army" data-affronted-status="unchecked"'));assert.equal(m.mark("123","army",false,at),false);
 api.state.identity.id=123;assert.equal(m.mark("123","army",false,at),true);assert.equal(m.status("123","army",at),"unchecked");
 assert.equal(m.mark("123","invalid",true,at),false);
 api.isConnected=()=>false;assert.equal(m.mark("123","law",true,at),false);assert.ok(m.affrontedAnswer("law").includes("Connect your account"));
 api.isConnected=()=>true;storage.setItem=()=>{throw Error("quota")};assert.equal(m.mark("123","law",true,at),false);assert.equal(m.status("123","law",at),"unchecked");
 return "Affronted: six chips, manual mark/undo, all scopes, reload, account separation, 72h review, DOM status sync and storage failure passed.";
})(assert,fs.readFileSync(path.join(__dirname,"../merit-guide.js"),"utf8")));
