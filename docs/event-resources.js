"use strict";
// Scenario forecast only: independent of actual consumption and no game actions.
const tornEventResources=(()=>{
 const H=3600000,D=24*H,M=60000;
 const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 const time=s=>{if(typeof s!=="string"||!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(s))return null;const n=Date.parse(s+"Z");return Number.isFinite(n)&&new Date(n).toISOString().slice(0,16)===s?n:null;};
 const stamp=n=>new Date(n).toISOString().slice(0,16).replace("T"," ")+" TCT";
 const inputTime=n=>new Date(n).toISOString().slice(0,16);
 const ceilMinute=n=>Math.ceil(n/M)*M;
 const defs={start:"",end:"",held:0,xanax:0,drug:0,interval:480,buffer:60,cap:100,points:0,refillCost:30,todayRefill:"unknown",booster:0,boosterCap:1440,boosterCost:120,boosters:0,boosterEnergy:0,attackCost:25};
 const ranges={held:[0,1000],xanax:[0,1000],drug:[0,10080],interval:[480,1440],buffer:[0,1440],cap:[1,1000],points:[0,1000000],refillCost:[1,1000],booster:[0,10080],boosterCap:[1,2880],boosterCost:[1,2880],boosters:[0,1000],boosterEnergy:[0,1000],attackCost:[1,1000]};
 function normalize(v){const out={...defs};for(const [k,[lo,hi]] of Object.entries(ranges))if(int(v?.[k],lo,hi))out[k]=v[k];for(const k of ["start","end"])if(time(v?.[k])!==null)out[k]=v[k];if(["unknown","used","unused"].includes(v?.todayRefill))out.todayRefill=v.todayRefill;return out;}
 function forecast(p,now=Date.now()){
  if(!p||Object.entries(ranges).some(([k,[lo,hi]])=>!int(p[k],lo,hi))||!["unknown","used","unused"].includes(p.todayRefill))return null;
  const start=time(p.start),end=time(p.end),asOf=ceilMinute(now);
  if(start===null||end===null||start<asOf||end<=start||end-start>14*D||start-now>90*D)return null;
  const cutoff=start-p.buffer*M,ready=asOf+p.drug*M,interval=p.interval*M;
  // Latest feasible full stack doses, assuming held energy is preserved and no natural gain is credited.
  const want=Math.ceil((1000-p.held)/250),fit=Math.max(0,Math.floor((cutoff-ready)/interval)),n=Math.min(want,fit,p.xanax),stack=[];
  for(let i=0;i<n;i++)stack.push({at:cutoff-(n-i)*interval,kind:"stack",label:"Pre-event Xanax",energy:Math.min(1000,p.held+(i+1)*250)});
  const openingEnergy=Math.min(1000,p.held+n*250),drugClear=n?cutoff:ready;
  let eventX=[],next=Math.max(start,drugClear);
  for(let i=0;i<p.xanax-n&&next<end;i++,next+=interval)eventX.push({at:next,kind:"drug",label:"Event Xanax",energy:250});
  // Refill fills to natural cap; estimate full gain only if empty when used.
  const refill=[];let points=p.points;
  for(let day=Math.floor(start/D)*D;day<end;day+=D){
   if(day===Math.floor(now/D)*D&&p.todayRefill!=="unused")continue;
   if(points<p.refillCost)break;points-=p.refillCost;
   refill.push({at:Math.max(start,day),kind:"refill",label:"Daily refill opportunity (after spending energy)",energy:p.cap});
  }
  // Conservative booster debt model: require full item cooldown to fit within cap.
  const boost=[];let at=start,debt=Math.max(0,p.booster*M-(start-asOf)),cap=p.boosterCap*M,cost=p.boosterCost*M;
  if(cost<=cap)for(let i=0;i<p.boosters;i++){
   const wait=Math.max(0,debt+cost-cap);at+=wait;debt-=wait;if(at>=end)break;debt+=cost;
   boost.push({at,kind:"booster",label:"Booster opportunity",energy:p.boosterEnergy});
  }
  const rows=[...stack,...eventX,...refill,...boost].sort((a,b)=>a.at-b.at),extra=eventX.length*250+refill.length*p.cap+boost.length*p.boosterEnergy;
  return {start,end,cutoff,openingEnergy,drugClear,stack,eventX,refill,boost,rows,extra,total:openingEnergy+extra,actions:Math.floor((openingEnergy+extra)/p.attackCost),pointsRemaining:points,shortfall:Math.max(0,want-n),openingDrugReady:drugClear<=start};
 }
 function overlaps(rows,commitments,interval=480){
  const active=(Array.isArray(commitments)?commitments:[]).filter(x=>x&&Number.isFinite(x.start)&&Number.isFinite(x.end)&&x.end>=x.start&&(x.blocking||["war","travel","oc","racing","rehab"].includes(x.kind)));
  return rows.flatMap(r=>active.filter(x=>r.at<=x.end&&(r.kind==="stack"||r.kind==="drug"?r.at+interval*M>x.start:r.at>=x.start)).map(x=>({at:r.at,action:r.label,commitment:String(x.title??x.kind),kind:x.kind})));
 }
 function commitmentRows(now,end){
  const rows=[...tornActivityScheduler.events(),...tornActivityScheduler.externalEvents(now)];
  const st=tornGuideApi.state,w=st.data?.factionWars?.wars?.ranked,s=Number(w?.start)*1000,e=Number(w?.end)*1000;
  if(Number.isFinite(s)&&s>0&&!(Number(w?.winner)>0)&&(!e||e>now))rows.push({kind:"war",title:"Ranked war (last observed; verify freshness)",start:s,end:e>0?e:end,blocking:true});
  return rows;
 }
 const esc=x=>tornWorkspace.esc(x),panel=(t,b)=>tornWorkspace.panel(t,b),fmt=x=>x.toLocaleString("en-US");
 const number=(k,label,v)=>'<label>'+esc(label)+'<input name="'+k+'" type="number" min="'+ranges[k][0]+'" max="'+ranges[k][1]+'" step="1" required value="'+v+'"></label>';
 const datetime=(k,label,v)=>'<label>'+esc(label)+' (TCT)<input type="datetime-local" name="'+k+'" required value="'+esc(v)+'"></label>';
 const fresh=(info,now,age=300000)=>Number.isSafeInteger(info?.at)&&info.at>0&&info.at<=now&&now-info.at<=age&&!info.error&&!info.failure;
 function observations(st,info,now=Date.now()){
  const bars=st.data?.bars?.bars??st.data?.bars,cd=st.data?.cooldowns?.cooldowns??st.data?.cooldowns,ref=st.data?.refills?.refills??st.data?.refills,inv=st.inventory?.Drug,patch={};
  if(fresh(info("bars"),now)&&int(bars?.energy?.current,0,1000)&&int(bars?.energy?.maximum,1,1000)){patch.held=bars.energy.current;patch.cap=bars.energy.maximum;}
  const remaining=k=>{const c=cd?.[k],v=typeof c==="object"?c?.remaining??c?.time_left:c;return Number.isFinite(v)&&v>=0?Math.max(0,Math.ceil((v*1000-(now-info("cooldowns").at))/M)):null;};
  if(fresh(info("cooldowns"),now))for(const k of ["drug","booster"]){const v=remaining(k);if(int(v,0,10080))patch[k]=v;}
  const used=ref?.energy_refill_used??ref?.energy?.used,ri=info("refills");
  if(fresh(ri,now,D)&&Math.floor(ri.at/D)===Math.floor(now/D)&&typeof used==="boolean")patch.todayRefill=used?"used":"unused";
  const ii=info("inventory:Drug");if(fresh(ii,now,900000)&&ii.coverage==="page-end"&&Array.isArray(inv)&&inv.every(x=>x&&typeof x.name==="string"&&int(x.amount,0,1000000))){const n=inv.filter(x=>x.name==="Xanax").reduce((s,x)=>s+x.amount,0);if(int(n,0,1000))patch.xanax=n;}
  return patch;
 }
 let owner=null,notice="",busy=false;
 function scope(){const id=String(tornGuideApi.state.identity?.id??"guest");if(id!==owner){owner=id;notice="";busy=false;}return id;}
 function render(raw){scope();const p=normalize(raw),now=Date.now(),v=forecast(p,now),connected=tornGuideApi.isConnected(),obs=connected?observations(tornGuideApi.state,k=>tornGuideApi.sourceInfo(k),now):{},conf=v?overlaps(v.rows,commitmentRows(now,v.end),p.interval):[];
 const table=v?'<div class="workspace-table-wrap"><table class="crime-table workspace-table"><thead><tr><th>Time (TCT)</th><th>Opportunity</th><th>Energy</th></tr></thead><tbody>'+v.rows.slice(0,200).map(r=>'<tr><td>'+esc(stamp(r.at))+'</td><td>'+esc(r.label)+'</td><td>'+r.energy+'</td></tr>').join("")+'</tbody></table></div>'+(v.rows.length>200?'<p>First 200 opportunities shown.</p>':""):"";
 return panel("Event resource schedule",'<p>Choose a confirmed future event window and review assumptions. This is a proposal, not a game instruction or commitment. Christmas Town itself does not need energy stacking.</p>'+(notice?'<p role="status">'+esc(notice)+'</p>':"")+
 '<div class="attack-actions"><button type="button" class="button secondary" data-event-resource-refresh '+(!connected||busy?"disabled":"")+'>Refresh energy, cooldowns, refills and war</button><button type="button" class="button secondary" data-event-resource-drugs '+(!connected||busy?"disabled":"")+'>Refresh drug inventory</button><button type="button" class="button secondary" data-event-resource-import '+(!Object.keys(obs).length||busy?"disabled":"")+'>Import fresh observations</button></div>'+(connected?["bars","cooldowns","refills","inventory:Drug","factionWars"].map(k=>tornWorkspace.apiSource(k,k)).join(""):"")+
 '<form data-event-resource-form><div class="event-fields">'+datetime("start","Opening",p.start)+datetime("end","Closing",p.end)+number("held","Energy held now (assumed preserved)",p.held)+number("xanax","Xanax available for this plan",p.xanax)+number("drug","Drug cooldown remaining (min)",p.drug)+number("interval","Assumed Xanax interval (min, ≥480)",p.interval)+number("buffer","Drug clearance buffer before opening (min)",p.buffer)+number("cap","Natural energy cap",p.cap)+number("points","Points budget for refills",p.points)+number("refillCost","Points per refill (verify in game)",p.refillCost)+'<label>Today’s energy refill<select name="todayRefill">'+["unknown","used","unused"].map(x=>'<option '+(x===p.todayRefill?"selected":"")+'>'+x+'</option>').join("")+'</select></label>'+number("booster","Booster cooldown remaining (min)",p.booster)+number("boosterCap","Effective booster cooldown cap (min)",p.boosterCap)+number("boosterCost","Effective cooldown per booster (min)",p.boosterCost)+number("boosters","Boosters available for event",p.boosters)+number("boosterEnergy","Energy per booster incl. verified bonus",p.boosterEnergy)+number("attackCost","Energy per action",p.attackCost)+'</div><button type="submit" class="button secondary">Save and forecast</button></form><p class="fine-print">Max 14-day event, within 90 days. Recheck current energy, stock, cooldowns and points whenever time passes. No natural regeneration is credited. Refill and booster estimates assume you spend energy first; no overdose, addiction, travel, caps during combat, affordability of drugs, or exact availability simulated.</p><p><a href="https://wiki.torn.com/wiki/Energy" target="_blank" rel="noopener noreferrer">Energy rules</a> · <a href="https://wiki.torn.com/wiki/Drugs" target="_blank" rel="noopener noreferrer">Drug rules</a> · <a href="https://wiki.torn.com/wiki/Item_Cooldowns" target="_blank" rel="noopener noreferrer">Cooldown rules</a></p>')+
 panel("Forecast",v?'<div class="workspace-metrics">'+[["Start stacking",v.stack.length?stamp(v.stack[0].at):"No doses fit"],["Opening energy",fmt(v.openingEnergy)+" E"],["Stack doses",v.stack.length],["Additional event doses",v.eventX.length],["Refill opportunities",v.refill.length],["Booster opportunities",v.boost.length],["Potential total (excluding natural)",fmt(v.total)+" E"],["Potential actions",fmt(v.actions)],["Points remaining",fmt(v.pointsRemaining)]].map(([k,x])=>'<div><small>'+esc(k)+'</small><strong>'+esc(x)+'</strong></div>').join("")+'</div><p>'+(!v.openingDrugReady?"Existing drug cooldown may extend into the event. ":"")+(v.shortfall?"Full stack not achievable under supplied constraints; "+v.shortfall+" more doses would be needed.":"Stack target fits the assumptions.")+'</p>'+table:"<p>Enter valid future TCT opening and closing times to calculate opportunities.</p>")+
 panel("Schedule conflicts",v?(conf.length?'<p>Review these possible conflicts before committing resources. Forecast does not move or approve actions automatically.</p><ul>'+conf.slice(0,100).map(x=>'<li>'+esc(stamp(x.at))+' · '+esc(x.action)+' · '+esc(x.commitment)+'</li>').join("")+'</ul>':'<p>No conflicts found in available manual and API commitments. Missing or stale observations do not establish availability.</p>'):"<p>Calculate a forecast first.</p>")+'<p><a href="#calendar">Open companion Calendar</a> · <a href="#inventory">Inventory</a></p>';
 }
 function wire(view,draw,P){if(view.dataset.eventResourcesBound)return;view.dataset.eventResourcesBound="1";const active=()=>location.hash==="#events"&&!!view.querySelector("[data-event-resource-form]"),save=p=>P().patch({resourcePlan:normalize(p)});
 view.addEventListener("submit",e=>{if(!active()||!e.target.matches("[data-event-resource-form]"))return;e.preventDefault();const fd=new FormData(e.target),p={start:String(fd.get("start")),end:String(fd.get("end")),todayRefill:String(fd.get("todayRefill"))};for(const k of Object.keys(ranges)){const v=String(fd.get(k)??"").trim();p[k]=v?Number(v):NaN;}if(!forecast(p)){notice="Enter valid future TCT dates and quantities.";const msg=e.target.querySelector("[data-resource-error]");if(msg)msg.textContent=notice;else {const el=document.createElement("p");el.setAttribute("role","status");el.dataset.resourceError="1";el.textContent=notice;e.target.append(el);}return;}notice=save(p)?"Resource scenario saved locally.":"Storage unavailable.";draw();});
 view.addEventListener("click",async e=>{if(!active())return;const b=e.target.closest("[data-event-resource-refresh],[data-event-resource-drugs],[data-event-resource-import]");if(!b||b.disabled||busy||!tornGuideApi.isConnected())return;const form=view.querySelector("[data-event-resource-form]"),dirty=[...form.querySelectorAll("input,select")].some(x=>x.tagName==="SELECT"?[...x.options].some(o=>o.selected!==o.defaultSelected):x.value!==x.defaultValue);if(dirty&&!window.confirm("Discard unsaved scenario edits and continue?"))return;const id=scope();
 if(b.hasAttribute("data-event-resource-import")){const p=observations(tornGuideApi.state,k=>tornGuideApi.sourceInfo(k));notice=Object.keys(p).length?(save({...normalize(P().get().resourcePlan),...p})?"Fresh observations imported; confirm other assumptions.":"Storage unavailable."):"No fresh observations available.";draw();return;}
 busy=true;draw();try{const result=b.hasAttribute("data-event-resource-drugs")?await tornGuideApi.loadInventory("Drug",true):await tornGuideApi.loadPage("eventResources",true);if(scope()===id)notice=result?.failures?"Refresh incomplete; check source timestamps.":"Refresh requested; import observations explicitly.";}catch{if(scope()===id)notice="Refresh failed; previous data may remain.";}finally{if(scope()===id){busy=false;if(active())draw();}}});
 }
 return {normalize,forecast,overlaps,observations,render,wire};
})();
if(typeof module!=="undefined")module.exports=tornEventResources;
