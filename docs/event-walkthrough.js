"use strict";
const tornEventWalkthrough=(()=>{
 const mapBase="https://www.torn.com/christmas_town.php?q=joinToMapHUD&mapID=";
 // Reviewed 30DEC2026. Official wiki for rules, named collectibles and prices;
 // community resources for routes, practical advice and optional third-party tools.
 const ctRefs={
  official:"https://wiki.torn.com/wiki/Christmas_Town",
  map:"https://torncitychristmastown.wiki/guides/christmas-town-map/",
  updates:"https://torncitychristmastown.wiki/updates/",
  news:"https://www.torn.com/newspaper.php#!/articles/1695",
  forum:"https://www.torn.com/forums.php#/p=threads&f=61&t=16525279&b=0&a=0",
  report:"https://torn.report/christmas",
  wit:"https://witunited.com/christmas",
  goblin:"https://torncitychristmastown.wiki/guides/snowglobe-goblin-quest/",
  labyrinth:"https://torncitychristmastown.wiki/guides/christmas-town-labyrinth/",
  chestPatch:"https://www.torn.com/forums.php?p=threads&t=16529812",
  calendar:"https://www.torn.com/calendar.php"
 };
 const forumRoute=id=>"https://www.torn.com/forums.php#/p=threads&f=61&t="+id+"&b=0&a=0";
 // Keep existing collection IDs intact; Tree and Jail are distinct retired rewards.
 // A named row is not evidence that the associated map is currently open.
 const globes=[
  ["Tree","Retired · rare Santa reward",ctRefs.official+"#Snow_Globes"],
  ["Labyrinth","Chedburn Towers",forumRoute(16201437)],
  ["Car","Kiss My Festivus 19",forumRoute(16201437)],
  ["Gravestone","Holiday Terror","https://www.youtube.com/watch?v=b8_vZjgJhAE&t=2275s"],
  ["Sawmill","Stanley Hotel · check availability",forumRoute(16201437)],
  ["House","Pokemon CT v2.0",forumRoute(16201437)],
  ["Ship Wheel","Among Us in Torn",forumRoute(16201437)],
  ["Gargoyle","DoggoQuest · check availability",forumRoute(16201437)],
  ["Skates","Winter in Gatlin",forumRoute(16310684)],
  ["Puzzle","Kidnapped Santa",forumRoute(16201437)],
  ["Fairground","Maltese Snow Globe",forumRoute(16254804)],
  ["Jail","Long Way From Home (retired) · rare Santa reward",ctRefs.official+"#Snow_Globes"],
  ["Twinkle","Police Navidad",forumRoute(16373921)],
  ["Industrial","Goblin King Quest",forumRoute(16310364)],
  ["Scarecrow","Rickmas Torn",forumRoute(16310708)],
  ["Ambulance","Christmystery Town",forumRoute(16439037)],
  ["Seraphim","Legend of Torn",forumRoute(16439440)],
  ["Candy Cane","Christmas Town · Goblin/Penguin quest",forumRoute(16631792)],
  ["Angel","Tinseltown (PATH)",forumRoute(16631933)],
  ["Teddy","Christmas Mountain",forumRoute(16631782)],
  ["Krampus","StarTorn Valley",forumRoute(16632787)]
 ];
 const shops=[
  ["Beer Tent","Glass of Beer",1],["Beer Tent","Bottle of Beer",1],
  ["Beer Tent","Bottle of Kandy Kane",2],["Beer Tent","Bottle of Minty Mayhem",4],["Beer Tent","Bottle of Christmas Cocktail",4],
  ["Candy Shop","Bag of Candy Kisses",1],["Candy Shop","Bag of Tootsie Rolls",1],
  ["Candy Shop","Bag of Reindeer Droppings",2],["Candy Shop","Bag of Chocolate Truffles",2],
  ["Candy Shop","Pixie Sticks",4],["Candy Shop","Jawbreaker",5],
  ["Gift Shop","Sprig of Holly",3],["Gift Shop","Christmas Angel",5],["Gift Shop","Festive Socks",10],
  ["Gift Shop","Turkey Baster",50],["Gift Shop","Gingerbread House",100],["Gift Shop","Mistletoe",100]
 ];
 const maps=[
 ["Christmas Town (official)","5be8379b241ebe455993a48e","Daily tents and Candy Cane quest"],
 ["Holiday Terror","5db1c849a86d0d10433ff89d","Gravestone globe"],
 ["Chedburn Towers","5ddbf72d9b1c9ed5a02db96b","Labyrinth globe"],
 ["Stanley Hotel","5dd407720bbda57f1c26faa9","Sawmill globe"],
 ["Kiss My Festivus","5dcad3790bbda5818177f67a","Car globe"],
 ["Among Us in Torn","5fadac5ca3778521ed06d5bb","Ship Wheel globe"],
 ["Pokémon Red/Blue","5f8db38fb7015a05a01b9312","House globe"]
 ];
 const games=[
 ["Christmas Wreath","97,6","Select the requested decorations before the timer expires. Check the target pattern first."],
 ["Gingerbread Men","68,28","Move the basket beneath falling gingerbread. Keep catches consistent to preserve lives."],
 ["Hangman","82,25","Solve the festive word within the guess limit. Start with common letters."],
 ["Santa Claws","82,5","Select the cats and dogs before time runs out. Scan systematically."],
 ["Snowball Shooter","75,27","Hit only the Grinch. Prioritize accuracy over hurried shots."],
 ["Word Fixer","73,11","Rearrange scrambled letters into a festive word. Look for familiar endings."],
 ["Garland Assemble","76,6","Rotate pieces to connect both ends. Start with fixed endpoints."],
 ["Typocalypse","70,4","Type the incoming words promptly. Clear shorter words when pressure builds."]
 ];
 const plans={
 awareness:["Check your awareness bonuses before the week.","Visit the City map during normal play; collect visible finds.","Record item finds and compare their market value."],
 roadtrip:["Obtain a racing license and choose a car suited to your class.","Enter races during the event and use the boosted skill and points.","Spend racing points on upgrades that match your next class goals."],
 valentine:["Have Love Juice available and allow drug cooldown to clear.","Use it only for planned eligible attacks or revives during the event.","Record energy use and stop when the bonus or your supplies run out."],
 employee:["Arrange trains with your director before opening.","Use the boosted company trains and collect job points during the window.","Check your new working stats and job-point balance."],
 patrick:["Set aside eligible alcohol and booster cooldown capacity.","Use the boosted nerve for planned crimes while avoiding nerve overflow.","Compare extra nerve with the value of the alcohol used."],
 easter:["Check the current egg rules before opening.","Look for eggs as you visit ordinary Torn pages and collect them when found.","Review egg bonuses and collection rewards before using or exchanging eggs."],
 "420":["Review Cannabis stock and the increased overdose risk; participation is optional.","If participating, use eligible Cannabis within the window and budget nerve for crimes.","Stop if risk or cooldown costs outweigh the benefit."],
 museum:["Finish flower or plushie sets and unlock Museum access before opening.","Check complete sets and exchange value using the calculator.","Exchange eligible sets during the bonus period; compare points with market proceeds."],
 blood:["Confirm blood type and required education; stock empty bags.","Fill blood bags during the bonus window while watching life and medical cooldown.","Keep enough life and supplies for normal play and faction obligations."],
 population:["Reserve energy and coordinate eligible targets with your faction.","Make planned attacks during the experience bonus.","Track energy spent and progress toward your level or weapon experience goal."],
 tiger:["Check hunting access and plan travel to South Africa.","Use energy on hunting during the bonus window if it fits your goals.","Compare hunting progress with the energy opportunity cost and return in time."],
 beer:["Stock Bottle of Beer or Glass of Beer and leave booster capacity.","Drink eligible beer during the event and spend the boosted nerve on crimes.","Use the calculator to avoid exceeding your usable cooldown or nerve capacity."],
 elimination:["Read the current competition rules and arrange supplies.","Join and participate according to the current team's strategy and event rules.","Track attacks, rewards and resource costs; avoid conflicts with other commitments."],
 tourism:["Choose a destination, check flight eligibility and reserve purchase cash.","Depart on qualifying flights in the event window; buy within the boosted capacity.","Sell or retain the items and compare net returns using the travel calculator."],
 caffeine:["Reserve energy drinks and booster capacity before opening.","Consume eligible drinks during the bonus and spend the energy on planned actions.","Avoid wasting energy at the cap; compare results with the energy budget."],
 halloween:["Obtain or verify your basket before opening; reserve energy and supplies.","Collect treats through qualifying attacks and record basket progress.","Choose upgrades using the basket calculator; review exchange versus saving treats."],
 diabetes:["Prepare candy and align booster cooldown with a planned gym session.","Use eligible candy during the event and train before excess happiness resets.","Compare the training benefit with the candy and energy costs."],
 anniversary:["Read the current anniversary announcement.","Participate in the activities actually announced for this year.","Claim eligible rewards if offered; no reward is assumed in advance."],
 blackfriday:["Set a cash budget and review the announced participating bazaars.","Visit legitimate sales during the event and check each listing before buying.","Record purchases and avoid carrying more cash than necessary."],
 slash:["Coordinate the shorter hospital period with faction plans.","Use the reduced hospital duration during normal eligible play.","Recheck recovery and medical availability as the event ends."]
 };
 const sections={halloween:["calculators","resources"],museum:["calculators"],tourism:["calculators"],beer:["calculators"],patrick:["calculators"],caffeine:["calculators","resources"],diabetes:["calculators"],elimination:["calculators","resources"],valentine:["calculators","resources"],population:["calculators","resources"],tiger:["calculators","resources"]};
 function phase(w,now=Date.now()){return !w||!w.exact?"pending":now<w.start?"upcoming":now<w.end?"active":"ended";}
 function intro(w,name,now=Date.now()){
  const p=phase(w,now);
  return p==="upcoming"?"Be online when your "+name+" event opens.":p==="active"?"Your "+name+" event is active. Start now.":p==="ended"?"Your "+name+" event has ended. Review your results.":"Check your personal event time before starting "+name+".";
 }
 const esc=x=>tornWorkspace.esc(x);
 const link=(label,url)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>';
 const button=(id,label)=>'<button type="button" class="button secondary event-guide-jump" data-event-jump="'+id+'">'+esc(label)+'</button>';
 const block=(title,body)=>{const m=/^(\d+)\. (.+)$/.exec(title);return '<section class="event-guide-step"'+(m?' data-ct-step="'+m[1]+'"':"")+'><h3>'+(m?'<span class="ct-step-number">'+m[1]+'</span> <span>'+esc(m[2])+'</span>':esc(title))+'</h3>'+body+'</section>';};
 const art=id=>(typeof tornChristmasArt!=="undefined"?tornChristmasArt:require("./christmas-art.js")).image(id);
 const speedArt=[["Snowshoes",30],["Skis",85],["Snowboard",120],["Sleigh",270],["Snowmobile",495]];
 const p=x=>'<p>'+esc(x)+'</p>';
 function table(head,rows){return '<div class="event-guide-table-wrap"><table class="event-guide-table"><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';}
 // Keep the opening sentence grammatical as the live countdown changes phase.
 function opening(w,countdown,now=Date.now()){
  const state=phase(w,now);
  if(state==="upcoming")return {prefix:"Be online when your Christmas Town event opens in ",timer:String(countdown).replace(/^Starts in /,""),suffix:"."};
  if(state==="active")return {prefix:"Christmas Town is open now. You have ",timer:String(countdown).replace(/^Ends in /,""),suffix:" left."};
  if(state==="ended")return {prefix:"Christmas Town has ended. ",timer:"",suffix:"Review your rewards below."};
  return {prefix:"Check your personal opening time in the Torn calendar. ",timer:String(countdown),suffix:"."};
 }
 const detail=(title,body)=>'<details class="event-guide-extra"><summary>'+esc(title)+'</summary><div>'+body+'</div></details>';
 function globeDirectory(){
  // Links from WIT's 2026 directory. Check current availability and puzzle changes in-game.
  return table(["Snow Globe","Map / source","Reference"],globes.map(([id,map,url])=>[esc(id),esc(map),link(id==="Tree"||id==="Jail"?"Reward rules":"Walkthrough",url)]));
 }
 function referenceDirectory(){
  return table(["Reference","Use it for"],[
   [link("Official Torn Wiki",ctRefs.official),esc("Event rules, named bonuses, shop prices and coordinates")],
   [link("Map & Locations",ctRefs.map),esc("Town landmarks, quest areas and map navigation")],
   [link("2026 Updates",ctRefs.updates),esc("Community recap of this season's changes; confirm rules in Torn")],
   [link("Neat Christmas Town Guide",ctRefs.forum),esc("Lunalia's practical routine, chest and spending tips")],
   [link("Torn City Times: How To Make Maps",ctRefs.news),esc("Proxima's 2019 map-editor tutorial; not current playing rules")],
   [link("torn.report Christmas",ctRefs.report),esc("Optional external loot statistics and collection tracker")],
   [link("WIT United Christmas",ctRefs.wit),esc("Optional external haul tracker, map list and collectible walkthroughs")]
  ])+p("External trackers may request a Torn API key. Review their permissions and privacy policies separately; they are not embedded in this Guide and this page sends no key or account data to them.")+p("For map makers, the 2019 newspaper tutorial covers object placement, layers, movement blockers and tile triggers. Its editor interface may have changed.")+'<p>'+link("Open My Maps in Torn","https://www.torn.com/christmas_town.php#/mymaps")+'</p>'+p("References reviewed 30DEC2026. Official rules and the in-game calendar/map list take priority over community estimates and older walkthroughs.");
 }
 function christmas(w,countdown,prep,endCheck,now=Date.now()){
  const ct="https://www.torn.com/christmas_town.php#/",wiki=ctRefs.official,guide=ctRefs.forum,o=opening(w,countdown,now);
  const actions=items=>'<p class="event-guide-actions">'+items.join(" · ")+'</p>';
  const steps=items=>'<ol class="event-daily-routine">'+items.map(x=>'<li>'+x+'</li>').join("")+'</ol>';
  return '<div class="event-walkthrough ct-beginner-guide">'+
  '<div class="event-guide-start"><p class="event-guide-opening"><strong data-event-guide-intro>'+esc(o.prefix)+'</strong><strong class="event-guide-countdown" data-event-guide-countdown>'+esc(o.timer)+'</strong><span data-event-guide-suffix>'+esc(o.suffix)+'</span></p>'+
  p("Free loot and mini-games. No energy or nerve required.")+
  '<p class="event-guide-entry"><a class="event-guide-enter" href="'+esc(ct)+'" target="_blank" rel="noopener noreferrer">Enter Christmas Town HERE</a></p>'+
  detail("Before it opens",p("Choose your personal opening on 19DEC2026 from 10:00–16:00 TCT. Your 288-hour event closes at the corresponding time on 31DEC2026; check the Torn calendar for your exact slot.")+p("If the sidebar link is missing, restore Christmas Town through Settings → Navigation or use the direct entry link above. The forum notes access is blocked when traveling or in hospital/jail.")+p("Returning players: check saved Prize Coupons, Christmas Bucks and keys. They carry over. New players can skip this.")+prep)+
  detail("2026 changes",p("Missed presents return to your spawn pool for another chance. Candy Cane replaces the original Tree globe on the official map; Tree is now a rare Santa reward. The four named additions to this tracker are Candy Cane, Angel, Teddy and Krampus.")+p("The January 2026 patch changed how chests are distributed across maps; older chest-farming observations may no longer apply. The forum reports native AutoRun via double-click or double-tap; confirm current controls in-game.")+actions([link("Official rules",wiki),link("Chest patch #415",ctRefs.chestPatch),link("Season updates",ctRefs.updates),link("Community guide",guide)]))+'</div>'+
  block("1. Enter the map",steps(["Open the official map.","Move with WASD, arrow keys or clicks. Walk up to tents and objects to interact."])+
  detail("Map navigation and quest areas",p("Select a map in the Dashboard before entering coordinates, recording waypoints or importing a checkpoint. Daily tent coordinates belong to the official town; other layouts are not interchangeable. In Companion v2.10.0, start the recorder on the focused Torn map, mark observed waypoints, download a checkpoint and import it into this Dashboard by map ID/name. Unlabelled objects are not identified automatically. Check the current map list; use maps with a globe prize for story quests and better loot odds.")+p("Community map references identify the Crystal Cave around 78,59 and the Fortune Teller at 157,27 on the official map. The icy caves, Labyrinth and prison are quest areas, not interchangeable daily routes. Follow the current walkthrough rather than treating the schematic as a pathfinder.")+actions([link("Map & locations",ctRefs.map),link("Goblin/Penguin quest",ctRefs.goblin),link("Labyrinth guide",ctRefs.labyrinth)]))+
  actions([link("Open official map",mapBase+maps[0][1]),button("daily","Open dashboard")]))+
  block("2. Collect daily gifts",steps(["Find roaming Santa and claim his gift.","Visit <strong>Present Pick (60,24)</strong>.","Visit <strong>Spin the Wheel (83,21)</strong>."])+actions([button("daily","Locate and check off gifts")]))+
  block("3. Earn five Prize Coupons",steps(["Play qualifying mini-games until you earn five coupons.","Record coupons actually awarded. Daily rewards reset at 00:00 TCT.","Try other games for Bucks or ornaments."])+
  detail("All nine mini-games and coordinates",p("Present Pick is tracked under daily gifts; the eight other games have separate win checkboxes. Prize Coupons are capped at five per TCT day. Games may also award 0–3 Bucks; check actual rewards.")+table(["Game","Coordinates","How to play"],[["Present Pick","60,24","Choose a present."],...games].map(row=>row.map(esc)))+'<p>'+link("Official game descriptions",wiki+"#Games")+'</p>')+
  actions([button("daily","Track game wins and coupons")]))+
  block("4. Explore for loot",steps(["Collect ground gifts and keys; prioritize snow-globe maps for 50% better loot odds.","Open matching chests; use the solver for combination chests."])+
  '<p class="ct-warning"><strong>Watch out:</strong> Avoid the Grinch and traps. Skip the Pot to keep your loot.</p>'+
  detail("Loot, keys and optional return runs",'<div class="ct-key-strip">'+["bronze","silver","gold"].map(k=>'<span>'+art(k)+'<strong>'+esc(k)+' key</strong></span>').join("")+'</div>'+p("Ground gifts and combination chests belong to your account. Bronze, silver and gold chests are shared: another player can open them first. Use matching keys when you find them; unused keys carry over.")+p("Combination locks have four attempts. Use distinct digits and enter each observed color: green = correct position, orange = wrong position, red/gray = absent. The local solver suggests possibilities; success is not guaranteed.")+p("Loot slows as your spawn pool is used. If nothing appears for roughly 10–15 minutes, consider returning after 6–8 hours. This is community advice, not an exact timer. Missed presents return to the pool in 2026. A globe map offers better odds, not a separate stash.")+'<p>'+link("More loot strategies",guide)+'</p>')+
  actions([button("tools","Combination chest solver"),button("daily","Log loot")]))+
  block("5. Spend or save rewards",steps(["Choose <strong>Glass of Beer (1 Buck)</strong> for Beer Day or <strong>Snowshoes (30 Bucks)</strong> for speed.","Exchange all Prize Coupons at 77,48 or save them for another season."])+
  detail("Currencies, upgrades and shop prices",p("Christmas Bucks and Prize Coupons are not ordinary Torn Points. Bucks buy shop items; the Coupon Exchange redeems your entire coupon balance for random items. Both carry over. Santa, chest openings and mini-games may award 0–3 Bucks each; the wheel can award five Bucks when it lands on that outcome.")+
  '<div class="event-currency-priorities"><div class="ct-currency ct-bucks"><h4>'+art("bucks")+' Christmas Bucks</h4><div class="ct-speed-strip" aria-label="Speed upgrade order">'+speedArt.map(([name,cost])=>'<div class="ct-speed-card">'+art(name)+'<strong>'+esc(name)+'</strong><span>'+cost+' Bucks</span></div>').join("")+'</div>'+p("Each speed upgrade adds 5%; all five cost 1,000 Bucks for 25% combined. Walking speed is distinct from spawn chance. Reserve beer for Beer Day if that fits your plans; otherwise compare use value and current market value per Buck.")+'</div><div class="ct-currency ct-coupons"><h4>'+art("coupon")+' Prize Coupons</h4><p>'+link("See possible coupon prizes","https://wiki.torn.com/wiki/Coupon_Exchange")+'</p></div></div>'+table(["Shop","Reward","Bucks"],shops.map(row=>row.map(esc)))+p("Exchange your entire coupon balance in one transaction. Saving coupons for a later bulk exchange is a community strategy, not a guaranteed improvement. Bucks, coupons and keys carry over. Compare market history before selling: seasonal supply can reduce prices, and a listed value is not guaranteed sale proceeds.")+'<p>'+link("Official shop prices",wiki+"#Shops")+'</p>')+
  actions([button("collection","Check upgrades"),link("Coupon rewards","https://wiki.torn.com/wiki/Coupon_Exchange")]))+
  block("6. Build bonuses and finish",steps(["After daily goals, complete story maps for Snow Globes (+1% permanent spawn each).","Before your personal close, review rewards and decide what to spend, carry over or sell."])+
  detail("Permanent bonuses and story-map links",'<div class="ct-globe-intro">'+art("Candy Cane")+'<strong>Snow Globes · +1% item spawn rate each</strong></div>'+p("Choose a story map with an unearned globe in the prize column. Globe maps have a 50% better loot chance than maps without a globe; your collected ornaments add their own persistent spawn bonuses.")+
  p("For 2026, look for the Candy Cane Goblin/Penguin quest, Tinseltown (Angel), Christmas Mountain (Teddy) and StarTorn Valley (Krampus) if you still need them. Tree and Jail are retired map rewards; Santa may grant them rarely.")+
  '<p><strong>Candy Cane:</strong> bring the requested minerals to the goblins in quest order, obtain the necklace and extra silver, then follow the Fortune Teller and penguin/prison objectives. <strong>Angel:</strong> follow Tinseltown’s seven-key chain to the final NPC. Check the linked walkthroughs for current puzzle details.</p>'+
  globeDirectory()+'<p>'+link("Community globe collection and walkthroughs",ctRefs.wit)+' · '+link("Current quest details",ctRefs.goblin)+'</p>'+
  '<p class="fine-print">These are 21 named globes, not a claim that every map is open. Check Torn for availability. Unnamed tracker rows are not assigned guessed rewards.</p>'+
  table(["Legacy map shortcut","Purpose","Open if available"],maps.map(([name,id,goal])=>[esc(name),esc(goal),link("Map",mapBase+id)]))+
  p("Direct map shortcuts are from previous records; use the current in-game list if they fail."))+
  actions([button("collection","Track ornaments"),button("tools","Estimate loot value"),button("performance","Record proceeds"),link("Item Market","https://www.torn.com/page.php?sid=ItemMarket")])+endCheck)+
  detail("References & external tools",referenceDirectory())+
  '<p class="event-guide-sources">'+link("Official rules",wiki)+' · '+link("Map & locations",ctRefs.map)+' · '+link("Event calendar",ctRefs.calendar)+'</p></div>';
 }
 function other(entry,w,countdown,go,available=[],now=Date.now()){
  const steps=plans[entry.id]??entry.prep;
  return '<div class="event-walkthrough"><div class="event-guide-start"><p><strong data-event-guide-intro>'+esc(intro(w,entry.name,now))+'</strong> <strong class="event-guide-countdown" data-event-guide-countdown>'+esc(countdown)+'</strong> '+link("Open in Torn HERE",go)+'.</p><p><strong>Goal:</strong> '+esc(entry.benefit)+'.</p></div>'+block("How to participate",'<ol>'+steps.map(s=>'<li>'+esc(s)+'</li>').join("")+'</ol>')+'<p>'+link("Event rules and rewards",entry.url)+' '+(sections[entry.id]??[]).filter(id=>available.includes(id)).map(id=>button(id,id==="resources"?"Resource schedule":"Event calculators")).join(" ")+' '+button("performance","Record results")+'</p></div>';
 }
 return {maps,games,globes,ctRefs,shops,globeDirectory,referenceDirectory,plans,phase,intro,opening,christmas,other};
})();
if(typeof module!=="undefined")module.exports=tornEventWalkthrough;
