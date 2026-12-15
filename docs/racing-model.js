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
 return {empty,restore,decode,combine,apply,boundary,canOlder,summary,skill,statKeys,setupRequirements,setupCandidates,performance,pointScenario};
})();
if(typeof module!=="undefined")module.exports=tornRacingModel;
