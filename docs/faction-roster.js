"use strict";
// Read-only roster. Member data stays in memory; only remembered access metadata persists.
const tornFactionRoster=(()=>{
  const day=86400000;
  function keyContext(result,owner){
    const info=result?.info,access=info?.access,user=info?.user;
    if(!Number.isSafeInteger(owner)||owner<=0||user?.id!==owner)throw Error("Torn key owner could not be verified");
    if(access?.faction!==true||!Number.isSafeInteger(user.faction_id)||user.faction_id<=0)throw Error("Faction API access is not granted to this key");
    return {owner,faction:user.faction_id};
  }
  function verifyNews(result){
    const v=result?.news;
    return !result?.error&&(Array.isArray(v)||v!==null&&typeof v==="object"&&Object.keys(v).every(k=>v[k]&&typeof v[k]==="object"));
  }
  function normalizeMembers(result,owner,at){
    if(!Array.isArray(result?.members)||!result.members.length||result.members.length>1000||result._metadata?.links?.next)throw Error("Unexpected or incomplete faction roster response");
    const ids=new Set();
    const rows=result.members.map(x=>{
      if(!Number.isSafeInteger(x?.id)||x.id<=0||ids.has(x.id)||typeof x.name!=="string"||!x.name.trim())throw Error("Invalid or duplicate faction member");
      ids.add(x.id);
      const time=x.last_action?.timestamp;
      const last=typeof time==="number"&&Number.isSafeInteger(time)&&time>0&&time*1000<=at?time*1000:null;
      const int=v=>Number.isSafeInteger(v)&&v>=0?v:null;
      return {id:x.id,name:x.name,position:typeof x.position==="string"?x.position:null,level:int(x.level),tenure:int(x.days_in_faction),last,
        activity:typeof x.last_action?.status==="string"?x.last_action.status:null,status:typeof x.status?.state==="string"?x.status.state:null,oc:typeof x.is_in_oc==="boolean"?x.is_in_oc:null};
    });
    if(!ids.has(owner))throw Error("Verified key owner is absent from the faction roster");
    return rows;
  }
  function visible(snapshot,context,now){
    if(!snapshot||!context||snapshot.owner!==context.owner||snapshot.faction!==context.faction||snapshot.connection!==context.connection||!Number.isFinite(now))return false;
    return tornFactionManagementModel.capabilities(context,{management:snapshot.grant},now).management&&Array.isArray(snapshot.rows);
  }
  function classify(row,now,reviewHours=48,inactiveDays=7){
    if(!Number.isFinite(row.last)||row.last<=0||row.last>now)return {flag:"unknown",age:null};
    const age=now-row.last;
    return {flag:age>=inactiveDays*day?"inactive":age>=reviewHours*3600000?"review":"active",age};
  }
  const states=["okay","hospital","jail","traveling","abroad"],activities=["online","idle","offline"];
  const stateOf=x=>states.includes(String(x?.status??"").toLowerCase())?String(x.status).toLowerCase():"unknown";
  const activityOf=x=>activities.includes(String(x?.activity??"").toLowerCase())?String(x.activity).toLowerCase():"unknown";
  function readiness(rows){
    if(!Array.isArray(rows)||!rows.length)return null;
    const status=Object.fromEntries([...states,"unknown"].map(k=>[k,0])),activity=Object.fromEntries([...activities,"unknown"].map(k=>[k,0])),oc={yes:0,no:0,unknown:0};
    let onlineOkay=0,onlineOkayNotOC=0;
    for(const r of rows){const s=stateOf(r),a=activityOf(r);status[s]++;activity[a]++;oc[r.oc===true?"yes":r.oc===false?"no":"unknown"]++;if(s==="okay"&&a==="online"){onlineOkay++;if(r.oc===false)onlineOkayNotOC++;}}
    const levels=rows.filter(r=>Number.isSafeInteger(r.level)&&r.level>=0),tenure=rows.filter(r=>Number.isSafeInteger(r.tenure)&&r.tenure>=0);
    return {total:rows.length,status,activity,oc,onlineOkay,onlineOkayNotOC,averageLevel:levels.length===rows.length?levels.reduce((n,r)=>n+r.level,0)/rows.length:null,levelKnown:levels.length,tenureKnown:tenure.length};
  }
  function rosterRows(rows,now,{reviewHours=48,inactiveDays=7,filter="all",query="",sort="activity",status="all",online="all",oc="all"}={}){
    const review=Number(reviewHours),inactive=Number(inactiveDays);
    if(!Number.isFinite(review)||review<1||review>720||!Number.isFinite(inactive)||inactive<1||inactive>90||inactive*24<review)throw Error("Inactive threshold must not precede review threshold");
    const evaluated=rows.map(x=>({...x,...classify(x,now,review,inactive)})),q=String(query).trim().toLowerCase();
    const summary={total:evaluated.length,active:evaluated.filter(x=>x.age!==null&&x.age<day).length,review:evaluated.filter(x=>x.flag==="review").length,inactive:evaluated.filter(x=>x.flag==="inactive").length,unknown:evaluated.filter(x=>x.flag==="unknown").length};
    const sorted=evaluated.filter(x=>(filter==="all"||x.flag===filter)&&(status==="all"||stateOf(x)===status)&&(online==="all"||activityOf(x)===online)&&(oc==="all"||(x.oc===true?"yes":x.oc===false?"no":"unknown")===oc)&&(!q||x.name.toLowerCase().includes(q)||String(x.id).includes(q)||(x.position??"").toLowerCase().includes(q))).sort((a,b)=>{
      if(sort==="name")return a.name.localeCompare(b.name)||a.id-b.id;
      if(sort==="tenure")return (b.tenure??-1)-(a.tenure??-1)||a.id-b.id;
      if(sort==="level")return (b.level??-1)-(a.level??-1)||a.id-b.id;
      return (b.age??-1)-(a.age??-1)||a.id-b.id;
    });
    return {rows:sorted,summary};
  }
  const defaults=()=>({reviewHours:48,inactiveDays:7,filter:"all",query:"",sort:"activity",status:"all",online:"all",oc:"all"});
  let prefs=defaults(),scope=null;
  function resetPrefs(owner){if(scope!==owner){scope=owner;prefs=defaults();}}
  const esc=x=>String(x??"Unknown").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const duration=ms=>ms===null?"Unknown":ms<60000?"<1m":ms<3600000?Math.floor(ms/60000)+"m":ms<day?Math.floor(ms/3600000)+"h "+Math.floor(ms%3600000/60000)+"m":Math.floor(ms/day)+"d "+Math.floor(ms%day/3600000)+"h";
  function accessStatus(){
    const state=tornGuideApi.factionAccess();
    return (state.busy?"Checking…":state.message??(state.snapshot?"Faction access verified.":tornGuideApi.isConnected()?"Awaiting daily access check.":"Connect Torn API."))+(state.checkedAt?" · "+(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(state.checkedAt,false,true):"");
  }
  function accessControls(){
    const state=tornGuideApi.factionAccess();
    return '<small data-faction-access-status role="status">'+esc(accessStatus())+'</small><button type="button" class="button secondary" data-faction-check '+(!tornGuideApi.isConnected()||state.busy?'disabled':'')+'>Check access &amp; refresh roster</button>';
  }
  function accessPanel(){
    return '<details class="panel faction-settings" data-collapse-key="faction-settings"><summary class="panel-heading"><span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M19 5l-3 3M8 16l-3 3"/></svg> Faction settings</span></summary><div class="panel-content">'+accessControls()+'</div></details>';
  }
  function refreshStatus(){
    const state=tornGuideApi.factionAccess();
    for(const el of document.querySelectorAll("[data-faction-access-status]")){const value=accessStatus();if(el.textContent!==value)el.textContent=value;}
    for(const el of document.querySelectorAll("[data-faction-check]")){el.disabled=!tornGuideApi.isConnected()||state.busy;el.setAttribute("aria-busy",String(!!state.busy));}
  }
  function renderSection(header=null){
    const snap=tornGuideApi.factionAccess().snapshot;
    if(!snap)return "";
    const heading=header?header():'<div class="panel-heading"><h2>Member roster</h2></div>';
    if(!Array.isArray(snap.rows))return '<section class="panel faction-roster">'+heading+'<div class="panel-content"><p>Loading roster…</p></div></section>';
    resetPrefs(JSON.stringify([snap.owner,snap.faction,snap.connection]));
    const labels={active:"No inactivity flag",review:"Review activity",inactive:"Inactive",unknown:"Unknown"};
    const {rows,summary}=rosterRows(snap.rows,Date.now(),prefs),r=readiness(snap.rows),access=tornGuideApi.factionAccess();
    const options=(values,selected)=>values.map(([v,l])=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+l+'</option>').join("");
    const stat=(l,n)=>'<div><small>'+l+'</small><strong>'+n+'</strong></div>';
    return '<section class="panel faction-roster">'+heading+'<div class="panel-content"><div class="faction-summary">'+stat("Members",summary.total)+stat("Active <24h".replace("<","&lt;"),summary.active)+stat("Review",summary.review)+stat("Inactive",summary.inactive)+stat("Unknown",summary.unknown)+'</div><p class="fine-print">Showing '+rows.length+' / '+summary.total+' members · '+(access.stale?"Access check is stale; refresh before relying on this retained roster. ":"")+(r?"Online + Okay: "+r.onlineOkay+" · OC status known: "+(r.oc.yes+r.oc.no)+" / "+r.total+". ":"")+'Snapshot '+esc((typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(snap.at,false,false))+' TCT. Last action is not a measure of time played or long-term activity. Growth, residence and consumable history are not loaded yet.</p>'+
      '<form data-faction-filters class="faction-filters"><label>Search<input name="query" type="search" maxlength="100" value="'+esc(prefs.query)+'" placeholder="Name, ID or position"></label><label>Show<select name="filter">'+options([["all","All members"],["active","No inactivity flag"],["review","Review activity"],["inactive","Inactive"],["unknown","Unknown"]],prefs.filter)+'</select></label><label>Reported status<select name="status">'+options([["all","All statuses"],...states.map(x=>[x,x[0].toUpperCase()+x.slice(1)]),["unknown","Unknown"]],prefs.status)+'</select></label><label>Online state<select name="online">'+options([["all","All online states"],...activities.map(x=>[x,x[0].toUpperCase()+x.slice(1)]),["unknown","Unknown"]],prefs.online)+'</select></label><label>OC status<select name="oc">'+options([["all","All OC states"],["yes","In OC"],["no","Not in OC"],["unknown","Unknown"]],prefs.oc)+'</select></label><label>Sort<select name="sort">'+options([["activity","Longest inactive first"],["name","Name"],["tenure","Tenure"],["level","Level"]],prefs.sort)+'</select></label><label>Review after (hours)<input type="number" name="reviewHours" min="1" max="720" required value="'+prefs.reviewHours+'"></label><label>Inactive after (days)<input type="number" name="inactiveDays" min="1" max="90" required value="'+prefs.inactiveDays+'"></label><button class="button secondary" type="submit">Apply filters</button><small data-faction-filter-error role="status"></small></form>'+
      '<div class="faction-table-scroll"><table class="faction-table"><thead><tr><th>Member</th><th>Level</th><th>Position</th><th>Tenure</th><th>Last action</th><th>Status</th><th>OC</th><th>Activity review</th></tr></thead><tbody>'+
      rows.map(x=>'<tr><td><a href="https://www.torn.com/profiles.php?XID='+x.id+'" target="_blank" rel="noopener noreferrer">'+esc(x.name)+'</a><small> #'+x.id+'</small></td><td>'+esc(x.level)+'</td><td>'+esc(x.position)+'</td><td>'+esc(x.tenure===null?null:x.tenure+"d")+'</td><td>'+esc(duration(x.age))+'<small> '+esc(x.activity)+'</small></td><td>'+esc(x.status)+'</td><td>'+esc(x.oc===null?null:x.oc?"Yes":"No")+'</td><td class="faction-flag-'+x.flag+'">'+labels[x.flag]+'</td></tr>').join("")+
      '</tbody></table></div>'+(rows.length?'':'<p>No matching members.</p>')+'<p class="fine-print">Flags are review prompts, not disciplinary decisions. Filters are session-only. No financial operations are enabled.</p></div></section>';
  }
  function renderOverview(header){
    const access=tornGuideApi.factionAccess(),snap=access.snapshot,r=readiness(snap?.rows),heading=header();
    const jump=(id,label)=>'<button type="button" data-faction-section="'+id+'">'+esc(label)+'</button>';
    const stats=items=>'<div class="workspace-metrics">'+items.map(([l,v])=>'<div><small>'+esc(l)+'</small><strong>'+esc(v===null?"—":v)+'</strong></div>').join("")+'</div>';
    const group=(title,values)=>'<section class="faction-review-card"><h3>'+esc(title)+'</h3>'+stats(values)+'</section>';
    let body='<p class="fine-print" role="status">'+esc(accessStatus())+'</p>';
    if(!snap||access.stale||!r)body+='<p>Current access and roster observation required. Use refresh to verify; no leadership summary is inferred.</p>';
    else {const s=rosterRows(snap.rows,Date.now()).summary;body+='<p class="fine-print">Roster observed '+esc((typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(snap.at,false,true))+' · Snapshot only; status and activity may change.</p>'+stats([["Members",r.total],["Last action under 24h",s.active],["Online + Okay",r.onlineOkay],["Activity review / inactive",s.review+s.inactive],["Last action unknown",s.unknown]])+'<div class="faction-review-grid">'+group("Reported status",Object.entries(r.status).map(([k,v])=>[k,v]))+group("Reported online state",Object.entries(r.activity).map(([k,v])=>[k,v]))+group("Organized crime status",[["In OC",r.oc.yes],["Not in OC",r.oc.no],["Unknown",r.oc.unknown],["Online + Okay + not in OC",r.onlineOkayNotOC]])+'</div><p class="fine-print">Online and Okay is an observed intersection, not proof of energy, life, availability for orders, battle stats or war participation. OC membership is not a readiness disqualification. No activity flag is a disciplinary decision.</p>';}
    body+='<div class="faction-review-grid"><section class="faction-review-card"><h3>Member review</h3><p>Inspect activity, status and OC coverage before planning participation.</p>'+jump("roster","Open roster")+'</section><section class="faction-review-card"><h3>Treasury and obligations</h3><p>Review faction-owned liquidity, earmarks and player liabilities in the existing ledger.</p>'+jump("ledger","Open Faction Ledger")+' '+jump("player-accounts","Player accounts")+'</section><section class="faction-review-card"><h3>War preparation and payouts</h3><p>Use observed matchup and contribution evidence; review settlement separately.</p><a href="#war">Open War</a> '+jump("war-payout","Review war payout")+'</section></div>';
    return '<section class="panel faction-roster">'+heading+'<div class="panel-content"><h2>Leadership overview</h2>'+body+'</div></section>';
  }
  function render(){return '<header class="panel topic-header"><h1 id="topic-title" tabindex="-1">Faction Management</h1></header>'+accessPanel()+renderSection();}
  function wire(view){
    // The topic container is reused. Install exactly one delegated handler.
    if(view.dataset.factionWired)return;
    view.dataset.factionWired="1";
    view.addEventListener("click",async e=>{
      const btn=e.target.closest("[data-faction-check]");if(!btn||btn.disabled)return;
      btn.disabled=true;btn.setAttribute("aria-busy","true");
      try{await tornGuideApi.checkFactionAccess();}finally{if(typeof renderRoute==="function"&&["#faction","#faction-management"].includes(location.hash))renderRoute();}
    });
    view.addEventListener("submit",e=>{
      const form=e.target.closest("[data-faction-filters]");if(!form)return;
      e.preventDefault();const snap=tornGuideApi.factionAccess().snapshot;if(!snap){renderRoute();return;}
      const d=new FormData(form),next={query:String(d.get("query")??""),filter:String(d.get("filter")),sort:String(d.get("sort")),status:String(d.get("status")??"all"),online:String(d.get("online")??"all"),oc:String(d.get("oc")??"all"),reviewHours:Number(d.get("reviewHours")),inactiveDays:Number(d.get("inactiveDays"))};
      try{rosterRows(snap.rows,Date.now(),next);prefs=next;renderRoute();}catch(error){form.querySelector("[data-faction-filter-error]").textContent=String(error.message??error);}
    });
  }
  return {keyContext,verifyNews,normalizeMembers,visible,classify,rosterRows,readiness,renderOverview,accessPanel,accessControls,refreshStatus,render,renderSection,wire};
})();
if(typeof module!=="undefined")module.exports=tornFactionRoster;
