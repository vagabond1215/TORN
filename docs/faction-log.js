"use strict";
const tornFactionLog=(()=>{
 const channels=[["main","Main News",["main"]],["attacking","Attacking",["attack"]],["funds","Funds",["depositFunds","giveFunds"]],["armory","Armory",["armoryAction","armoryDeposit"]],["crimes","Crimes",["crime"]],["membership","Membership",["membership"]]];
 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let scope=null,settingsOpen=false,selected="main",records=new Map(),companion=new Map(),checked=new Map(),errors=new Map(),attempts=new Map(),enabled=true,busy=false,next=0,query="",requested=null,requestSeq=0,requestedAt=0,loadedSources=new Set(),cacheWarning="";
 function normalize(payload,source,now=Date.now()){
  if(!Array.isArray(payload?.news)||payload.news.length>100)throw Error("Unexpected faction news response");
  return payload.news.map(x=>{const at=x?.timestamp*1000;if(typeof x?.id!=="string"||!x.id||x.id.length>120||!Number.isSafeInteger(at)||at<Date.UTC(2004,0,1)||at>now+300000||typeof x.text!=="string"||!x.text.trim()||x.text.length>4000)throw Error("Invalid news row");return {id:x.id,at,text:x.text,source};});
 }
 function current(){
  const snap=tornGuideApi.factionAccess().snapshot,k=snap?JSON.stringify([snap.owner,snap.faction,snap.connection]):null;
  if(k!==scope){scope=k;settingsOpen=false;records=new Map();companion=new Map();checked=new Map();errors=new Map();attempts=new Map();selected="main";query="";enabled=true;next=0;requested=null;requestedAt=0;loadedSources=new Set();cacheWarning="";window.dispatchEvent(new Event("torn-guide-stop-faction-log"));}
  return snap;
 }
 function validateCompanion(p,expected,now=Date.now()){
  if(!expected||p?.version!==1||p.playerId!==expected.playerId||p.factionId!==expected.factionId||p.channel!==expected.channel||p.requestId!==expected.requestId||!Array.isArray(p.rows)||p.rows.length>2000)return null;
  if(p.capturedAt!==null&&(!Number.isSafeInteger(p.capturedAt)||p.capturedAt<=0||p.capturedAt>now+5000))return null;
  const rows=p.rows.filter(x=>Number.isSafeInteger(x?.at)&&x.at>=Date.UTC(2004,0,1)&&x.at<=now+300000&&typeof x.text==="string"&&x.text.trim()&&x.text.length<=800&&(x.id===null||typeof x.id==="string"&&/^[A-Za-z0-9:_-]{1,120}$/.test(x.id))).map(x=>({at:x.at,text:x.text,id:x.id,source:"companion"}));
  return {rows,capturedAt:p.capturedAt,coveredAt:rows.length&&Number.isSafeInteger(p.coveredAt)&&p.coveredAt>0&&p.coveredAt<=now? p.coveredAt:null};
 }
 function reconcile(api,dom){
  const key=x=>JSON.stringify([x.at,x.text.replace(/\s+/g," ").trim()]);
  const ag=new Map(),dg=new Map(),matched=new Set(),used=new Set(),pairs=new Map();
  const put=(map,k,i)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(i);};
  api.forEach((x,i)=>put(ag,key(x),i));dom.forEach((x,i)=>put(dg,key(x),i));
  dom.forEach((x,i)=>{
    if(!x.id)return;
    const candidates=api.map((a,n)=>a.id===x.id&&key(a)===key(x)?n:-1).filter(n=>n>=0);
    if(candidates.length===1&&dom.filter(d=>d.id===x.id).length===1){pairs.set(i,candidates[0]);matched.add(candidates[0]);used.add(i);}
  });
  for(const [k,ai] of ag){const di=dg.get(k)??[];if(ai.length===1&&di.length===1&&!matched.has(ai[0])&&!used.has(di[0])&&(!dom[di[0]].id||dom[di[0]].id===api[ai[0]].id)){pairs.set(di[0],ai[0]);matched.add(ai[0]);}}
  return [...api.flatMap((x,i)=>matched.has(i)?[]:[{...x,displaySource:"API"}]),...dom.map((x,i)=>{const a=pairs.has(i)?api[pairs.get(i)]:null;return a?{...x,id:a.id,apiSource:a.source??null,displaySource:"API + Companion"}:{...x,displaySource:"Companion"};})].sort((a,b)=>b.at-a.at||String(a.id??"").localeCompare(String(b.id??"")));
 }
 function rowsFor(channel,map,q="",local=[]){
  const sources=channels.find(x=>x[0]===channel)?.[2]??[];
  const unique=new Map();
  for(const row of sources.flatMap(s=>map.get(s)??[])){const k=JSON.stringify([row.id,row.at,row.text]);if(!unique.has(k))unique.set(k,row);}
  return reconcile([...unique.values()],local).filter(x=>!q||x.text.toLowerCase().includes(q.toLowerCase()));
 }
 function archive(channel){const snap=current();if(!snap||!channels.some(x=>x[0]===channel))return null;const local=companion.get(channel);return local?{rows:local.rows.slice(),capturedAt:local.capturedAt}:null;}
 // Only recent successful readable Companion observations defer API head polling.
 // A stale archive or empty/failed scan never suppresses the API fallback.
 function companionPreferred(local,now=Date.now()){return !!local?.rows?.length&&Number.isSafeInteger(local.coveredAt)&&local.coveredAt<=now&&now-local.coveredAt<45000;}
 function chooseSource(checked,errors,companion,selected,now){
  return channels.flatMap(([channel,,sources])=>sources.map(source=>({source,channel,at:checked.get(source)??0})))
   .filter(x=>!errors.has(x.source)&&now-x.at>=60000&&!companionPreferred(companion.get(x.channel),now))
   .sort((a,b)=>a.at-b.at||Number(b.channel===selected)-Number(a.channel===selected))[0]?.source??null;
 }
 function request(){
  const snap=current();
  if(!snap||location.hash!=="#faction"||document.visibilityState!=="visible")return;
  requestedAt=Date.now();
  // Synchronous local archive handshake, all six channels; selected channel last
  // so subsequent archive-change signals still refresh the displayed channel.
  for(const channel of [...channels.map(x=>x[0]).filter(x=>x!==selected),selected]){
   requested={playerId:snap.owner,factionId:snap.faction,channel,requestId:String(Date.now())+":"+(++requestSeq)};
   window.dispatchEvent(new CustomEvent("torn-guide-request-faction-log",{detail:requested}));
  }
 }
 window.addEventListener("torn-guide-faction-log-snapshot",e=>{
  const snap=current();if(!snap||!requested||location.hash!=="#faction")return;
  let packet;try{packet=typeof e.detail==="string"?JSON.parse(e.detail):e.detail;}catch{return;}
  const data=validateCompanion(packet,requested);if(!data)return;
  const channel=requested.channel,old=companion.get(channel);companion.set(channel,data);if(channel===selected&&(!old||old.capturedAt!==data.capturedAt||old.coveredAt!==data.coveredAt||old.rows.length!==data.rows.length))paint();
 });
 window.addEventListener("focus",request);
 window.addEventListener("hashchange",()=>{if(location.hash!=="#faction"){requested=null;window.dispatchEvent(new Event("torn-guide-stop-faction-log"));}});
 document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")request();});
 window.addEventListener("load",()=>{if(location.hash==="#faction")setTimeout(request,1500);},{once:true});
 function paint(resetScroll=false){const node=document.querySelector("[data-faction-log-content]");if(!node||location.hash!=="#faction")return;const old=node.querySelector(".faction-news-scroll"),top=resetScroll?0:old?.scrollTop??0,left=resetScroll?0:old?.scrollLeft??0;node.innerHTML=content();const scroll=node.querySelector(".faction-news-scroll");if(scroll){scroll.scrollTop=top;scroll.scrollLeft=left;}}
 async function tick(now=Date.now()){
  const snap=current();if(!snap||document.visibilityState!=="visible"||location.hash!=="#faction")return;
  if(!requested||now-requestedAt>=10000)request();
  if(busy)return;
  const access=tornGuideApi.factionAccess();if(access.stale||!Array.isArray(snap.rows))return;
  const sources=channels.flatMap(x=>x[2]);
  const missing=sources.filter(x=>!loadedSources.has(x));
  if(missing.length){
   const k=scope;busy=true;
   try{for(const source of missing){
    const r=await tornFactionDataCache.getNews(snap,source);
    if(!current()||scope!==k)return;
    if(r){const merged=tornFactionDataCache.mergeNews(r,records.get(source)??[],r.at);records.set(source,merged.rows);checked.set(source,r.at);}
    loadedSources.add(source);
   }}catch{if(scope===k){cacheWarning="Browser archive unavailable.";for(const x of missing)loadedSources.add(x);}}
   finally{busy=false;if(scope===k)paint();}
   return;
  }
  if(!enabled||now<next)return;
  const source=chooseSource(checked,errors,companion,selected,now);if(!source)return;
  const key=scope;busy=true;next=now+3000;
  try{const result=await tornGuideApi.idleLogPage(null,null,{faction:snap.faction,category:source});if(!current()||scope!==key||!enabled)return;
   if(result.status==="ok"){const incoming=normalize(result.payload,source),map=new Map((records.get(source)??[]).map(x=>[x.id,x]));for(const x of incoming)map.set(x.id,x);records.set(source,[...map.values()].sort((a,b)=>b.at-a.at));checked.set(source,Date.now());
    try{const saved=await tornFactionDataCache.putNews(snap,source,incoming,Date.now());if(!current()||scope!==key)return;records.set(source,saved.rows);cacheWarning="";}catch{if(scope===key)cacheWarning="Browser archive write failed; new rows are session-only."; }}
   else if(result.status==="stopped")errors.set(source,result.reason??"Unavailable");
   else if(result.status==="backoff")next=now+600000;
   attempts.set(source,result.status);
   paint();
  }catch{if(scope===key){errors.set(source,"Unexpected news response");paint();}}finally{busy=false;}
 }
 function apiStatus(source){
  if(companionPreferred(companion.get(channels.find(x=>x[2].includes(source))?.[0])))return source+": Companion preferred";
  if(errors.has(source))return source+": "+errors.get(source);
  if(attempts.get(source)==="backoff")return source+": API backoff (10 min)";
  if(checked.has(source))return source+": "+(records.get(source)?.length??0)+" rows · checked "+new Date(checked.get(source)).toISOString().slice(11,19)+" TCT";
  if(attempts.get(source)==="verified")return source+": account verified; waiting for next idle slot";
  if(attempts.get(source)==="busy")return source+": waiting for shared API budget";
  return source+": waiting for idle API slot";
 }
 // Presentation only: preserve raw news for search, reconciliation and settlement.
 function factionNames(snap,data){
  const names=new Set();
  if(!snap||!Number.isSafeInteger(snap.faction)||snap.faction<=0)return names;
  const profile=data?.profile?.profile;
  if((profile?.faction_id??profile?.faction?.id)===snap.faction){
   for(const name of [profile?.faction?.name,profile?.faction_name])if(typeof name==="string"&&name.trim())names.add(name.trim().toLowerCase());
  }
  for(const w of Array.isArray(data?.factionRankedWars?.rankedwars)?data.factionRankedWars.rankedwars:[]){
   for(const x of Array.isArray(w?.factions)?w.factions:[])if(x.id===snap.faction&&typeof x.name==="string"&&x.name.trim())names.add(x.name.trim().toLowerCase());
  }
  return names;
 }
 function newsMarkup(text,channel,ownNames=new Set()){
  text=String(text??"");
  const spans=[];
  const mark=(match,index,tone)=>{
   const range=match?.indices?.[index];
   if(range&&tone)spans.push({start:range[0],end:range[1],tone});
  };
  const respect=/\(([+-](?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\)(?=\s*(?:\[view\])?\s*$)/di.exec(text);
  const sign=respect?Number(respect[1].replace(/,/g,"")):0;
  const tone=sign>0?"positive":sign<0?"negative":null;
  if(channel==="attacking"){
   // Names remain plain. No roster guessing when an attack has no signed result.
   const hit=/^(\S+)\s+(attacked|mugged|hospitalized|hospitalised|arrested|looted|defeated)\s+(\S+)(?:\s+(but lost))?(?=\s*(?:\([+-][\d,.]+\))?\s*(?:\[view\])?\s*$)/di.exec(text);
   if(hit){mark(hit,2,hit[4]?"negative":tone);mark(hit,4,"negative");}
   mark(respect,0,tone);
  }else if(channel==="main"){
   const result=/^(.+?) (defeated) (.+?) in a ranked war(?:\s+\[view\])?\s*$/di.exec(text);
   if(result){mark(result,1,"positive");mark(result,3,"negative");}
   else{
    const scheduled=/^The ranked war between (.+?) and (.+?) (?:will begin\b|has begun\b)/di.exec(text);
    if(scheduled){
     const a=ownNames.has(scheduled[1].trim().toLowerCase()),b=ownNames.has(scheduled[2].trim().toLowerCase());
     if(a!==b){mark(scheduled,1,a?"positive":"negative");mark(scheduled,2,b?"positive":"negative");}
    }
    const reward=/^(.+?) (?:remained at|was promoted to|was demoted to|ranked up to|ranked down to)\b.*\breceived\b/di.exec(text);
    if(reward&&ownNames.has(reward[1].trim().toLowerCase()))mark(reward,1,"positive");
   }
  }else if(channel==="crimes"){
   const outcome=/\b(successfully completed|failed to complete)\b/di.exec(text);
   if(outcome)mark(outcome,0,/^successfully/i.test(outcome[0])?"positive":"negative");
   mark(respect,0,tone);
  }
  // Render only escaped original substrings with fixed, allowlisted class names.
  // No source HTML, profile links, changes to data, or extra API requests.
  let output="",cursor=0;
  for(const span of spans.sort((a,b)=>a.start-b.start)){
   if(span.start<cursor)continue;
   output+=esc(text.slice(cursor,span.start))+'<span class="faction-news-'+span.tone+'">'+esc(text.slice(span.start,span.end))+'</span>';
   cursor=span.end;
  }
  return output+esc(text.slice(cursor));
 }
 function rowMarkup(x,channel,ownNames){
  const stamp=new Date(x.at).toISOString();
  return '<tr><td class="faction-news-time"><time datetime="'+stamp+'" title="Torn City Time (UTC)">'+(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(x.at,true,false)+'</time></td><td class="faction-news-entry">'+newsMarkup(x.text,channel,ownNames)+'</td><td class="faction-news-source">'+esc(x.displaySource)+'</td></tr>';
 }
 function content(){
  const snap=current(),local=companion.get(selected),rows=rowsFor(selected,records,query,local?.rows??[]),sources=channels.find(x=>x[0]===selected)[2],ownNames=factionNames(snap,tornGuideApi.state?.data);
  return '<div class="faction-news-status"><small>'+esc(!snap?"Waiting for faction access.":sources.map(apiStatus).join(" · "))+' · '+esc(local?.capturedAt?"Companion "+new Date(local.capturedAt).toISOString().slice(11,19)+" TCT · "+local.rows.length+" local rows":local?"Companion connected · no archive for this channel; open its news tab in Torn":"Companion awaiting response")+'</small><button type="button" data-faction-news-toggle '+(!snap?"disabled":"")+'>'+(enabled?"Pause sync":"Resume sync")+'</button></div><div class="faction-news-scroll">'+(rows.length?'<table class="faction-news-table" aria-label="Faction news records"><colgroup><col class="faction-news-time-col"><col><col class="faction-news-source-col"></colgroup><thead class="sr-only"><tr><th scope="col">Date and time (TCT)</th><th scope="col">Log entry</th><th scope="col">Source</th></tr></thead><tbody>'+rows.slice(0,200).map(x=>rowMarkup(x,selected,ownNames)).join("")+'</tbody></table>':'<p class="fine-print">No captured records for this channel yet.</p>')+'</div><small class="fine-print">'+rows.length+' matching records · newest 200 displayed · Passive API up to 5/min across channels · Companion local archive · no server upload or verified complete history.'+(cacheWarning?" · "+esc(cacheWarning):"")+'</small>';
 }
 function render(){current();return '<section class="panel faction-news"><div class="panel-heading faction-news-heading"><h2>Faction logs</h2><button type="button" class="faction-news-gear" data-faction-news-settings aria-label="Faction settings" title="Faction settings" aria-controls="faction-news-settings" aria-expanded="'+settingsOpen+'"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.09a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.5a2 2 0 0 1-1 1.73l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.09a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.09a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.73v-.5a2 2 0 0 1 1-1.73l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.09a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg></button></div><div id="faction-news-settings" class="faction-news-settings" '+(settingsOpen?"":"hidden")+'>'+tornFactionRoster.accessControls()+'</div><div class="faction-news-tabs" role="group" aria-label="Faction news channels">'+channels.map(([id,label])=>'<button type="button" data-faction-channel="'+id+'" aria-pressed="'+(id===selected)+'">'+label+'</button>').join("")+'</div><div class="panel-content faction-news-body"><label class="faction-news-search"><span>Search</span><input type="search" data-faction-news-query value="'+esc(query)+'" placeholder="Search this channel"></label><div data-faction-log-content>'+content()+'</div></div></section>';}
 function wire(view){if(view.dataset.factionNewsBound)return;view.dataset.factionNewsBound="1";view.addEventListener("click",e=>{if(location.hash!=="#faction")return;const gear=e.target.closest("[data-faction-news-settings]");if(gear){settingsOpen=!settingsOpen;gear.setAttribute("aria-expanded",String(settingsOpen));const settings=view.querySelector("#faction-news-settings");if(settings)settings.hidden=!settingsOpen;return;}const tab=e.target.closest("[data-faction-channel]");if(tab&&channels.some(x=>x[0]===tab.dataset.factionChannel)){selected=tab.dataset.factionChannel;query="";view.querySelector("[data-faction-news-query]").value="";for(const b of view.querySelectorAll("[data-faction-channel]"))b.setAttribute("aria-pressed",String(b===tab));paint(true);request();tick();}else if(e.target.closest("[data-faction-news-toggle]")){enabled=!enabled;if(enabled){errors.clear();attempts.clear();next=0;}paint();if(enabled)tick();}});view.addEventListener("input",e=>{if(location.hash==="#faction"&&e.target.matches("[data-faction-news-query]")){query=e.target.value;paint(true);}});}
 return {render,wire,tick,request,normalize,rowsFor,validateCompanion,reconcile,channels,rowMarkup,newsMarkup,factionNames,archive,companionPreferred,chooseSource};
})();
