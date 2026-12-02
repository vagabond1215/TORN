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
 return {read,merge,select,history,lead,phase,roster};
})();
if(typeof module!=="undefined")module.exports=tornWarIntelligence;
