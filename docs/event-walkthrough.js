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
 const block=(title,body)=>'<section class="event-guide-step"><h3>'+esc(title)+'</h3>'+body+'</section>';
 const p=x=>'<p>'+esc(x)+'</p>';
 function table(head,rows){return '<div class="event-guide-table-wrap"><table class="event-guide-table"><thead><tr>'+head.map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join("")+'</tr>').join("")+'</tbody></table></div>';}
 function christmas(w,countdown,prep,endCheck,now=Date.now()){
  const ct="https://www.torn.com/christmas_town.php#/",wiki="https://wiki.torn.com/wiki/Christmas_Town",guide="https://www.torn.com/forums.php?p=threads&t=16525562",mapGuide="https://www.torn.com/forums.php?p=threads&t=16525417";
  return '<div class="event-walkthrough"><div class="event-guide-start"><p><strong data-event-guide-intro>'+esc(intro(w,"Christmas Town",now))+'</strong> <strong class="event-guide-countdown" data-event-guide-countdown>'+esc(countdown)+'</strong> '+link("Enter Christmas Town HERE",ct)+'.</p><p><strong>Goal:</strong> complete your daily goals every day: earn five coupons, claim all three daily gifts, gather loot and build permanent collection bonuses.</p><div class="event-guide-goals"><span><b>5</b> coupons/day</span><span><b>3</b> daily gifts</span><span><b>1–3</b> loot runs/day (suggested)</span></div>'+button("daily","Open daily goals")+'</div>'+
  block("1. Get ready and enter",p("Before opening, check any returning balances and choose the official map for the daily tents. You do not need to stock energy or nerve for Christmas Town.")+'<p>'+link("Enter official map",mapBase+maps[0][1])+' · '+link("2026 beginner guide","https://www.torn.com/forums.php?p=threads&t=16525440")+'</p>'+prep)+
  block("2. Claim your daily gifts",table(["Activity","Where","What to do"],[["Santa","Roams the map","Find Santa and interact for daily presents; a small map with Santa may save time."],["Present Pick","60,24","Choose a present for a random item."],["Spin the Wheel","83,21","Spin once for a random reward: cash, consumables, or CT bucks."]].map(row=>row.map(esc)))+'<p>Coordinates are for the official map. '+link("Open official map",mapBase+maps[0][1])+'</p>')+
  block("3. Earn five prize coupons",p("Complete five different eligible mini-games each day. Check the actual coupon count. Extra games can still help with bucks and game-specific ornaments.")+table(["Game","Coordinates","How to play / tip"],games.map(row=>row.map(esc)))+'<p>'+link("Game rules and locations",wiki+"#Games")+' · '+button("daily","Track games and coupons")+'</p>')+
  block("4. Collect loot and open chests",p("Walk a clear route, pick up visible mystery gifts and keys, and match bronze, silver or gold keys to matching chests. Use the combination helper for three-digit locks. Avoid traps, ice and the Grinch; your personal drops are not a race against other players.")+p("Try a short 15–20 minute run and another after roughly six to eight hours if convenient. Spawn timing varies; stop when loot dries up.")+'<p>'+link("Loot and chest strategies",guide)+' · '+button("tools","Open chest solver")+' '+button("daily","Log loot run")+'</p>')+
  block("5. Complete story maps and upgrade",p("Choose adventure maps with an uncollected globe in the prize column. Each globe adds a persistent 1% spawn bonus. Buy speed ornaments with bucks when affordable; five upgrades cost 1,000 bucks total for +25% speed.")+table(["Map","Reward / purpose","Open"],maps.map(([name,id,goal])=>[esc(name),esc(goal),link("Enter map",mapBase+id)]))+'<p>'+link("Snow globe walkthrough directory",mapGuide)+' · '+link("Older map walkthroughs (routes may change)","https://www.torn.com/forums.php?p=threads&t=16201437")+' · '+button("collection","Track globes and upgrades")+'</p><p class="fine-print">Published map links are from earlier seasons; availability and puzzles may change at launch. Use the in-game map list if a link fails.</p>')+
  block("6. Rewards and end-of-event decisions",table(["Reward","Best use"],[["Prize coupons","Exchange the entire balance at once for random prizes, or retain it for next year."],["Christmas bucks","Prioritize permanent speed upgrades, then compare shop items for training or sale."],["Loot and chest items","Compare energy drinks, candy, alcohol and valuable boosters or tickets against current market prices."],["Ornaments and globes","Keep the permanent spawn and speed improvements for future events."]].map(row=>row.map(esc)))+'<p>'+link("Coupon reward pool","https://wiki.torn.com/wiki/Coupon_Exchange")+' · '+link("Shop costs and ornaments",wiki+"#Shops")+' · '+link("Item Market","https://www.torn.com/page.php?sid=ItemMarket")+' · '+button("tools","Estimate loot value")+' '+button("performance","Record proceeds")+'</p>'+p("Before your event closes, decide whether to exchange coupons or carry them over. Unused coupons, bucks and keys can carry forward.")+endCheck)+
  '<p class="event-guide-sources">'+link("Christmas Town wiki",wiki)+' · '+link("Detailed community guide",guide)+' · '+link("Personal event calendar","https://www.torn.com/calendar.php")+'</p></div>';
 }
 function other(entry,w,countdown,go,available=[],now=Date.now()){
  const steps=plans[entry.id]??entry.prep;
  return '<div class="event-walkthrough"><div class="event-guide-start"><p><strong data-event-guide-intro>'+esc(intro(w,entry.name,now))+'</strong> <strong class="event-guide-countdown" data-event-guide-countdown>'+esc(countdown)+'</strong> '+link("Open in Torn HERE",go)+'.</p><p><strong>Goal:</strong> '+esc(entry.benefit)+'.</p></div>'+block("How to participate",'<ol>'+steps.map(s=>'<li>'+esc(s)+'</li>').join("")+'</ol>')+'<p>'+link("Event rules and rewards",entry.url)+' '+(sections[entry.id]??[]).filter(id=>available.includes(id)).map(id=>button(id,id==="resources"?"Resource schedule":"Event calculators")).join(" ")+' '+button("performance","Record results")+'</p></div>';
 }
 return {maps,games,plans,phase,intro,christmas,other};
})();
if(typeof module!=="undefined")module.exports=tornEventWalkthrough;
