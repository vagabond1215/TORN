"use strict";
// Compact event windows and actionable preparation. No manual event dates.
const tornEventFocus=(()=>{
 const D=86400000;
 const slotMinutes=s=>{const m=typeof s==="string"&&/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*TCT)?$/i.exec(s);if(!m)return null;const n=Number(m[1])*60+Number(m[2]);return Number(m[2])<60&&n>=600&&n<=960&&n%15===0?n:null;};
 function windows(rows,C,slot,now=Date.now()){
  return (Array.isArray(rows)?rows:[]).filter(x=>x.kind==="event"&&String(x.source??"").startsWith("Torn Calendar")&&Number.isFinite(x.start)&&Number.isFinite(x.end)&&x.end>x.start&&x.end>now).flatMap(x=>{
   const planner=typeof tornEventPlanner!=="undefined"?tornEventPlanner:require("./event-planner.js"),entry=planner.identify(x.title,C);if(!entry)return [];
   let {start,end}=x,exact=x.source==="Torn Calendar API"||x.source==="Torn Calendar · personal TCT slot";
   // Some catalog rows are whole-day envelopes, not nominal durations.
   // Apply the verified personal slot to BOTH dates only for known staggered events.
   const min=slotMinutes(slot),wholeDays=start%D===0&&end%D>=D-60000;
   if(!exact&&entry.slot&&min!==null&&wholeDays){start+=min*60000;end=Math.floor(end/D)*D+min*60000;exact=end>start;}
   return end>now?[{id:entry.id,start,end,exact}]:[];
  }).sort((a,b)=>a.start-b.start);
 }
 function current(now=Date.now()){
  if(!tornGuideApi.isConnected())return [];
  const st=tornGuideApi.state,at=st.fetchedAt?.calendar,slot=Number.isFinite(at)&&at<=now&&now-at<=D&&!st.errors?.calendar?st.data?.calendar?.calendar?.start_time:null;
  return windows(tornActivityScheduler.externalEvents(now),tornEventCatalog,slot,now);
 }
 const short=n=>{const mins=Math.max(0,Math.ceil(n/60000));return Math.floor(mins/1440)+"d "+Math.floor(mins%1440/60)+"h "+mins%60+"m";};
 function countdown(w,now=Date.now()){if(!w)return "Date to be announced";if(now>=w.end)return "Ended";if(!w.exact)return now<w.start?"Opens "+(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).day(w.start)+" · time pending":"Personal time pending";return now<w.start?"Starts in "+short(w.start-now):"Ends in "+short(w.end-now);}
 // Known active events take precedence; date-only windows remain provisional.
 function preferred(rows,now=Date.now()){
  const valid=(Array.isArray(rows)?rows:[]).filter(w=>w&&typeof w.id==="string"&&Number.isFinite(w.start)&&Number.isFinite(w.end)&&w.end>w.start&&w.end>now).sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
  return (valid.find(w=>w.exact&&w.start<=now)||valid.find(w=>w.start<=now)||valid[0])?.id??null;
 }
 function guideOpen(prefs,id){return prefs?.[id]!==false;}
 function due(rows,progress,C,now=Date.now()){
  return rows.filter(w=>w.end>now&&w.start-C.lead(w.id)*D<=now).flatMap(w=>{const e=C.find(w.id);if(!e)return [];const tasks=e.prep.filter((_,i)=>progress?.[e.id]?.[i]!==true);if(w.start>now&&tasks.length)return [{id:e.id,title:e.name+" preparation",detail:tasks[0]}];if(w.exact&&w.start<=now&&now<w.end&&e.id==="christmas")return [{id:e.id,title:"Christmas Town",detail:"Daily gifts, games and loot"}];return [];}).slice(0,3);
 }
 function preparation(entry,raw){const esc=tornWorkspace.esc,p=raw?.[entry.id]??{};return '<div class="event-checks">'+entry.prep.map((s,i)=>'<label class="event-check"><input type="checkbox" data-event-catalog="'+entry.id+'" data-event-step="'+i+'" '+(p[i]?"checked":"")+'>'+esc(s)+'</label>').join("")+'</div>';}
 return {slotMinutes,windows,current,countdown,preferred,guideOpen,due,preparation};
})();
if(typeof module!=="undefined")module.exports=tornEventFocus;
