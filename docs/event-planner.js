"use strict";
// Read-only event observations and explicitly saved, per-season plans.
const tornEventPlanner=(()=>{
 const D=86400000;
 const supplies={valentine:[["love","Drug",["Love Juice"]]],patrick:[["alcohol","Alcohol",null]],"420":[["cannabis","Drug",["Cannabis"]]],blood:[["bags","Medical",["Empty Blood Bag"]]],population:[["medical","Medical",null]],elimination:[["medical","Medical",null]],beer:[["beer","Alcohol",["Bottle of Beer","Glass of Beer"]]],caffeine:[["cans","Energy Drink",null]],halloween:[["xanax","Drug",["Xanax"]],["cans","Energy Drink",null],["medical","Medical",null]],diabetes:[["candy","Candy",null]],slash:[["medical","Medical",null]]};
 const labels={love:"Love Juice",alcohol:"All alcohol",cannabis:"Cannabis",bags:"Empty Blood Bags",medical:"All medical items",beer:"Bottle / Glass of Beer",cans:"All energy drinks",xanax:"Xanax",candy:"All candy"};
 const obj=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
 const qty=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
 function date(s){if(typeof s!=="string"||!/^20\d\d-\d\d-\d\d$/.test(s))return null;const n=Date.parse(s+"T00:00:00Z");return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n:null;}
 const iso=n=>new Date(n).toISOString().slice(0,10);
 function normalize(raw,C){const out={};for(const [k,p0] of Object.entries(obj(raw))){const m=/^([a-z0-9]+):(20\d\d)$/.exec(k),p=obj(p0);if(!m||!C.find(m[1]))continue;const targets={};for(const [id] of supplies[m[1]]??[])if(qty(p.targets?.[id]))targets[id]=p.targets[id];out[k]={opening:date(p.opening)!==null&&p.opening.startsWith(m[2])?p.opening:"",targets};}return out;}
 function stock(rows,info,rule,now=Date.now()){
  if(!Array.isArray(rows)||!Number.isSafeInteger(info?.at)||info.at<=0||info.at>now)return {count:null,complete:false,fresh:false};
  let count=0,valid=true;for(const x of rows){if(!x||typeof x.name!=="string"){valid=false;continue;}if(rule[2]&&!rule[2].includes(x.name))continue;if(!Number.isSafeInteger(x.amount)||x.amount<0){valid=false;continue;}count+=x.amount;}
  if(!Number.isSafeInteger(count))return {count:null,complete:false,fresh:false};
  return {count,complete:valid&&info.coverage==="page-end",fresh:now-info.at<=900000&&!info.error&&!info.failure};
 }
 const gap=(n,s)=>qty(n)&&s.complete&&s.fresh&&s.count!==null?Math.max(0,n-s.count):null;
 const nameKey=x=>String(x??"").toLowerCase().replace(/[^a-z0-9]/g,"");
 function identify(title,C){const aliases={awareness:["Awareness Week"],halloween:["Halloween"],easter:["Easter"]};return C.entries.find(e=>[e.name,...(aliases[e.id]??[])].some(x=>nameKey(x)===nameKey(title)))??null;}
 function schedule(rows,C,now=Date.now()){return (Array.isArray(rows)?rows:[]).filter(x=>x.kind==="event"&&String(x.source??"").startsWith("Torn Calendar")&&Number.isFinite(x.start)&&Number.isFinite(x.end)&&x.end>x.start&&x.end>now).map(x=>({...x,entry:identify(x.title,C)})).sort((a,b)=>a.start-b.start);}
 function reminder(id,opening,C,now=Date.now()){const at=date(opening),e=C.find(id);if(at===null||!e)return null;const start=Math.max(at-C.lead(id)*D,Math.ceil(now/60000)*60000);if(start>=at)return null;return {id:"event-prep-"+id+"-"+opening,kind:"personal",title:"Prepare for "+e.name,start,end:Math.min(start+900000,at),blocking:false};}
 function cooldown(data,info,now=Date.now()){const c=data?.cooldowns;if(!c||!Number.isSafeInteger(info?.at)||info.at<=0||info.at>now||now-info.at>900000||info.error||info.failure)return null;return Object.fromEntries(["drug","booster","medical"].map(k=>[k,Number.isSafeInteger(c[k])&&c[k]>=0?Math.max(0,Math.ceil((info.at+c[k]*1000-now)/1000)):null]));}
 let chosen="christmas",year="",owner=null,busy=false,notice="";
 function scope(){const id=String(tornGuideApi.state.identity?.id??"guest");if(id!==owner){owner=id;chosen="christmas";year="";busy=false;notice="";}return id;}
 const esc=x=>tornWorkspace.esc(x),panel=(t,b)=>tornWorkspace.panel(t,b),info=k=>tornGuideApi.sourceInfo?.(k)??{},yearNow=()=>iso(Date.now()).slice(0,4),key=()=>chosen+":"+(year||yearNow());
 const stamp=x=>(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(x,false,true);
 function render(raw,event,window){scope();if(!event)return "";chosen=event;year=String(window?new Date(window.start).getUTCFullYear():new Date().getUTCFullYear());const C=tornEventCatalog,plan=normalize(raw,C)[key()]??{targets:{}},rules=supplies[chosen]??[],connected=tornGuideApi.isConnected(),now=Date.now();if(!rules.length)return "";
 return panel("Supplies",'<input type="hidden" data-event-plan-event value="'+esc(chosen)+'"><form data-event-plan-stock><div class="event-fields">'+rules.map(rule=>{const [id,cat]=rule,s=connected?stock(tornGuideApi.state.inventory[cat],info("inventory:"+cat),rule,now):{count:null,complete:false,fresh:false},n=plan.targets[id],remaining=gap(n,s);return '<div><label>'+esc(labels[id])+' target<input type="number" name="'+id+'" min="0" max="1000000" step="1" value="'+(n??"")+'"></label><p>'+(!s.complete||!s.fresh?"Held: —":"Held: "+s.count)+(remaining===null?"":" · Need: "+remaining)+'</p><button type="button" data-event-plan-inventory="'+esc(cat)+'" '+(!connected||busy?"disabled":"")+'>Refresh '+esc(cat)+'</button></div>';}).join("")+'</div><button type="submit" class="button secondary">Save targets</button></form>'+(notice?'<p role="status">'+esc(notice)+'</p>':""));
 }
 function wire(view,draw,P){if(view.dataset.eventPlannerBound)return;view.dataset.eventPlannerBound="1";const active=()=>location.hash==="#events"&&!!view.querySelector("[data-event-plan-event]"),patch=edit=>P().update(v=>({eventPlans:normalize(edit(normalize(v.eventPlans,tornEventCatalog)),tornEventCatalog)}));
 view.addEventListener("click",async e=>{if(!active())return;const b=e.target.closest("[data-event-plan-inventory]");if(!b||b.disabled||busy||!tornGuideApi.isConnected())return;const id=scope(),cat=b.dataset.eventPlanInventory;if(!Object.values(supplies).flat().some(x=>x[1]===cat))return;busy=true;b.disabled=true;try{const result=await tornGuideApi.loadInventory(cat,true);if(scope()===id)notice=result?.failures?"Refresh incomplete.":"";}catch{if(scope()===id)notice="Refresh failed.";}finally{if(scope()===id){busy=false;if(active())draw();}}});
 view.addEventListener("submit",e=>{if(!active()||!e.target.matches("[data-event-plan-stock]"))return;e.preventDefault();const fd=new FormData(e.target),k=key(),targets={};for(const [id] of supplies[chosen]??[]){const v=String(fd.get(id)??"").trim();if(!v)continue;const n=Number(v);if(!qty(n)){notice="Enter whole nonnegative quantities.";draw();return;}targets[id]=n;}notice=patch(p=>({...p,[k]:{...p[k],targets}}))?"":"Storage unavailable.";draw();});
 }
 return {normalize,stock,gap,identify,schedule,reminder,cooldown,render,wire,supplies};
})();
if(typeof module!=="undefined")module.exports=tornEventPlanner;
