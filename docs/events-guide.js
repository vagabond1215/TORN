"use strict";
// Manual seasonal event companion. No game actions, network requests, or API credentials.
const tornEventsGuide=(()=>{
 const season="2026", first=season+"-12-19",last=season+"-12-31";
 const tabs=(typeof tornEventCatalog!=="undefined"?tornEventCatalog:require("./event-catalog.js")).entries.map(e=>[e.id,e.name]);
 const links=[
 ["Enter Christmas Town","https://www.torn.com/christmas_town.php#/"],
 ["Torn calendar / personal event times","https://www.torn.com/calendar.php"],
 ["Official Christmas Town wiki","https://wiki.torn.com/wiki/Christmas_Town"],
 ["Coupon reward pool","https://wiki.torn.com/wiki/Coupon_Exchange"],
 ["Beginner guide (2026)","https://www.torn.com/forums.php?p=threads&t=16525440"],
 ["Detailed guide and map walkthrough links","https://www.torn.com/forums.php?p=threads&t=16525562"],
 ["Additional strategy guide","https://www.torn.com/forums.php?p=threads&t=16525279"],
 ["Torn Report Christmas statistics (optional third party)","https://torn.report/christmas"],
 ["Snow Globe walkthrough compilation","https://www.torn.com/forums.php?p=threads&t=16525417"],
 ["Individual story-map walkthroughs","https://www.torn.com/forums.php?p=threads&t=16201437"],
 ["Combination chest strategy","https://www.torn.com/forums.php?p=threads&t=16439855"]
 ];
 const prep=[
 ["calendar","Check the in-game calendar and select a start time you can attend."],
 ["schedule","Plan a short daily visit and optional additional loot runs; coordinate travel and faction commitments."],
 ["inventory","Record existing coupons, bucks, keys and ornaments if returning."],
 ["maps","Bookmark an easy loot route, the official map and story-map walkthroughs."],
 ["plan","Decide whether to keep valuable rewards for training, sell later or save for future events."],
 ["rules","Check current Torn rules and event announcements; no automation required."]
 ];
 const daily=[["santa","Find Santa and claim the daily gift"],["present","Present Pick (60,24)"],["wheel","Spin the Wheel (83,21)"]];
 const games=[["wreath","Christmas Wreath","97,6","Spot decorations"],["ginger","Gingerbread Men","68,28","Catch cookies"],["hangman","Hangman","82,25","Guess the word"],["claws","Santa Claws","82,5","Find cats and dogs"],["snowball","Snowball Shooter","75,27","Hit the Grinch only"],["word","Word Fixer","73,11","Unscramble letters"],["garland","Garland Assemble","76,6","Connect the route"],["typing","Typocalypse","70,4","Type the falling words"]];
 const speed=[["Snowshoes",30],["Skis",85],["Snowboard",120],["Sleigh",270],["Snowmobile",495]];
 const globes=[["Tree","Christmas Town"],["Labyrinth","Chedburn Towers"],["Car","Kiss My Festivus 19"],["Gravestone","Holiday Terror"],["Sawmill","Stanley Hotel"],["House","Pokemon CT v2.0"],["Ship Wheel","Among Us"],["Gargoyle","DoggoQuest"],["Skates","Winter in Gatlin"],["Puzzle","Kidnapped Santa"],["Fairground","Maltese Snow Globe"],["Jail","Long Way From Home (discontinued; rare Santa drop)"],["Twinkle","Police Navidad"],["Industrial","Goblin King Quest"],["Scarecrow","Rickmas Torn"],["Ambulance","Christmystery Town"],["Seraphim","Legend of Torn (check current availability)"]];
 const spawn=[["Handgun",1],["SMG",2],["Shotgun",3],["Rifle",4],["Grenade",1],["Dagger",1],["Axe",1],["Chainsaw",2],["Crowbar",1],["Taser",2],["Sword",2],["Shrooms",1],["Cannabis",1],["Ninja Star",2],["Brick",1],["Rope",3],["Wreath",3],["Present",3],["Snowball",3],["Cat",3],["Gingerbread",3],["Word",3],["T",5],["O",5],["R",5],["N",5],["Garland",3],["Typing",3]];
 const utcDay=(at=Date.now())=>new Date(at).toISOString().slice(0,10);
 const validDay=d=>typeof d==="string"&&/^2026-12-(19|2[0-9]|3[01])$/.test(d);
 const defaultDay=(at=Date.now())=>{const d=utcDay(at);return d<first?first:d>last?last:d;};
 const timeValid=t=>typeof t==="string"&&/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(t);
 const whole=(v,max=999999999999)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=max?v:0;
 const object=v=>v&&typeof v==="object"&&!Array.isArray(v)?v:{};
 const marks=(v,ids)=>Object.fromEntries(ids.filter(id=>object(v)[id]===true).map(id=>[id,true]));
 const fields=["coupons","bucks","bronze","silver","gold"];
 function dayRecord(v){v=object(v);return {tasks:marks(v.tasks,daily.map(x=>x[0])),games:marks(v.games,games.map(x=>x[0])),coupons:whole(v.coupons,5),gifts:whole(v.gifts),chests:whole(v.chests),runs:whole(v.runs,100),lastRun:Number.isSafeInteger(v.lastRun)&&v.lastRun>0?v.lastRun:null};}
 function normalize(v){v=object(v);return {prep:marks(v.prep,prep.map(x=>x[0])),start:timeValid(v.start)?v.start:"",end:timeValid(v.end)?v.end:"",days:Object.fromEntries(Object.entries(object(v.days)).filter(([d])=>validDay(d)).map(([d,x])=>[d,dayRecord(x)])),balances:Object.fromEntries(fields.map(k=>[k,whole(object(v.balances)[k])])),globes:marks(v.globes,globes.map(x=>x[0])),speed:marks(v.speed,speed.map(x=>x[0])),spawn:marks(v.spawn,spawn.map(x=>x[0])),redeemed:v.redeemed===true};}
 function totals(v){const s=normalize(v),rows=Object.values(s.days);return {coupons:rows.reduce((n,x)=>n+x.coupons,0),gifts:rows.reduce((n,x)=>n+x.gifts,0),chests:rows.reduce((n,x)=>n+x.chests,0),runs:rows.reduce((n,x)=>n+x.runs,0),globes:Object.keys(s.globes).length,spawn:spawn.reduce((n,[id,b])=>n+(s.spawn[id]?b:0),0),speed:Object.keys(s.speed).length*5,remaining:speed.reduce((n,[id,b])=>n+(s.speed[id]?0:b),0)};}
 function phase(v,at=Date.now()){const s=normalize(v),day=utcDay(at),start=s.start?Date.parse(first+"T"+s.start+":00Z"):null,end=s.end?Date.parse(last+"T"+s.end+":00Z"):null;return day<first||(start!==null&&at<start)?"Preparation":day>last||(end!==null&&at>=end)?"Post-event":!s.start||!s.end?"Event window — verify personal times":"Event window";}
 function changeDay(v,day,edit){const s=normalize(v);if(!validDay(day))return s;s.days[day]=dayRecord(edit(dayRecord(s.days[day])));return s;}
 let pref,selected=null,owner=null,notice="",manual=null,pendingEvent=null;
 const P=()=>pref??=tornWorkspace.preference("events",tabs,{tab:"christmas",christmas2026:{},annualPrep:{},eventPlans:{},calculators:{},resourcePlan:{},resourcePlans:{},performance:{},guideExpanded:{}});
 function syncOwner(){const id=String(tornGuideApi.state.identity?.id??"guest");if(id!==owner){owner=id;selected=null;notice="";manual=null;pendingEvent=null;}}
 function activeEvent(rows=tornEventFocus.current()){syncOwner();return manual??tornEventFocus.preferred(rows)??P().get().tab;}
 function routeChanged(route){syncOwner();manual=route==="events"?pendingEvent:null;pendingEvent=null;selected=null;notice="";}
 const S=()=>{const s=normalize(P().get().christmas2026),w=tornEventFocus.current().find(x=>x.id==="christmas");return {...s,start:w?.exact?new Date(w.start).toISOString().slice(11,16):"",end:w?.exact?new Date(w.end).toISOString().slice(11,16):""};};
 const esc=x=>tornWorkspace.esc(x),panel=(t,b)=>tornWorkspace.panel(t,b);
 const link=([name,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>';
 const list=rows=>'<ul>'+rows.map(x=>'<li>'+x+'</li>').join("")+'</ul>';
 const metrics=rows=>'<div class="workspace-metrics">'+rows.map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div>';
 const check=(group,id,label,checked)=>'<label class="event-check"><input type="checkbox" data-event-group="'+esc(group)+'" data-event-id="'+esc(id)+'" '+(checked?'checked':'')+'> '+esc(label)+'</label>';
 const checks=(group,rows,values)=>'<div class="event-checks">'+rows.map(([id,label])=>check(group,id,label,values[id])).join("")+'</div>';
 const number=(name,label,v,max=999999999999)=>'<label>'+esc(label)+'<input type="number" name="'+name+'" min="0" max="'+max+'" step="1" value="'+v+'" required></label>';
 const form=(kind,body)=>'<form data-event-form="'+kind+'"><div class="event-fields">'+body+'</div><button class="button secondary" type="submit">Save</button></form>';
 const day=()=>selected??defaultDay();
 const visibleDay=view=>{const d=view.querySelector("[data-event-day]")?.value;return validDay(d)?d:day();};
 const timeLabel=at=>(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(at,false,true);
 function countdown(s,at=Date.now()){const p=phase(s,at),date=p==="Preparation"?first:last,slot=p==="Preparation"?s.start:s.end;if(p==="Post-event")return "Season closed";if(!slot)return "Set your personal event times in Preparation";const target=Date.parse(date+"T"+slot+":00Z"),minutes=Math.max(0,Math.ceil((target-at)/60000));return (p==="Preparation"?"Opens in ":"Closes in ")+Math.floor(minutes/1440)+"d "+Math.floor(minutes%1440/60)+"h "+minutes%60+"m · "+timeLabel(target);}
 function tick(){const status=document.querySelector("[data-event-focus-countdown]");if(status&&location.hash==="#events"){const rows=tornEventFocus.current(),id=status.dataset.eventFocusCountdown,next=activeEvent(rows);if(next!==id){const root=status.closest(".activity-workspace")?.parentElement;if(root){root.innerHTML=render();wire(root);return;}}const w=rows.find(x=>x.id===id),entry=tornEventCatalog.find(id);status.textContent=tornEventFocus.countdown(w);status.dataset.eventCountdownPhase=tornEventWalkthrough.phase(w);const inline=document.querySelector("[data-event-guide-countdown]"),intro=document.querySelector("[data-event-guide-intro]");if(id==="christmas"){const opening=tornEventWalkthrough.opening(w,status.textContent),suffix=document.querySelector("[data-event-guide-suffix]");if(inline)inline.textContent=opening.timer;if(intro)intro.textContent=opening.prefix;if(suffix)suffix.textContent=opening.suffix;}else{if(inline)inline.textContent=status.textContent;if(intro&&entry)intro.textContent=tornEventWalkthrough.intro(w,entry.name);}const period=document.querySelector("[data-event-period]");if(period&&entry)period.textContent=periodText(w,entry);}}
 function tracker(s){const d=day(),v=dayRecord(s.days[d]),t=totals(s),now=Date.now(),latest=Math.max(0,...Object.values(s.days).map(x=>x.lastRun??0)),next=latest?latest+6*3600000:null;
 return panel("Daily tracker · Torn City Time",'<label>Record day <input type="date" min="'+first+'" max="'+last+'" value="'+d+'" data-event-day></label> <button type="button" class="button secondary" data-event-today>Today / nearest event day</button>'+
 metrics([["Actual coupons",v.coupons+" / 5"],["Game wins",Object.keys(v.games).length+" / 8"],["Daily gifts",Object.keys(v.tasks).length+" / 3"],["Loot runs",v.runs],["Season coupons recorded",t.coupons]])+
 '')+
 panel("Daily gifts",checks("tasks",daily,v.tasks))+
 panel("Mini-games",checks("games",games.map(([id,name,coords,tip])=>[id,name+" ("+coords+") · "+tip]),v.games)+'<p class="fine-print">Coordinates refer to the official map. Win up to five coupon-paying games; other games can still be useful for bucks and ornaments.</p>')+
 panel("Loot runs and daily results",'<p>Last logged run: '+(latest?esc(timeLabel(latest)):"None")+'. '+(next?(now<next?"Suggested next run after "+esc(timeLabel(next)):"Suggested return window reached."):"")+'</p>'+
 '<button type="button" class="button secondary" data-event-run '+(d!==utcDay(now)||!validDay(d)||phase(s,now)==="Preparation"||phase(s,now)==="Post-event"?'disabled':'')+'>Log a loot run now</button>'+
 '<p class="fine-print">A six-to-eight hour break is a community estimate, not a guaranteed cooldown. Shorten or skip a run if loot dries up; no need to disrupt sleep.</p>'+
 form("day",number("coupons","Coupons actually received",v.coupons,5)+number("gifts","Mystery gifts collected",v.gifts)+number("chests","Chests opened",v.chests)+number("runs","Loot runs completed",v.runs,100)))+
 panel("Current balances",form("balance",fields.map(k=>number(k,({coupons:"Prize Coupons",bucks:"Christmas Bucks",bronze:"Bronze keys",silver:"Silver keys",gold:"Gold keys"})[k],s.balances[k])).join(""))+
 '');}
 function collection(s){const t=totals(s),next=speed.find(([id])=>!s.speed[id]);return panel("Permanent progression",metrics([["Known globe bonus","+"+t.globes+"%"],["Tracked spawn ornament bonus","+"+t.spawn+"%"],["Tracked total spawn bonus","+"+(t.globes+t.spawn)+"%"],["Walk speed","+"+t.speed+"%"]])+'')+
 panel("Speed ornaments",checks("speed",speed.map(([id,cost])=>[id,id+" · "+cost+" bucks · +5%"]),s.speed)+'<p>Remaining cost: '+t.remaining.toLocaleString("en-US")+' bucks. '+(next?"Next inexpensive upgrade: "+esc(next[0])+" ("+next[1]+" bucks). "+(s.balances.bucks>=next[1]?"Recorded balance is enough.":"Save toward the cost."):"All five tracked.")+'</p><p>Reserve bucks for upgrades if you plan to return in future years.</p>')+
 panel("Snow Globes",checks("globes",globes.map(([id,map])=>[id,id+" · "+map+" · +1%"]),s.globes)+'<p>Check current map availability in game; removed maps may have rare Santa rewards. Walkthroughs: '+link(links[8])+" · "+link(links[9])+'</p>')+
 panel("Known spawn ornaments",checks("spawn",spawn.map(([id,b])=>[id,id+" · +"+b+"%"]),s.spawn)+'<p>Earn through Santa, chests and mini-games; check your actual collection. '+link(links[2])+'</p>');}
 const fold=(id,title,body,open=false)=>body?'<details class="event-fold" data-event-fold="'+id+'" '+(open?"open":"")+' ><summary>'+esc(title)+'</summary><div>'+body+'</div></details>':"";
 const dateLabel=n=>(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(n,false,true);
 const periodText=(w,entry)=>w?(w.exact?dateLabel(w.start)+" – "+dateLabel(w.end):(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).day(w.start)+" – "+(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).day(w.end)):entry.window;
 function render(){syncOwner();const prefs=P().get(),rows=tornEventFocus.current(),tab=activeEvent(rows),s=S(),entry=tornEventCatalog.find(tab)??tornEventCatalog.find("christmas"),w=rows.find(x=>x.id===entry.id),ct=entry.id==="christmas",calcs=tornEventCalculators.render(prefs.calculators,entry.id);
 const prepHtml=panel("Preparation",tornEventFocus.preparation(entry,prefs.annualPrep));
 const supply=tornEventPlanner.render(prefs.eventPlans,entry.id,w);
 const resource=["halloween","elimination","valentine","population","tiger","caffeine"].includes(entry.id)?tornEventResources.render(prefs.resourcePlans?.[entry.id],w):"";
 const guideBody=ct?tornEventWalkthrough.christmas(w,tornEventFocus.countdown(w),tornEventFocus.preparation(entry,prefs.annualPrep),check("end","redeemed","Reviewed coupon exchange / carryover decision",s.redeemed)):tornEventWalkthrough.other(entry,w,tornEventFocus.countdown(w),tornEventCatalog.goUrl(entry.id),[...(calcs?["calculators"]:[]),...(resource?["resources"]:[])]);
 const guideHtml=fold("guide",ct?"Christmas Town guide":"Guide",guideBody,tornEventFocus.guideOpen(prefs.guideExpanded,entry.id));
 const body=guideHtml+(notice?'<p role="status">'+esc(notice)+'</p>':"")+(ct?"":prepHtml)+supply+(ct?fold("daily","Daily gifts, games & loot",tracker(s),w?.exact&&Date.now()>=w.start&&Date.now()<w.end)+fold("collection","Collection & upgrades",collection(s))+fold("tools","Chest solver & loot calculator",tornChristmasTools.render()):"")+(calcs?fold("calculators","Calculators",calcs):"")+fold("resources","Resource schedule",resource)+fold("performance","Performance & history",tornEventPerformance.render(prefs.performance,entry.id));
 const select='<div class="panel-heading faction-management-titlebar event-selector-bar"><h1 id="topic-title" tabindex="-1" class="sr-only">Events</h1><div class="event-selector-control"><select id="event-selector" aria-label="Choose event" data-event-selector>'+tabs.map(([id,label])=>'<option value="'+esc(id)+'" '+(id===entry.id?"selected":"")+'>'+esc(label)+'</option>').join("")+'</select><span class="event-selector-chevron" aria-hidden="true"></span></div><a class="event-go" href="'+esc(tornEventCatalog.goUrl(entry.id))+'" target="_blank" rel="noopener noreferrer" aria-label="Go to '+esc(entry.name)+' in Torn" title="Open in Torn">GO</a><div class="event-selector-timing"><strong data-event-period>'+esc(periodText(w,entry))+'</strong><span data-event-focus-countdown="'+entry.id+'" data-event-countdown-phase="'+tornEventWalkthrough.phase(w)+'">'+esc(tornEventFocus.countdown(w))+'</span></div><div class="faction-management-actions">'+tornWorkspace.refreshButton("Events",'data-workspace-refresh="events"',{allowed:tornGuideApi.isConnected(),connected:tornGuideApi.isConnected(),busy:tornGuideApi.state.loading})+'</div></div>';
 return '<div class="activity-workspace">'+select+'<div class="activity-workspace-content event-workspace">'+body+'</div></div>';
 }
 function resourceP(){const id=activeEvent();return {get:()=>({resourcePlan:P().get().resourcePlans?.[id]}),patch:v=>P().update(s=>({resourcePlans:{...s.resourcePlans,[id]:v.resourcePlan}}))};}
 function homeActions(now=Date.now()){return tornEventFocus.due(tornEventFocus.current(now),P().get().annualPrep,tornEventCatalog,now);}
 function openEvent(id){syncOwner();if(tornEventCatalog.find(id)){pendingEvent=id;P().patch({tab:id});}}
 function wire(view){if(view.dataset.eventsBound)return;view.dataset.eventsBound="1";const active=()=>location.hash==="#events";
 const draw=focus=>{if(!active())return;const oldId=view.querySelector("[data-event-selector]")?.value,opened=[...view.querySelectorAll("[data-event-fold][open]")].map(x=>x.dataset.eventFold).filter(id=>id!=="guide"),extras=[...view.querySelectorAll(".event-guide-extra")].map(x=>x.open);view.innerHTML=render();if(oldId===activeEvent()){for(const x of view.querySelectorAll("[data-event-fold]"))if(opened.includes(x.dataset.eventFold))x.open=true;[...view.querySelectorAll(".event-guide-extra")].forEach((x,i)=>x.open=extras[i]??false);}if(focus)view.querySelector(focus)?.focus({preventScroll:true});};
 // Capture the native details toggle; never persist a detached or stale event.
 view.addEventListener("toggle",e=>{const el=e.target;if(!active()||!el.matches?.('[data-event-fold="guide"]')||!el.isConnected||!view.contains(el))return;const id=view.querySelector("[data-event-selector]")?.value;if(!tornEventCatalog.find(id)||id!==activeEvent())return;const open=el.open;if(tornEventFocus.guideOpen(P().get().guideExpanded,id)!==open)P().update(v=>({guideExpanded:{...v.guideExpanded,[id]:open}}));},true);
 view.addEventListener("click",e=>{if(!active())return;const b=e.target.closest("[data-event-jump]");if(!b||!["daily","collection","tools","calculators","resources","performance"].includes(b.dataset.eventJump))return;const section=view.querySelector('[data-event-fold="'+b.dataset.eventJump+'"]');if(!section)return;section.open=true;section.querySelector("summary")?.focus({preventScroll:true});section.scrollIntoView({block:"start",behavior:"auto"});});
 tornChristmasTools.wire(view,draw);
 tornEventPlanner.wire(view,draw,P);
 tornEventCalculators.wire(view,draw,P);
 tornEventResources.wire(view,draw,resourceP);
 tornEventPerformance.wire(view,draw,P);
 view.addEventListener("click",async e=>{const b=e.target.closest("[data-workspace-refresh=events]");if(!active()||!b||b.disabled)return;b.disabled=true;try{await tornGuideApi.loadPage("eventPlanner",true);}finally{if(active())draw();}});
 function update(edit){const ok=P().update(v=>({christmas2026:normalize(edit(normalize(v.christmas2026)))}));notice=ok?"Saved locally.":"Storage unavailable; changes may not survive reload.";}
 view.addEventListener("click",e=>{if(!active())return;const b=e.target.closest("[data-event-today],[data-event-run]");if(!b||b.disabled)return;if(b.hasAttribute("data-event-today")){selected=defaultDay();draw("[data-event-day]");}
 else if(b.hasAttribute("data-event-run")){const now=Date.now(),d=visibleDay(view);if(d!==utcDay(now)||!validDay(d)||["Preparation","Post-event"].includes(phase(S(),now)))return;update(s=>changeDay(s,d,x=>({...x,runs:Math.min(100,x.runs+1),lastRun:now})));draw("[data-event-run]");}});
 view.addEventListener("change",e=>{if(!active())return;const el=e.target;if(el.matches("[data-event-selector]")){if(tornEventCatalog.find(el.value)){manual=el.value;P().patch({tab:manual});selected=null;notice="";view.innerHTML=render();view.querySelector("[data-event-selector]")?.focus({preventScroll:true});}return;}if(el.matches("[data-event-catalog]")){const id=el.dataset.eventCatalog,i=Number(el.dataset.eventStep),entry=tornEventCatalog.find(id),checked=el.checked;if(!entry||!Number.isInteger(i)||i<0||i>=entry.prep.length)return;const ok=P().update(v=>{const p=tornEventCatalog.normalize(v.annualPrep);p[id]={...p[id],[i]:checked};return {annualPrep:p};});notice=ok?"Saved locally.":"Storage unavailable; changes may not survive reload.";draw('[data-event-catalog="'+id+'"][data-event-step="'+i+'"]');return;}if(el.matches("[data-event-day]")){if(validDay(el.value)){selected=el.value;draw("[data-event-day]");}return;}if(!el.matches("[data-event-group]"))return;const group=el.dataset.eventGroup,id=el.dataset.eventId,checked=el.checked,d=visibleDay(view);
 update(s=>{if(group==="tasks"||group==="games")return changeDay(s,d,x=>({...x,[group]:{...x[group],[id]:checked}}));if(group==="end")return {...s,redeemed:checked};if(["prep","globes","speed","spawn"].includes(group))return {...s,[group]:{...s[group],[id]:checked}};return s;});
 const focus=[...view.querySelectorAll("[data-event-group]")].find(x=>x.dataset.eventGroup===group&&x.dataset.eventId===id);const index=[...view.querySelectorAll("[data-event-group]")].indexOf(focus);draw();view.querySelectorAll("[data-event-group]")[index]?.focus({preventScroll:true});});
 view.addEventListener("submit",e=>{if(!active()||!e.target.matches("[data-event-form]"))return;e.preventDefault();const kind=e.target.dataset.eventForm,d=visibleDay(view),f=new FormData(e.target);if(kind==="day"||kind==="balance"){const keys=kind==="day"?["coupons","gifts","chests","runs"]:fields,next={};for(const k of keys){const raw=f.get(k),v=Number(raw),max=kind==="day"&&k==="coupons"?5:kind==="day"&&k==="runs"?100:999999999999;if(raw===null||String(raw).trim()===""||!Number.isSafeInteger(v)||v<0||v>max){notice="Enter valid nonnegative whole numbers.";draw();return;}next[k]=v;}update(s=>kind==="day"?changeDay(s,d,x=>({...x,...next})):({...s,balances:next}));}draw('[data-event-form="'+kind+'"] button');});
 }
 return {render,wire,tick,normalize,totals,phase,changeDay,defaultDay,validDay,dayRecord,countdown,homeActions,openEvent,routeChanged};
})();
if(typeof module!=="undefined")module.exports=tornEventsGuide;
