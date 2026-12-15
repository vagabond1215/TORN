"use strict";
// War intelligence only. Scores are optional observations, not financial inputs.
const tornWarIntelligence=(()=>{
 const id=x=>Number.isSafeInteger(x)&&x>0;
 const count=x=>Number.isSafeInteger(x)&&x>=0?x:null;
 const name=(x,i)=>typeof x==="string"&&x.trim()?x:String(i);
 const stamp=x=>Number.isSafeInteger(x)&&x>0?x:null;
 // Parse independently: a malformed row must not invalidate its neighbors.
 function inspect(payload,faction,at,now=Date.now(),historyModel){
  if(!id(faction)||!stamp(at)||at>now||!payload)return {rows:[],issues:[],seen:0};
  const list=Array.isArray(payload.rankedwars)?payload.rankedwars:Array.isArray(payload)?payload:null;
  if(!list||list.length>1000)return {rows:[],issues:["Unexpected ranked war list shape or size"],seen:0};
  const rows=new Map(),conflicts=new Set(),issues=[];
  for(const raw of list){
   let row;
   try{
    if(raw?.id!==undefined&&raw?.war_id!==undefined&&raw.id!==raw.war_id)throw Error("Conflicting war ID");
    row=historyModel.history({rankedwars:[raw]},faction,now/1000,true)[0];
    const ours=raw.factions.find(x=>x.id===faction),enemy=raw.factions.find(x=>x.id===row.opponent);
    if(row.end===null&&id(raw.winner))throw Error("Open war has a winner");
    row={...row,ourName:name(ours.name,faction),ourScore:count(ours.score),theirScore:count(enemy.score),target:count(raw.target),ourChain:count(ours.chain),theirChain:count(enemy.chain),at,source:"Torn API"};
   }catch(e){issues.push(["Invalid ranked war history row.","History contains another faction.","Missing opponent ID","Missing war ID","Invalid war ID","Invalid completed war dates.","Conflicting war ID","Open war has a winner"].includes(e.message)?e.message:"Invalid ranked war record");continue;}
   if(conflicts.has(row.id))continue;
   const prev=rows.get(row.id);
   if(prev&&JSON.stringify(prev)!==JSON.stringify(row)){rows.delete(row.id);conflicts.add(row.id);issues.push("Conflicting duplicate war record");continue;}
   rows.set(row.id,row);
  }
  return {rows:[...rows.values()].sort((a,b)=>(b.end===null)-(a.end===null)||(b.end??b.start)-(a.end??a.start)||b.id-a.id),issues,seen:list.length};
 }
 function read(payload,faction,at,now=Date.now(),historyModel){
  const result=inspect(payload,faction,at,now,historyModel);
  if(!result.rows.length&&result.issues.length)throw Error(result.issues[0]);
  return result.rows;
 }
 function discover(history,historyAt,wars,warsAt,faction,now,historyModel){
  const h=inspect(history,faction,historyAt,now,historyModel),issues=[...h.issues];
  const map=new Map(h.rows.map(x=>[x.id,x]));
  // Current-war endpoint is authoritative only when structurally valid and current.
  const live=wars?.wars?.ranked;
  if(stamp(warsAt)&&warsAt<=now&&now-warsAt<=300000&&live){
   const result=inspect({rankedwars:[live]},faction,warsAt,now,historyModel);
   issues.push(...result.issues);
   const row=result.rows[0];
   if(row&&row.end===null){
    const prior=map.get(row.id);
    if(prior&&(prior.opponent!==row.opponent||prior.start!==row.start||prior.end!==null)){issues.push("Current war conflicts with history");map.delete(row.id);}
    else{
     const newer=prior&&prior.at>row.at?prior:row;
     const other=newer===row?prior:row;
     // Scores from different observations must not be mixed. Only names can fill gaps.
     map.set(row.id,{...newer,ourName:newer.ourName===String(faction)?other?.ourName??newer.ourName:newer.ourName,opponentName:newer.opponentName===String(row.opponent)?other?.opponentName??newer.opponentName:newer.opponentName});
    }
   }
  }
  return {rows:[...map.values()],issues,seen:h.seen};
 }
 function archiveRow(row,faction,now){
  if(!row||!id(row.id)||!id(row.opponent)||row.opponent===faction||!stamp(row.start)||!stamp(row.end)||row.end<row.start||row.end>now/1000+300)return null;
  const at=stamp(row.at)&&row.at<=now&&row.at>=row.end*1000?row.at:null;
  return {id:row.id,start:row.start,end:row.end,opponent:row.opponent,opponentName:name(row.opponentName,row.opponent),ourName:typeof row.ourName==="string"?row.ourName:null,result:["Victory","Defeat","Unknown","Completed"].includes(row.result)?row.result:"Unknown",at,source:"Local archive",ourScore:at?count(row.ourScore):null,theirScore:at?count(row.theirScore):null,target:at?count(row.target):null,ourChain:at?count(row.ourChain):null,theirChain:at?count(row.theirChain):null};
 }
 function merge(current,archive,now=Date.now(),faction=null){
  const map=new Map();
  for(const raw of archive??[]){
   const row=archiveRow(raw,faction,now);if(!row)continue;
   const prev=map.get(row.id);if(!prev||(!prev.at&&row.at)||row.at>prev.at)map.set(row.id,row);
  }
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
   ids.add(x.id);return {id:x.id,name:x.name,level:count(x.level),activity:x.last_action?.status,status:x.status?.state};
  });
  return {...roster(rows),availability:availability(rows),rows};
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
 // Live counts are independent from official completed-war payout weights.
 function liveEligible(w,now=Date.now()){
  return !!w&&w.source==="Torn API"&&w.end===null&&phase(w,now)==="In progress · reported";
 }
 function liveWindows(from,to){
  const jobs=[];
  for(let end=to;end>=from;){const start=Math.max(from,end-899);jobs.push({kind:"attacks",from:start,to:end});end=start-1;}
  return jobs;
 }
 function liveCoverage(from,to,done){
  let cursor=from,total=0;
  for(const j of [...done].sort((a,b)=>a.from-b.from)){
   const start=Math.max(cursor,from,j.from),end=Math.min(to,j.to);
   if(end>=start){total+=end-start+1;cursor=end+1;}
  }
  return {covered:total,total:Math.max(0,to-from+1)};
 }
 function liveAttackSummary(w,faction,rows,done,rosters={},now=Date.now()){
  const end=Math.floor(now/1000),coverage=liveCoverage(w.start,end,done),known=done.length>0;
  const empty=(id,name,side)=>({id,name,side,leave:0,mug:0,hospitalize:0,assist:0,loss:0,stalemate:0,escape:0,timeout:0,other:0,hits:0,attempts:0,respect:0,respectMissing:0});
  const members=new Map(),seen=new Map(),conflicts=new Set();let unattributed=0;
  const aggregate=()=>({hits:0,attempts:0,respect:0,respectMissing:0,scoreRespect:0,scoreMissing:0,attributedHits:0,attributedRespect:0,attributedRespectMissing:0,inferredHits:0,inferredRespect:0,inferredRespectMissing:0});
  const totals={own:aggregate(),opponent:aggregate(),unknown:aggregate()};
  const cutoff=Number.isSafeInteger(w.at)&&w.at>=w.start*1000&&w.at<=now?Math.floor(w.at/1000):null;
  const addRespect=(r,value,missing="respectMissing",field="respect")=>{if(typeof value==="number"&&Number.isFinite(value)&&value>=0)r[field]+=value;else r[missing]++;};
  for(const side of ["own","opponent"])for(const r of rosters[side]??[]){
   if(id(r?.id)&&typeof r.name==="string")members.set(side+":"+r.id,empty(r.id,r.name,side));
  }
  for(const x of rows){
   if(x?.id==null||!String(x.id).trim()||!stamp(x.ended)||x.ended<w.start||x.ended>end||x.is_ranked_war!==true)continue;
   const k=String(x.id),signature=JSON.stringify(x);
   if(seen.has(k)&&seen.get(k).signature!==signature)conflicts.add(k);
   else seen.set(k,{x,signature});
  }
  const fields={Attacked:"leave",Mugged:"mug",Hospitalized:"hospitalize",Assist:"assist",Lost:"loss",Stalemate:"stalemate",Escape:"escape",Timeout:"timeout"};
  for(const [k,{x}] of seen){
   if(conflicts.has(k)){unattributed++;continue;}
   const a=x.attacker,d=x.defender,af=a?.faction?.id,df=d?.faction?.id;
   // Incoming ranked attacks on our verified faction with a concealed attacker belong
   // to the opponent in this selected ranked-war window, not to an invented member.
   const inferred=!id(a?.id)&&!id(af)&&df===faction;
   const side=af===faction&&df===w.opponent?"own":af===w.opponent&&df===faction||inferred?"opponent":null;
   const ambiguous=!side&&(af===faction||af===w.opponent||df===faction||df===w.opponent)&&(!af||!df);
   if(!side&&!ambiguous)continue;
   const field=x.is_interrupted===true?"other":Object.hasOwn(fields,x.result)?fields[x.result]:"other";
   const hit=["leave","mug","hospitalize"].includes(field);
   const t=totals[side??"unknown"];
   t.attempts++;if(hit)t.hits++;
   addRespect(t,x.respect_gain);
   if(inferred){if(hit)t.inferredHits++;addRespect(t,x.respect_gain,"inferredRespectMissing","inferredRespect");}
   if(cutoff!==null&&x.ended<=cutoff)addRespect(t,x.respect_gain,"scoreMissing","scoreRespect");
   if(!side||!id(a?.id)){unattributed++;continue;}
   const key=side+":"+a.id,r=members.get(key)??empty(a.id,name(a.name,a.id),side);
   r[field]++;r.attempts++;if(hit){r.hits++;t.attributedHits++;}
   addRespect(r,x.respect_gain);
   addRespect(t,x.respect_gain,"attributedRespectMissing","attributedRespect");
   members.set(key,r);
  }
  const list=[...members.values()].sort((a,b)=>b.hits-a.hits||b.attempts-a.attempts||a.name.localeCompare(b.name)||a.id-b.id);
  const sum=side=>known?totals[side].hits:null;
  return {own:sum("own"),opponent:sum("opponent"),members:list,coverage,unattributed,known,totals,cutoff};
 }
 // Rates use observed attempts only, never official hit weights or roster headcount.
 function efficiency(row,known=true){
  if(!known||!Number.isSafeInteger(row?.attempts)||row.attempts<=0||!Number.isSafeInteger(row.hits)||row.hits<0||row.hits>row.attempts)return null;
  const energy=row.attempts*25;if(!Number.isSafeInteger(energy))return null;
  const respect=Number.isFinite(row.respect)&&row.respect>=0&&row.respectMissing===0?row.respect:null;
  return {attempts:row.attempts,hits:row.hits,energy,hitRate:100*row.hits/row.attempts,respectPerAttempt:respect===null?null:respect/row.attempts,respectPer100Energy:respect===null?null:100*respect/energy};
 }
 function contributionReview(summary,side){
  if(!summary?.known||!["own","opponent"].includes(side))return null;
  const total=summary.totals?.[side],overall=efficiency(total),rows=(summary.members??[]).filter(r=>r.side===side&&r.attempts>0).map(r=>({...r,efficiency:efficiency(r)}));
  const sum=rows.reduce((n,r)=>n+r.attempts,0);
  return {overall,participants:rows.length,attributedAttempts:sum,unattributedAttempts:Number.isSafeInteger(total?.attempts)&&total.attempts>=sum?total.attempts-sum:null,rows};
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
 return {inspect,discover,archiveRow,read,merge,select,history,lead,phase,roster,basic,members,availability,jobs,parseJob,liveEligible,liveWindows,liveCoverage,liveAttackSummary,efficiency,contributionReview};
})();
if(typeof module!=="undefined")module.exports=tornWarIntelligence;
