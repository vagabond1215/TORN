"use strict";
// Course facts use the official nested v2 contract first; existing wiki fallback
// only fills fields that have no usable observation. Manual marks never prove prerequisites.
const tornEducationPlanner=(()=>{
 const valid=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
 const courseId=v=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0?String(v):typeof v==="string"&&/^[A-Za-z0-9_-]{1,40}$/.test(v)?v:null;
 const normalized=v=>[...new Set((Array.isArray(v)?v:[]).map(courseId).filter(Boolean))];
 function facts(c,fallback={}){
   const duration=c.duration??c.length??c.time,raw=typeof duration==="object"?duration?.seconds??duration?.base:duration;
   const cost=c.prerequisites?.cost??c.cost??c.price??c.money_cost;
   const work=c.rewards?.working_stats??c.working_stats??c.work_stats??c.workingstats??c.stats??c.gains??c.results;
   const aliases={manual_labor:["manual_labor","manual","man"],intelligence:["intelligence","int"],endurance:["endurance","end"]};
   const stats=Object.fromEntries(Object.entries(aliases).map(([k,names])=>{
     const x=names.map(n=>work?.[n]).map(v=>typeof v==="object"?v?.value??v?.amount:v).find(valid);
     return [k,valid(x)?x:valid(fallback.working_stats?.[k])?fallback.working_stats[k]:null];
   }));
   const req=Array.isArray(c.prerequisites?.courses)?c.prerequisites.courses:Array.isArray(c.prerequisites)?c.prerequisites:null;
   const ids=req?.map(x=>courseId(typeof x==="object"?x?.id??x?.course_id:x));
   return {duration:valid(raw)?raw:valid(fallback.duration)?fallback.duration:null,cost:valid(cost)?cost:valid(fallback.cost)?fallback.cost:null,stats,requirements:ids&&ids.every(Boolean)?[...new Set(ids)]:null};
 }
 function move(queue,id,delta){const q=normalized(queue),i=q.indexOf(String(id)),j=i+delta;if(i<0||j<0||j>=q.length||![-1,1].includes(delta))return q;[q[i],q[j]]=[q[j],q[i]];return q;}
 function plan(queue,courses,{completed=[],known=false,currentKnown=false,current=null,deadline=null,reduction=null,now=Date.now(),fallback=()=>({})}={}){
   const map=new Map(courses.map(c=>[String(c.id),c])),done=new Set(known?normalized(completed):[]),possible=new Set(done);
   const discount=valid(reduction)&&reduction<=100?reduction:null;
   let clock=known&&currentKnown?(current==null?now:valid(deadline)&&deadline>=now?deadline:null):null;
   if(clock!==null&&current!=null)possible.add(String(current));
   let base=0,cost=0,unknownDuration=0,unknownCost=0,pending=0,blocked=0;
   const rows=normalized(queue).map(id=>{
     const c=map.get(id),f=c?facts(c,fallback(c)):{duration:null,cost:null,requirements:null,stats:{}};
     if(done.has(id))return {id,c,status:"API completed",f,start:null,finish:null,missing:[]};
     if(currentKnown&&String(current)===id&&current!=null)return {id,c,status:"In progress",f,start:null,finish:valid(deadline)?deadline:null,missing:[]};
     pending++;if(f.duration===null)unknownDuration++;else base+=f.duration;if(f.cost===null)unknownCost++;else cost+=f.cost;
     const missing=f.requirements===null?[]:f.requirements.filter(x=>!possible.has(x));
     const status=!c?"Catalog entry unavailable":!known?"Completion not verified":f.requirements===null?"Prerequisites unavailable":missing.length?"Prerequisites not met":f.duration===null?"Duration unavailable":discount===null?"Reduction not verified":clock===null?"Prior timing unverified":"Projected";
     const effective=f.duration===null||discount===null?null:f.duration*(1-discount/100);
     const start=status==="Projected"?clock:null,finish=start===null?null:start+effective*1000;
     if(finish===null){clock=null;blocked++;}else{clock=finish;possible.add(id);}
     return {id,c,status,f,missing,start,finish,effective};
   });
   return {rows,pending,blocked,base,cost,unknownDuration,unknownCost,finish:pending&&blocked===0?clock:null};
 }
 return {facts,normalized,move,plan};
})();
if(typeof module!=="undefined")module.exports=tornEducationPlanner;
