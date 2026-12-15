"use strict";
// Manual seasonal event companion. No game actions, network requests, or API credentials.
const tornEventsGuide=(()=>{
 const season="2026", first=season+"-12-19",last=season+"-12-31";
 const tabs=tornEventCatalog.entries.map(e=>[e.id,e.name]);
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
 let pref,selected=null,owner=null,notice="";
 const P=()=>pref??=tornWorkspace.preference("events",tabs,{tab:"christmas",christmas2026:{},annualPrep:{},eventPlans:{},calculators:{},resourcePlan:{},resourcePlans:{},performance:{}});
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
 const timeLabel=at=>new Date(at).toISOString().slice(0,16).replace("T"," ")+" TCT";
 function countdown(s,at=Date.now()){const p=phase(s,at),date=p==="Preparation"?first:last,slot=p==="Preparation"?s.start:s.end;if(p==="Post-event")return "Season closed";if(!slot)return "Set your personal event times in Preparation";const target=Date.parse(date+"T"+slot+":00Z"),minutes=Math.max(0,Math.ceil((target-at)/60000));return (p==="Preparation"?"Opens in ":"Closes in ")+Math.floor(minutes/1440)+"d "+Math.floor(minutes%1440/60)+"h "+minutes%60+"m · "+timeLabel(target);}
 function tick(){const status=document.querySelector("[data-event-focus-countdown]");if(status&&location.hash==="#events"){const w=tornEventFocus.current().find(x=>x.id===status.dataset.eventFocusCountdown);status.textContent=tornEventFocus.countdown(w);}}
 function overview(s){const t=totals(s);return panel("Christmas Town · 19–31 December 2026",metrics([["Status",phase(s)],["Coupons recorded",t.coupons],["Loot runs",t.runs],["Globes tracked",t.globes+" / "+globes.length],["Movement bonus","+"+t.speed+"%"]])+
 '<p data-event-countdown role="status">'+esc(countdown(s))+'</p><p>Seasonal exploration, free rewards and long-term upgrades. Prepare now, start when your personal event slot opens, and revisit each TCT day. Dates are published; exact personal times must be checked in Torn.</p><p>'+link(links[0])+' · '+link(links[1])+'</p><p class="fine-print">Manual tracker; not live game data. New mechanics may be announced at launch.</p>')+
 panel("Your event timeline",list(["Before December 19: confirm your slot, bookmark maps and plan your availability.","At opening: claim daily rewards, finish five coupon-earning games, then start exploring.","During the event: revisit daily, prioritize permanent bonuses and space out loot runs.","Before your personal closing time on December 31: verify balances and decide whether to redeem or carry forward coupons.","After the event: review actual sale prices, keep useful items and record upgrades for next year."]))+
 panel("Start here",'<div class="attack-actions">'+tabs.filter(([id])=>id!=="overview").map(([id,label])=>'<button type="button" class="button secondary" data-workspace-route="events" data-workspace-tab="'+id+'">'+esc(label)+'</button>').join("")+'</div>');}
 function preparation(s){return panel("Prepare before opening",checks("prep",prep,s.prep))+
 panel("Personal event times (TCT)",'<p>Copy your exact start and end times from the game calendar. No default midnight opening is assumed.</p><p>'+link(links[1])+'</p>'+form("slot",'<label>December 19 start<input type="time" name="start" value="'+esc(s.start)+'"></label><label>December 31 end<input type="time" name="end" value="'+esc(s.end)+'"></label>')+
 '<p class="fine-print">TCT is UTC. Daily resets are separate from the personal event start/end slot.</p>')+
 panel("Preparation priorities",list(["No need to stockpile energy or nerve for the town itself. Save ordinary training resources for your regular routine.","Keep travel short enough to be available for your event slot and daily visits.","Do not buy gear just for this event; permanent CT upgrades use event bucks.","Use a familiar map and avoid gambling your loot."]));}
 function tracker(s){const d=day(),v=dayRecord(s.days[d]),t=totals(s),now=Date.now(),latest=Math.max(0,...Object.values(s.days).map(x=>x.lastRun??0)),next=latest?latest+6*3600000:null;
 return panel("Daily tracker · Torn City Time",'<label>Record day <input type="date" min="'+first+'" max="'+last+'" value="'+d+'" data-event-day></label> <button type="button" class="button secondary" data-event-today>Today / nearest event day</button>'+
 metrics([["Actual coupons",v.coupons+" / 5"],["Game wins",Object.keys(v.games).length+" / 8"],["Daily gifts",Object.keys(v.tasks).length+" / 3"],["Loot runs",v.runs],["Season coupons recorded",t.coupons]])+
 '<p class="fine-print">Select past dates to review or correct entries. New TCT dates have separate records. Record coupons actually awarded; game checkmarks do not automatically award them.</p>')+
 panel("Daily gifts",checks("tasks",daily,v.tasks))+
 panel("Mini-games",checks("games",games.map(([id,name,coords,tip])=>[id,name+" ("+coords+") · "+tip]),v.games)+'<p class="fine-print">Coordinates refer to the official map. Win up to five coupon-paying games; other games can still be useful for bucks and ornaments.</p>')+
 panel("Loot runs and daily results",'<p>Last logged run: '+(latest?esc(timeLabel(latest)):"None")+'. '+(next?(now<next?"Suggested next run after "+esc(timeLabel(next)):"Suggested return window reached."):"")+'</p>'+
 '<button type="button" class="button secondary" data-event-run '+(d!==utcDay(now)||!validDay(d)||phase(s,now)==="Preparation"||phase(s,now)==="Post-event"?'disabled':'')+'>Log a loot run now</button>'+
 '<p class="fine-print">A six-to-eight hour break is a community estimate, not a guaranteed cooldown. Shorten or skip a run if loot dries up; no need to disrupt sleep.</p>'+
 form("day",number("coupons","Coupons actually received",v.coupons,5)+number("gifts","Mystery gifts collected",v.gifts)+number("chests","Chests opened",v.chests)+number("runs","Loot runs completed",v.runs,100)))+
 panel("Current balances",form("balance",fields.map(k=>number(k,({coupons:"Prize Coupons",bucks:"Christmas Bucks",bronze:"Bronze keys",silver:"Silver keys",gold:"Gold keys"})[k],s.balances[k])).join(""))+
 '<p class="fine-print">Balances are manual snapshots, separate from daily totals. Include any carryover and update after spending.</p>');}
 function collection(s){const t=totals(s),next=speed.find(([id])=>!s.speed[id]);return panel("Permanent progression",metrics([["Known globe bonus","+"+t.globes+"%"],["Tracked spawn ornament bonus","+"+t.spawn+"%"],["Tracked total spawn bonus","+"+(t.globes+t.spawn)+"%"],["Walk speed","+"+t.speed+"%"]])+'<p class="fine-print">Mark only items you own. This is the sum of documented bonuses, not a live character stat. New or undocumented ornaments are not included.</p>')+
 panel("Speed ornaments",checks("speed",speed.map(([id,cost])=>[id,id+" · "+cost+" bucks · +5%"]),s.speed)+'<p>Remaining cost: '+t.remaining.toLocaleString("en-US")+' bucks. '+(next?"Next inexpensive upgrade: "+esc(next[0])+" ("+next[1]+" bucks). "+(s.balances.bucks>=next[1]?"Recorded balance is enough.":"Save toward the cost."):"All five tracked.")+'</p><p>Reserve bucks for upgrades if you plan to return in future years.</p>')+
 panel("Snow Globes",checks("globes",globes.map(([id,map])=>[id,id+" · "+map+" · +1%"]),s.globes)+'<p>Check current map availability in game; removed maps may have rare Santa rewards. Walkthroughs: '+link(links[8])+" · "+link(links[9])+'</p>')+
 panel("Known spawn ornaments",checks("spawn",spawn.map(([id,b])=>[id,id+" · +"+b+"%"]),s.spawn)+'<p>Earn through Santa, chests and mini-games; check your actual collection. '+link(links[2])+'</p>');}
 function guide(s){return panel("How to maximize Christmas Town",list([
 "Collect personal ground gifts as you explore. Match bronze, silver and gold keys to their corresponding chests; combination chests require a three-digit code. Check clues carefully.",
 "Start with Santa, Present Pick, Spin the Wheel and five coupon-paying mini-games; complete additional games if useful.",
 "Choose efficient paths and try adventure maps: documented base spawn chance is higher than on ordinary maps, and story completion can unlock permanent globes.",
 "Avoid the roaming Grinch, risky tiles and the Pot. Do not chase another player for personal loot.",
 "Run short sessions separated by breaks, not endless walking. Timings vary.",
 "Keep coupons until you decide to exchange: the exchange consumes all coupons at once. Unused coupons, keys and bucks persist into the next event.",
 "Prioritize affordable speed upgrades for long-term play. Evaluate candy and other shop items against your own goals.",
 "Compare current market prices before selling energy drinks, boosters and tickets; avoid carrying excessive cash and consider safe trading. Prices and loot values are not guaranteed."]))+
 panel("End-of-event checklist",check("end","redeemed","I have reviewed the coupon exchange / carryover decision",s.redeemed)+'<p>Check your closing time and redeem before it if you want this season’s rewards. '+link(links[3])+'</p>')+
 panel("Clickable resources",list(links.map(link))+'<p class="fine-print">Reference checked 2026-12-14. Community tactics are suggestions, not official rules. Third-party sites have their own access and privacy requirements.</p>');}
 const fold=(id,title,body)=>body?'<details class="event-fold" data-event-fold="'+id+'"><summary>'+esc(title)+'</summary><div>'+body+'</div></details>':"";
 const dateLabel=n=>new Date(n).toISOString().slice(0,16).replace("T"," ")+" TCT";
 function render(){const id=String(tornGuideApi.state.identity?.id??"guest");if(id!==owner){owner=id;selected=null;notice="";}const prefs=P().get(),tab=prefs.tab,s=S(),entry=tornEventCatalog.find(tab)??tornEventCatalog.find("christmas"),w=tornEventFocus.current().find(x=>x.id===entry.id),ct=entry.id==="christmas",calcs=tornEventCalculators.render(prefs.calculators,entry.id);
 const heading=panel(entry.name,'<div class="event-hero"><div><strong>'+(w?(w.exact?esc(dateLabel(w.start)+" – "+dateLabel(w.end)):esc(new Date(w.start).toISOString().slice(0,10)+" – "+new Date(w.end).toISOString().slice(0,10))):esc(entry.window))+'</strong><p data-event-focus-countdown="'+entry.id+'">'+esc(tornEventFocus.countdown(w))+'</p><p>'+esc(entry.benefit)+'</p></div><div><a href="'+esc(entry.url)+'" target="_blank" rel="noopener noreferrer">Guide</a>'+(ct?' · '+link(links[0]):"")+'</div></div>');
 const prepHtml=panel("Preparation",tornEventFocus.preparation(entry,prefs.annualPrep));
 const supply=tornEventPlanner.render(prefs.eventPlans,entry.id,w);
 const resource=["halloween","elimination","valentine","population","tiger","caffeine"].includes(entry.id)?tornEventResources.render(prefs.resourcePlans?.[entry.id],w):"";
 const body=heading+(notice?'<p role="status">'+esc(notice)+'</p>':"")+prepHtml+supply+(ct?tracker(s)+fold("collection","Collection & upgrades",collection(s))+fold("tools","Chest solver & loot calculator",tornChristmasTools.render())+fold("guide","Tips & walkthroughs",guide(s)):"")+(calcs?fold("calculators","Calculators",calcs):"")+fold("resources","Resource schedule",resource)+fold("performance","Performance & history",tornEventPerformance.render(prefs.performance,entry.id));
 return '<div class="activity-workspace">'+tornWorkspace.navigation("events","Events",tabs,entry.id,{allowed:tornGuideApi.isConnected()})+'<div class="activity-workspace-content event-workspace">'+body+'</div></div>';
 }
 function resourceP(){const id=P().get().tab;return {get:()=>({resourcePlan:P().get().resourcePlans?.[id]}),patch:v=>P().update(s=>({resourcePlans:{...s.resourcePlans,[id]:v.resourcePlan}}))};}
 function homeActions(now=Date.now()){return tornEventFocus.due(tornEventFocus.current(now),P().get().annualPrep,tornEventCatalog,now);}
 function openEvent(id){if(tornEventCatalog.find(id))P().patch({tab:id});}
 function wire(view){if(view.dataset.eventsBound)return;view.dataset.eventsBound="1";const active=()=>location.hash==="#events";
 const draw=focus=>{if(!active())return;const opened=[...view.querySelectorAll("[data-event-fold][open]")].map(x=>x.dataset.eventFold);view.innerHTML=render();for(const x of view.querySelectorAll("[data-event-fold]"))if(opened.includes(x.dataset.eventFold))x.open=true;if(focus)view.querySelector(focus)?.focus({preventScroll:true});};
 tornChristmasTools.wire(view,draw);
 tornEventPlanner.wire(view,draw,P);
 tornEventCalculators.wire(view,draw,P);
 tornEventResources.wire(view,draw,resourceP);
 tornEventPerformance.wire(view,draw,P);
 view.addEventListener("click",async e=>{const b=e.target.closest("[data-workspace-refresh=events]");if(!active()||!b||b.disabled)return;b.disabled=true;try{await tornGuideApi.loadPage("eventPlanner",true);}finally{if(active())draw();}});
 function update(edit){const ok=P().update(v=>({christmas2026:normalize(edit(normalize(v.christmas2026)))}));notice=ok?"Saved locally.":"Storage unavailable; changes may not survive reload.";}
 view.addEventListener("click",e=>{if(!active())return;const b=e.target.closest("[data-workspace-route='events'],[data-event-today],[data-event-run]");if(!b||b.disabled)return;if(b.dataset.workspaceTab&&tabs.some(x=>x[0]===b.dataset.workspaceTab)){P().patch({tab:b.dataset.workspaceTab});notice="";draw('[data-workspace-route="events"][data-workspace-tab="'+b.dataset.workspaceTab+'"]');}
 else if(b.hasAttribute("data-event-today")){selected=defaultDay();draw("[data-event-day]");}
 else if(b.hasAttribute("data-event-run")){const now=Date.now(),d=visibleDay(view);if(d!==utcDay(now)||!validDay(d)||["Preparation","Post-event"].includes(phase(S(),now)))return;update(s=>changeDay(s,d,x=>({...x,runs:Math.min(100,x.runs+1),lastRun:now})));draw("[data-event-run]");}});
 view.addEventListener("change",e=>{if(!active())return;const el=e.target;if(el.matches("[data-event-catalog]")){const id=el.dataset.eventCatalog,i=Number(el.dataset.eventStep),entry=tornEventCatalog.find(id),checked=el.checked;if(!entry||!Number.isInteger(i)||i<0||i>=entry.prep.length)return;const ok=P().update(v=>{const p=tornEventCatalog.normalize(v.annualPrep);p[id]={...p[id],[i]:checked};return {annualPrep:p};});notice=ok?"Saved locally.":"Storage unavailable; changes may not survive reload.";draw('[data-event-catalog="'+id+'"][data-event-step="'+i+'"]');return;}if(el.matches("[data-event-day]")){if(validDay(el.value)){selected=el.value;draw("[data-event-day]");}return;}if(!el.matches("[data-event-group]"))return;const group=el.dataset.eventGroup,id=el.dataset.eventId,checked=el.checked,d=visibleDay(view);
 update(s=>{if(group==="tasks"||group==="games")return changeDay(s,d,x=>({...x,[group]:{...x[group],[id]:checked}}));if(group==="end")return {...s,redeemed:checked};if(["prep","globes","speed","spawn"].includes(group))return {...s,[group]:{...s[group],[id]:checked}};return s;});
 const focus=[...view.querySelectorAll("[data-event-group]")].find(x=>x.dataset.eventGroup===group&&x.dataset.eventId===id);const index=[...view.querySelectorAll("[data-event-group]")].indexOf(focus);draw();view.querySelectorAll("[data-event-group]")[index]?.focus({preventScroll:true});});
 view.addEventListener("submit",e=>{if(!active()||!e.target.matches("[data-event-form]"))return;e.preventDefault();const kind=e.target.dataset.eventForm,d=visibleDay(view),f=new FormData(e.target);if(kind==="slot"){const start=String(f.get("start")??""),end=String(f.get("end")??"");if((start&&!timeValid(start))||(end&&!timeValid(end)))return;update(s=>({...s,start,end}));}else if(kind==="day"||kind==="balance"){const keys=kind==="day"?["coupons","gifts","chests","runs"]:fields,next={};for(const k of keys){const raw=f.get(k),v=Number(raw),max=kind==="day"&&k==="coupons"?5:kind==="day"&&k==="runs"?100:999999999999;if(raw===null||String(raw).trim()===""||!Number.isSafeInteger(v)||v<0||v>max){notice="Enter valid nonnegative whole numbers.";draw();return;}next[k]=v;}update(s=>kind==="day"?changeDay(s,d,x=>({...x,...next})):({...s,balances:next}));}draw('[data-event-form="'+kind+'"] button');});
 }
 return {render,wire,tick,normalize,totals,phase,changeDay,defaultDay,validDay,dayRecord,countdown,homeActions,openEvent};
})();
if(typeof module!=="undefined")module.exports=tornEventsGuide;
