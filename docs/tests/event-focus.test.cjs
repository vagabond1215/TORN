"use strict";
const a=require("node:assert/strict"),F=require("../event-focus.js"),C=require("../event-catalog.js");
const now=Date.parse("2026-12-15T01:00Z"),start=Date.parse("2026-12-19T00:00Z"),end=Date.parse("2026-12-31T23:59Z"),row={kind:"event",title:"Christmas town",start,end,source:"Torn Calendar · verify personal slot"};
a.equal(F.slotMinutes("10:15 TCT"),615);a.equal(F.slotMinutes("10:90"),null);a.equal(F.slotMinutes("10:12"),null);
const x=F.windows([row],C,"10:15",now)[0];
a.equal(x.start,Date.parse("2026-12-19T10:15Z"));a.equal(x.end,Date.parse("2026-12-31T10:15Z"));a.equal(x.exact,true);
a.equal(F.windows([row],C,null,now)[0].exact,false);
a.equal(F.countdown(x,now),"Starts in 4d 9h 15m");
a.equal(F.countdown(x,x.start),"Ends in 12d 0h 0m");
a.equal(F.due([x],{},C,now)[0].id,"christmas");
a.equal(F.due([x],{christmas:{0:true,1:true,2:true}},C,now).length,0);
a.equal(F.due([x],{},C,x.start)[0].title,"Christmas Town");
a.equal(F.windows([{...row,source:"manual"}],C,"10:15",now).length,0);
console.log("Event focus: personal slot, countdown, prep actions and source validation passed.");

const next={id:"awareness",start:x.end+86400000,end:x.end+2*86400000,exact:true},ongoing={id:"beer",start:now-1000,end:now+1000,exact:true},uncertain={id:"museum",start:now-2000,end:now+2000,exact:false};
a.equal(F.preferred([next,x],now),"christmas");a.equal(F.preferred([x,ongoing],now),"beer");a.equal(F.preferred([uncertain,ongoing,x],now),"beer");a.equal(F.preferred([x,uncertain],now),"museum");a.equal(F.preferred([x,next],x.end),"awareness");a.equal(F.preferred([],now),null);a.equal(F.guideOpen({},"christmas"),true);a.equal(F.guideOpen({christmas:false},"christmas"),false);a.equal(F.guideOpen({christmas:false},"museum"),true);a.equal(F.guideOpen({christmas:true},"christmas"),true);
console.log("Event selection priority and per-event guide preferences passed.");

// GO links use Torn navigation, never wiki or automatic actions.
for(const e of C.entries){const url=new URL(C.goUrl(e.id));a.equal(url.origin,"https://www.torn.com");}
a.equal(C.goUrl("christmas"),"https://www.torn.com/christmas_town.php#/");a.equal(C.goUrl("museum"),"https://www.torn.com/museum.php");a.equal(C.goUrl("roadtrip"),"https://www.torn.com/loader.php?sid=racing");a.equal(C.goUrl("unknown"),"https://www.torn.com/calendar.php");
