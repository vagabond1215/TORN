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
  return '<div class="event-walkthrough ct-beginner-guide">'+
  '<div class="event-guide-start"><p class="event-guide-opening"><strong data-event-guide-intro>'+esc(o.prefix)+'</strong><strong class="event-guide-countdown" data-event-guide-countdown>'+esc(o.timer)+'</strong><span data-event-guide-suffix>'+esc(o.suffix)+'</span></p>'+
  '<p>Christmas Town is a free-to-play seasonal map where you collect items, play games and earn rewards without spending energy or nerve. If this is your first year, there is nothing to stockpile.</p>'+
  '<p><strong>Before it opens:</strong> returning players can review last year’s saved Prize Coupons, Christmas Bucks and chest keys, all of which carry over. Check your actual balances after entering if you cannot see them beforehand. New players can skip this.</p>'+
  '<p class="event-guide-entry"><a class="event-guide-enter" href="'+esc(ct)+'" target="_blank" rel="noopener noreferrer">Enter Christmas Town HERE</a><span>Once your event opens.</span></p></div>'+
  block("1. Complete your daily goals every day",p("Start on the official map. Move with the arrow keys, WASD or by clicking or tapping the map. Walk up to Santa, tents and presents to interact.")+
  '<ol class="event-daily-routine"><li><strong>Find Santa.</strong> Speak to him once a day for presents. He moves around the map; smaller player-made maps may make him easier to locate.</li><li><strong>Visit Present Pick and Spin the Wheel.</strong> Two quick free reward activities; claim both daily.</li><li><strong>Win at least five different mini-games.</strong> The first qualifying win in each game earns a Prize Coupon, up to five per day. Try all eight if you have time, especially as a beginner, for additional Bucks and game ornaments.</li><li><strong>Search for gifts and chests.</strong> Explore for free items and keys. Return for another short run later if convenient.</li></ol>'+
  '<p>Coupon rewards reset at midnight Torn City Time (00:00 TCT). Aim to finish the daily activities before then, within your event window.</p><p class="event-guide-actions">'+link("Open official map",mapBase+maps[0][1])+' '+button("daily","Open daily checklist")+'</p>')+
  block("2. Spend your rewards wisely",p("Christmas Town has two separate reward currencies. They are not ordinary Torn Points and cannot be spent interchangeably.")+
  '<div class="event-currency-priorities"><div class="ct-currency ct-bucks"><h4>'+art("bucks")+' Christmas Bucks</h4><p>Earn these at games, Santa, chests and sometimes the wheel. Spend them in the town’s shops.</p><p><strong>First purchase: Snowshoes (30 Bucks).</strong> If you plan to play in future years, prioritize speed ornaments at the Ornament Shop. They permanently improve walking speed.</p><div class="ct-speed-strip" aria-label="Speed upgrade order">'+speedArt.map(([name,cost])=>'<div class="ct-speed-card">'+art(name)+'<strong>'+esc(name)+'</strong><span>'+cost+' Bucks</span></div>').join("")+'</div><p>Each adds 5% speed; all five cost 1,000 Bucks for a combined 25%. Save spare Bucks for your next upgrade or compare shop items if immediate income matters more.</p></div><div class="ct-currency ct-coupons"><h4>'+art("coupon")+' Prize Coupons</h4><p>Win up to five per day from mini-games. Save them until near the end of the event; the Coupon Exchange redeems your entire balance at once for random items. Unspent coupons carry forward if you prefer to save them.</p><p>'+link("See possible coupon prizes","https://wiki.torn.com/wiki/Coupon_Exchange")+'</p></div></div><p class="event-guide-actions">'+button("collection","Check ornaments and upgrade costs")+' '+link("Shop prices",wiki+"#Shops")+'</p>')+
  block("3. Find Santa and play the games",p("The locations below are coordinates on the official map, not separate pages. Use the map to walk to each tent. Start with whichever games you find easiest; five qualifying wins are enough for the daily coupon goal.")+
  table(["Daily activity","Location","What to do"],[["Santa","Roaming","Approach and interact to collect presents."],["Present Pick","60,24","Select a present and receive its contents."],["Spin the Wheel","83,21","Spin for a random prize, including items or Bucks."]].map(row=>row.map(esc)))+
  detail("All eight mini-games: locations and playing tips",table(["Game","Coordinates","How to play"],games.map(row=>row.map(esc)))+'<p>'+link("Official game descriptions",wiki+"#Games")+'</p>')+
  '<p class="event-guide-actions">'+link("Enter official map",mapBase+maps[0][1])+' '+button("daily","Track daily rewards")+'</p>')+
  block("4. Explore for extra loot",p("Gifts on the ground contain items you can use or sell, including candy, alcohol, energy drinks and occasionally valuable boosters. Your personal gifts are not taken by other players.")+
  '<div class="ct-key-strip">'+["bronze","silver","gold"].map(k=>'<span>'+art(k)+'<strong>'+esc(k)+' key</strong></span>').join("")+'</div><p><strong>Keys and chests:</strong> keys open matching chests. Combination chests use a three-digit lock instead of a key.</p><p class="ct-warning"><strong>Watch out:</strong> Avoid the Grinch and traps; skip the Pot if your aim is to keep your rewards.</p>'+
  p("Try a short 15–20 minute walk and revisit after a break of roughly six to eight hours if convenient. This is a community strategy, not a fixed spawn timer.")+
  '<p class="event-guide-actions">'+button("tools","Combination chest solver")+' '+button("daily","Log a loot run")+' '+link("More loot strategies",guide)+'</p>')+
  block("5. Build permanent bonuses",'<div class="ct-globe-intro">'+art("Tree")+'<strong>Snow Globes · +1% item spawn rate each</strong></div>'+p("Ornaments are permanent upgrades rather than consumable rewards. Spawn ornaments increase how often you find items; speed ornaments help you move faster. Snow Globes are a type of spawn ornament earned by finishing a map’s story, each adding 1% to your item spawn rate.")+
  '<p>Once your daily objectives are done, open an adventure map with an unearned globe in its prize column. Follow its story or a walkthrough to collect the globe.</p>'+
  detail("Story maps and direct entry links",table(["Map","Globe / purpose","Open"],maps.map(([name,id,goal])=>[esc(name),esc(goal),link("Enter map",mapBase+id)]))+'<p>'+link("Snow Globe walkthrough directory",mapGuide)+' · '+link("Older story walkthroughs","https://www.torn.com/forums.php?p=threads&t=16201437")+'</p><p class="fine-print">Direct map links are from prior seasons. Use the in-game map list if a link or puzzle has changed.</p>')+
  '<p class="event-guide-actions">'+button("collection","Track permanent bonuses")+'</p>')+
  block("6. Before the event ends",'<ol><li>Finish any remaining daily activities before your personal closing time.</li><li>Buy the next affordable speed upgrade if you are investing in future events.</li><li>Decide whether to redeem all Prize Coupons at the Coupon Exchange or carry them forward. Bucks and keys also carry over.</li><li>Keep useful loot for training or other gameplay, or compare prices before selling it.</li></ol><p class="event-guide-actions">'+link("Coupon rewards","https://wiki.torn.com/wiki/Coupon_Exchange")+' '+link("Item Market","https://www.torn.com/page.php?sid=ItemMarket")+' '+button("tools","Estimate loot value")+' '+button("performance","Record proceeds")+'</p>'+endCheck)+
  detail("Optional preparation checklist",prep)+
  '<p class="event-guide-sources">'+link("Christmas Town rules",wiki)+' · '+link("Beginner forum guide","https://www.torn.com/forums.php?p=threads&t=16525440")+' · '+link("Detailed walkthrough",guide)+' · '+link("Event calendar","https://www.torn.com/calendar.php")+'</p></div>';
 }
 function other(entry,w,countdown,go,available=[],now=Date.now()){
  const steps=plans[entry.id]??entry.prep;
  return '<div class="event-walkthrough"><div class="event-guide-start"><p><strong data-event-guide-intro>'+esc(intro(w,entry.name,now))+'</strong> <strong class="event-guide-countdown" data-event-guide-countdown>'+esc(countdown)+'</strong> '+link("Open in Torn HERE",go)+'.</p><p><strong>Goal:</strong> '+esc(entry.benefit)+'.</p></div>'+block("How to participate",'<ol>'+steps.map(s=>'<li>'+esc(s)+'</li>').join("")+'</ol>')+'<p>'+link("Event rules and rewards",entry.url)+' '+(sections[entry.id]??[]).filter(id=>available.includes(id)).map(id=>button(id,id==="resources"?"Resource schedule":"Event calculators")).join(" ")+' '+button("performance","Record results")+'</p></div>';
 }
 return {maps,games,plans,phase,intro,opening,christmas,other};
})();
if(typeof module!=="undefined")module.exports=tornEventWalkthrough;
