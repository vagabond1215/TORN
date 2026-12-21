"use strict";
const tornEventWalkthrough=(()=>{
 const mapBase="https://www.torn.com/christmas_town.php?q=joinToMapHUD&mapID=";
 const maps=[
 ["Christmas Town (official)","5be8379b241ebe455993a48e","Daily tents and Tree globe"],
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
 function christmas(w,countdown,prep,endCheck,now=Date.now()){
  const ct="https://www.torn.com/christmas_town.php#/",wiki="https://wiki.torn.com/wiki/Christmas_Town",guide="https://www.torn.com/forums.php?p=threads&t=16525562",mapGuide="https://www.torn.com/forums.php?p=threads&t=16525417",o=opening(w,countdown,now);
  const actions=items=>'<p class="event-guide-actions">'+items.join(" · ")+'</p>';
  const steps=items=>'<ol class="event-daily-routine">'+items.map(x=>'<li>'+x+'</li>').join("")+'</ol>';
  return '<div class="event-walkthrough ct-beginner-guide">'+
  '<div class="event-guide-start"><p class="event-guide-opening"><strong data-event-guide-intro>'+esc(o.prefix)+'</strong><strong class="event-guide-countdown" data-event-guide-countdown>'+esc(o.timer)+'</strong><span data-event-guide-suffix>'+esc(o.suffix)+'</span></p>'+
  p("Free loot and mini-games. No energy or nerve required.")+
  '<p class="event-guide-entry"><a class="event-guide-enter" href="'+esc(ct)+'" target="_blank" rel="noopener noreferrer">Enter Christmas Town HERE</a></p>'+
  detail("Before it opens",p("Returning players: check saved Prize Coupons, Christmas Bucks and keys. They carry over. New players can skip this.")+prep)+'</div>'+
  block("1. Enter the map",steps(["Open the official map.","Move with WASD, arrow keys or clicks. Walk up to tents and objects to interact."])+actions([link("Open official map",mapBase+maps[0][1]),button("daily","Open dashboard")]))+
  block("2. Collect daily gifts",steps(["Find roaming Santa and claim his gift.","Visit <strong>Present Pick (60,24)</strong>.","Visit <strong>Spin the Wheel (83,21)</strong>."])+actions([button("daily","Locate and check off gifts")]))+
  block("3. Earn five Prize Coupons",steps(["Win five different qualifying mini-games.","Record coupons actually awarded. Daily rewards reset at 00:00 TCT.","Try the remaining games for extra Bucks or ornaments."])+
  detail("All eight mini-games and coordinates",table(["Game","Coordinates","How to play"],games.map(row=>row.map(esc)))+'<p>'+link("Official game descriptions",wiki+"#Games")+'</p>')+
  actions([button("daily","Track game wins and coupons")]))+
  block("4. Explore for loot",steps(["Walk around collecting ground gifts and keys.","Open matching chests; use the solver for combination chests."])+
  '<p class="ct-warning"><strong>Watch out:</strong> Avoid the Grinch and traps. Skip the Pot to keep your loot.</p>'+
  detail("Loot, keys and optional return runs",'<div class="ct-key-strip">'+["bronze","silver","gold"].map(k=>'<span>'+art(k)+'<strong>'+esc(k)+' key</strong></span>').join("")+'</div>'+p("Keys open matching chests. Combination chests use a three-digit lock. Personal gifts are not taken by other players. A short walk and a return after six to eight hours is an optional strategy, not a fixed spawn timer.")+'<p>'+link("More loot strategies",guide)+'</p>')+
  actions([button("tools","Combination chest solver"),button("daily","Log loot")]))+
  block("5. Spend or save rewards",steps(["Buy <strong>Snowshoes (30 Bucks)</strong> first if you plan to return next year.","Exchange Prize Coupons at 77,48 or keep them for another season."])+
  detail("Currencies, upgrades and shop prices",p("Christmas Bucks and Prize Coupons are not ordinary Torn Points. Bucks buy shop items; the Coupon Exchange redeems your entire coupon balance for random items. Both carry over.")+
  '<div class="event-currency-priorities"><div class="ct-currency ct-bucks"><h4>'+art("bucks")+' Christmas Bucks</h4><div class="ct-speed-strip" aria-label="Speed upgrade order">'+speedArt.map(([name,cost])=>'<div class="ct-speed-card">'+art(name)+'<strong>'+esc(name)+'</strong><span>'+cost+' Bucks</span></div>').join("")+'</div>'+p("Each speed upgrade adds 5%; all five cost 1,000 Bucks for 25% combined.")+'</div><div class="ct-currency ct-coupons"><h4>'+art("coupon")+' Prize Coupons</h4><p>'+link("See possible coupon prizes","https://wiki.torn.com/wiki/Coupon_Exchange")+'</p></div></div><p>'+link("Shop prices",wiki+"#Shops")+'</p>')+
  actions([button("collection","Check upgrades"),link("Coupon rewards","https://wiki.torn.com/wiki/Coupon_Exchange")]))+
  block("6. Build bonuses and finish",steps(["After daily goals, complete adventure maps for Snow Globes (+1% spawn each).","Before your event closes, finish rewards and decide what loot to keep or sell."])+
  detail("Permanent bonuses and story-map links",'<div class="ct-globe-intro">'+art("Tree")+'<strong>Snow Globes · +1% item spawn rate each</strong></div>'+p("Spawn ornaments increase item finds and speed ornaments improve walking speed. Choose an adventure map with an unearned globe in its prize column and follow the story.")+
  table(["Map","Globe / purpose","Open"],maps.map(([name,id,goal])=>[esc(name),esc(goal),link("Enter map",mapBase+id)]))+'<p>'+link("Snow Globe walkthrough directory",mapGuide)+' · '+link("Older story walkthroughs","https://www.torn.com/forums.php?p=threads&t=16201437")+'</p><p class="fine-print">Map links are from prior seasons. Check the in-game map list if a link or puzzle has changed.</p>')+
  actions([button("collection","Track ornaments"),button("tools","Estimate loot value"),button("performance","Record proceeds"),link("Item Market","https://www.torn.com/page.php?sid=ItemMarket")])+endCheck)+
  '<p class="event-guide-sources">'+link("Christmas Town rules",wiki)+' · '+link("Beginner forum guide","https://www.torn.com/forums.php?p=threads&t=16525440")+' · '+link("Detailed walkthrough",guide)+' · '+link("Event calendar","https://www.torn.com/calendar.php")+'</p></div>';
 }
 function other(entry,w,countdown,go,available=[],now=Date.now()){
  const steps=plans[entry.id]??entry.prep;
  return '<div class="event-walkthrough"><div class="event-guide-start"><p><strong data-event-guide-intro>'+esc(intro(w,entry.name,now))+'</strong> <strong class="event-guide-countdown" data-event-guide-countdown>'+esc(countdown)+'</strong> '+link("Open in Torn HERE",go)+'.</p><p><strong>Goal:</strong> '+esc(entry.benefit)+'.</p></div>'+block("How to participate",'<ol>'+steps.map(s=>'<li>'+esc(s)+'</li>').join("")+'</ol>')+'<p>'+link("Event rules and rewards",entry.url)+' '+(sections[entry.id]??[]).filter(id=>available.includes(id)).map(id=>button(id,id==="resources"?"Resource schedule":"Event calculators")).join(" ")+' '+button("performance","Record results")+'</p></div>';
 }
 return {maps,games,plans,phase,intro,opening,christmas,other};
})();
if(typeof module!=="undefined")module.exports=tornEventWalkthrough;
