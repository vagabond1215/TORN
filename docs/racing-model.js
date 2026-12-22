"use strict";
// Official API v2 racing observations; project only own results and public catalog fields.
const tornRacingModel=(()=>{
 const id=v=>Number.isSafeInteger(v)&&v>0,integer=v=>Number.isSafeInteger(v)&&v>=0?v:null,num=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0?v:null,str=v=>typeof v==="string"?v.slice(0,240):null,flag=v=>typeof v==="boolean"?v:null;
 const classes=["A","B","C","D","E"],statuses=["open","in_progress","finished"],statKeys=["top_speed","acceleration","braking","dirt","handling","safety","tarmac"];
 const fields=(x,keys)=>Object.fromEntries(keys.map(k=>[k,integer(x?.[k])]));
 const kinds=["races","garage","records","upgrades","tracks"];
 function empty(owner){if(!id(owner))throw Error("Verified player required.");return {version:1,owner,rows:[],head:null,older:null,garage:null,records:null,upgrades:null,tracks:null};}
 function restore(v,owner){return v?.version===1&&v.owner===owner&&Array.isArray(v.rows)?v:empty(owner);}
 function decode(kind,p,owner,at){
  if(!id(owner)||!Number.isSafeInteger(at)||at<=0||!kinds.includes(kind))throw Error("Invalid racing observation.");
  const key={races:"races",garage:"enlistedcars",records:"racingrecords",upgrades:"carupgrades",tracks:"tracks"}[kind],raw=p?.[key];
  if(!Array.isArray(raw)||kind==="races"&&raw.length>100)throw Error("Unexpected racing "+key+" response.");
  if(kind!=="races"&&p._metadata?.links?.next)throw Error("Racing "+key+" response is incomplete; previous observation retained.");
  const seen=new Set(),rows=raw.map(x=>{
   const k=kind==="records"?x?.track?.id:x?.id;
   if(!id(k)||seen.has(k))throw Error("Invalid or duplicate racing record.");
   seen.add(k);
   if(kind==="races"){
    if(!id(x.track_id)||!statuses.includes(x.status)||!Array.isArray(x.results)||!x.schedule||typeof x.is_official!=="boolean")throw Error("Invalid race details.");
    const self=x.results.filter(y=>y?.driver_id===owner);if(self.length>1)throw Error("Duplicate own race result.");
    const z=self[0];
    return {id:k,title:str(x.title),track:x.track_id,status:x.status,official:x.is_official,laps:integer(x.laps),start:integer(x.schedule.start),end:integer(x.schedule.end),participants:integer(x.participants?.current),skillGain:num(x.skill_gain),result:z?{position:integer(z.position),carId:id(z.car_id)?z.car_id:null,car:str(z.car_item_name),carClass:classes.includes(z.car_class)?z.car_class:null,crashed:flag(z.has_crashed),bestLap:num(z.best_lap_time),raceTime:num(z.race_time),ended:integer(z.time_ended)}:null,at};
   }
   if(kind==="garage"){
    if(!id(x.car_item_id)||!str(x.car_item_name)||!classes.includes(x.class)||!Array.isArray(x.parts)||x.parts.some(v=>!id(v))||typeof x.is_removed!=="boolean")throw Error("Invalid enlisted car.");
    return {id:k,item:x.car_item_id,name:str(x.car_item_name),nickname:str(x.car_name),class:x.class,worth:integer(x.worth),spent:integer(x.points_spent),entered:integer(x.races_entered),won:integer(x.races_won),removed:x.is_removed,parts:[...new Set(x.parts)],stats:fields(x,statKeys)};
   }
   if(kind==="records"){
    if(!str(x.track.name)||!Array.isArray(x.records))throw Error("Invalid lap records.");
    const cars=new Set(),records=x.records.map(y=>{if(!id(y.car_id)||cars.has(y.car_id)||num(y.lap_time)===null||!str(y.car_name))throw Error("Invalid car lap record.");cars.add(y.car_id);return {car:y.car_id,name:str(y.car_name),lap:num(y.lap_time)};});
    return {id:k,name:str(x.track.name),records};
   }
   if(kind==="tracks"){if(!str(x.title))throw Error("Invalid track.");return {id:k,name:str(x.title)};}
   if(!str(x.name))throw Error("Invalid upgrade.");return {id:k,name:str(x.name),category:str(x.category),subcategory:str(x.subcategory)};
  });
  return {at,rows,more:kind==="races"&&(rows.length===100||!!p._metadata?.links?.next)};
 }
 function mergeRace(a,b){
  if(!a)return b;if(!b)return a;
  if(a.status==="finished"&&b.status!=="finished")return a;
  if(b.status==="finished"&&a.status!=="finished")return b;
  const [older,newer]=a.at>b.at?[b,a]:[a,b];
  // Do not treat omitted result fields as corrections. Only merge like
  // states: a pre-finish position or time is not a finished result.
  if(older.status!==newer.status)return newer;
  const out={...newer};
  for(const k of ["title","laps","start","end","participants","skillGain"])out[k]=newer[k]??older[k]??null;
  if(!newer.result)out.result=older.result;
  else if(older.result){
   out.result={...newer.result};
   for(const k of ["position","carId","car","carClass","crashed","bestLap","raceTime","ended"])out.result[k]=newer.result[k]??older.result[k]??null;
  }
  return out;
 }
 function combine(a,b,owner){
  a=restore(a,owner);b=restore(b,owner);const map=new Map();
  for(const x of [...a.rows,...b.rows])if(id(x?.id)&&statuses.includes(x.status)&&Number.isSafeInteger(x.at))map.set(x.id,mergeRace(map.get(x.id),x));
  const r={...a,rows:[...map.values()].sort((x,y)=>(y.start??0)-(x.start??0)||y.id-x.id)};
  for(const k of ["head","older","garage","records","upgrades","tracks"])if(b[k]&&(!a[k]||b[k].at>=a[k].at))r[k]=b[k];
  return r;
 }
 function boundary(record){const starts=record.rows.filter(x=>id(x.start)).map(x=>x.start);return starts.length?Math.min(...starts):null;}
 function canOlder(r){return !!r?.head&&boundary(r)!==null&&!r.older?.done&&!r.older?.blocked;}
 function apply(old,owner,kind,page,older=false){
  const a=restore(old,owner),b=empty(owner);
  if(kind!=="races"){b[kind]={at:page.at,rows:page.rows};return combine(a,b,owner);}
  b.rows=page.rows;
  if(older){const before=boundary(a),ids=new Set(a.rows.map(x=>x.id));b.older={at:page.at,done:!page.more,blocked:page.more&&!page.rows.some(x=>!ids.has(x.id)&&id(x.start)&&x.start<before)};}
  else {b.head={at:page.at,activeIds:page.rows.filter(x=>x.status!=="finished").map(x=>x.id),more:page.more};if(!a.head&&!page.more)b.older={at:page.at,done:true,blocked:false};}
  return combine(a,b,owner);
 }
 function summary(r){
  const rows=r?.rows??[],finished=rows.filter(x=>x.status==="finished"),known=finished.filter(x=>x.result?.position!=null),wins=known.filter(x=>x.result.position===1&&x.result.crashed!==true),crash=finished.filter(x=>x.result?.crashed===true),skill=finished.filter(x=>x.skillGain!==null);
  return {total:rows.length,finished:finished.length,positions:known.length,wins:wins.length,podium:known.filter(x=>x.result.position>=1&&x.result.position<=3&&x.result.crashed!==true).length,crashes:crash.length,skillGain:skill.length?skill.reduce((n,x)=>n+x.skillGain,0):null,skillKnown:skill.length};
 }
 // Compare exact normalized catalog labels, never nickname guesses or ratings.
 const normalize=v=>typeof v==="string"?v.normalize("NFKC").toLowerCase().replace(/tyres/g,"tires").replace(/[^a-z0-9]/g,""):"";
 function setupRequirements(tune){
  if(!/^[TD][LS][23]$/.test(tune))return [];
  const road=tune[0]==="T",ratio=tune[1]==="L"?"Long":"Short",stage=tune[2]==="2"?"Two":"Three";
  return [
   {label:road?"Track tyres":"Rally tyres",aliases:[road?"Track Tires":"Rally Tires"]},
   {label:(road?"Paddle shift":"Rally")+" gearbox ("+ratio.toLowerCase()+" ratio)",aliases:[(road?"Paddle Shift Gearbox":"Rally Gearbox")+" ("+ratio+" Ratio)"]},
   {label:road?"Adjustable coil-over suspension":"Group N rally suspension",aliases:[road?"Adjustable Coilover Suspension":"Group N Rally Suspension"]},
   {label:"Stage "+stage+" turbo",aliases:["Stage "+stage+" Turbo Kit","Stage "+stage+" Turbo"]},
   {label:"Stage three remap",aliases:["Stage Three ECU Remap","Stage Three Remap"]}
  ];
 }
 function setupCandidates(record,model,tune){
  const requirements=setupRequirements(tune),garage=record?.garage;
  if(!garage||!requirements.length)return {observed:false,catalog:false,requirements,cars:[]};
  const catalog=record?.upgrades,parts=new Map((catalog?.rows??[]).map(x=>[x.id,normalize(x.name)]));
  const cars=garage.rows.filter(x=>!x.removed&&normalize(x.name)===normalize(model)).map(x=>{
   const installed=(x.parts??[]).map(k=>parts.get(k)),unknown=installed.filter(v=>!v).length;
   const checks=requirements.map(q=>{
    const names=q.aliases.map(normalize),matched=installed.some(n=>n&&names.includes(n)),recognized=[...parts.values()].some(n=>names.includes(n));
    return {label:q.label,state:matched?"confirmed":catalog&&recognized&&!unknown?"not-listed":"unverified"};
   });
   return {id:x.id,name:x.name,nickname:x.nickname,confirmed:checks.filter(q=>q.state==="confirmed").length,checks,unknown};
  }).sort((a,b)=>b.confirmed-a.confirmed||a.id-b.id);
  return {observed:true,catalog:!!catalog,requirements,cars};
 }
 // Filtered retained finishes, not lifetime win rates. Unknown outcomes remain visible.
 function performance(rows){
  const groups=new Map();
  for(const x of rows??[]){
   if(x.status!=="finished")continue;
   const k=JSON.stringify([x.track,x.result?.car??null]),g=groups.get(k)??{track:x.track,car:x.result?.car??null,finishes:0,known:0,wins:0,podiums:0,crashes:0,skill:null,skillKnown:0,bestLap:null};
   g.finishes++;
   const z=x.result,placed=Number.isSafeInteger(z?.position)&&z.position>0&&z.crashed===false;
   if(z?.crashed===true){g.known++;g.crashes++;}
   else if(placed){g.known++;if(z.position===1)g.wins++;if(z.position<=3)g.podiums++;}
   if(typeof x.skillGain==="number"&&Number.isFinite(x.skillGain)&&x.skillGain>=0){g.skill=(g.skill??0)+x.skillGain;g.skillKnown++;}
   if(z?.crashed===false&&typeof z.bestLap==="number"&&Number.isFinite(z.bestLap)&&z.bestLap>0)g.bestLap=g.bestLap===null?z.bestLap:Math.min(g.bestLap,z.bestLap);
   groups.set(k,g);
  }
  return [...groups.values()].sort((a,b)=>b.finishes-a.finishes||a.track-b.track||String(a.car).localeCompare(String(b.car)));
 }
 function pointScenario(earned,available,target=266){
  if(!Number.isSafeInteger(earned)||earned<0||!Number.isSafeInteger(available)||available<0)return null;
  const milestones=[["E",0],["D",25],["C",100],["B",250],["A",475]],current=milestones.filter(x=>earned>=x[1]).at(-1),next=milestones.find(x=>earned<x[1]);
  return {classFromEntered:current[0],next:next?.[0]??null,toNext:next?next[1]-earned:0,buildShortfall:Math.max(0,target-available),available};
 }
 function skill(p){const rows=p?.skills;return Array.isArray(rows)?num(rows.find(x=>x?.slug==="racing")?.level):null;}
 // A reported or elapsed end never clears an active entry.
 function commitment(payload,{now,observedAt,cached=false,error=false}={}){
  if(!id(now)||!id(observedAt)||observedAt>now||now-observedAt>300000||cached||error)return {known:false,race:null,reason:"Current race status is unverified."};
  const raw=payload?.races;
  if(!Array.isArray(raw)||raw.length>100)return {known:false,race:null,reason:"Race response unavailable or malformed."};
  const active=raw.filter(x=>x&&["open","in_progress"].includes(x.status));
  if(active.length){
   const x=active[0],start=id(x.schedule?.start)&&id(x.schedule.start*1000)?x.schedule.start*1000:null,
    end=id(x.schedule?.end)&&id(x.schedule.end*1000)?x.schedule.end*1000:null;
   return {known:true,race:{id:id(x.id)?x.id:null,status:x.status,start,reportedEnd:active.length===1&&start!==null&&end>Math.max(now,start)?end:null},
    reason:active.length===1?"Existing race commitment; verify finish in Torn.":"Multiple active race entries; verify in Torn."};
  }
  const ids=new Set();
  const complete=raw.length<100&&!payload?._metadata?.links?.next&&raw.every(x=>id(x?.id)&&!ids.has(x.id)&&ids.add(x.id)&&x.status==="finished");
  return {known:complete,race:null,reason:complete?"No active race in the fresh complete head.":"Race coverage or status unresolved."};
 }
 // History-only runtime estimates; no queue delay or join eligibility inferred.
 // Exact observed car identity, track, laps and race type must match.
 function opportunityEvidence(view,{owner,now}={}){
  const r=view?.record,base={owner,observedAt:null,status:"unknown",cars:[],scenarios:[],reason:"Racing garage not verified; check license, class and car in Torn."};
  if(!id(owner)||!id(now)||r?.owner!==owner||view.hydrated!==true||view.errors?.garage||!id(r.garage?.at)||r.garage.at>now||now-r.garage.at>900000||!Array.isArray(r.garage.rows)||r.garage.rows.length>256)return base;
  const seen=new Set();
  if(!r.garage.rows.every(x=>id(x?.id)&&!seen.has(x.id)&&seen.add(x.id)&&classes.includes(x.class)&&typeof x.name==="string"&&!!x.name.trim()&&typeof x.removed==="boolean"))return base;
  const cars=r.garage.rows.filter(x=>!x.removed).map(x=>({id:x.id,name:x.name,class:x.class}));
  const evidence={...base,observedAt:r.garage.at,cars,status:cars.length?"cars-observed":"no-cars",reason:cars.length?
   cars.length+" enlisted car"+(cars.length===1?"":"s")+" observed; driver license, class and entry requirements remain unverified.":"No enlisted cars observed in the recent complete garage; review garage before racing."};
  if(!cars.length||!Array.isArray(r.rows)||view.errors?.races)return evidence;
  const byId=new Map(cars.map(x=>[x.id,x])),groups=new Map(),ids=new Set();
  // Existing archive reducer orders newest first; cap scan work.
  for(const x of r.rows.slice(0,256)){
   if(!id(x?.id)||ids.has(x.id))continue;ids.add(x.id);
   const z=x.result,car=byId.get(z?.carId);
   if(x.status!=="finished"||z?.crashed!==false||!car||z.car!==car.name||z.carClass!==car.class||!id(x.track)||!id(x.laps)||x.laps>100||
      typeof x.official!=="boolean"||!id(x.start)||!id(x.end)||!id(x.at)||x.at>now||!id(x.end*1000)||x.end*1000>x.at||x.start>=x.end||now-x.end*1000>30*86400000)continue;
   const seconds=x.end-x.start;if(seconds>86400)continue;
   const k=JSON.stringify([car.id,x.track,x.laps,x.official]),g=groups.get(k)??{carId:car.id,car:car.name,carClass:car.class,track:x.track,laps:x.laps,official:x.official,samples:[],outcomes:[]};
   if(g.samples.length<5){g.samples.push(seconds);g.outcomes.push({seconds,skill:num(x.skillGain),points:x.official?id(z.position)&&id(x.participants)&&z.position<=x.participants?Math.max(0,4-z.position):null:0});}groups.set(k,g);
  }
  evidence.scenarios=[...groups.values()].filter(g=>g.samples.length>=3).map(g=>{
   const {samples,outcomes,...rest}=g,s=samples.slice().sort((a,b)=>a-b),mid=Math.floor(s.length/2),median=s.length%2?s[mid]:(s[mid-1]+s[mid])/2,max=s.at(-1);
   const progression=sampleProgression(outcomes);
   return {...rest,samples:samples.length,medianSeconds:median,maxSeconds:max,reviewSeconds:Math.ceil(max*1.25)+120,progression};
  }).sort((a,b)=>a.reviewSeconds-b.reviewSeconds||a.track-b.track||a.carId-b.carId).slice(0,12);
  return evidence;
 }
 // Observed non-crash matching finishes only. Gross point rule is a
 // reference scenario, not a verified award ledger or future win rate.
 function sampleProgression(outcomes){
  const n=outcomes.length,seconds=outcomes.reduce((a,x)=>a+x.seconds,0),skills=outcomes.filter(x=>x.skill!==null),points=outcomes.filter(x=>x.points!==null);
  const sum=(rows,k)=>rows.reduce((a,x)=>a+x[k],0),skill=skills.length?sum(skills,"skill"):null,pointTotal=points.length?sum(points,"points"):null;
  return {samples:n,seconds,skillKnown:skills.length,skillTotal:skill,pointsKnown:points.length,grossPoints:pointTotal,
   skillPerHour:n&&skills.length===n&&Number.isFinite(skill)&&seconds>0?skill*3600/seconds:null,
   pointsPerHour:n&&points.length===n&&seconds>0?pointTotal*3600/seconds:null};
 }
 function raceWindow(evidence,now,deadline,{pointGoal=false,skillGoal=false}={}){
  if(!evidence||!id(now)||!["unknown","cars-observed","no-cars"].includes(evidence.status))return {status:"unknown",reason:"Racing evidence unavailable; verify eligibility and duration.",scenario:null};
  if(evidence.status!=="unknown"&&(!id(evidence.observedAt)||evidence.observedAt>now||now-evidence.observedAt>900000))return {status:"unknown",reason:"Racing garage evidence expired; verify eligibility and duration.",scenario:null};
  if(evidence.status==="no-cars")return {status:"no-cars",reason:evidence.reason,scenario:null};
  const fitting=(evidence.scenarios??[]).filter(x=>now+x.reviewSeconds*1000<=deadline);
  // Only compare when all fitting alternatives have complete matching
  // observations for the selected dimension. Missing is not zero.
  const metric=pointGoal?"pointsPerHour":skillGoal?"skillPerHour":null;
  const comparable=metric&&fitting.length>1&&fitting.every(x=>Number.isFinite(x.progression?.[metric]));
  if(comparable)fitting.sort((a,b)=>b.progression[metric]-a.progression[metric]||a.reviewSeconds-b.reviewSeconds);
  const scenario=fitting[0]??null,progress=scenario?.progression;
  const value=progress?" Matching non-crash observations: "+(progress.skillPerHour===null?"skill rate unknown":progress.skillPerHour.toFixed(4)+" skill/runtime hour")+"; "+(progress.pointsPerHour===null?"gross point rate unknown":progress.pointsPerHour.toFixed(2)+" gross points/runtime hour")+".":"";
  const rankedBy=comparable?metric:"runtime";
  return {status:scenario?"runtime-fit":"unknown",scenario,rankedBy,reason:evidence.reason+(scenario?
   " Historical race runtime estimate "+Math.ceil(scenario.reviewSeconds/60)+" min ("+scenario.samples+" matching finishes); queue/start delay and actual finish unverified."+value+(comparable?" Compared by historical "+(metric==="pointsPerHour"?"gross points":"skill")+" rate, not a prediction.":""):
   evidence.scenarios?.length?" No matching historical runtime fits this window; shorter races may exist.":" Insufficient matching completed races for a runtime estimate.")};
 }
 return {empty,restore,decode,combine,apply,boundary,canOlder,summary,skill,statKeys,setupRequirements,setupCandidates,performance,pointScenario,commitment,opportunityEvidence,raceWindow};
})();
if(typeof module!=="undefined")module.exports=tornRacingModel;
