"use strict";
const tornWarIntelligenceUi=(()=>{
 const M=tornWarIntelligence,esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const num=x=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:1}):"Unknown";
 const respect=x=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:2}):"—";
 const date=x=>Number.isSafeInteger(x)&&x>0&&x<8640000000000?(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(x*1000,false,true):"Unknown";
 const age=x=>x?date(Math.floor(x/1000)):"Unknown";
 let scope=null,epoch=0,selected=null,archive=[],loading=false,loaded=false,archiveError=false,lastMarkup=null,archiveSavedStamp=null,newsRows=[];
 let comparison=null,desired=null,requesting=false,next=0,comparisonEpoch=0;
 let combat=null,combatEpoch=0;
 const panelPrefKey="torn-guide:war-panel-layout:v1",panelIds=["matchup","collection","own","opponent","history","chains"];
 let collapsed=new Set();
 try{const stored=JSON.parse(localStorage.getItem(panelPrefKey)??"[]");if(Array.isArray(stored))collapsed=new Set(stored.filter(x=>panelIds.includes(x)));}catch{}
 function togglePanel(id){
  if(!panelIds.includes(id))return;
  if(collapsed.has(id))collapsed.delete(id);else collapsed.add(id);
  try{localStorage.setItem(panelPrefKey,JSON.stringify([...collapsed]));}catch{}
 }
 function panelStart(id,title,cls=""){
  const open=!collapsed.has(id);
  return '<section class="panel war-collapsible '+cls+'" data-war-panel="'+id+'"><div class="panel-heading war-collapse-heading"><h2><button type="button" class="war-panel-toggle" data-war-panel-toggle="'+id+'" aria-expanded="'+open+'" aria-controls="war-panel-'+id+'"><span class="war-panel-chevron" aria-hidden="true"></span><span>'+esc(title)+'</span></button></h2></div><div class="panel-content" id="war-panel-'+id+'"'+(open?'':' hidden')+'>';
 }
 const panelEnd="</div></section>";
 const key=j=>j.kind+":"+j.target;
 function resetComparison(){comparison=null;desired=null;requesting=false;next=0;comparisonEpoch++;}
 function comparisonFor(s,w){
  const jobs=M.jobs(w,s.faction);
  const k=JSON.stringify([w.id,w.opponent,w.end===null,w.source]);
  if(comparison?.key!==k){resetComparison();comparison={key:k,jobs,values:new Map(),errors:new Map(),waits:0,notice:""};}
  desired=jobs.length?comparison:null;
  return comparison;
 }
 function value(c,kind,target){return c.values.get(kind+":"+target)??null;}
 function comparisonRead(){
  if(!desired||requesting||combat?.live?.busy||Date.now()<next||location.hash!=="#war"||document.visibilityState!=="visible")return;
  const c=desired,j=c.jobs.find(j=>!c.values.has(key(j))&&!c.errors.has(key(j)));
  if(!j)return;
  requesting=true;next=Date.now()+10000;const token=comparisonEpoch;
  Promise.resolve().then(()=>tornGuideApi.warSettlementRead(j)).then(p=>{
   if(!access()||token!==comparisonEpoch||location.hash!=="#war")return;
   const at=Date.now();c.values.set(key(j),{data:M.parseJob(j,p,at,tornWarSettlement),at});c.waits=0;c.notice="";next=at+60000;
  }).catch(e=>{
   if(!access()||token!==comparisonEpoch||location.hash!=="#war")return;
   if(e?.warWait&&++c.waits<36)c.notice="Waiting for shared API budget.";
   else {c.errors.set(key(j),e?.warWait?"Shared budget unavailable":"Read or response validation failed");c.waits=0;c.notice="";}
  }).finally(()=>{if(token===comparisonEpoch){requesting=false;tick();}});
 }
 function access(){
  const a=tornGuideApi.factionAccess(),s=a.snapshot;
  const k=!a.stale&&s&&s.owner===tornGuideApi.state.identity?.id?JSON.stringify([s.owner,s.faction,s.connection]):null;
  if(k!==scope){scope=k;epoch++;selected=null;archive=[];loading=false;loaded=false;archiveError=false;lastMarkup=null;archiveSavedStamp=null;newsRows=[];combat=null;combatEpoch++;resetComparison();}
  return k?s:null;
 }
 function restore(s){
  if(loading||loaded)return;
  loading=true;const token=epoch;
  Promise.allSettled([tornFactionDataCache.getHistory(s,tornWarSettlement),tornFactionDataCache.getIntelHistory(s,M),tornFactionDataCache.getNews(s,"main")]).then(results=>{
   if(!access()||token!==epoch)return;
   const [history,intel,news]=results;
   archive=[...(history.status==="fulfilled"?history.value?.rows??[]:[]),...(intel.status==="fulfilled"?intel.value??[]:[])];
   newsRows=news.status==="fulfilled"?news.value?.rows??[]:[];
   archiveError=results.some(x=>x.status==="rejected");
  }).catch(()=>{if(token===epoch)archiveError=true;}).finally(()=>{if(token===epoch){loading=false;loaded=true;tick();}});
 }
 function combatFor(s,w){
  const k=JSON.stringify([scope,w.id,w.start,w.end,w.opponent]);
  if(combat?.key===k){if(combat.live){combat.live.war=w;if(combat.live.active&&!M.liveEligible(w))stopActive();}return combat;}
  const token=++combatEpoch,entry={key:k,loading:true,error:false,war:null,pages:null};
  combat=entry;
  if(w.end===null){
   const l=entry.live={jobs:[],done:[],rows:new Map(),planned:null,at:0,next:0,busy:false,restoring:true,storageError:false,savedCount:null,savedAt:0,storage:null,restoredCount:null,unsaved:[],error:"",notice:"",force:false,active:false,war:w};
   entry.loading=false;
   Promise.resolve().then(()=>tornFactionDataCache.getLiveWar(s,w)).then(saved=>{
    if(!access()||token!==combatEpoch||combat!==entry)return;
    if(!saved){l.restoredCount=0;return;}
    l.done=saved.done;l.rows=new Map(saved.rows.map(x=>[String(x.id),x]));l.at=saved.at;l.savedCount=saved.rows.length;l.restoredCount=saved.rows.length;l.savedAt=saved.at;l.storage=saved.storage;
   }).catch(()=>{if(token===combatEpoch)l.storageError=true;}).finally(()=>{if(token===combatEpoch&&combat===entry){l.restoring=false;if(location.hash==="#war")tick();}});
   return entry;
  }
  const still=()=>!!access()&&token===combatEpoch&&combat===entry&&location.hash==="#war";
  Promise.resolve().then(async()=>{
   const S=tornWarSettlement,C=tornFactionDataCache;
   const report=await C.getWar(s,{kind:"report",warId:w.id});
   if(!still())return;
   if(report){
    const r=S.report(report,s.faction,w.id);
    if(r.start!==w.start||r.end!==w.end||r.opponent!==w.opponent)throw Error("Saved war bounds mismatch");
    entry.war=r;
   }else entry.war={warId:w.id,faction:s.faction,opponent:w.opponent,start:w.start,end:w.end,members:[],provisional:true};
   try{entry.liveArchive=await C.getLiveWar(s,w);}catch{entry.liveArchiveError=true;}
   if(!still())return;
   const roots=S.windows(entry.war).filter(j=>j.kind==="attacks");
   entry.pages=await C.restorePages([...roots,...roots.map(j=>({...j,kind:"chains"}))],j=>C.getWar(s,j),S.page,still);
  }).catch(()=>{if(still())entry.error=true;}).finally(()=>{
   if(token===combatEpoch&&combat===entry){entry.loading=false;if(location.hash==="#war")tick();else combat=null;}
  });
  return entry;
 }
 function liveRead(){
  const s=access(),c=combat,l=c?.live;
  if(!s||!l||l.restoring||l.busy||requesting||l.error||!M.liveEligible(l.war)||Date.now()<l.next||location.hash!=="#war"||document.visibilityState!=="visible")return false;
  const w=l.war,now=Math.floor(Date.now()/1000),active=l.active===true;
  if(l.planned===null){
   l.jobs=tornFactionDataCache.liveMissing(w,l.done,now).reverse().flatMap(j=>M.liveWindows(j.from,j.to));
   // Re-read the recent tail to catch delayed results, even if covered in the archive.
   if(l.done.length)l.jobs.unshift(...M.liveWindows(Math.max(w.start,now-179),now).map(j=>({...j,tail:true})));
   l.planned=now;
  }
  else if((l.force||now-l.planned>=180)&&!l.jobs.some(j=>j.tail)){
   l.jobs.unshift(...M.liveWindows(Math.max(w.start,l.planned-179),now).map(j=>({...j,tail:true})));
   l.planned=now;l.force=false;
  }
  const j=l.jobs[0];if(!j)return false;
  const token=combatEpoch;
  const still=()=>!!access()&&token===combatEpoch&&combat===c&&location.hash==="#war";
  l.busy=true;l.next=Date.now()+(active?4000:10000);
  Promise.resolve().then(()=>tornGuideApi.warSettlementRead({...j,kind:"intelAttacks",warId:w.id,target:s.faction,faction:s.faction,fast:active})).then(async payload=>{
   if(!still())return;
   const p=tornWarSettlement.page(j,payload);
   l.jobs.shift();
   if(p.split.length)l.jobs.unshift(...p.split.reverse());
   else {
    const at=Date.now();
    // Save before advancing the queue; if storage fails, retain in-memory data and disclose it.
    let saved=null;
    l.unsaved.push({j,p,at});
    try{
     while(l.unsaved.length){const pending=l.unsaved[0];saved=await tornFactionDataCache.putLiveWar(s,w,pending.j,pending.p,pending.at);l.unsaved.shift();l.savedCount=saved.rows.length;l.savedAt=saved.at;l.storage=saved.storage;}
     l.storageError=false;
    }catch{l.storageError=true;}
    if(!still())return;
    if(saved){
     // Never discard data retained in this session after an earlier failed write.
     for(const row of saved.rows)if((l.rows.get(String(row.id))?.observedAt??0)<=row.observedAt)l.rows.set(String(row.id),row);
     l.done=[...saved.done,...l.unsaved.map(x=>x.j)];
    }
    for(const row of p.rows)if(row.is_ranked_war===true&&!l.rows.has(String(row.id)))l.rows.set(String(row.id),row);
    if(l.unsaved.length){for(const row of p.rows)if(row.is_ranked_war===true)l.rows.set(String(row.id),{...row,observedAt:at});if(!saved)l.done.push(j);}
    l.at=at;
   }
   l.notice="";l.next=Date.now()+(l.active?4000:60000);
  }).catch(e=>{
   if(!still())return;
   if(e?.warWait)l.notice="Waiting for shared API budget.";
   else {l.active=false;l.error="Live attack read unavailable; check faction access and refresh statistics.";}
  }).finally(()=>{if(token===combatEpoch&&combat===c){l.busy=false;if(location.hash==="#war")tick();}});
  return true;
 }
 function liveSummary(s,w,now,their){
  const l=combatFor(s,w).live;
  return l?M.liveAttackSummary(w,s.faction,[...l.rows.values()],l.done,{own:s.rows,opponent:their?.rows},now):null;
 }
 function liveStorageNotice(l){
  if(l.restoring)return "Checking local archive…";
  if(l.storageError)return "Archive read or write failed; some observations may only exist in this session. Do not reload until saved.";
  const restored=l.restoredCount===null?"Archive restore not verified":l.restoredCount===0?"No prior archive found":num(l.restoredCount)+" records restored";
  return restored+(l.savedCount===null?" · No saved checkpoint yet":" · "+num(l.savedCount)+" records saved · "+age(l.savedAt)+" · "+(l.storage==="backup"?"localStorage fallback":"IndexedDB"));
 }
 function liveNotice(l,v,now){
  if(l.restoring)return "Restoring saved attack log…";
  if(!M.liveEligible(l.war,now))return "Awaiting a fresh active-war snapshot; retained counts may be stale.";
  if(l.error)return l.error;
  if(!l.done.length)return l.notice||(l.active?"Active collection enabled · collecting attack windows.":"Collecting active-war attacks through the shared API budget.");
  const p=v.coverage.total?Math.floor(100*v.coverage.covered/v.coverage.total):0;
  return (l.active?"Active collection · ":"Standard collection · ")+"Observed attack windows: "+p+"% of elapsed war · Last read "+age(l.at)+(l.jobs.length?" · Backfill in progress":"")+(l.notice?" · "+l.notice:"")+(v.unattributed?" · "+v.unattributed+" unattributed record(s)":"")+". Counts are provisional; delayed or hidden attack records may be missing.";
 }
 function liveReconciliation(v,w,our,enemy){
  const line=(label,a,b)=>'<tr><th scope="row">'+esc(label)+'</th><td>'+esc(a)+'</td><td>'+esc(b)+'</td></tr>';
  const a=v.totals.own,b=v.totals.opponent,q=v.totals.unknown;
  const pair=(label,fn)=>line(label,fn(a,w.ourScore),fn(b,w.theirScore));
  const hits=x=>v.known?num(x):"—";
  const r=(x,missing)=>v.known?respect(x)+(missing?" + unknown":""):"—";
  const scoreGap=(t,score)=>v.known&&v.cutoff!==null&&Number.isFinite(score)&&!t.scoreMissing?respect(score-t.scoreRespect):"—";
  return '<div class="faction-table-scroll"><table class="faction-table war-live-member-table" aria-label="Attack log reconciliation"><thead><tr><th>Attack log reconciliation</th><th>'+esc(our)+'</th><th>'+esc(enemy)+'</th></tr></thead><tbody>'+
   pair("Total logged hits",t=>hits(t.hits))+pair("Attributed hits",t=>hits(t.attributedHits))+pair("Unattributed hits",t=>hits(t.hits-t.attributedHits))+pair("Of which inferred from incoming ranked hits",t=>hits(t.inferredHits))+
   pair("Total logged respect",t=>r(t.respect,t.respectMissing))+pair("Attributed respect",t=>r(t.attributedRespect,t.attributedRespectMissing))+pair("Unattributed respect",t=>r(t.respect-t.attributedRespect,t.respectMissing-t.attributedRespectMissing))+pair("Of which inferred from incoming ranked hits",t=>r(t.inferredRespect,t.inferredRespectMissing))+
   pair("Torn reported war score",(t,score)=>num(score))+pair("Logged respect at score time",t=>v.cutoff!==null?r(t.scoreRespect,t.scoreMissing):"—")+pair("Score minus logged respect",scoreGap)+
   '</tbody></table></div><p class="war-intel-note">Official live total hits: unavailable from the ranked-war API. Logged hit counts include anonymous incoming ranked hits on our faction, assigned to the opposing faction but not to any member. Inferred amounts are shown separately; outside hits remain excluded. Observed totals are not a completeness guarantee. Score comparison uses records ended by '+esc(v.cutoff===null?"the unavailable score observation":date(v.cutoff))+'; rounding, score timing, unassigned attacks or differing score rules can cause a gap.'+(v.known&&q.attempts?' Faction unknown: '+esc(num(q.hits))+' hits · '+esc(r(q.respect,q.respectMissing))+' respect · '+esc(num(q.attempts))+' attempts (excluded from both factions).':"")+'</p>';
 }
 function liveMemberTable(v,side,label){
  const rows=v.members.filter(r=>r.side===side),keys=["hits","leave","mug","hospitalize","assist","loss","stalemate","escape","timeout","other","attempts","respect"],headers=["Hits","Leave","Mug","Hosp","Assist","Loss","Stale","Escape","Timeout","Other","Attempts","Respect"];
  if(!rows.length)return '<p>No member observations available yet.</p>';
  return '<div class="war-live-member-full"><table class="faction-table war-live-member-table" aria-label="'+esc(label)+' member contributions"><thead><tr><th scope="col">Member</th>'+headers.map(h=>'<th scope="col">'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr><th scope="row"><a href="https://www.torn.com/profiles.php?XID='+r.id+'" target="_blank" rel="noopener noreferrer">'+esc(r.name)+'</a></th>'+keys.map((k,i)=>'<td data-label="'+esc(headers[i])+'">'+esc(r.attempts||v.known&&v.coverage.covered===v.coverage.total?k==="respect"?respect(r.respect)+(r.respectMissing?" + unknown":""):num(r[k]):"—")+'</td>').join("")+'</tr>').join("")+'</tbody><tfoot><tr><th scope="row">Attributed total</th>'+keys.map((k,i)=>'<td data-label="'+esc(headers[i])+'"><strong>'+esc(v.known?k==="respect"?respect(v.totals[side].attributedRespect)+(v.totals[side].attributedRespectMissing?" + unknown":""):num(rows.reduce((n,r)=>n+r[k],0)):"—")+'</strong></td>').join("")+'</tr></tfoot></table></div>';
 }
 function efficiencyMarkup(v,our,enemy){
  const line=(label,a,b)=>'<tr><th scope="row">'+esc(label)+'</th><td>'+esc(a)+'</td><td>'+esc(b)+'</td></tr>';
  const a=M.contributionReview(v,"own"),b=M.contributionReview(v,"opponent");
  const pair=(l,fn)=>line(l,fn(a),fn(b)),pct=x=>Number.isFinite(x)?respect(x)+"%":"—";
  const value=(r,k)=>r?.overall?.[k]??null;
  return '<details class="war-efficiency"><summary>Observed contribution efficiency</summary><div class="faction-table-scroll"><table class="faction-table"><thead><tr><th scope="col">Metric</th><th scope="col">'+esc(our)+'</th><th scope="col">'+esc(enemy)+'</th></tr></thead><tbody>'+
   pair("Attributed participating members",r=>r?num(r.participants):"—")+pair("Unattributed attempts",r=>r?num(r.unattributedAttempts):"—")+pair("Successful hits / attempts",r=>pct(value(r,"hitRate")))+pair("Estimated energy",r=>respect(value(r,"energy")))+pair("Respect / attempt",r=>respect(value(r,"respectPerAttempt")))+pair("Respect / 100 estimated energy",r=>respect(value(r,"respectPer100Energy")))+'</tbody></table></div><p class="war-intel-note">Ratios describe retained ranked-war attempts, including unsuccessful outcomes and assists. Energy assumes 25 per attempt; it is not an observed energy debit. Unknown respect suppresses respect ratios. Anonymous inferred opponent attempts remain in faction totals, not assigned to members. Incomplete collection can bias every comparison; no payout weights are changed.</p></details>';
 }
 function memberTiles(v,our,enemy){
  return panelStart("own",our+" · Our faction contributions","war-member-tile war-member-own")+liveMemberTable(v,"own",our)+panelEnd+
   panelStart("opponent",enemy+" · Enemy faction contributions","war-member-tile war-member-opponent")+liveMemberTable(v,"opponent",enemy)+panelEnd;
 }
 function livePanel(s,w,now,their,our,enemy){
  const c=combatFor(s,w),l=c.live,v=liveSummary(s,w,now,their);
  if(!l||!v)return "";
  return panelStart("collection","Live war hits · Attack log reconciliation")+'<p class="war-intel-note" role="status">'+esc(liveNotice(l,v,now))+'</p><p class="war-intel-note" data-war-live-storage role="status">'+esc(liveStorageNotice(l))+'</p><div class="war-live-controls"><button type="button" class="button secondary war-live-toggle" data-war-intel-active aria-pressed="'+(l.active?"true":"false")+'" '+(!l.active&&!M.liveEligible(w,now)?"disabled":"")+'>Active collection: '+(l.active?"ON":"OFF")+'</button><button type="button" class="button secondary" data-war-intel-live '+(l.busy?'disabled':'')+'>Refresh live hits</button></div>'+liveReconciliation(v,w,our,enemy)+efficiencyMarkup(v,our,enemy)+'<p class="war-intel-note">Hits = leave + mug + hospitalize. Attempts include assists, losses, stalemates, escapes, timeouts and other outcomes. — means no observation in incomplete coverage. Sorted by hits, then attempts.</p>'+panelEnd+memberTiles(v,our,enemy);
 }
 function archivedLivePanel(s,w,now,our,enemy){
  const c=combatFor(s,w),saved=c.liveArchive;if(!saved)return c.liveArchiveError?'<p class="war-intel-note">Retained live attack archive unavailable.</p>':"";
  const v=M.liveAttackSummary(w,s.faction,saved.rows,saved.done,{},Math.min(now,w.end*1000));
  return panelStart("collection","Retained war attack log")+'<p class="war-intel-note">Saved during active war · '+esc(age(saved.at))+' · Provisional evidence, separate from the official completed-war report.</p>'+liveReconciliation(v,w,our,enemy)+efficiencyMarkup(v,our,enemy)+panelEnd+memberTiles(v,our,enemy);
 }
 function milestoneMarkup(bounds,attacks,chains,done){
  const v=tornWarSettlement.milestoneEvidence(bounds,attacks,chains,done);
  if(!v)return "";
  const line=(heads,rows)=>'<div class="faction-table-scroll"><table class="faction-table"><thead><tr>'+heads.map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
  const chainTable=v.chainRows.length?line(["Chain ID","Start (TCT)","End (TCT)","Full length","War overlap"],v.chainRows.slice(0,50).map(x=>[x.id,date(x.start),date(x.end),num(x.length),x.start<bounds.start||x.end>bounds.end?"Crosses boundary":"Within war"])):"<p>No retained completed chain windows match this war.</p>";
  const evidence=v.rows.length?line(["Attack ID","Attack ended (TCT)","Member / ID","Counter","Chain ID","Scope","Evidence"],v.rows.slice(0,100).map(x=>[x.id,date(x.at),(x.name??"Unknown")+" ["+x.attacker+"]",num(x.chain),x.chainId??"—",x.kind,x.match])):"<p>No qualifying milestone-counter observations retained. This is not evidence that no milestones occurred.</p>";
  return '<details class="war-efficiency"><summary>Completed chain windows and milestone evidence</summary><p class="war-intel-note">'+esc(v.rows.length+" observed candidates · "+v.matched+" uniquely matched windows · "+v.unmatched+" unresolved · "+v.attackConflicts+" attack ID conflicts · "+v.chainConflicts+" chain ID conflicts · "+v.invalidChains+" invalid/out-of-window chain rows. Attack window coverage "+(v.attacksComplete?"collected":"incomplete")+"; chain end window coverage "+(v.chainsComplete?"collected":"incomplete")+".")+'</p>'+chainTable+(v.chainRows.length>50?'<p>Showing 50 newest chain windows.</p>':"")+evidence+(v.rows.length>100?'<p>Showing 100 newest candidates.</p>':"")+'<p class="war-intel-note">These are observed successful own-faction attacks at milestone counters, not verified bonus awards. A unique overlapping completed chain window is a candidate association; missing/overlapping windows or competing attacks remain unresolved. Full chain length is not a war-only total. Official chain bonus reports are not collected; verified bonus credit and bonus respect remain unknown. No payout changes.</p></details>';
 }
 function historicalMemberMarkup(bounds,attacks,done,official){
  const v=official?tornWarSettlement.historicalContributions(bounds,attacks,done):null;
  if(!v)return "";
  const cell=x=>'<td>'+esc(respect(x))+'</td>';
  return '<details class="war-efficiency"><summary>Completed war member report reconciliation</summary><p class="war-intel-note">'+esc("Official hit participants "+v.reportedParticipants+" · Observed attempt participants "+num(v.observedParticipants)+" · "+(v.complete?"Requested attack windows collected":"Incomplete attack windows")+" · "+v.issues+" attack review items.")+'</p><div class="faction-table-scroll"><table class="faction-table"><thead><tr><th scope="col">Member</th>'+["Report hits","Report score","Observed hits","Observed attempts","Observed assists","Observed respect","Hit difference"].map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+v.rows.map(x=>'<tr><th scope="row"><a href="https://www.torn.com/profiles.php?XID='+x.id+'" target="_blank" rel="noopener noreferrer">'+esc(x.name)+'</a></th>'+[x.officialHits,x.score,x.observedHits,x.attempts,x.assists,x.observedRespect,x.difference].map(cell).join("")+'</tr>').join("")+'</tbody></table></div><p class="war-intel-note">Report roster and official hits are separate from retained detailed observations. No current roster is applied to historical members. Difference shown only with collected windows and no attack review issues; coverage does not guarantee all events. Official weights remain unchanged.</p></details>';
 }
 function combatMarkup(s,w,now){
  const c=combatFor(s,w),S=tornWarSettlement;
  const bounds=c.war??{warId:w.id,faction:s.faction,opponent:w.opponent,start:w.start,end:w.end??Math.floor(now/1000),members:[],provisional:true};
  const local=[...newsRows,...(tornFactionLog.archive("main")?.rows??[])];
  const l=c.live;
  const attacks=l?[...l.rows.values()]:c.pages?.attacks??[],chains=c.pages?.chains??[],done=l?l.done:c.pages?.done??[],official=!!c.war&&!c.war.provisional;
  const v=S.combatSummary(bounds,attacks,chains,done,local,official);
  const f=(label,x)=>'<div><small>'+esc(label)+'</small><strong>'+esc(typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:2}):"—")+'</strong></div>';
  const partial=v.attacksComplete?"":" (observed)";
  const notice=c.loading?"Reading saved war statistics…":c.error?"Saved statistics unavailable.":w.end===null?"Live attack observations are provisional; chain news shown when available.":!c.war||c.war.provisional?"Official report not saved; showing available archived observations.":!v.attacksComplete||!v.chainComplete?"Some saved attack or chain windows are missing; observed totals may be incomplete.":"";
  return '<div class="war-values war-combat-overview" aria-label="Own faction war statistics">'+(l?"":f(v.official?"War hits (report)":"War hits (observed)",v.hits))+f("Participants"+(v.official&&v.attacksComplete?"":partial||" (observed)"),v.participants)+f(v.chainComplete?"Chains ended":"Chains (observed)",v.chains)+f(v.chainComplete?"Max chain":"Max chain (observed)",v.maxChain)+f("Respect gained"+partial,v.respect)+f("Assists"+partial,v.assists)+f("Energy used (est.)"+partial,v.energy)+'</div>'+milestoneMarkup(bounds,attacks,chains,done)+historicalMemberMarkup(bounds,attacks,done,official)+(notice?'<p class="war-intel-note" role="status">'+esc(notice)+'</p>':"")+(l?"":'<button type="button" class="button secondary" data-war-intel-combat '+(c.loading?'disabled':'')+'>Reload saved statistics</button>');
 }
 function view(){
  const s=access(),st=tornGuideApi.state;
  const controls=tornFactionRoster.accessControls();
  if(!s)return '<section class="panel"><div class="panel-heading"><h2>Ranked war intelligence</h2></div><div class="panel-content"><p>Verify your own faction access to load the matchup. No war data is shown until access is current.</p>'+controls+'</div></section>';
  restore(s);
  const now=Date.now(),discovery=M.discover(st.errors?.factionRankedWars?null:st.data.factionRankedWars,st.fetchedAt.factionRankedWars,st.errors?.factionWars?null:st.data.factionWars,st.fetchedAt.factionWars,s.faction,now,tornWarSettlement),current=discovery.rows;
  const sig=String(st.fetchedAt.factionRankedWars??"");
  if(loaded&&sig!==archiveSavedStamp&&current.some(x=>x.end!==null)){
   archiveSavedStamp=sig;const token=epoch;
   const completed=current.filter(x=>x.end!==null);
   void tornFactionDataCache.putIntelHistory(s,completed,M,now).then(r=>{
    if(!access()||token!==epoch)return;
    archive=M.merge([],archive.concat(r.rows),Date.now(),s.faction);tick();
   }).catch(()=>{if(token===epoch){archiveError=true;tick();}});
  }
  const rows=M.merge(current,archive,now,s.faction),w=M.select(rows,selected),h=M.history(rows,w);
  const err=[discovery.issues.length?discovery.issues.length+" ranked record issue(s): "+[...new Set(discovery.issues)].slice(0,4).join("; ")+".":"",st.errors?.factionRankedWars?"Ranked history refresh unavailable.":"",st.errors?.factionWars?"Current-war refresh unavailable.":""].filter(Boolean).join(" ");
  const names=tornFactionLog.factionNames(s,st.data);
  const observed=tornWarSettlement.logHistory([...newsRows,...(tornFactionLog.archive("main")?.rows??[])],names,now/1000).filter(x=>x.end===null&&x.sides?.filter(n=>names.has(n.trim().toLowerCase())).length===1);
  const hint=!rows.some(x=>x.end===null)&&observed.length?" Faction news indicates "+observed[0].opponentName+" · "+date(observed[0].start)+". Awaiting official matchup ID; no comparison reads authorized.":"";
  const status=[err+hint,archiveError?"Local war archive unavailable.":loading?"Reading local history…":"",w?.at?(w.source==="Local archive"?"Archived score observation ":"Ranked data observed ")+age(w.at):"Ranked score snapshot unavailable.",w?.end===null&&w.at&&Date.now()-w.at>900000?"Stale · refresh before relying on scores.":""].filter(Boolean).join(" ");
  if(!w){resetComparison();combat=null;combatEpoch++;return '<section class="panel"><div class="panel-heading"><h2>Ranked war intelligence</h2></div><div class="panel-content"><p>No verified matchup or completed war is available yet. This does not establish that no war is scheduled.</p><p role="status">'+esc(status)+'</p>'+controls+'</div></section>';}
  const ordered=[...rows].sort((a,b)=>(b.end===null)-(a.end===null)||(b.end??b.start)-(a.end??a.start));
  const our=w.ourName??("Faction #"+s.faction),enemy=w.opponentName??("Faction #"+w.opponent),lead=M.lead(w),r=w.end===null?M.roster(s.rows):null;
  const c=comparisonFor(s,w),a=value(c,"intelBasic",s.faction),b=value(c,"intelBasic",w.opponent),members=value(c,"intelMembers",w.opponent),enemyHistory=value(c,"intelHistory",w.opponent);
  const their=w.end===null?members?.data:null,ownBasic=w.end===null?a?.data:null,enemyBasic=w.end===null?b?.data:null;
  const live=w.end===null&&w.start*1000<=now?liveSummary(s,w,now,their):null;
  const eHistory=enemyHistory?M.history(enemyHistory.data,w):[];
  const memberCount=(basic,roster)=>basic?num(basic.members)+" / "+num(basic.capacity):num(roster?.members);
  const activity=r=>r?[r.online,r.idle,r.offline].join(" / ")+(r.unknown?" · "+r.unknown+" unknown":""):"Unknown";
  const availability=r=>r?[r.okay,r.hospital,r.jail,r.traveling,r.abroad].join(" / ")+(r.unknown?" · "+r.unknown+" unknown":""):"Unknown";
  const evidence=[a,b,members,enemyHistory].filter(Boolean);
  const comparisonStatus=c.jobs.length?(c.values.size+" / "+c.jobs.length+" comparison reads available"+(c.errors.size?" · "+[...c.errors.entries()].map(([k,v])=>k.split(":")[0]+": "+v).join("; "):"")+(c.notice?" · "+c.notice:requesting?" · Fetching…":"")):"Comparison unavailable for archived-only war.";
  const row=(label,a,b)=>'<tr><td>'+esc(a)+'</td><th scope="row">'+esc(label)+'</th><td>'+esc(b)+'</td></tr>';
  const link=(id,n)=>'<a href="https://www.torn.com/factions.php?step=profile&amp;ID='+id+'" target="_blank" rel="noopener noreferrer">'+esc(n)+'</a>';
  const historyTable=h=>h.length?'<div class="faction-table-scroll"><table class="faction-table"><thead><tr><th>Result</th><th>Opponent</th><th>Faction score</th><th>Rival score</th><th>Ended (TCT)</th></tr></thead><tbody>'+h.map(x=>'<tr><td class="'+(x.result==="Victory"?"war-intel-own":x.result==="Defeat"?"war-intel-enemy":"")+'">'+esc(x.result)+'</td><td><a href="https://www.torn.com/war.php?step=rankreport&amp;rankID='+x.id+'" target="_blank" rel="noopener noreferrer">'+esc(x.opponentName)+'</a></td><td>'+esc(num(x.ourScore))+'</td><td>'+esc(num(x.theirScore))+'</td><td>'+esc(date(x.end))+'</td></tr>').join("")+'</tbody></table></div>':'<p>No qualifying completed wars available.</p>';
  const record=h=>h.filter(x=>x.result==="Victory").length+" wins · "+h.filter(x=>x.result==="Defeat").length+" losses · "+h.filter(x=>!["Victory","Defeat"].includes(x.result)).length+" unknown · "+h.length+"/5 available";
  return panelStart("matchup","Ranked war matchup","war-intel-panel")+
   '<div class="war-intel-toolbar"><label>War <select data-war-intel-select aria-label="Select ranked war"><option value="" '+(!selected?'selected':'')+'>Auto · current or latest</option>'+ordered.map(x=>'<option value="'+x.id+'" '+(selected&&x.id===w.id?'selected':'')+'>'+esc(M.phase(x)+" · "+x.opponentName+" · "+date(x.start))+'</option>').join("")+'</select></label><button type="button" class="button secondary" data-war-intel-refresh '+(st.loading?'disabled':'')+'>Refresh matchup</button></div>'+
   '<div class="war-intel-score"><div class="war-intel-own"><strong>'+link(s.faction,our)+'</strong><b>'+esc(num(w.ourScore))+'</b></div><div><small>'+esc(M.phase(w))+'</small><strong>Lead target '+esc(num(lead.target))+'</strong><small>Our lead '+esc(lead.difference===null?"Unknown":(lead.difference>0?"+":"")+num(lead.difference))+'</small></div><div class="war-intel-enemy"><strong>'+link(w.opponent,enemy)+'</strong><b>'+esc(num(w.theirScore))+'</b></div></div>'+
   '<p class="war-intel-dates">Start '+esc(date(w.start))+(w.end!==null?' · End '+esc(date(w.end)):'')+'</p>'+
   '<table class="war-intel-compare"><thead><tr><th>Our faction</th><th>Comparison</th><th>Opponent</th></tr></thead><tbody>'+
   (live?row("War hits (observed)",num(live.own),num(live.opponent)):"")+row("Members / capacity",memberCount(ownBasic,r),memberCount(enemyBasic,their))+row("Rank",ownBasic?.rank??"Unknown",enemyBasic?.rank??"Unknown")+row("Faction respect",num(ownBasic?.respect),num(enemyBasic?.respect))+row("Best chain",num(ownBasic?.bestChain),num(enemyBasic?.bestChain))+row("Average level",num(r?.averageLevel),num(their?.averageLevel))+row("Online / idle / offline",activity(r),activity(their))+row("Okay / hospital / jail / traveling / abroad",availability(w.end===null?M.availability(s.rows):null),availability(their?.availability))+
   row("Reported chain",num(w.ourChain),num(w.theirChain))+row("Estimated total stats","Not connected","Not connected")+'</tbody></table>'+
   '<p class="war-intel-note">'+esc(w.end!==null?"Historical view: current roster not applied.":r?"Own roster observed "+age(s.at)+".":"Roster unavailable.")+'</p><p role="status" class="war-intel-note">'+esc(status)+'</p><p class="war-intel-note" role="status">'+esc(comparisonStatus+(evidence.length?" · Oldest comparison observation "+age(Math.min(...evidence.map(x=>x.at))):""))+'</p><button type="button" class="button secondary" data-war-intel-comparison '+(!c.jobs.length||requesting?'disabled':'')+'>Refresh comparison</button>'+controls+panelEnd+
   (live?livePanel(s,w,now,their,our,enemy):w.end!==null?archivedLivePanel(s,w,now,our,enemy):"")+
   panelStart("history",w.end!==null?"Five completed wars before this war":"Last five completed wars")+'<h3>'+esc(our)+'</h3><p>'+esc(record(h))+'</p>'+historyTable(h)+'<h3>'+esc(enemy)+'</h3><p>'+esc(enemyHistory?record(eHistory):"Opponent history awaiting available data.")+'</p>'+historyTable(eHistory)+(enemyHistory&&w.end!==null&&eHistory.length<5?'<p>Older history may require additional pages.</p>':'')+panelEnd+
   panelStart("chains","Chains & member contributions")+combatMarkup(s,w,now)+'<p>Official bonus credit requires verified chain reports. Energy estimated at 25 per outgoing war attempt.</p><a href="https://www.torn.com/page.php?sid=factionWarfare" target="_blank" rel="noopener noreferrer">Open Torn Faction Warfare</a> · <a href="#faction-management">Faction Management / War Payout</a>'+panelEnd;
 }
 function render(){lastMarkup=view();return '<header class="panel topic-header"><h1 id="topic-title" tabindex="-1">War</h1></header><div data-war-intel>'+lastMarkup+'</div>';}
 function stopActive(){const l=combat?.live;if(l?.active){l.active=false;l.next=Date.now()+60000;}}
 window.addEventListener("hashchange",()=>{if(location.hash!=="#war")stopActive();});
 document.addEventListener?.("visibilitychange",()=>{if(document.visibilityState!=="visible")stopActive();else if(location.hash==="#war")tick();});
 function tick(){
  if(location.hash!=="#war"||document.visibilityState!=="visible"){stopActive();return;}const el=document.querySelector("[data-war-intel]");if(!el)return;
  const markup=view();if(markup!==lastMarkup){
   const focused=document.activeElement?.closest?.("[data-war-panel-toggle]")?.dataset.warPanelToggle;
   lastMarkup=markup;el.innerHTML=markup;
   if(panelIds.includes(focused))el.querySelector('[data-war-panel-toggle="'+focused+'"]')?.focus({preventScroll:true});
  }if(!liveRead())comparisonRead();
 }
 function wire(root){
  tornFactionRoster.wire(root);
  if(root.dataset.warIntelBound)return;root.dataset.warIntelBound="1";
  root.addEventListener("change",e=>{if(location.hash==="#war"&&e.target.matches("[data-war-intel-select]")){selected=e.target.value||null;tick();root.querySelector("[data-war-intel-select]")?.focus({preventScroll:true});}});
  root.addEventListener("click",async e=>{if(location.hash!=="#war")return;const panel=e.target.closest("[data-war-panel-toggle]");if(panel){const id=panel.dataset.warPanelToggle;togglePanel(id);tick();root.querySelector('[data-war-panel-toggle="'+id+'"]')?.focus({preventScroll:true});return;}if(e.target.closest("[data-war-intel-active]")){const l=combat?.live;if(l){if(l.active)stopActive();else if(M.liveEligible(l.war)&&document.visibilityState==="visible"){l.active=true;l.error="";l.notice="";l.next=0;}tick();root.querySelector("[data-war-intel-active]")?.focus({preventScroll:true});}return;}if(e.target.closest("[data-war-intel-live]")){const l=combat?.live;if(l&&!l.busy){l.error="";l.force=true;l.next=0;tick();}return;}if(e.target.closest("[data-war-intel-combat]")){combat=null;combatEpoch++;tick();return;}if(e.target.closest("[data-war-intel-comparison]")){if(!requesting){resetComparison();tick();}return;}if(!e.target.closest("[data-war-intel-refresh]"))return;resetComparison();try{await tornGuideApi.loadPage("war",true);}catch{}finally{tick();}});
 }
 return {render,wire,tick};
})();
