"use strict";
const a=require("node:assert/strict"),W=require("../event-walkthrough.js"),C=require("../event-catalog.js");
const now=Date.UTC(2026,11,15),w={start:now+86400000,end:now+2*86400000,exact:true};
a.equal(W.phase(w,now),"upcoming");a.equal(W.phase(w,w.start),"active");a.equal(W.phase(w,w.end),"ended");a.equal(W.phase({...w,exact:false},now),"pending");
a.ok(W.intro(w,"Christmas Town",now).includes("Be online"));a.ok(W.intro(w,"Christmas Town",w.start).includes("Start now"));
a.equal(W.games.length,8);a.equal(new Set(W.games.map(x=>x[0])).size,8);a.equal(W.maps.length,7);a.ok(W.maps.every(x=>/^[a-f0-9]{24}$/.test(x[1])));
a.equal(Object.keys(W.plans).length,20);
for(const e of C.entries.filter(e=>e.id!=="christmas"))a.equal(W.plans[e.id].length,3);
globalThis.tornWorkspace={esc:x=>String(x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;")};
const h=W.christmas(w,"Starts in 1d 0h 0m","PREP","END",now);
a.ok(h.includes("Enter Christmas Town HERE"));a.ok(h.includes("data-event-guide-countdown"));a.ok(h.includes("data-event-jump=\"daily\""));a.ok(h.includes("data-event-jump=\"collection\""));a.ok(h.includes("data-event-jump=\"tools\""));a.ok(h.includes("PREP")&&h.includes("END"));a.ok(h.indexOf("Enter Christmas Town HERE")<h.indexOf("Before it opens"));const headings=["Enter the map","Collect daily gifts","Earn five Prize Coupons","Explore for loot","Spend or save rewards","Build bonuses and finish"];for(let i=0;i<headings.length-1;i++)a.ok(h.indexOf(headings[i])<h.indexOf(headings[i+1]));
for(const e of C.entries.filter(e=>e.id!=="christmas")){const h=W.other(e,w,"Starts soon",C.goUrl(e.id),[],now);a.ok(h.includes("How to participate"));a.ok(h.includes("Event rules and rewards"));a.ok(!h.includes('data-event-jump="resources"'));}
console.log("Event walkthrough phases, all event plans, game/map references and jump controls passed.");

a.deepEqual(W.opening(w,"Starts in 1d 0h 0m",now),{prefix:"Be online when your Christmas Town event opens in ",timer:"1d 0h 0m",suffix:"."});
a.deepEqual(W.opening(w,"Ends in 1d 0h 0m",w.start),{prefix:"Christmas Town is open now. You have ",timer:"1d 0h 0m",suffix:" left."});
a.equal(W.opening(w,"Ended",w.end).timer,"");
a.ok(W.opening(null,"Date to be announced",now).prefix.includes("calendar"));
a.ok(h.includes("New players can skip this"));a.ok(h.includes("Snowshoes (30 Bucks)"));a.ok(h.includes("not ordinary Torn Points"));a.ok(h.includes("00:00 TCT"));
a.ok(h.includes("event-guide-extra"));a.ok(h.includes('data-event-guide-suffix'));

const Art=require("../christmas-art.js");
a.equal(Art.url("Snowboard"),"https://www.torn.com/images/items/christmas_town/ornaments/ornaments-48.png");a.equal(Art.url("Sleigh"),"https://www.torn.com/images/items/christmas_town/ornaments/ornaments-47.png");a.equal(Art.url("unknown"),null);a.ok(h.includes("bucks-1.png"));a.ok(h.includes("coupon-3.png"));a.ok(h.includes("ct-speed-strip"));a.ok(h.includes("ct-warning"));a.ok(h.includes("ornaments-60.png"));a.equal(Art.url("Tree"),"https://www.torn.com/images/items/christmas_town/ornaments/ornaments-43.png");

const closed=h.replace(/<details[\s\S]*?<\/details>/g,"");const visible=closed.replace(/<[^>]+>/g," ").trim().split(/\s+/);a.ok(visible.length<300,"Collapsed guide should be concise");a.ok(closed.includes("00:00 TCT"));a.ok(closed.includes("77,48"));a.ok(!closed.includes("ct-speed-strip"));a.ok(!closed.includes("Typocalypse"));console.log("Christmas guide: concise visible steps; detailed reference retained in expandable sections.");

// 30DEC2026 reference refresh: retain prior IDs and expose new named rows without speculative entries.
a.equal(W.globes.length,21);a.equal(new Set(W.globes.map(x=>x[0])).size,21);
const byGlobe=Object.fromEntries(W.globes.map(([id,map,url])=>[id,{map,url}]));
for(const [id,map,art] of [["Candy Cane","Christmas Town",60],["Angel","Tinseltown",55],["Teddy","Christmas Mountain",57],["Krampus","StarTorn Valley",54]]){
 a.ok(byGlobe[id].map.includes(map));a.equal(Art.url(id),"https://www.torn.com/images/items/christmas_town/ornaments/ornaments-"+art+".png");a.ok(h.includes(map));
}
a.ok(byGlobe.Tree.map.includes("rare Santa"));a.ok(byGlobe.Jail.map.includes("rare Santa"));a.ok(!W.maps[0][2].includes("Tree"));
a.ok(W.globes.every(([, ,url])=>url.startsWith("https://")));
for(const key of ["official","map","updates","news","forum","report","wit"]){
 const target=W.ctRefs[key].replace(/&/g,"&amp;");
 a.ok(h.includes('href="'+target+'" target="_blank" rel="noopener noreferrer"'),key+" reference");
}
a.ok(h.includes("How To Make Maps"));a.ok(h.includes("2019 map-editor"));
a.ok(h.includes("Chest patch #415"));a.ok(h.includes("288-hour"));a.ok(h.includes("10:00–16:00 TCT"));
a.ok(h.includes("Missed presents return"));a.ok(h.includes("50% better loot"));a.ok(h.includes("chests are shared"));
a.ok(h.includes("not an exact timer"));a.ok(h.includes("All nine mini-games and coordinates"));a.ok(h.includes("Present Pick is tracked"));
a.equal(W.shops.length,17);a.deepEqual(W.shops.find(row=>row[1]==="Glass of Beer"),["Beer Tent","Glass of Beer",1]);
a.deepEqual(W.shops.find(row=>row[1]==="Mistletoe"),["Gift Shop","Mistletoe",100]);
a.ok(h.includes("entire coupon balance"));a.ok(h.includes("not a guaranteed improvement"));a.ok(h.includes("no key or account data"));
a.ok(!h.includes("fbclid"));a.ok(!/<script|<iframe/.test(h));
console.log("2026 references, 21 named globes, source attribution, rule distinctions and prices passed.");
