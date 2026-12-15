"use strict";
// Own-account detailed attack observations, separate from faction/war payouts.
const tornAttackModel=(()=>{
 const dirs=["outgoing","incoming"],id=x=>Number.isSafeInteger(x)&&x>0,num=x=>typeof x==="number"&&Number.isFinite(x)?x:null;
 const text=x=>typeof x==="string"?x.slice(0,180):null;
 const flag=x=>typeof x==="boolean"?x:null;
 const side=x=>id(x?.id)?{id:x.id,name:text(x.name),faction:id(x.faction?.id)?x.faction.id:null}:null;
 const wins=new Set(["Attacked","Mugged","Hospitalized","Arrested","Looted"]),failures=new Set(["Lost","Stalemate","Escape","Timeout"]);
 function empty(owner){if(!id(owner))throw Error("Verified player required.");return {version:1,owner,rows:[],sources:{},at:0};}
 function decode(payload,owner,direction,at){
  if(!id(owner)||!dirs.includes(direction)||!Number.isSafeInteger(at)||at<=0||!Array.isArray(payload?.attacks)||payload.attacks.length>100)throw Error("Invalid attack response.");
  const seen=new Set(),rows=payload.attacks.map(x=>{
   if(!id(x?.id)||seen.has(x.id)||!id(x.started)||!id(x.ended)||x.ended<x.started||x.ended>Math.floor(at/1000)+300||typeof x.result!=="string")throw Error("Invalid or duplicate attack record.");
   seen.add(x.id);
   const a=side(x.attacker),d=side(x.defender);
   if(direction==="outgoing"?a?.id!==owner||!d||d.id===owner:d?.id!==owner||a?.id===owner)throw Error("Attack direction or player identity mismatch.");
   return {id:x.id,started:x.started,ended:x.ended,attacker:a,defender:d,direction,result:text(x.result),respectGain:num(x.respect_gain),respectLoss:num(x.respect_loss),ranked:flag(x.is_ranked_war),territory:flag(x.is_territory_war),raid:flag(x.is_raid),interrupted:flag(x.is_interrupted),stealth:flag(x.is_stealthed),observedAt:at};
  });
  return {rows,more:rows.length===100||!!payload._metadata?.links?.next,at};
 }
 function restore(x,owner){
  if(x?.version!==1||x.owner!==owner||!Array.isArray(x.rows)||!x.sources||typeof x.sources!=="object")return empty(owner);
  return {...x,rows:x.rows.filter(r=>id(r?.id)&&id(r.started)&&id(r.ended)&&r.ended>=r.started&&Number.isSafeInteger(r.observedAt)&&typeof r.result==="string"&&(r.direction==="outgoing"?r.attacker?.id===owner&&id(r.defender?.id)&&r.defender.id!==owner:r.direction==="incoming"&&r.defender?.id===owner&&r.attacker?.id!==owner))};
 }
 // New observations may be redacted or partial. Preserve known fields for
 // the same attack ID and direction; never copy identity fields across IDs.
 function mergeSide(older,newer){
  if(!newer)return older;
  if(!older||older.id!==newer.id)return newer;
  return {...newer,name:newer.name??older.name,faction:newer.faction??older.faction};
 }
 function mergeAttack(a,b){
  if(!a)return b;
  const [older,newer]=a.observedAt>b.observedAt?[b,a]:[a,b];
  if(older.direction!==newer.direction)return newer;
  const merged={...newer,attacker:mergeSide(older.attacker,newer.attacker),defender:mergeSide(older.defender,newer.defender)};
  for(const k of ["respectGain","respectLoss","ranked","territory","raid","interrupted","stealth"])merged[k]=newer[k]??older[k]??null;
  return merged;
 }
 function combine(a,b,owner){
  a=restore(a,owner);b=restore(b,owner);
  const map=new Map();for(const r of [...a.rows,...b.rows]){if(!id(r?.id)||!dirs.includes(r.direction))continue;const old=map.get(r.id);map.set(r.id,mergeAttack(old,r));}
  const rows=[...map.values()].sort((a,b)=>b.ended-a.ended||b.id-a.id),sources={};
  for(const k of dirs){
   const x=a.sources[k]??{},y=b.sources[k]??{},head=(x.headAt??0)>(y.headAt??0)?x:y,older=(x.olderAt??0)>(y.olderAt??0)?x:y;
   if(!head.headAt&&!older.olderAt)continue;
   sources[k]={headAt:head.headAt??0,headMore:head.headMore??null,olderAt:older.olderAt??0,olderDone:older.olderDone??false,olderBlocked:older.olderBlocked??false};
  }
  return {version:1,owner,rows,sources,at:Math.max(a.at,b.at)};
 }
 function boundary(record,dir){let min=Infinity;for(const r of record?.rows??[])if(r.direction===dir)min=Math.min(min,r.started,r.ended);return Number.isFinite(min)?min:null;}
 function apply(old,owner,dir,page,older=false){
  const prior=restore(old,owner),s={...(prior.sources[dir]??{})},before=boundary(prior,dir),ids=new Set(prior.rows.map(x=>x.id));
  if(older){s.olderAt=page.at;s.olderDone=!page.more;s.olderBlocked=page.more&&!page.rows.some(r=>!ids.has(r.id)&&r.started<before);}
  else {s.headAt=page.at;s.headMore=page.more;if(before===null&&!page.more)s.olderDone=true;}
  return combine(prior,{version:1,owner,rows:page.rows,sources:{[dir]:s},at:page.at},owner);
 }
 function canOlder(record,dir){const s=record?.sources?.[dir];return boundary(record,dir)!==null&&!s?.olderDone&&!s?.olderBlocked;}
 function type(r){return r.ranked===true?"Ranked war":r.territory===true?"Territory war":r.raid===true?"Raid":r.ranked===false&&r.territory===false&&r.raid===false?"Other":"Unknown";}
 function summary(rows){
  const o=rows.filter(x=>x.direction==="outgoing"),i=rows.filter(x=>x.direction==="incoming"),won=o.filter(x=>wins.has(x.result)&&!x.interrupted).length,lost=o.filter(x=>x.result==="Lost").length;
  const gain=o.filter(x=>x.respectGain!==null).reduce((n,x)=>n+x.respectGain,0),loss=i.filter(x=>x.respectLoss!==null).reduce((n,x)=>n+x.respectLoss,0);
  const count=Object.fromEntries([...new Set(rows.map(r=>r.result))].map(k=>[k,rows.filter(r=>r.result===k).length]));
  return {outgoing:o.length,incoming:i.length,won,lost,failed:o.filter(x=>failures.has(x.result)).length,assist:o.filter(x=>x.result==="Assist").length,other:o.length-won-o.filter(x=>failures.has(x.result)||x.result==="Assist").length,respectGain:gain,respectLoss:loss,gainKnown:o.filter(x=>x.respectGain!==null).length,lossKnown:i.filter(x=>x.respectLoss!==null).length,winRate:o.length?100*won/o.length:null,ranked:o.filter(x=>x.ranked===true).length,count};
 }
 function filter(rows,{direction="all",scope="all",result="all",query="",from="",to=""}={}){
  const a=from?Date.parse(from+"T00:00:00Z")/1000:null,b=to?Date.parse(to+"T00:00:00Z")/1000+86400:null,q=query.toLowerCase().trim();
  return rows.filter(r=>(direction==="all"||r.direction===direction)&&(scope==="all"||type(r)===scope)&&(result==="all"||r.result===result)&&(!Number.isFinite(a)||r.ended>=a)&&(!Number.isFinite(b)||r.ended<b)&&(!q||[r.id,r.attacker?.id,r.attacker?.name,r.defender?.id,r.defender?.name,r.result,type(r)].join(" ").toLowerCase().includes(q)));
 }
 const targetCategories=["General","War","Mission","Merit","Other"],targetPriorities=["Normal","High","Low"],targetStatuses=["To review","Reviewed","Hold"];
 function targetView(x){
  if(!id(x?.id)||typeof x.note!=="string")return null;
  return {id:x.id,note:x.note.slice(0,500),label:typeof x.label==="string"?x.label.slice(0,80):"",category:targetCategories.includes(x.category)?x.category:"General",priority:targetPriorities.includes(x.priority)?x.priority:"Normal",status:targetStatuses.includes(x.status)?x.status:"To review"};
 }
 function targetFilter(targets,{query="",category="all",priority="all",status="all"}={}){
  const q=String(query).trim().toLowerCase();
  return targets.map(targetView).filter(x=>x&&(category==="all"||x.category===category)&&(priority==="all"||x.priority===priority)&&(status==="all"||x.status===status)&&(!q||[x.id,x.label,x.note,x.category].join(" ").toLowerCase().includes(q))).sort((a,b)=>["High","Normal","Low"].indexOf(a.priority)-["High","Normal","Low"].indexOf(b.priority)||a.id-b.id);
 }
 function opponents(rows){
  const groups=new Map();
  for(const r of rows){
   const x=r.direction==="outgoing"?r.defender:r.attacker,k=id(x?.id)?x.id:null,g=groups.get(k)??{id:k,name:null,nameAt:0,outgoing:0,incoming:0,wins:0,losses:0,last:null};
   if(x?.name&&r.ended>=g.nameAt){g.name=x.name;g.nameAt=r.ended;}
   if(r.direction==="outgoing"){g.outgoing++;if(wins.has(r.result)&&r.interrupted===false)g.wins++;if(r.result==="Lost")g.losses++;}
   else if(r.direction==="incoming")g.incoming++;
   if(!g.last||r.ended>g.last.ended||r.ended===g.last.ended&&r.id>g.last.id)g.last={id:r.id,ended:r.ended,result:r.result,direction:r.direction};
   groups.set(k,g);
  }
  return [...groups.values()].sort((a,b)=>b.outgoing+b.incoming-a.outgoing-a.incoming||((b.last?.ended??0)-(a.last?.ended??0)));
 }
 function equipmentRows(payload){
  if(!Array.isArray(payload?.equipment))return null;
  const stat=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null;
  return payload.equipment.filter(x=>x&&typeof x==="object").map(x=>({name:text(x.name),type:text(x.type),damage:stat(x.stats?.damage),accuracy:stat(x.stats?.accuracy),armor:stat(x.stats?.armor),quality:stat(x.stats?.quality),mods:Array.isArray(x.mods)?x.mods.map(m=>text(m?.name)).filter(Boolean):null,ammo:text(x.ammo?.type)}));
 }
 return {dirs,empty,decode,restore,combine,apply,boundary,canOlder,type,summary,filter,targetView,targetFilter,targetCategories,targetPriorities,targetStatuses,opponents,equipmentRows};
})();
if(typeof module!=="undefined")module.exports=tornAttackModel;
