"use strict";
// War intelligence only. Scores are optional observations, not financial inputs.
const tornWarIntelligence=(()=>{
 const id=x=>Number.isSafeInteger(x)&&x>0;
 const count=x=>Number.isSafeInteger(x)&&x>=0?x:null;
 const name=(x,i)=>typeof x==="string"&&x.trim()?x:String(i);
 const stamp=x=>Number.isSafeInteger(x)&&x>0?x:null;
 function read(payload,faction,at,now=Date.now(),historyModel){
  if(!id(faction)||!stamp(at)||at>now||!payload)return [];
  const rows=historyModel.history(payload,faction,now/1000,true);
  return rows.map(row=>{
   const raw=payload.rankedwars.find(x=>(x.id??x.war_id)===row.id),ours=raw.factions.find(x=>x.id===faction),enemy=raw.factions.find(x=>x.id===row.opponent);
   return {...row,ourName:name(ours.name,faction),ourScore:count(ours.score),theirScore:count(enemy.score),target:count(raw.target),ourChain:count(ours.chain),theirChain:count(enemy.chain),at,source:"Torn API"};
  });
 }
 function merge(current,archive){
  const map=new Map();
  for(const row of archive??[])if(id(row?.id)&&id(row.opponent)&&stamp(row.start)&&stamp(row.end)&&row.end>=row.start)map.set(row.id,{...row,source:"Local archive",at:null,ourScore:null,theirScore:null,target:null,ourChain:null,theirChain:null});
  for(const row of current??[]){const previous=map.get(row.id);if(previous?.end&&row.end===null)continue;map.set(row.id,row);}
  return [...map.values()];
 }
 function select(rows,selected,now=Date.now()){
  const chosen=rows.find(x=>String(x.id)===String(selected));if(chosen)return chosen;
  const open=rows.filter(x=>x.end===null).sort((a,b)=>(a.start>now/1000)-(b.start>now/1000)||(a.start>now/1000?a.start-b.start:b.start-a.start)||b.id-a.id);
  return open[0]??rows.filter(x=>x.end!==null).sort((a,b)=>b.end-a.end||b.id-a.id)[0]??null;
 }
 function history(rows,selected){
  const cutoff=selected?.end!==null&&selected?selected.start:Infinity;
  return rows.filter(x=>x.end!==null&&x.end<=cutoff&&x.id!==selected?.id).sort((a,b)=>b.end-a.end||b.id-a.id).slice(0,5);
 }
 function lead(w){
  const a=count(w?.ourScore),b=count(w?.theirScore),t=count(w?.target),difference=a===null||b===null?null:a-b;
  return {difference,target:t,progress:difference===null||!t?null:Math.min(1,Math.abs(difference)/t)};
 }
 function phase(w,now=Date.now()){
  if(!w)return "Unavailable";if(w.end!==null)return w.result==="Victory"||w.result==="Defeat"?w.result:"Completed · result unknown";
  if(w.start*1000>now)return "Scheduled";
  if(!w.at||now-w.at>900000||w.at<w.start*1000)return "Start due · refresh";
  return "In progress · reported";
 }
 function roster(rows){
  if(!Array.isArray(rows)||!rows.length)return null;
  const levels=rows.map(x=>x.level).filter(x=>count(x)!==null);
  const online=rows.filter(x=>String(x.activity??"").toLowerCase()==="online").length;
  const idle=rows.filter(x=>String(x.activity??"").toLowerCase()==="idle").length;
  const offline=rows.filter(x=>String(x.activity??"").toLowerCase()==="offline").length;
  return {members:rows.length,averageLevel:levels.length===rows.length?levels.reduce((a,b)=>a+b,0)/levels.length:null,online,idle,offline,unknown:rows.length-online-idle-offline};
 }
 function basic(payload,target){
  const x=payload?.basic;if(!id(target)||x?.id!==target)throw Error("Faction basic identity mismatch.");
  const members=count(x.members),capacity=count(x.capacity);
  if(members===null||capacity===null||members>capacity)throw Error("Invalid faction member count.");
  return {members,capacity,respect:count(x.respect),bestChain:count(x.best_chain),rank:typeof x.rank?.name==="string"&&x.rank.name.trim()?x.rank.name:null};
 }
 function members(payload){
  if(!Array.isArray(payload?.members)||!payload.members.length||payload.members.length>1000||payload._metadata?.links?.next)throw Error("Incomplete public roster.");
  const ids=new Set(),rows=payload.members.map(x=>{
   if(!id(x?.id)||ids.has(x.id)||typeof x.name!=="string"||!x.name.trim())throw Error("Invalid public member.");
   ids.add(x.id);return {level:count(x.level),activity:x.last_action?.status,status:x.status?.state};
  });
  return {...roster(rows),availability:availability(rows)};
 }
 function availability(rows){
  if(!Array.isArray(rows)||!rows.length)return null;
  const states={okay:0,hospital:0,jail:0,traveling:0,abroad:0,unknown:0};
  for(const x of rows){const key=String(x?.status??"").toLowerCase();states[Object.hasOwn(states,key)&&key!=="unknown"?key:"unknown"]++;}
  return states;
 }
 function jobs(w,faction){
  if(!w||w.source!=="Torn API"||!id(faction)||!id(w.opponent)||!id(w.id)||w.opponent===faction)return [];
  const job=(kind,target)=>({kind,target,warId:w.id,faction});
  return w.end!==null?[job("intelHistory",w.opponent)]:[job("intelBasic",faction),job("intelBasic",w.opponent),job("intelMembers",w.opponent),job("intelHistory",w.opponent)];
 }
 function parseJob(j,payload,at,historyModel){
  if(j.kind==="intelBasic")return basic(payload,j.target);
  if(j.kind==="intelMembers")return members(payload);
  if(j.kind==="intelHistory"){
   if(!Array.isArray(payload?.rankedwars))throw Error("Unexpected opponent history.");
   return read(payload,j.target,at,at,historyModel);
  }
  throw Error("Unsupported intelligence job.");
 }
 return {read,merge,select,history,lead,phase,roster,basic,members,availability,jobs,parseJob};
})();
if(typeof module!=="undefined")module.exports=tornWarIntelligence;
