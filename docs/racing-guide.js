"use strict";
/* Torn Racing guide: curated static reference, no API keys, no network calls.
   Reviewed against Torn Raceway wiki and Torning / Torn Index, November 2026. */
const tornRacingGuide=(()=>{
  const tracks=[
    ["Uptown","Tarmac","2.25","Lambrini Torobravo","TL3","Veloria LFA also competitive"],
    ["Withdrawal","Tarmac","3.40","Veloria LFA","TL3","The same LFA setup works on Speedway"],
    ["Underdog","Tarmac","1.73","Edomondo NSX","TS3","Shared short-ratio T3 build; T2 offers only a small specialization advantage"],
    ["Parkland","Dirt","3.43","Edomondo NSX","DS3","Versatile first dirt car"],
    ["Docks","Tarmac","3.81","Volt GT","TL3","Lolo 458 and Veloria LFA are serviceable until then"],
    ["Commerce","Tarmac","1.09","Edomondo NSX","TS3","Use shared tarmac T3 NSX; dedicated T2 is optional"],
    ["Two Islands","Dirt","2.71","Edomondo NSX","DL3","Long-ratio dirt setup"],
    ["Industrial","Tarmac","1.35","Edomondo NSX","TS3","Same car as Vector and Meltdown"],
    ["Vector","Tarmac","1.16","Edomondo NSX","TS3","Same car as Industrial and Meltdown"],
    ["Mudpit","Dirt","1.06","Colina Tanprice","DL3","Class B car worth keeping for Class A"],
    ["Hammerhead","Dirt","1.16","Edomondo NSX","DS3","Shared dirt T3 NSX; specialized dirt T2 is optional"],
    ["Sewage","Tarmac","1.50","Edomondo NSX","TS3","Shared tarmac T3 NSX; skip near-duplicate T2 build"],
    ["Meltdown","Tarmac","1.20","Edomondo NSX","TS3","Same car as Industrial and Vector"],
    ["Speedway","Tarmac","0.90","Veloria LFA","TL3","High-speed tarmac; same setup as Withdrawal"],
    ["Stone Park","Dirt","2.08","Echo R8","DS3","Dirt NSX works while saving for this specialist"],
    ["Convict","Tarmac","1.64","Mercia SLR","TL3","LFA works as an interim car"]
  ].map(([name,surface,miles,car,tune,note])=>({name,surface,miles,car,tune,note}));
  const classes=[
    {cls:"E",threshold:0,car:"Edomondo Localé (or Stålhög 860)",spend:0,detail:"Stay stock. No points spent in E; optional 1-point Strip Out only if you need help placing."},
    {cls:"D",threshold:25,car:"Tabata RM2",spend:15,detail:"Strip Out, Fast Road Tyres, Polished Throttle Body, Uprated Air Filter Element, Back Box. Avoid extra spending."},
    {cls:"C",threshold:100,car:"Chevalier CZ06 (or Bavaria Z8)",spend:63,detail:"Strip Out, Track/Rally Tyres, Competition Polished Throttle Body, Full Exhaust, Uprated Air Filter, Stage One Turbo, Grooved & Drilled Brake Discs, Competition Racing Fuel Pump, Uprated Forged Pistons, Ultra-Light Flywheel, Fixed Rear Spoiler, Ported & Polished Head."},
    {cls:"B",threshold:250,car:"Colina Tanprice (or Echo S4)",spend:130,detail:"Strip Out and suitable Rally/Track Tyres first; then engine/throttle, exhaust/forced induction, turbo, adjustable spoiler, matching gearbox/suspension, brakes, and weight reduction. Buy only the high-return parts until ~130 points spent. The Tanprice can be retained for Mudpit."},
    {cls:"A",threshold:475,car:"Lolo 458 (Ferrari 458), or Edomondo NSX",spend:266,detail:"Use ~266 points on one competitive tarmac build (Tarmac, Short Ratio, Turbo 3), with no safety-only upgrades. A 267-point reserve gives a fully upgraded first car and 1 point spare."}
  ];
  const config={
    filter:"All",search:"",
    spend:{E:0,D:15,C:63,B:130}
  };
  const esc=x=>String(x==null?"":x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function readableTune(tune){return (tune[0]==="T"?"Tarmac":"Dirt")+" · "+(tune[1]==="L"?"Long ratio":"Short ratio")+" · Turbo "+tune[2];}
  function partList(tune){
    const road=tune[0]==="T";
    return (road?["Track Tyres","Paddle Shift Gearbox","Adjustable Coil-over Suspension"]:["Rally Tyres","Rally Gearbox","Group N Rally Suspension"])
      .map(x=>x+(x.toLowerCase().includes("gearbox")?" ("+(tune[1]==="L"?"long":"short")+" ratio)":""))
      .concat(["Stage "+tune[2]+" Turbo","Stage Three ECU Remap"]);
  }
  function budget(){
    const at=classes.map((c,i)=>({
      ...c,
      arrival:c.threshold - classes.slice(0,i).reduce((sum,previous)=>sum+config.spend[previous.cls],0),
      remaining:c.threshold - classes.slice(0,i+1).reduce((sum,previous)=>sum+config.spend[previous.cls],0)
    }));
    return at;
  }
  function scoreMarkup(){
    const info=budget(),atA=info.find(x=>x.cls==="A"),spare=atA.arrival-266;
    let out='<div class="rg-result-row"><div class="rg-result"><small>Class A starting reserve</small><strong>'+atA.arrival.toLocaleString()+' points</strong></div>'+
      '<div class="rg-result"><small>First A-class build (~266)</small><strong class="'+(spare<0?"rg-warn":"rg-good")+'">'+(spare>=0?"+"+spare+" spare":Math.abs(spare)+" short")+'</strong></div></div>';
    out+='<table class="rg-table"><thead><tr><th>Class</th><th>Earned to reach</th><th>Held on arrival</th><th>Spend in class</th><th>Balance after</th></tr></thead><tbody>';
    for(const row of info)out+='<tr><th>'+row.cls+'</th><td>'+row.threshold+'</td><td>'+row.arrival+'</td><td>'+ (row.cls==="A"?"~266":config.spend[row.cls])+'</td><td>'+(row.cls==="A"?row.arrival-266:row.remaining)+'</td></tr>';
    out+='</tbody></table>';
    if(info.some(x=>x.arrival<0||x.remaining<0&&x.cls!=="A"))out+='<p class="rg-warn">Your spending budget goes negative before the next promotion. Reduce spending in earlier classes.</p>';
    out+='<p class="fine-print">Based on 475 points earned through official racing, with no crash losses or other spending. Spending does not reduce earned points used to determine class. Company-bought points do not count toward promotion.</p>';
    return out;
  }
  const tabs=[["overview","Overview"],["garage","Garage"],["progression","Progression"],["tracks","Tracks & Setups"],["history","Race History"]];
  let prefs=null,owner=null,page=0;
  function preference(){return prefs??=tornWorkspace.preference("racing",tabs,{tab:"overview",surface:"All",search:"",spend:{E:0,D:15,C:63,B:130},historyQuery:"",historyType:"all",showRemoved:false,earnedPoints:"",availablePoints:""});}
  function currentTab(){return preference().get().tab;}
  function restorePrefs(){
    const p=preference().get(),id=tornGuideApi.state.identity?.id??"guest";
    if(id!==owner){owner=id;page=0;}
    config.filter=["All","Tarmac","Dirt"].includes(p.surface)?p.surface:"All";config.search=typeof p.search==="string"?p.search.slice(0,120):"";
    for(const [k,v] of Object.entries({E:0,D:15,C:63,B:130}))config.spend[k]=Number.isSafeInteger(p.spend?.[k])?Math.max(0,Math.min(475,p.spend[k])):v;
  }
  const fmt=x=>typeof x==="number"&&Number.isFinite(x)?x.toLocaleString("en-US",{maximumFractionDigits:4}):"—";
  const time=x=>Number.isFinite(x)&&x>0?(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(x,false,true):"Not yet observed";
  const viewData=()=>tornGuideApi.isConnected()?tornGuideApi.racingView?.()??null:null;
  const archive=()=>viewData()?.record??null;
  const panel=(title,body)=>tornWorkspace.panel(title,body);
  const metrics=items=>'<div class="workspace-metrics">'+items.map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div>';
  const table=(cols,rows)=>'<div class="workspace-table-wrap"><table class="rg-table workspace-table"><thead><tr>'+cols.map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,i)=>'<td data-label="'+esc(cols[i])+'">'+v+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';
  function status(kinds){
    const v=viewData(),r=v?.record;
    if(!v)return '<p class="fine-print">Connect your Torn API key to load personal racing observations. The progression and track guides are available offline.</p>';
    if(!v.hydrated)return '<p class="fine-print">Restoring retained racing observations…</p>';
    return kinds.map(k=>tornWorkspace.sourceStatus(({races:"Race history",garage:"Garage",records:"Lap records",upgrades:"Upgrade catalog",tracks:"Track catalog"})[k]??k,{at:(k==="races"?r?.head:r?.[k])?.at,error:v.errors?.[k],coverage:k==="races"?"bounded":"unknown",maxAge:({races:300000,garage:900000,records:21600000,upgrades:604800000,tracks:604800000})[k]})).join("")+(kinds.includes("races")?tornWorkspace.archiveCoverage({headAt:r?.head?.at,more:r?.head?.more,done:r?.older?.done,blocked:r?.older?.blocked,count:r?.rows.length??0}):"")+(v.storageError?'<p class="fine-print">Browser archive unavailable; latest data may only be in this session.</p>':"");
  }
  const trackName=(id,r)=>r?.tracks?.rows.find(x=>x.id===id)?.name??r?.records?.rows.find(x=>x.id===id)?.name??("Track #"+id);
  function overview(){
    const r=archive(),s=tornRacingModel.summary(r),head=r?.head,active=head?r.rows.filter(x=>head.activeIds.includes(x.id)&&x.status!=="finished"):[];
    const skill=tornGuideApi.isConnected()?tornRacingModel.skill(tornGuideApi.state.data.skills):null,known=!!head;
    const recent=r?.rows.find(x=>x.status==="finished"&&x.result?.position!=null);
    const evidence=tornRacingModel.opportunityEvidence(viewData(),{owner:tornGuideApi.state.identity?.id,now:Date.now()});
    const runtime=panel("Race eligibility and runtime review",'<p class="fine-print">'+esc(evidence.reason)+'</p>'+
      (evidence.scenarios.length?table(["Enlisted car","Track","Laps","Type","Matching finishes","Observed median","Review runtime","Skill/runtime h","Gross pts/runtime h"],evidence.scenarios.map(x=>[esc(x.car),esc(trackName(x.track,r)),fmt(x.laps),x.official?"Official":"Custom",fmt(x.samples),fmt(Math.ceil(x.medianSeconds/60))+" min",fmt(Math.ceil(x.reviewSeconds/60))+" min",fmt(x.progression?.skillPerHour),fmt(x.progression?.pointsPerHour)])):'<p class="fine-print">No recent matching race-runtime scenario verified.</p>')+
      '<p class="fine-print">Review runtime uses the slowest of up to five matching completed races plus 25% and two minutes; at least three within 30 days. Queue/start delay, setup changes and future race eligibility are unknown. Verify the actual race and finish before joining; this is not a guaranteed bound.</p><p class="fine-print">Progression rates use only matching non-crash finishes with complete evidence for that rate. Official gross points use the 3/2/1 placement reference rule, not an actual points ledger; custom races contribute zero gross upgrade points. Rates exclude queue time and crash losses; not forecasts. Review actual awards in <a href="#merits">Merits</a> and current points in Progression.</p>');
    return panel("Racing overview",metrics([["Racing skill",fmt(skill)],["Retained races",known?fmt(s.total):"—"],["Observed wins",known?fmt(s.wins):"—"],["Observed podiums",known?fmt(s.podium):"—"],["Observed crashes",known?fmt(s.crashes):"—"],["Latest finished position",fmt(recent?.result?.position)]])+status(["races"])+'<p class="fine-print">Race counts are observed archive totals, not lifetime statistics. Driver class, license and available upgrade points are not inferred from cars or past results.</p>')+panel("Current race",!head?'<p>Current race not yet observed.</p>':(active.length?table(["Race","Track","Type","Status","Laps","Start (TCT)"],active.map(x=>[esc(x.title??("#"+x.id)),esc(trackName(x.track,r)),x.official?"Official":"Custom",esc(x.status),fmt(x.laps),esc(time(x.start*1000))])):'<p>No active race in the latest observed page.</p>')+'<p class="fine-print">Latest check '+esc(time(head.at))+'; this is a snapshot, not a live race timer.</p>')+runtime+panel("Next steps",'<p>Review your current car and its upgrades before spending points. Compare your planned class budget with available points in Torn; car class is not proof of driver class.</p><div class="attack-actions"><button type="button" data-workspace-route="racing" data-workspace-tab="garage">Review garage</button><button type="button" data-workspace-route="racing" data-workspace-tab="progression">Plan point spending</button><button type="button" data-workspace-route="racing" data-workspace-tab="tracks">Choose track setup</button></div><p><a href="https://www.torn.com/loader.php?sid=racing" target="_blank" rel="noopener noreferrer">Open Torn Raceway</a> · <a href="#calendar">Activity calendar</a></p>');
  }
  const statLabel=k=>k.replaceAll("_"," ").replace(/^./,x=>x.toUpperCase());
  const carName=x=>x.nickname&&x.nickname.trim()&&x.nickname.trim().toLowerCase()!==x.name.trim().toLowerCase()?x.nickname+" · "+x.name:x.name;
  function garage(){
    const r=archive(),cars=r?.garage?.rows??[],parts=new Map((r?.upgrades?.rows??[]).map(x=>[x.id,x])),active=cars.filter(x=>!x.removed);
    const showRemoved=preference().get().showRemoved===true,shown=showRemoved?cars:active;
    const grouped=x=>{
      const groups=new Map();
      for(const id of x.parts){
        const part=parts.get(id),category=part?.category?.trim()||"Uncategorized";
        if(!groups.has(category))groups.set(category,[]);
        groups.get(category).push(part?.name??("Upgrade #"+id));
      }
      return groups.size?'<div class="rg-upgrade-groups">'+[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([category,names])=>'<section><h4>'+esc(category)+' ('+names.length+')</h4><ul>'+names.map(name=>'<li>'+esc(name)+'</li>').join("")+'</ul></section>').join("")+'</div>':'<p>No installed parts reported.</p>';
    };
    const detail=x=>'<details class="rg-garage-car" data-collapse-key="racing-car:'+x.id+'"><summary><strong>'+esc(carName(x))+'</strong><span class="rg-car-meta">Class '+esc(x.class)+' · '+(x.removed?"Removed":"Enlisted")+' · '+x.parts.length+' parts · '+fmt(x.spent)+' pts</span></summary><div class="rg-car-detail">'+
      '<dl class="rg-stat-grid">'+[["Points spent",fmt(x.spent)],["Worth",x.worth===null?"—":"$"+fmt(x.worth)],["Races entered",fmt(x.entered)],["Races won",fmt(x.won)],...tornRacingModel.statKeys.map(k=>[statLabel(k),fmt(x.stats[k])])].map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd>'+esc(value)+'</dd></div>').join("")+'</dl>'+
      '<h3>Installed upgrades</h3>'+grouped(x)+'</div></details>';
    const comparison=shown.length>1?'<details class="rg-garage-car" data-collapse-key="racing-car-comparison"><summary><strong>Compare reported car ratings</strong></summary>'+table(["Car","Class",...tornRacingModel.statKeys.map(statLabel)],shown.map(x=>[esc(carName(x))+(x.removed?" (Removed)":""),esc(x.class),...tornRacingModel.statKeys.map(k=>fmt(x.stats[k]))]))+'</details>':"";
    return panel("Your racing garage",status(["garage","upgrades"])+(r?.garage?metrics([["Enlisted cars",fmt(active.length)],["Removed cars",fmt(cars.length-active.length)],["Reported parts",fmt(active.reduce((n,x)=>n+x.parts.length,0))]])+
      '<div class="attack-actions"><button type="button" data-rg-removed aria-pressed="'+showRemoved+'">'+(showRemoved?"Hide removed cars":"Show removed cars")+'</button><button type="button" data-workspace-route="racing" data-workspace-tab="tracks">Track setups</button><button type="button" data-workspace-route="racing" data-workspace-tab="progression">Point budget</button></div>'+
      (shown.length?shown.map(detail).join(""):cars.length?'<p>No active cars reported. Show removed cars to review previous vehicles.</p>':'<p>No enlisted cars reported.</p>')+comparison:'<p>Garage has not been loaded.</p>')+
      '<p class="fine-print">Car class and ratings are vehicle observations, not driver class or a prediction of race results. Compare ratings and installed parts with the track guide before purchasing upgrades. Unknown upgrade names retain their IDs.</p>');
  }
  function filteredHistory(){
    const r=archive(),p=preference().get(),q=String(p.historyQuery??"").trim().toLowerCase(),type=["official","custom"].includes(p.historyType)?p.historyType:"all";
    return (r?.rows??[]).filter(x=>(type==="all"||(type==="official"?x.official:!x.official))&&(!q||[x.title,trackName(x.track,r),x.result?.car,x.status,x.id].join(" ").toLowerCase().includes(q)));
  }
  function performanceMarkup(list,r){
    const groups=tornRacingModel.performance(list),shown=groups.slice(0,20);
    if(!groups.length)return '<p class="fine-print">No matching finished race observations for comparison.</p>';
    return '<details class="rg-garage-car" data-collapse-key="racing-performance"><summary><strong>Track and car performance</strong> · '+groups.length+' groups</summary>'+
      table(["Track","Car model","Finishes","Known outcomes","Wins / podiums","Crashes","Win rate","Best lap (API)","Skill gain"],shown.map(g=>[esc(trackName(g.track,r)),esc(g.car??"Unknown"),fmt(g.finishes),fmt(g.known),fmt(g.wins)+" / "+fmt(g.podiums),fmt(g.crashes),g.known?fmt(100*g.wins/g.known)+"%":"—",fmt(g.bestLap),fmt(g.skill)+(g.skillKnown<g.finishes?" (partial)":"")]))+
      '<p class="fine-print">Top '+shown.length+' of '+groups.length+' groups by retained finishes; narrow the search to see others. Win rate uses explicit non-crash positions and confirmed crashes only; unknown outcomes excluded. Grouped by reported car model, not historical setup. Lap units are unchanged.</p></details>';
  }
  function historyRows(){
    const r=archive(),list=filteredHistory();
    const pages=Math.max(1,Math.ceil(list.length/50));page=Math.min(Math.max(page,0),pages-1);
    const shown=list.slice(page*50,(page+1)*50);
    return performanceMarkup(list,r)+'<p class="fine-print">'+fmt(list.length)+' matching observed races · Page '+(page+1)+' / '+pages+'</p>'+(shown.length?table(["Start (TCT)","Track / race","Type","Status","Car","Position","Skill gain","Best lap (API)","Race time (API)"],shown.map(x=>[esc(time(x.start*1000)),esc(trackName(x.track,r))+'<small>'+esc(x.title??("#"+x.id))+'</small>',x.official?"Official":"Custom",esc(x.status)+(x.result?.crashed===true?" · Crashed":""),esc(x.result?.car??"—"),fmt(x.result?.position),fmt(x.skillGain),fmt(x.result?.bestLap),fmt(x.result?.raceTime)])):'<p>No matching observed races.</p>')+'<div class="attack-actions"><button type="button" data-rg-page="-1" '+(page===0?"disabled":"")+'>Previous</button><button type="button" data-rg-page="1" '+(page>=pages-1?"disabled":"")+'>Next</button></div>';
  }
  function history(){
    const r=archive(),p=preference().get(),s=tornRacingModel.summary(r),records=r?.records?.rows??[],rows=records.flatMap(x=>x.records.map(y=>[esc(x.name),esc(y.name),fmt(y.lap)]));
    return panel("Observed race history",status(["races","tracks"])+metrics([["Finished races",r?.head?fmt(s.finished):"—"],["Known positions",r?.head?fmt(s.positions):"—"],["Known skill gain",fmt(s.skillGain)+(s.skillGain!==null&&s.skillKnown<s.finished?" + unknown":"")]])+'<div class="attack-filters"><label>Race type<select data-rg-history="historyType">'+[["all","All"],["official","Official"],["custom","Custom"]].map(([v,k])=>'<option value="'+v+'" '+(p.historyType===v?"selected":"")+'>'+k+'</option>').join("")+'</select></label><label>Search<input type="search" data-rg-history="historyQuery" value="'+esc(p.historyQuery??"")+'" placeholder="Track, car, race ID"></label></div><div class="attack-actions"><button type="button" data-rg-older '+(!r||!tornRacingModel.canOlder(r)||tornGuideApi.state.loading?"disabled":"")+'>Load earlier races</button></div>'+(r?.older?.blocked?'<p class="fine-print">Earlier pagination stopped at an ambiguous timestamp boundary; archive may be incomplete.</p>':'')+'<div data-rg-history-results>'+historyRows()+'</div><p class="fine-print">Only your own results are retained. Time fields are displayed as reported by the API, without an unverified unit conversion. History may have gaps between collection pages.</p>')+panel("Personal lap records",status(["records"])+(rows.length?table(["Track","Car","Lap time (API)"],rows):'<p>No personal lap records loaded.</p>')+'<p class="fine-print">API personal bests are a snapshot, separate from recorded race finishes. Lap time units have not been verified against the live client.</p>');
  }

  function render(){
    restorePrefs();const tab=currentTab();
    const head='<div class="activity-workspace">'+tornWorkspace.navigation("racing","Racing",tabs,tab,{connected:tornGuideApi.isConnected(),busy:tornGuideApi.state.loading,allowed:["overview","garage","tracks","history"].includes(tab)})+'<div class="activity-workspace-content">';
    if(tab==="overview")return head+overview()+'</div></div>';
    if(tab==="garage")return head+garage()+'</div></div>';
    if(tab==="history")return head+history()+'</div></div>';
    let output="";
    if(tab==="progression"){
    output+='<section class="panel"><div class="panel-heading"><h2>Golden rule: spend points in the next class</h2></div><div class="panel-content">'+
      '<div class="rg-rule">E: <strong>0</strong> upgrades · Use E earnings in D · D earnings in C · C earnings in B · Save B earnings for A.</div>'+
      '<p>Racing points, not Energy, are the currency used to upgrade cars. Official races award <strong>3 / 2 / 1</strong> points for 1st / 2nd / 3rd. Race points already spent still count toward class advancement, but can no longer fund the next car.</p>'+
      '<p class="fine-print">Class thresholds (total earned): E 0, D 25, C 100, B 250, A 475. To start racing, buy a 50-point Racing License and a Class E car. The license cost is Points Building currency, separate from racing upgrade points.</p></div></section>';
    output+=panel("Racing point conservation calculator",'<p class="fine-print">Lifetime planning scenario, not your current balance. Adjust planned spend by class.</p><div class="rg-input-grid">'+classes.slice(0,4).map(c=>'<label class="rg-input">Spend in class '+c.cls+'<input type="number" min="0" max="475" step="1" data-rg-spend="'+c.cls+'" value="'+config.spend[c.cls]+'"></label>').join("")+'</div><div id="rg-budget">'+scoreMarkup()+'</div>');
    const p=preference().get(),entered=k=>/^\d{1,12}$/.test(String(p[k]??""))?String(p[k]):"";
    output+=panel("Your current point scenario",'<p class="fine-print">Enter the totals you verify in Torn. Earned official points determine promotion; available racing points fund upgrades. Neither value is imported or inferred from your cars.</p><div class="rg-input-grid"><label class="rg-input">Official points earned<input type="number" min="0" max="999999999999" step="1" data-rg-scenario="earnedPoints" value="'+esc(entered("earnedPoints"))+'"></label><label class="rg-input">Available racing points<input type="number" min="0" max="999999999999" step="1" data-rg-scenario="availablePoints" value="'+esc(entered("availablePoints"))+'"></label></div><div data-rg-scenario-result>'+scenarioMarkup()+'</div>');
    output+=panel("Class-by-class minimal upgrade plan",'<div class="rg-plan-list">'+classes.map(c=>'<details class="rg-garage-car" data-collapse-key="racing-class:'+c.cls+'"><summary><span class="rg-plan-class">'+c.cls+'</span> <strong>'+esc(c.car)+'</strong><span class="rg-car-meta">'+c.threshold+' earned · '+(c.cls==="A"?"~":"")+c.spend+' planned spend</span></summary><p>'+esc(c.detail)+'</p></details>').join("")+'</div><p class="fine-print">Skip nonessential upgrades when already competitive. Do not un-enlist upgraded cars casually.</p>');
    }
    if(tab==="tracks"){
    output+='<section class="panel"><div class="panel-heading"><h2>Best cars and upgrade setup for all 16 tracks</h2></div><div class="panel-content">'+
      '<p class="fine-print">Practical shared Class A setups with minimal duplicate cars, not promises of winning against drivers with higher racing skill. A dedicated Turbo 2 can perform slightly better on some tighter tracks; this plan prioritizes versatility and racing-point efficiency. For lower classes, use the one-car progression above. Tarmac uses Track Tyres, Paddle Shift Gearbox and Adjustable Coil-over Suspension; dirt uses Rally Tyres, Rally Gearbox and Group N Rally Suspension. Use Stage Three ECU Remap even on Turbo 2 builds.</p>'+
      '<div class="rg-filter"><div role="group" aria-label="Track surface">'+["All","Tarmac","Dirt"].map(surface=>'<button type="button" data-rg-filter="'+surface+'" class="rg-filter-btn '+(config.filter===surface?"is-selected":"")+'" aria-pressed="'+(config.filter===surface)+'">'+surface+'</button>').join("")+'</div>'+
      '<label class="rg-search">Find track or car<input type="search" data-rg-search placeholder="e.g. Docks, NSX, dirt" value="'+esc(config.search)+'"></label></div>'+
      '<div class="rg-setup-status">'+status(["garage","upgrades"])+'</div><p class="fine-print">Owned matches compare observed installed parts with five reference setup elements, not full build readiness. Not listed means the recognized catalog label was not observed; unverified means the catalog or part mapping is incomplete. Check actual eligibility in Torn before spending.</p><div id="rg-tracks">'+tracksMarkup()+'</div></div></section>';
    output+='<section class="panel"><div class="panel-heading"><h2>First Class A cars to build</h2></div><div class="panel-content"><ol class="rg-build-order">'+
      '<li><strong>Lolo 458</strong>, Tarmac / Short / Turbo 3: a practical all-tarmac first car.</li>'+
      '<li><strong>Veloria LFA</strong>, Tarmac / Long / Turbo 3: Withdrawal, Speedway, and competitive on other faster tarmac tracks.</li>'+
      '<li><strong>Edomondo NSX · Tarmac / Short / Turbo 3:</strong> one speed-focused setup for Industrial, Vector, Meltdown, Underdog, Commerce and Sewage. A second T2 NSX brings too little benefit to justify prioritizing it.</li>'+
      '<li><strong>Edomondo NSX · Dirt / Short / Turbo 3:</strong> a separate NSX configured for dirt, primarily Parkland and a practical alternative on Hammerhead and other dirt tracks.</li>'+
      '<li>Only then add specialists for individual tracks, such as a dirt Long-ratio NSX for Two Islands. Keep your Class B Colina Tanprice for Mudpit.</li></ol></div></section>';
    }
    if(tab==="progression"){
    output+='<section class="panel"><div class="panel-heading"><h2>Racing habits and points efficiency</h2></div><div class="panel-content"><ul class="rg-tips">'+
      '<li><strong>Race frequently:</strong> official races award points and double racing-skill gains; custom races earn skill but no upgrade points.</li>'+
      '<li><strong>Skill matters:</strong> run long multi-driver custom races when not racing official events. Higher placements and more competitors help skill gain.</li>'+
      '<li><strong>Keep upgrades focused:</strong> Strip Out, correct tyres, aero and performance parts first; avoid safety-only upgrades when optimizing for pace.</li>'+
      '<li><strong>Choose terrain correctly:</strong> rally setup for dirt tracks, track tyres and road suspension for tarmac. Pick long ratio for straights and short for tight tracks.</li>'+
      '<li><strong>Do not un-enlist an upgraded car:</strong> upgrades disappear. A crash can remove parts; restore missing performance parts.</li>'+
      '<li><strong>Watch timing:</strong> only one race at a time, no travel during a race, and a 15-minute wait after leaving an official race.</li>'+
      '<li><strong>Companies:</strong> some Mechanic Shops or Car Dealerships can exchange job points for racing points; those do not advance class, but can finance upgrades.</li></ul>'+
      '<p class="fine-print">References: <a target="_blank" rel="noopener noreferrer" href="https://wiki.torn.com/wiki/Raceway">Official Raceway wiki</a> · <a target="_blank" rel="noopener noreferrer" href="https://www.torn.ing/guides/racing-complete-guide">Torning 2026 racing guide</a> · <a target="_blank" rel="noopener noreferrer" href="https://tornindex.com/guides/racing/">Torn Index upgrade progression</a>. Vehicle names use Torn’s renamed catalog (Lolo 458 was Ferrari 458, Chevalier CZ06 was Corvette Z06).</p></div></section>';
    }
    return head+output+'</div></div>';
  }
  function progressionGoal(){
    const p=preference().get(),read=k=>/^\d{1,12}$/.test(String(p[k]??""))?Number(p[k]):null;
    return tornRacingModel.pointScenario(read("earnedPoints"),read("availablePoints"));
  }
  function scenarioMarkup(){
    const s=progressionGoal();
    if(!s)return '<p class="fine-print">Enter both verified totals to calculate your scenario.</p>';
    return metrics([["Class from entered total",s.classFromEntered],["Next promotion",s.next?s.next+" · "+fmt(s.toNext)+" points":"Class A reached"],["Available points",fmt(s.available)],["~266-point build shortfall",fmt(s.buildShortfall)]])+'<p class="fine-print">Manual scenario only. This does not establish your actual driver class, spending eligibility or an exact upgrade cost.</p>';
  }
  function setupMarkup(t,r){
    const s=tornRacingModel.setupCandidates(r,t.car,t.tune);
    if(!s.observed)return '<small>Garage not observed</small>';
    if(!s.cars.length)return '<small>No active matching model in observed garage</small>';
    return '<details class="rg-setup-match"><summary>'+s.cars.length+' owned candidate'+(s.cars.length===1?"":"s")+' · '+s.cars[0].confirmed+'/'+s.requirements.length+' key parts confirmed</summary>'+s.cars.map(c=>'<div><strong>'+esc(carName(c))+'</strong><ul>'+c.checks.map(q=>'<li>'+esc(q.label)+': <span class="rg-part-'+q.state+'">'+({confirmed:"Confirmed","not-listed":"Not listed",unverified:"Unverified"})[q.state]+'</span></li>').join("")+'</ul></div>').join("")+'</details>';
  }
  function tracksMarkup(){
    const query=config.search.trim().toLowerCase(),r=archive();
    const filtered=tracks.filter(t=>(config.filter==="All"||t.surface===config.filter) &&
      (!query || (t.name+" "+t.car+" "+t.surface+" "+readableTune(t.tune)).toLowerCase().includes(query)));
    if(!filtered.length)return '<p class="fine-print">No tracks match that filter.</p>';
    return '<div class="rg-track-scroll"><table class="rg-table rg-track-table"><thead><tr><th>Track</th><th>Terrain</th><th>Preferred car</th><th>Setup & critical parts</th><th>Owned match</th><th>Alternatives / notes</th></tr></thead><tbody>'+
      filtered.map(t=>'<tr><th>'+esc(t.name)+'<small>'+esc(t.miles)+' mi</small></th><td>'+esc(t.surface)+'</td>'+
        '<td><strong>'+esc(t.car)+'</strong></td><td><strong>'+esc(readableTune(t.tune))+'</strong><small>'+esc(partList(t.tune).join(" · "))+'</small></td>'+
        '<td>'+setupMarkup(t,r)+'</td><td>'+esc(t.note)+'</td></tr>').join("")+'</tbody></table></div>';
  }
  function wire(view){
    if(view.dataset.rgBound)return;
    view.dataset.rgBound="yes";
    const draw=()=>{if(location.hash==="#racing")view.innerHTML=render()+tornToolsGuide.contextLinks("racing");};
    const request=(route="racing",force=false)=>{if(tornGuideApi.isConnected())void tornGuideApi.loadPage(route,force).catch(()=>{}).finally(draw);};
    const updateHistory=()=>{const e=view.querySelector("[data-rg-history-results]");if(e)e.innerHTML=historyRows();};
    view.addEventListener("click",e=>{
      if(location.hash!=="#racing"||owner!==(tornGuideApi.state.identity?.id??"guest"))return;
      const b=e.target.closest('[data-workspace-route="racing"],[data-workspace-refresh="racing"],[data-rg-older],[data-rg-page],[data-rg-removed]');if(!b||b.disabled)return;
      if(b.dataset.workspaceTab&&tabs.some(x=>x[0]===b.dataset.workspaceTab)){preference().patch({tab:b.dataset.workspaceTab});page=0;draw();view.querySelector('[data-workspace-route="racing"][data-workspace-tab="'+currentTab()+'"]')?.focus({preventScroll:true});if(["overview","garage","tracks","history"].includes(currentTab()))request();}
      else if(b.hasAttribute("data-workspace-refresh")){tornWorkspace.beginRefresh(b);request("racing",true);}
      else if(b.hasAttribute("data-rg-removed")){preference().patch({showRemoved:preference().get().showRemoved!==true});draw();view.querySelector("[data-rg-removed]")?.focus({preventScroll:true});}
      else if(b.hasAttribute("data-rg-older")){b.disabled=true;request("raceHistory");}
      else if(b.dataset.rgPage){page+=Number(b.dataset.rgPage);updateHistory();}
    });
    const historyChange=e=>{if(location.hash!=="#racing"||owner!==(tornGuideApi.state.identity?.id??"guest"))return;const k=e.target.dataset.rgHistory;if(!["historyType","historyQuery"].includes(k))return;preference().patch({[k]:String(e.target.value).slice(0,120)});page=0;updateHistory();};
    view.addEventListener("change",historyChange);view.addEventListener("input",historyChange);
    view.addEventListener("change",event=>{
      const el=event.target;
      if(location.hash==="#racing"&&owner===(tornGuideApi.state.identity?.id??"guest")&&["earnedPoints","availablePoints"].includes(el.dataset.rgScenario)){
        const value=/^\d{1,12}$/.test(el.value)?el.value:"";
        el.value=value;preference().patch({[el.dataset.rgScenario]:value});
        const target=view.querySelector("[data-rg-scenario-result]");if(target)target.innerHTML=scenarioMarkup();
      }
      if(location.hash==="#racing"&&owner===(tornGuideApi.state.identity?.id??"guest")&&el.dataset.rgSpend&&["E","D","C","B"].includes(el.dataset.rgSpend)){
        const cls=el.dataset.rgSpend;
        config.spend[cls]=Math.min(475,Math.max(0,Math.floor(Number(el.value)||0)));
        el.value=config.spend[cls];const amount=config.spend[cls];preference().update(v=>({spend:{...v.spend,[cls]:amount}}));
        restorePrefs();for(const field of view.querySelectorAll("[data-rg-spend]"))field.value=config.spend[field.dataset.rgSpend];
        const target=view.querySelector("#rg-budget");
        if(target)target.innerHTML=scoreMarkup();
      }
    });
    view.addEventListener("click",event=>{
      const el=event.target.closest("[data-rg-filter]");
      if(!el||location.hash!=="#racing"||owner!==(tornGuideApi.state.identity?.id??"guest"))return;
      config.filter=el.dataset.rgFilter;preference().patch({surface:config.filter});
      for(const b of view.querySelectorAll("[data-rg-filter]")){b.classList.toggle("is-selected",b===el);b.setAttribute("aria-pressed",String(b===el));}
      view.querySelector("#rg-tracks").innerHTML=tracksMarkup();
    });
    view.addEventListener("input",event=>{
      if(location.hash!=="#racing"||owner!==(tornGuideApi.state.identity?.id??"guest")||!event.target.hasAttribute("data-rg-search"))return;
      config.search=event.target.value;preference().patch({search:config.search.slice(0,120)});
      view.querySelector("#rg-tracks").innerHTML=tracksMarkup();
    });
  }
  return {render,wire,currentTab,tracks,classes,config,budget,tracksMarkup,progressionGoal};
})();
