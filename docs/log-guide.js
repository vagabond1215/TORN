"use strict";
// Unified chronological view; source stores, permissions and identities remain separate.
const tornLogGuide=(()=>{
 const cap=2000,pageSize=50,source="https://www.torn.com/page.php?sid=log";
 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const owner=()=>tornGuideApi.isConnected()?Number(tornGuideApi.state.identity?.id)||null:null;
 let packet=null,query="",day="",page=0,priorOwner=null,requestedAt=null;
 let archive=null,enabled=false,workerBusy=false,generation=0,nextCheck=0,workerStatus="Paused";
 let apiRetired=false,workerPromise=null,managedApi=false;
 const newArchive=()=>({rows:[],older:null,headAt:0,catchup:null,initial:false,exhausted:false,warning:""});
 // Only the documented record ID, time, category/title and bounded selected
 // data are retained. Never retain params, response links or credentials.
 function decodeApiPage(payload,now=Date.now()){
   if(!Array.isArray(payload?.log)||payload.log.length>100)throw Error("Unexpected log response");
   const rows=payload.log.map(x=>{
     const at=x?.timestamp*1000,details=x?.details;
     if(typeof x?.id!=="string"||!x.id||x.id.length>200||!Number.isSafeInteger(at)||at<Date.UTC(2004,0,1)||at>now+300000||
       typeof details?.title!=="string"||!details.title.trim()||details.title.length>300||typeof details.category!=="string"||details.category.length>150)throw Error("Invalid log record");
     const data=Object.fromEntries(Object.entries(x.data??{}).filter(([k,v])=>/^(item|item_id|item_name|quantity|amount|cost|price|money|energy|energy_used|nerve|nerve_used|happy|happiness|happy_used|stat|gym|points|drug|booster|medical|duration|trains|gain)$/i.test(k)&&(typeof v==="number"&&Number.isFinite(v)||typeof v==="string"&&v.length<=120&&!/api.?key|password|token|secret|cookie|authorization/i.test(v))));
     const event={id:x.id,at,title:details.title,category:details.category,data};
     return {...event,text:describeApi(event)};
   });
   const raw=payload?._metadata?.nanostamp;
   const cursor=typeof raw==="string"&&/^\d{1,30}$/.test(raw)?raw:null;
   return {rows,cursor};
 }
 function mergeApiRows(old,added){
   const map=new Map(old.map(x=>[x.id,x]));for(const row of added)map.set(row.id,row);
   return [...map.values()].sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id)).slice(0,cap);
 }
 // Newest-page refresh takes priority every five minutes. If no overlap
 // is found, continue exact-cursor catchup before historical backfill.
 function nextApiTask(a,now){
   if(!a.initial||!a.catchup&&now-a.headAt>=300000)return {kind:"head",cursor:null};
   if(a.catchup)return {kind:"catchup",cursor:a.catchup};
   if(!a.exhausted&&a.older&&a.rows.length<cap)return {kind:"older",cursor:a.older};
   return null;
 }
 function applyApiPage(a,task,p,now){
   const oldIds=new Set(a.rows.map(x=>x.id)),overlap=p.rows.some(x=>oldIds.has(x.id));
   const cursor=p.cursor&&p.cursor!==task.cursor?p.cursor:null;
   const next={...a,rows:mergeApiRows(a.rows,p.rows)};
   if(task.kind==="head"){
     next.headAt=now;next.initial=true;
     if(!a.initial){next.older=cursor;next.exhausted=!cursor||!p.rows.length;}
     else next.catchup=!overlap&&p.rows.length?cursor:null;
   }else if(task.kind==="catchup")next.catchup=!overlap&&p.rows.length?cursor:null;
   else {next.older=cursor;next.exhausted=!cursor||!p.rows.length;}
   if(p.rows.length===100&&!cursor&&!overlap)next.warning="Pagination cursor unavailable; archive coverage may be incomplete.";
   return next;
 }
 function tick(now=Date.now(),owned){
   const allowed=()=>!managedApi||typeof owned==="function"&&owned()===true;
   if(!allowed())return;
   const id=ensureOwner();
   if(apiRetired||!id||!enabled||workerBusy||now<nextCheck||document.visibilityState!=="visible")return;
   const task=nextApiTask(archive,now);if(!task)return;
   nextCheck=now+10000;workerBusy=true;
   const token=generation;
   const auth=managedApi?{isCurrent:()=>allowed()&&token===generation&&id===owner()&&enabled&&!apiRetired,verifyOnly:false}:null;
   const work=Promise.resolve(tornGuideApi.idleLogPage(task.cursor,auth)).then(result=>{
     if(!allowed()||apiRetired||token!==generation||id!==ensureOwner()||!enabled)return;
     if(result.status==="ok"){
       archive=applyApiPage(archive,task,decodeApiPage(result.payload),Date.now());
       workerStatus=archive.rows.length>=cap?"Archive cap reached; checking for new entries":archive.exhausted?"Available history reached; checking for new entries":"Collecting history during idle time";
     }else if(result.status==="stopped"||result.status==="changed"||result.status==="disconnected"){
       enabled=false;workerStatus=result.reason??"Account changed; enable again.";
     }else if(result.status==="backoff")workerStatus=result.reason;
     else if(result.status==="verified")workerStatus="Account verified; waiting for next idle request";
     else return;
     paint();
   }).catch(()=>{if(allowed()&&token===generation){enabled=false;workerStatus="Unexpected response; collection paused.";paint();}}).finally(()=>{workerBusy=false;if(workerPromise===work)workerPromise=null;});
   workerPromise=work;return work;
 }
 // Dormant until the staged selector is explicitly wired. Never clear rows,
 // restart collection, or cancel the shared coordinator (which may be serving
 // faction work). Fence the legacy response and wait for its own work to drain.
 function manageApiWorker(){
   // A staged host permanently disables direct UI collection/clear paths.
   // Fence any preexisting request and wait for its own promise, without
   // canceling the shared idle slot. The host must attach before first tick.
   if(!managedApi){managedApi=true;generation++;}
   return Promise.resolve(workerPromise).then(()=>({status:"managed"}));
 }
 function retireApiWorker(){
   if(!apiRetired){apiRetired=true;enabled=false;generation++;workerStatus="Session API collector retired; retained records only";}
   return Promise.resolve(workerPromise).then(()=>({status:"retired"}));
 }
 function ensureOwner(){
   const id=owner();if(id!==priorOwner){priorOwner=id;packet=null;archive=newArchive();enabled=!!id&&!apiRetired;generation++;nextCheck=0;workerStatus=apiRetired?"Session API collector retired; retained records only":id?"Waiting for an idle API slot":"Paused";query="";day="";page=0;requestedAt=null;window.dispatchEvent(new Event("torn-guide-stop-log"));}return id;
 }
 function validate(p,id,now=Date.now()){
   if(!id||p?.version!==1||p.playerId!==id||!Array.isArray(p.rows)||p.rows.length>cap)return null;
   const rows=p.rows.filter(x=>Number.isSafeInteger(x?.at)&&x.at>=Date.UTC(2004,0,1)&&x.at<=now+300000&&typeof x.text==="string"&&x.text.trim()&&x.text.length<=1200).map(x=>({at:x.at,text:x.text})).sort((a,b)=>b.at-a.at);
   const stamp=Number.isSafeInteger(p.capturedAt)&&p.capturedAt<=now+5000&&p.capturedAt>0?p.capturedAt:null;
   const count=x=>Number.isInteger(x)&&x>=0&&x<=cap?x:0;
   return {playerId:id,rows,capturedAt:stamp,matched:count(p.matched),skipped:count(p.skipped)};
 }
 // Structured API records do not contain Torn's rendered sentence. Keep
 // their stable identity and selected facts; don't invent missing values.
 const numeric=(...v)=>{for(const x of v){if(typeof x==="number"&&Number.isFinite(x)&&x>=0)return x;if(typeof x==="string"&&/^\d+(?:\.\d+)?$/.test(x)&&Number.isFinite(Number(x)))return Number(x);}return null;};
 const fmt=x=>Number(x).toLocaleString("en-US",{maximumFractionDigits:6});
 function apiKind(row){
   const title=String(row.title??"").trim().toLowerCase(),category=String(row.category??"").trim().toLowerCase(),d=row.data??{};
   let m;
   if(category==="gym"&&(m=title.match(/^gym train (strength|defense|speed|dexterity)$/)))return {kind:"gym:"+m[1],energy:numeric(d.energy_used,d.energy),happy:numeric(d.happy_used,d.happy,d.happiness),trains:numeric(d.trains),gain:numeric(d.gain)};
   if(category==="drugs"&&title==="item use xanax"&&(d.item==null&&d.item_id==null||numeric(d.item,d.item_id)===206))return {kind:"xanax"};
   if(category==="crimes"){
     const nerve=numeric(d.nerve_used,d.nerve);
     if(title==="crime success burglary scout target")return {kind:"crime:scout:success",nerve};
     if(title==="crime success")return {kind:"crime:ordinary:success",nerve};
     if(/^crime fail(?: \(new\))?$/.test(title))return {kind:"crime:ordinary:fail",nerve};
   }
   return null;
 }
 function companionKind(row){
   const text=String(row.text??"").replace(/\s+/g," ").trim().toLowerCase(),num=x=>numeric(x?.replace(/,/g,""));let m;
   if((m=text.match(/^you used ([\d,]+) energy and ([\d,]+) happiness training your (strength|defense|speed|dexterity) ([\d,]+) times? in .+? increasing it by ([\d,.]+) to [\d,.]+\.?$/)))return {kind:"gym:"+m[3],energy:num(m[1]),happy:num(m[2]),trains:num(m[4]),gain:num(m[5])};
   if(/^you used (?:some |a |one )?xanax(?: gaining\b|\.?$)/.test(text))return {kind:"xanax"};
   if((m=text.match(/^you used ([\d,]+) nerve (successfully|and failed) (.+)$/))){
     const action=m[3],outcome=m[2]==="successfully"?"success":"fail";
     // Distinguish the specific scout log title from general crime outcomes.
     if(/^scouting for a (?:commercial|residential) burglary target\b/.test(action))return {kind:"crime:scout:"+outcome,nerve:num(m[1])};
     if(/^(?:casing|burgling|shoplifting|pickpocketing|searching|graffiti|spraying|stealing|hustling)\b/.test(action))return {kind:"crime:ordinary:"+outcome,nerve:num(m[1])};
   }
   return null;
 }
 function describeApi(row){
   const k=apiKind(row),d=row.data??{},title=row.title??"Activity";
   if(k?.kind==="xanax")return "You used Xanax.";
   if(k?.kind.startsWith("gym:")){
     const stat=k.kind.split(":")[1],gym=numeric(d.gym),facts=[];
     if(k.energy!==null)facts.push(fmt(k.energy)+" energy");
     if(k.happy!==null)facts.push(fmt(k.happy)+" happiness");
     if(k.gain!==null)facts.push("gain "+fmt(k.gain));
     return ("You trained "+stat+(k.trains!==null?" "+fmt(k.trains)+(k.trains===1?" time":" times"):"")+(gym!==null?" at gym #"+fmt(gym):"")+(facts.length?" ("+facts.join(", ")+")":"")+".").slice(0,1200);
   }
   if(k?.kind.startsWith("crime:")){
     const scout=k.kind.includes(":scout:"),failed=k.kind.endsWith(":fail");
     return "You "+(failed?"failed at ":"successfully completed ")+(scout?"a burglary scouting attempt":"a crime")+(k.nerve!==null?" using "+fmt(k.nerve)+" nerve":"")+".";
   }
   // Unknown log types: readable title and explicit selected facts only.
   // No guessed item names, quantities, outcomes or fabricated game text.
   const labels={item:"Item",item_id:"Item ID",item_name:"Item",quantity:"Quantity",amount:"Amount",cost:"Cost",price:"Price",money:"Money",energy:"Energy",energy_used:"Energy used",nerve:"Nerve",nerve_used:"Nerve used",happy:"Happiness",happiness:"Happiness",happy_used:"Happiness used",stat:"Stat",gym:"Gym ID",points:"Points",drug:"Drug",booster:"Booster",medical:"Medical",duration:"Duration",trains:"Trains",gain:"Gain"};
   const facts=Object.entries(d).filter(([name])=>Object.hasOwn(labels,name)).map(([name,value])=>labels[name]+": "+(typeof value==="number"?fmt(value):value));
   return (title+(facts.length?" ("+facts.join(", ")+")":"")).slice(0,1200);
 }
 function compatible(a,b){
   if(!a||!b||a.kind!==b.kind)return false;
   for(const field of ["energy","happy","trains","gain","nerve"])if(a[field]!=null&&b[field]!=null&&a[field]!==b[field])return false;
   return true;
 }
 // Display-only reconciliation. Exact UTC second + compatible semantic
 // activity + mutually unique candidate, never timestamps alone. Preserve
 // ambiguous same-second events and both original source archives.
 function unifiedRows(companion=[],api=[]){
   const byTime=new Map(),apiEdges=new Map(),domEdges=new Map();
   const second=x=>Math.floor(x.at/1000);
   companion.forEach((x,i)=>{const k=second(x),entry={i,kind:companionKind(x)};if(!byTime.has(k))byTime.set(k,[]);byTime.get(k).push(entry);});
   api.forEach((x,i)=>{
     const kind=apiKind(x);
     if(!kind)return;
     for(const entry of byTime.get(second(x))??[]){
       if(!compatible(kind,entry.kind))continue;
       if(!apiEdges.has(i))apiEdges.set(i,[]);apiEdges.get(i).push(entry.i);
       if(!domEdges.has(entry.i))domEdges.set(entry.i,[]);domEdges.get(entry.i).push(i);
     }
   });
   const pairs=new Map(),matchedApi=new Set();
   for(const [i,edges] of apiEdges)if(edges.length===1&&domEdges.get(edges[0])?.length===1){pairs.set(edges[0],i);matchedApi.add(i);}
   return [
     ...api.flatMap((x,i)=>matchedApi.has(i)?[]:[{...x,source:"api",possibleOverlap:apiEdges.has(i),order:i}]),
     ...companion.map((x,i)=>pairs.has(i)?{...x,source:"both",apiId:api[pairs.get(i)].id,possibleOverlap:false,order:i}:{...x,source:"companion",possibleOverlap:domEdges.has(i),order:i})
   ].sort((a,b)=>b.at-a.at||(a.source===b.source?0:a.source==="api"?1:b.source==="api"?-1:a.source==="both"?-1:1)||a.order-b.order).map(({order,...row})=>row);
 }
 function rehabHistory(now=Date.now()){
   const id=owner();
   if(!id||id!==priorOwner||packet?.playerId!==id)return [];
   return rehabPayments(packet.rows,now);
 }
 function rehabPayments(rows,now){
   const seen=new Set(),result=[];
   for(const row of rows){
     if(!Number.isSafeInteger(row.at)||row.at>now||row.at<now-90*86400000||typeof row.text!=="string")continue;
     const match=row.text.trim().match(/^You rehabilitated ([1-9]\d{0,5}) times? for a fee of \$([\d,]+) gaining [\d,]+ happiness and reducing your drug addiction by (\d+(?:\.\d+)?)%\.?$/i);
     if(!match)continue;
     const count=Number(match[1]),cost=Number(match[2].replace(/,/g,"")),reduction=Number(match[3]);
     if(!Number.isSafeInteger(cost)||cost<=0||cost>count*250000||reduction<0||reduction>100)continue;
     const key=JSON.stringify([row.at,count,cost,reduction]);if(seen.has(key))continue;seen.add(key);
     result.push({at:row.at,count,cost,reduction});
   }
   return result.sort((a,b)=>b.at-a.at).slice(0,5);
 }
 function filterRows(rows,q="",d=""){
   const search=q.trim().toLowerCase();return rows.filter(x=>(!search||x.text.toLowerCase().includes(search))&&(!d||new Date(x.at).toISOString().slice(0,10)===d));
 }
 const time=at=>(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(at,true,true);
 function request(){
   const id=ensureOwner();if(!id||location.hash!=="#log")return;requestedAt=Date.now();
   window.dispatchEvent(new CustomEvent("torn-guide-request-log",{detail:{playerId:id}}));
 }
 function content(){
   const id=ensureOwner(),companion=packet?.rows??[],api=archive?.rows??[],rows=unifiedRows(companion,api),matches=filterRows(rows,query,day),pages=Math.max(1,Math.ceil(matches.length/pageSize));page=Math.min(page,pages-1);
   const companionStatus=!id?"Connect the Torn API to verify which player's local archive may be shown.":packet?packet.capturedAt?"Captured "+time(packet.capturedAt)+" · "+packet.matched+" rows recognized in last capture"+(packet.skipped?" · "+packet.skipped+" unreadable skipped":""):"Companion connected; no log entries captured yet.":"No log archive received. Update the companion script, open your Torn Log and capture loaded entries.";
   const status=workerStatus+(archive?.warning?" · "+archive.warning:"")+(archive?.headAt?" · Latest checked "+time(archive.headAt):"");
   const format=n=>n.toLocaleString("en-US"),overlaps=matches.filter(x=>x.possibleOverlap).length,merged=rows.filter(x=>x.source==="both").length;
   return '<div class="log-actions" role="group" aria-label="API log collection"><button type="button" data-log-api-toggle '+(!id||apiRetired||managedApi?"disabled":"")+'>'+(enabled?"Pause API idle sync":"Enable API idle sync")+'</button><button type="button" data-log-api-clear '+(!id||apiRetired||managedApi||!api.length?"disabled":"")+'>Clear API records</button></div><small class="fine-print">'+(apiRetired?"The session API collector is retired. Existing rows are retained for display; this view cannot restart it.":managedApi?"Session API collection is controlled by the staged worker owner.":"API sync starts automatically for a connected account; pause at any time.")+' Up to one shared request per idle minute in a visible Guide tab. Full-access or authorized custom log key required. Both sources appear in one activity history. Currently, API records are held only for this session and companion records persist in the userscript manager. Each retains up to 2,000 newest entries; older entries may be discarded. Durable storage and external Log backups are not yet enabled.</small><div class="log-source-status" data-log-sync-status role="status"><p><strong>API:</strong> '+esc(status)+'</p><p><strong>Companion:</strong> '+esc(companionStatus)+'</p></div><p class="log-count">'+format(matches.length)+' matching / '+format(rows.length)+' displayed records <span class="log-source-counts">· API '+format(api.length)+' · Companion '+format(companion.length)+' · Matched '+format(merged)+'</span></p><p class="fine-print">Matched events use the original Companion description. API-only descriptions are summaries of available fields, not verbatim Torn text.'+(overlaps?' '+format(overlaps)+' rows have ambiguous matches and remain separate.':'')+'</p>'+
     (matches.length?'<div class="log-table-scroll"><table class="log-table"><thead><tr><th scope="col">Date / time (TCT)</th><th scope="col">Activity</th><th scope="col">Source</th></tr></thead><tbody>'+matches.slice(page*pageSize,(page+1)*pageSize).map(x=>'<tr><td><time datetime="'+new Date(x.at).toISOString()+'">'+esc(time(x.at).replace(" TCT",""))+'</time></td><td class="log-description">'+esc(x.text)+'</td><td class="log-row-source">'+(x.source==="both"?"API + Companion":x.source==="api"?"API summary":"Companion")+(x.possibleOverlap?'<small class="log-overlap">Possible overlap</small>':'')+'</td></tr>').join("")+'</tbody></table></div>':'<p class="fine-print">No matching entries in the combined archive.</p>')+
     '<div class="log-pagination"><button type="button" data-log-page="prev" '+(page===0?"disabled":"")+'>Previous</button><small>Page '+(page+1)+' / '+pages+'</small><button type="button" data-log-page="next" '+(page+1>=pages?"disabled":"")+'>Next</button></div>';
 }
 function render(){
   ensureOwner();
   return '<header class="panel topic-header"><h1 id="topic-title" tabindex="-1">Log</h1><p>Your personal Torn activity history from the official Log page and authorized Torn API, in one chronological view.</p></header><section class="panel"><div class="panel-heading"><h2>Activity archive</h2></div><div class="panel-content log-guide"><div class="log-actions"><a href="'+source+'" target="_blank" rel="noopener noreferrer">Open Torn Log</a><button type="button" data-log-sync '+(!owner()?"disabled":"")+'>Sync companion archive</button><a href="./torn-companion.user.js" target="_blank" rel="noopener noreferrer">Install / update companion</a></div><small>On Torn, loaded personal log entries are captured automatically while focused unless you turn auto-capture off. Scroll or change filters manually to load more. Companion captures are scoped to your player and retain up to 2,000 newest entries; older entries may be discarded. No server upload. Unrecognized timestamps are skipped; identical events at the same second are matched by observed multiplicity, so history may be incomplete. Clear the archive from the Torn Log capture panel.</small><div class="log-filters"><label>Search log <input type="search" data-log-query value="'+esc(query)+'" placeholder="Xanax, gym, item, cash…"></label><label>UTC date <input type="date" data-log-date value="'+esc(day)+'"></label><button type="button" data-log-reset>Clear filters</button></div><div data-log-results>'+content()+'</div></div></section>';
 }
 function crimeEvents(){
   const id=owner();if(!id||id!==priorOwner)return [];
   return unifiedRows(packet?.playerId===id?packet.rows:[],archive?.rows??[]).flatMap(row=>{
     const k=row.source==="api"?apiKind(row):companionKind(row);
     if(!k?.kind.startsWith("crime:"))return [];
     return [{at:row.at,text:row.text,source:row.source,possibleOverlap:!!row.possibleOverlap,kind:k.kind,nerve:k.nerve??null}];
   });
 }
 function paint(){
   if(location.hash==="#crime"&&typeof tornCrimeGuide!=="undefined")tornCrimeGuide.paintHistory?.();
   if(location.hash!=="#log")return;
   const view=document.getElementById("topic-view"),results=view?.querySelector("[data-log-results]");if(!results)return;results.innerHTML=content();
   const button=view.querySelector("[data-log-sync]");if(button)button.disabled=!owner();
 }
 function wire(view){
   if(view.dataset.logBound==="1")return;view.dataset.logBound="1";
   view.addEventListener("input",e=>{if(location.hash!=="#log")return;const el=e.target;if(el.matches("[data-log-query]"))query=el.value;else if(el.matches("[data-log-date]"))day=el.value;else return;page=0;paint();});
   view.addEventListener("click",e=>{
     if(location.hash!=="#log")return;
     if(e.target.closest("[data-log-api-toggle]")){
       if(apiRetired||managedApi||!ensureOwner())return;
       enabled=!enabled;generation++;if(!enabled)tornGuideApi.cancelIdleLog();page=0;nextCheck=0;workerStatus=enabled?"Waiting for an idle API slot":"Paused";paint();if(enabled)tick();return;
     }
     if(e.target.closest("[data-log-api-clear]")){
       if(apiRetired||managedApi||!ensureOwner()||!archive?.rows.length)return;
       enabled=false;generation++;tornGuideApi.cancelIdleLog();archive=newArchive();page=0;workerStatus="API records cleared; companion records retained";paint();return;
     }
     if(e.target.closest("[data-log-sync]")){request();return;}
     if(e.target.closest("[data-log-reset]")){query="";day="";page=0;view.querySelector("[data-log-query]").value="";view.querySelector("[data-log-date]").value="";paint();return;}
     const button=e.target.closest("[data-log-page]");if(button&&!button.disabled){page=Math.max(0,page+(button.dataset.logPage==="next"?1:-1));paint();}
   });
 }
 window.addEventListener("torn-guide-log-snapshot",e=>{
   if(location.hash!=="#log")return;
   const id=ensureOwner();if(!id||requestedAt===null)return;
   let p;try{p=typeof e.detail==="string"?JSON.parse(e.detail):e.detail;}catch{return;}
   const next=validate(p,id);if(!next)return;packet=next;paint();
 });
 window.addEventListener("torn-guide-sync",()=>{const before=priorOwner;ensureOwner();if(location.hash==="#log"&&before!==priorOwner){paint();request();}});
 window.addEventListener("focus",request);
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")request();});
 window.addEventListener("load",()=>{if(location.hash==="#log")setTimeout(request,1500);},{once:true});
 return {render,wire,request,validate,crimeEvents,rehabHistory,rehabPayments,unifiedRows,filterRows,tick,manageApiWorker,retireApiWorker,decodeApiPage,mergeApiRows,newArchive,nextApiTask,applyApiPage,apiKind,companionKind,describeApi};
})();
