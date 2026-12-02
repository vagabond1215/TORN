"use strict";
const tornWarIntelligenceUi=(()=>{
 const M=tornWarIntelligence,esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const num=x=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:1}):"Unknown";
 const date=x=>Number.isSafeInteger(x)&&x>0&&x<8640000000000?new Date(x*1000).toISOString().slice(0,16).replace("T"," ")+" TCT":"Unknown";
 const age=x=>x?date(Math.floor(x/1000)):"Unknown";
 let scope=null,epoch=0,selected=null,archive=[],loading=false,loaded=false,archiveError=false,lastMarkup=null;
 let comparison=null,desired=null,requesting=false,next=0,comparisonEpoch=0;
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
  if(!desired||requesting||Date.now()<next||location.hash!=="#war"||document.visibilityState!=="visible")return;
  const c=desired,j=c.jobs.find(j=>!c.values.has(key(j))&&!c.errors.has(key(j)));
  if(!j)return;
  requesting=true;next=Date.now()+10000;const token=comparisonEpoch;
  Promise.resolve().then(()=>tornGuideApi.warSettlementRead(j)).then(p=>{
   if(!access()||token!==comparisonEpoch||location.hash!=="#war")return;
   const at=Date.now();c.values.set(key(j),{data:M.parseJob(j,p,at,tornWarSettlement),at});c.waits=0;c.notice="";next=at+60000;
  }).catch(e=>{
   if(!access()||token!==comparisonEpoch||location.hash!=="#war")return;
   if(e?.warWait&&++c.waits<36)c.notice="Waiting for shared API budget.";
   else {c.errors.set(key(j),"Unavailable");c.waits=0;c.notice="";}
  }).finally(()=>{if(token===comparisonEpoch){requesting=false;tick();}});
 }
 function access(){
  const a=tornGuideApi.factionAccess(),s=a.snapshot;
  const k=!a.stale&&s&&s.owner===tornGuideApi.state.identity?.id?JSON.stringify([s.owner,s.faction,s.connection]):null;
  if(k!==scope){scope=k;epoch++;selected=null;archive=[];loading=false;loaded=false;archiveError=false;lastMarkup=null;resetComparison();}
  return k?s:null;
 }
 function restore(s){
  if(loading||loaded)return;
  loading=true;const token=epoch;
  Promise.resolve().then(()=>tornFactionDataCache.getHistory(s,tornWarSettlement)).then(r=>{
   if(!access()||token!==epoch)return;archive=Array.isArray(r?.rows)?r.rows:[];
  }).catch(()=>{if(token===epoch)archiveError=true;}).finally(()=>{if(token===epoch){loading=false;loaded=true;tick();}});
 }
 function view(){
  const s=access(),st=tornGuideApi.state;
  const controls=tornFactionRoster.accessControls();
  if(!s)return '<section class="panel"><div class="panel-heading"><h2>Ranked war intelligence</h2></div><div class="panel-content"><p>Verify your own faction access to load the matchup. No war data is shown until access is current.</p>'+controls+'</div></section>';
  restore(s);
  let current=[],invalid=false;
  try{current=M.read(st.data.factionRankedWars,s.faction,st.fetchedAt.factionRankedWars,Date.now(),tornWarSettlement);}catch{invalid=true;}
  const rows=M.merge(current,archive),w=M.select(rows,selected),h=M.history(rows,w);
  const err=invalid?"Unexpected ranked war response.":st.errors?.factionRankedWars?"Ranked war refresh unavailable.":"";
  const status=[err,archiveError?"Local war archive unavailable.":loading?"Reading local history…":"",w?.at?"Ranked data observed "+age(w.at):"Ranked score snapshot unavailable.",w?.at&&Date.now()-w.at>900000?"Stale · refresh before relying on scores.":""].filter(Boolean).join(" ");
  if(!w){resetComparison();return '<section class="panel"><div class="panel-heading"><h2>Ranked war intelligence</h2></div><div class="panel-content"><p>No verified matchup or completed war is available yet. This does not establish that no war is scheduled.</p><p role="status">'+esc(status)+'</p>'+controls+'</div></section>';}
  const ordered=[...rows].sort((a,b)=>(b.end===null)-(a.end===null)||(b.end??b.start)-(a.end??a.start));
  const our=w.ourName??("Faction #"+s.faction),enemy=w.opponentName??("Faction #"+w.opponent),lead=M.lead(w),r=w.end===null?M.roster(s.rows):null;
  const c=comparisonFor(s,w),a=value(c,"intelBasic",s.faction),b=value(c,"intelBasic",w.opponent),members=value(c,"intelMembers",w.opponent),enemyHistory=value(c,"intelHistory",w.opponent);
  const their=w.end===null?members?.data:null,ownBasic=w.end===null?a?.data:null,enemyBasic=w.end===null?b?.data:null;
  const eHistory=enemyHistory?M.history(enemyHistory.data,w):[];
  const memberCount=(basic,roster)=>basic?num(basic.members)+" / "+num(basic.capacity):num(roster?.members);
  const activity=r=>r?[r.online,r.idle,r.offline].join(" / ")+(r.unknown?" · "+r.unknown+" unknown":""):"Unknown";
  const availability=r=>r?[r.okay,r.hospital,r.jail,r.traveling,r.abroad].join(" / ")+(r.unknown?" · "+r.unknown+" unknown":""):"Unknown";
  const evidence=[a,b,members,enemyHistory].filter(Boolean);
  const comparisonStatus=c.jobs.length?(c.values.size+" / "+c.jobs.length+" comparison reads available"+(c.errors.size?" · "+c.errors.size+" unavailable":"")+(c.notice?" · "+c.notice:requesting?" · Fetching…":"")):"Comparison unavailable for archived-only war.";
  const row=(label,a,b)=>'<tr><td>'+esc(a)+'</td><th scope="row">'+esc(label)+'</th><td>'+esc(b)+'</td></tr>';
  const link=(id,n)=>'<a href="https://www.torn.com/factions.php?step=profile&amp;ID='+id+'" target="_blank" rel="noopener noreferrer">'+esc(n)+'</a>';
  const historyTable=h=>h.length?'<div class="faction-table-scroll"><table class="faction-table"><thead><tr><th>Result</th><th>Opponent</th><th>Faction score</th><th>Rival score</th><th>Ended (TCT)</th></tr></thead><tbody>'+h.map(x=>'<tr><td class="'+(x.result==="Victory"?"war-intel-own":x.result==="Defeat"?"war-intel-enemy":"")+'">'+esc(x.result)+'</td><td><a href="https://www.torn.com/war.php?step=rankreport&amp;rankID='+x.id+'" target="_blank" rel="noopener noreferrer">'+esc(x.opponentName)+'</a></td><td>'+esc(num(x.ourScore))+'</td><td>'+esc(num(x.theirScore))+'</td><td>'+esc(date(x.end))+'</td></tr>').join("")+'</tbody></table></div>':'<p>No qualifying completed wars available.</p>';
  const record=h=>h.filter(x=>x.result==="Victory").length+" wins · "+h.filter(x=>x.result==="Defeat").length+" losses · "+h.filter(x=>!["Victory","Defeat"].includes(x.result)).length+" unknown · "+h.length+"/5 available";
  return '<section class="panel war-intel-panel"><div class="panel-heading"><h2>Ranked war matchup</h2></div><div class="panel-content">'+
   '<div class="war-intel-toolbar"><label>War <select data-war-intel-select aria-label="Select ranked war">'+ordered.map(x=>'<option value="'+x.id+'" '+(x.id===w.id?'selected':'')+'>'+esc(M.phase(x)+" · "+x.opponentName+" · "+date(x.start))+'</option>').join("")+'</select></label><button type="button" class="button secondary" data-war-intel-refresh '+(st.loading?'disabled':'')+'>Refresh matchup</button></div>'+
   '<div class="war-intel-score"><div class="war-intel-own"><strong>'+link(s.faction,our)+'</strong><b>'+esc(num(w.ourScore))+'</b></div><div><small>'+esc(M.phase(w))+'</small><strong>Lead target '+esc(num(lead.target))+'</strong><small>Our lead '+esc(lead.difference===null?"Unknown":(lead.difference>0?"+":"")+num(lead.difference))+'</small></div><div class="war-intel-enemy"><strong>'+link(w.opponent,enemy)+'</strong><b>'+esc(num(w.theirScore))+'</b></div></div>'+
   '<p class="war-intel-dates">Start '+esc(date(w.start))+(w.end!==null?' · End '+esc(date(w.end)):'')+'</p>'+
   '<table class="war-intel-compare"><thead><tr><th>Our faction</th><th>Comparison</th><th>Opponent</th></tr></thead><tbody>'+
   row("Members / capacity",memberCount(ownBasic,r),memberCount(enemyBasic,their))+row("Rank",ownBasic?.rank??"Unknown",enemyBasic?.rank??"Unknown")+row("Faction respect",num(ownBasic?.respect),num(enemyBasic?.respect))+row("Best chain",num(ownBasic?.bestChain),num(enemyBasic?.bestChain))+row("Average level",num(r?.averageLevel),num(their?.averageLevel))+row("Online / idle / offline",activity(r),activity(their))+row("Okay / hospital / jail / traveling / abroad",availability(w.end===null?M.availability(s.rows):null),availability(their?.availability))+
   row("Reported chain",num(w.ourChain),num(w.theirChain))+row("Estimated total stats","Not connected","Not connected")+'</tbody></table>'+
   '<p class="war-intel-note">'+esc(w.end!==null?"Historical view: current roster not applied.":r?"Own roster observed "+age(s.at)+".":"Roster unavailable.")+'</p><p role="status" class="war-intel-note">'+esc(status)+'</p><p class="war-intel-note" role="status">'+esc(comparisonStatus+(evidence.length?" · Oldest comparison observation "+age(Math.min(...evidence.map(x=>x.at))):""))+'</p><button type="button" class="button secondary" data-war-intel-comparison '+(!c.jobs.length||requesting?'disabled':'')+'>Refresh comparison</button>'+controls+'</div></section>'+
   '<section class="panel"><div class="panel-heading"><h2>'+(w.end!==null?"Five completed wars before this war":"Last five completed wars")+'</h2></div><div class="panel-content"><h3>'+esc(our)+'</h3><p>'+esc(record(h))+'</p>'+historyTable(h)+'<h3>'+esc(enemy)+'</h3><p>'+esc(enemyHistory?record(eHistory):"Opponent history awaiting available data.")+'</p>'+historyTable(eHistory)+(enemyHistory&&w.end!==null&&eHistory.length<5?'<p>Older history may require additional pages.</p>':'')+'</div></section>'+
   '<section class="panel"><div class="panel-heading"><h2>Chains &amp; member contributions</h2></div><div class="panel-content"><p>Completed chain reports, milestone attribution and per-member war contributions will be connected in the next implementation stages. Reported chain values above are snapshots, not live timers.</p><a href="https://www.torn.com/page.php?sid=factionWarfare" target="_blank" rel="noopener noreferrer">Open Torn Faction Warfare</a> · <a href="#faction-management">Faction Management / War Payout</a></div></section>';
 }
 function render(){lastMarkup=view();return '<header class="panel topic-header"><h1 id="topic-title" tabindex="-1">War</h1></header><div data-war-intel>'+lastMarkup+'</div>';}
 function tick(){
  if(location.hash!=="#war")return;const el=document.querySelector("[data-war-intel]");if(!el)return;
  const markup=view();if(markup!==lastMarkup){lastMarkup=markup;el.innerHTML=markup;}comparisonRead();
 }
 function wire(root){
  tornFactionRoster.wire(root);
  if(root.dataset.warIntelBound)return;root.dataset.warIntelBound="1";
  root.addEventListener("change",e=>{if(location.hash==="#war"&&e.target.matches("[data-war-intel-select]")){selected=e.target.value;tick();root.querySelector("[data-war-intel-select]")?.focus({preventScroll:true});}});
  root.addEventListener("click",async e=>{if(location.hash!=="#war")return;if(e.target.closest("[data-war-intel-comparison]")){if(!requesting){resetComparison();tick();}return;}if(!e.target.closest("[data-war-intel-refresh]"))return;try{await tornGuideApi.loadPage("war",true);}catch{}finally{tick();}});
 }
 return {render,wire,tick};
})();
