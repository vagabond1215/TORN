"use strict";
const tornCrimeGuide = (() => {
  const crimes = [
    ["Search for Cash","Starter","Start here; prioritize high-opportunity searches and find useful crime tools."],
    ["Bootlegging","Starter","Copy DVDs safely first; selling offers faster skill but more risk."],
    ["Graffiti","Low","Very reliable CE/NNB builder. Build reputation and use spray cans."],
    ["Shoplifting","Low–Medium","Choose stores and security windows; higher-risk targets can cause setbacks."],
    ["Card Skimming","Low–Medium","Passive side project. Install skimmers and collect after details accumulate."],
    ["Pickpocketing","Variable",""],
    ["Hustling","Low–Medium","Strong CE builder if you manage attention and suspicion."],
    ["Disposal","Medium","Daily jobs, with method-specific risks. Build skill on safer jobs."],
    ["Burglary","Medium–High","Scout and case carefully; weak confidence and repeated fails hurt chains."],
    ["Cracking","Medium–High","Needs equipment and preparation; later becomes an efficient CE builder."],
    ["Forgery","High","Multi-step projects with materials; best after a solid CE foundation."],
    ["Scamming","High","Many moving parts and mistakes; postpone until more experienced."],
    ["Arson","High","Advanced vandalism with dangerous targets; efficient CE at appropriate skill."]
  ];
  const esc = x => String(x == null ? "" : x).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const number = n => Number.isFinite(Number(n)) ? Number(n).toLocaleString() : "?";
  // In-game reference data; sources: official Crimes 2.0 wiki and Emforus's
  // Graffiti guide. Unknown outcome averages are deliberately not estimated.
  const reference=[
    ["Search for Cash","Glasses",34,["Trash","Subway","Junkyard","Beach — Metal Detector","Cemetery — Cemetery Key","Fountain — CS 75"],[["Metal Detector","Tool","Beach access"],["Cemetery Key","Tool","Cemetery access"]]],
    ["Bootlegging","High-Speed Drive",4,["Copy DVDs — 2 N; computer and blank DVDs","Sell DVDs — 5 N; copied stock","Online store — CS 50, Web Design and Development, computer"],[]],
    ["Graffiti","Paint Mask",41,["East Side","West Side","North Side","Residential District","Red-Light District","Financial District","City Centre"],[["Ladder","Tool","Extra outcomes; obtainable in West Side at CS 15",15],["Wire Cutters","Tool","Extra outcomes; obtainable in North Side at CS 25",25]]],
    ["Shoplifting","Mountain Bike",58,["Sally's Sweet Shop","Bits 'n' Bobs","TC Clothing","Super Store","Pharmacy","Cyber Force","Jewelry Store","Big Al's Gun Shop"],[["Torn City Times","Other","Additional outcomes"]]],
    ["Card Skimming","Duct Tape",0,["Install skimmer","Recover skimmer","Sell card details"],[["Card Skimmer","Tool","Required equipment"],["Spy Camera","Tool","Required equipment"]]],
    ["Pickpocketing","Cut-Throat Razor",22,["22 pedestrian types — all accessible from CS 1; difficulty varies"],[]],
    ["Hustling","Megaphone",0,["Gather audience","Demonstrate","Persuade","Play to lose","Play to win"],[]],
    ["Disposal","Latex Gloves",11,["12 daily job categories; method and nerve cost vary"],[]],
    ["Burglary","Flashlight",34,["Residential","Commercial","Industrial","Scout","Case","Burglarize"],[]],
    ["Cracking","Office Chair",0,["Computer / laptop","Rig chassis — first at CS 25","Brute force","Guess"],[]],
    ["Forgery","Magnifying Glass",0,["Driver's License","Parking Permit","Concert Ticket","Collection Bucket","Diploma","Birth Certificate","License Plate","Ordination Certificate","Court Order","Skeleton Key","Prescription","Travel Visa","ID Badge","Medical License","Bank Check","Police Badge","ATM Key","Passport","Government Contract"],[]],
    ["Scamming","Ergonomic Keyboard",0,["Collect addresses","Launch spam waves","Respond to marks"],[]],
    ["Arson","Windproof Lighter",16,["Job targets vary by size and job requirements"],[]]
  ];
  const paint=[
    ["East Side","Initial","Purple","Red"],["West Side","Initial","Green","Blue"],["North Side","Initial","Green","Orange"],
    ["Residential District","CS 50; East Side unique","White","Blue"],["Red-Light District","CS 50; West Side unique","Green","Pink"],
    ["Financial District","Crew membership","Black","Red"],["City Centre","Crew membership","Green","Blue"]
  ];
  const normalize=v=>String(v??"").toLowerCase().replace(/[^a-z0-9]/g,"");
  function skill(name){
    const raw=payload("skills","skills"),target=normalize(name);
    const list=Array.isArray(raw)?raw:Array.isArray(raw?.crimes)?raw.crimes:Array.isArray(raw?.crime)?raw.crime:[];
    const row=list.find(x=>normalize(x.name??x.crime??x.type)===target);
    const direct=Object.entries(raw?.crimes??raw?.crime??raw??{}).find(([k])=>normalize(k)===target)?.[1];
    const val=row?.skill??row?.level??row?.value??(typeof direct==="object"?direct?.skill??direct?.level:direct);
    return val!=null&&Number.isFinite(Number(val))?Number(val):null;
  }
  // A reference category is a loading hint, not evidence of absence.
  // All observed categories participate in the positive ownership check.
  function crimeInventoryEvidence(name){
    const st=tornGuideApi.state,raw=payload("itemCatalog","items"),target=normalize(name);
    const catalog=Array.isArray(raw)?raw:Object.entries(raw||{}).map(([id,x])=>({...x,id:x?.id??id}));
    const candidates=catalog.filter(x=>target&&normalize(x?.name)===target);
    const item=candidates.length===1?candidates[0]:null;
    const id=v=>/^\d+$/.test(String(v??""))&&Number.isSafeInteger(Number(v))&&Number(v)>0?Number(v):null;
    const itemId=id(item?.id);
    const match=x=>{
      const name=normalize(x?.name??x?.item?.name);
      if(name)return name===target;
      return itemId!==null&&id(x?.item_id??x?.item?.id??x?.id)===itemId;
    };
    const canonical=cat=>tornGuideApi.inventoryTypes?.find(x=>normalize(x)===normalize(cat))??null;
    const category=canonical(item?.type)||canonical(item?.category);
    const info=cat=>{
      const key="inventory:"+cat,source=tornGuideApi.sourceInfo?.(key)??{error:st.inventoryErrors?.[cat],coverage:"unknown",cached:!!st.cachedSources?.[key],at:st.fetchedAt?.[key]};
      const ttl=tornGuideApi.TTL?.[key]??900000;
      return {...source,stale:Number.isFinite(source.at)&&Date.now()-source.at>=ttl};
    };
    let retained=null,uncertain=false;
    for(const [cat,rows] of Object.entries(st.inventory??{})){
      if(!Array.isArray(rows))continue;
      const source=info(cat);
      for(const row of rows){
        if(!match(row))continue;
        const qty=row.amount??row.quantity;
        const count=qty==null||qty===""?null:Number(qty);
        if(!Number.isSafeInteger(count)||count<0){uncertain=true;continue;}
        if(count===0)continue;
        const result={status:"owned",category:cat,retained:!!(source.error||source.cached||source.stale),partial:source.coverage==="partial"};
        if(!result.retained)return result;
        retained=result;
      }
    }
    if(retained)return retained;
    // Only a complete observed catalog category can establish absence.
    // Old, partial, failed or unavailable observations cannot establish it.
    const source=category?info(category):null;
    return {status:!uncertain&&category&&Array.isArray(st.inventory?.[category])&&source?.coverage==="page-end"&&!source.error&&!source.cached&&!source.stale?"missing":"unknown",category,retained:false,partial:false};
  }
  function inventoryStatus(name,cat){
    const evidence=crimeInventoryEvidence(name);
    return evidence.status==="owned"&&!evidence.retained?true:evidence.status==="missing"?false:null;
  }
  function inventoryOwnershipLabel(evidence){
    return evidence.status==="owned"?(evidence.retained?"Owned (last observed)":"Owned"):evidence.status==="missing"?"Not owned":"Unknown";
  }
  function planningInventoryCategories(){
    const raw=payload("itemCatalog","items"),catalog=Array.isArray(raw)?raw:Object.values(raw||{});
    const categories=new Set(["Tool","Enhancer","Material","Other"]);
    for(const ref of reference)for(const [name,hint] of planningEquipment(ref)){
      const item=catalog.find(x=>normalize(x?.name)===normalize(name));
      const cat=tornGuideApi.inventoryTypes.find(x=>[item?.type,item?.category,hint].some(v=>normalize(v)===normalize(x)));
      if(cat)categories.add(cat);
      for(const value of [item?.type,item?.category]){
        const actual=tornGuideApi.inventoryTypes.find(x=>normalize(x)===normalize(value));if(actual)categories.add(actual);
      }
    }
    return [...categories];
  }
  function market(name){
    const raw=payload("itemCatalog","items");
    const item=(Array.isArray(raw)?raw:Object.values(raw||{})).find(x=>normalize(x.name)===normalize(name));
    const v=item?.market_value??item?.value?.market_price??item?.value?.market_value??item?.market_price;
    return v!=null&&Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
  }
  function reservePurchase(item,marketPrice){
    if(!item||["blankdvds50","blankdvds100"].includes(normalize(item.name)))return null;
    if(marketPrice!==null&&item.is_tradable!==false)return {price:marketPrice,source:"Market value"};
    const shops=item.value?.shops;
    const prices=[item.buy_price,item.value?.buy_price,...(Array.isArray(shops)?shops.map(shop=>shop?.buy_price):[])]
      .map(Number).filter(price=>Number.isFinite(price)&&price>0);
    return prices.length?{price:Math.min(...prices),source:"Shop buy price"}:null;
  }
  function equipment(ref){
    const [name,enhancer,,,tools]=ref;
    return [[enhancer,"Enhancer",name==="Arson"?"Crime-specific enhancer; check current effect":"5% crime experience and skill gains"],...tools];
  }
  // Planning-only supply reference. Keep short recommendation lists and
  // existing reserve/optimizer logic separate from this broader catalog.
  // Sources: https://wiki.torn.com/wiki/Forgery ; /Tool ; /Material ;
  // /Bootlegging ; /Cracking ; /Disposal ; /Search_For_Cash ; /Arson.
  const supplyGroups={
    "Search for Cash":[["Tool","Additional subway outcomes",0,["Lost and Found Office Key"]],["Material","Additional beach outcomes",0,["Bucket"]]],
    "Bootlegging":[["Tool","Computer alternatives (one supported device)",0,["Personal Computer","Laptop","Gold Laptop"]],["Material","Copying stock; loaded DVDs may be outside inventory",0,["Blank DVDs"]]],
    "Graffiti":[["Material","Paint color alternatives; consumed in game",0,["Black","Blue","Green","Orange","Pink","Purple","Red","White"].map(c=>"Spray Paint : "+c)]],
    "Disposal":[["Tool","Method or job equipment",0,["Shovel","Wheelbarrow","Double Cut File","Handkerchief"]],["Material","Job-dependent supplies",0,["Gasoline","Hydrochloric Acid","Disposable Mask","Bleach","Paper Towels","Lye","Rope","Anchor"]]],
    "Burglary":[["Tool","Target-dependent additional outcomes",0,["Jemmy","Lockpicks","Window Breaker","Credit Card","Skeleton Key"]],["Material","Target-dependent additional outcomes",0,["Rope"]]],
    "Cracking":[["Tool","Computer alternatives (one supported device)",0,["Personal Computer","Laptop"]],["Tool","Rig components; installed stock may be outside inventory",25,["CPU","eCPU","HPCPU","PSU","Computer Fan","Water Block","Heat Sink"]]],
    "Forgery":[
      ["Tool","Drafting device alternatives",1,["Personal Computer","Laptop"]],
      ["Tool","Project equipment",1,["Printer","Scissors","Perforator"]],
      ["Material","Project consumables",1,["Toner","PVC Cards","Cardstock","Adhesive Plastic","Bucket","Glue"]],
      ["Tool","Project equipment",25,["Fountain Pen","Typewriter","Wax Seal Stamp","Embosser","Lump of Coal","Hand Drill","Permanent Marker","Hot Foil Stamper","Stapler"]],
      ["Material","Project consumables",25,["Bond Paper","Certificate Seal","Inkwell","Candle","Aluminum Plate","Spray Paint : White","Spray Paint : Black","Picture Frame"]],
      ["Tool","Project equipment or template",50,["Skeleton Key","Crucible","Double Cut File","Polishing Pad","Scalpel","Graver","Card Programmer"]],
      ["Material","Project materials or consumables",50,["Sand","Brass Ingot","Medical Bill","Glow Stick","Lanyard"]],
      ["Tool","Project input (consumed)",50,["Credit Card"]],
      ["Other","Project input (consumed)",50,["Birthday Wrapping Paper"]],
      ["Tool","Project equipment or template",75,["Police Badge","Grinding Stone","Thimble","Sewing Kit","Hole Punch"]],
      ["Melee","Project equipment",75,["Hammer"]],
      ["Material","Project consumables",75,["Bank Statement","Crushed Enamel","Blowtorch","Bonded Latex","Binder"]]
    ],
    "Arson":[["Material","In-game contract supplies; unlocks may apply",0,["Gasoline","Diesel","Kerosene","Potassium Nitrate","Magnesium Shavings","Thermite","Oxygen Tank","Methane Tank","Hydrogen Tank","Sand","Fire Extinguisher"]],["Tool","In-game contract equipment",0,["Blanket"]]]
  };
  function planningEquipment(ref){
    const name=ref?.[0],rows=equipment(ref),seen=new Set(rows.map(x=>normalize(x[0])));
    for(const [cat,reason,min,names] of supplyGroups[name]??[])for(const item of names){
      const key=normalize(item);if(seen.has(key))continue;seen.add(key);
      rows.push([item,cat,reason,min||undefined]);
    }
    return rows;
  }
  function wiki(name){return "https://wiki.torn.com/wiki/"+encodeURIComponent(name==="Search for Cash"?"Search_For_Cash":name.replace(/ /g,"_"));}
  const index="https://www.torn.com/forums.php?p=threads&t=16414425";
  function detailSections(){
    return '<section class="panel"><div class="panel-heading"><h2>Crime reference</h2></div><div class="panel-content"><p class="fine-print">Expand a crime for activities, equipment, unique counts and source tables. Profit per nerve requires observed cash, loot, costs and failed attempts; no unsupported averages are substituted.</p>'+
      reference.map(ref=>{
        const [name,,uniques,activities]=ref,cs=skill(name);
        return '<details class="crime-reference" data-collapse-key="crime-reference:'+esc(name)+'"><summary><strong>'+esc(name)+'</strong><small>'+(cs===null?"CS unavailable":"CS "+number(cs))+' · '+uniques+' documented uniques</small></summary><div class="crime-reference-body"><h3>Equipment &amp; supplies</h3><ul class="crime-equipment">'+planningEquipment(ref).map(([item,cat,reason,min])=>{
          const owned=crimeInventoryEvidence(item),price=market(item);
          return '<li><strong>'+esc(item)+'</strong><span>'+esc(reason)+'</span><small>'+esc(inventoryOwnershipLabel(owned))+(price===null?"":" · $"+number(price))+'</small></li>';
        }).join("")+'</ul><h3>Activities &amp; unlocks</h3><div class="crime-table-scroll"><table class="crime-table"><thead><tr><th>Activity / requirement</th><th>Average net $/N</th></tr></thead><tbody>'+activities.map(x=>'<tr><td>'+esc(x)+'</td><td>—</td></tr>').join("")+'</tbody></table></div>'+
        (name==="Graffiti"?'<h3>Paint color preferences</h3><p class="fine-print">Any color works. Community observations suggest the following colors; not guaranteed bonuses. Each attempt costs 3 nerve.</p><div class="crime-table-scroll"><table class="crime-table"><thead><tr><th>Area</th><th>Unlock</th><th>Cash</th><th>Reputation</th></tr></thead><tbody>'+paint.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div><p>Reputation thresholds: 25 / 50 / 100 / 250 / 500 tags. At CS 70 and 5 stars in an eligible area, find the crew invitation unique. Reputation decays.</p><p>Notable unique tools: Ladder (West Side CS 15), Wire Cutters (North Side CS 25), Paint Mask (East Side CS 35). <a href="https://www.torn.com/forums.php?p=threads&t=16344567" target="_blank" rel="noopener noreferrer">Color research and unique tables</a></p>':"")+
        '<p class="fine-print"><a href="'+wiki(name)+'" target="_blank" rel="noopener noreferrer">Full unique outcomes and requirements</a> · <a href="'+index+'" target="_blank" rel="noopener noreferrer">Community profitability index</a></p></div></details>';
      }).join("")+'</div></section>';
  }
  // OC scenario-level equipment checklist. Quantities here are personal reserves,
  // not the total required by all members of a team.
  const ocReference=[
    [1,"First Aid and Abet","Lockpicks","Shaving Foam"],
    [1,"Mob Mentality","Jemmy",""],
    [1,"Pet Project","Net|Lockpicks","Dog Treats"],
    [2,"Disorderly Conduct","Megaphone","Spray Paint : Pink|Molotov Cocktail|Brick"],
    [2,"Thou Shalt Not Steal","Lockpicks|Cassock","Cell Phone"],
    [2,"Cash Me If You Can","","ID Badge|ATM Key"],
    [2,"Best of the Lot","Lockpicks|Police Badge",""],
    [3,"Smoke and Wing Mirrors","DSLR Camera|RF Detector",""],
    [3,"Market Forces","","Gasoline"],
    [3,"Gaslight the Way","Construction Helmet","ID Badge"],
    [4,"Snow Blind","","PCP"],
    [4,"Plucking the Lotus Petal","","Blank Casino Chips"],
    [4,"Stage Fright","Binoculars",""],
    [5,"Guardian Angels","","Hand Drill"],
    [5,"Honey Trap","Billfold",""],
    [5,"Counter Offer","Wire Cutters|Lockpicks","Zip Ties|Polymorphic Virus"],
    [5,"No Reserve","Bolt Cutters","Spray Paint : Black|Chloroform"],
    [6,"Bidding War","Jemmy|Dental Mirror","C4 Explosive|Flash Grenade"],
    [6,"Leave No Trace","Police Badge",""],
    [6,"Dish It Out","Bolt Cutters|Wire Cutters","Thermite|Ipecac Syrup"],
    [6,"Sneaky Git Grab","Wireless Dongle","Tunneling Virus"],
    [7,"Blast from the Past","Core Drill","Zip Ties|Shaped Charge|Firewalk Virus"],
    [7,"Window of Opportunity","Wire Cutters|Ladder|Angle Grinder","Razor Wire|Floor Cleaner"],
    [7,"Cleared for Takeoff","Large Suitcase|Hand Drill|Tracking Device|Bone Saw",""],
    [8,"Break the Bank","Hand Drill","Zip Ties"],
    [8,"Ship Happens","Core Drill","Single Red Rose"],
    [8,"Clinical Precision","","Chloroform|Blood Bag : Irradiated|Syringe"],
    [8,"Stacking the Deck","Jemmy","Smoke Grenade|ID Badge|Stealth Virus"],
    [8,"Lock Stock","","Ecstasy|Lubricant|Armored Virus"],
    [8,"Manifest Cruelty","Cigar Cutter|Car Battery","Zip Ties|Stealth Virus"],
    [9,"Ace in the Hole","","ID Badge"],
    [9,"Gone Fission","DSLR Camera|Cut-Throat Razor","Zip Ties|Thermite|C4 Explosive"],
    [9,"Hostile Takeover","China Lake","Tunneling Virus|PSU|Hard Drive|Igniter Cord|Nail Bomb"],
    [10,"Crane Reaction","Binoculars|Remote Detonator","Shaped Charge|Tear Gas"]
  ];
  const extraCrimeItems=[
    ["Search for Cash","Lost and Found Office Key|Bucket",1,"Equipment"],
    ["Bootlegging","Blank DVDs",1,"Consumable"],
    ["Graffiti","Spray Paint : Black|Spray Paint : Blue|Spray Paint : Green|Spray Paint : Orange|Spray Paint : Pink|Spray Paint : Purple|Spray Paint : Red|Spray Paint : White",3,"Consumable"],
    ["Card Skimming","Card Skimmer",5,"Equipment"],
    ["Disposal","Double Cut File|Handkerchief|Wheelbarrow|Shovel",1,"Equipment"],
    ["Disposal","Anchor|Bleach|Disposable Mask|Gasoline|Hydrochloric Acid|Lye|Paper Towels|Rope",2,"Consumable"],
    ["Burglary","Lockpicks|Rope",1,"Tool"],
    ["Cracking","Computer Fan|CPU|ECPU|HPCPU|Heat Sink",1,"Equipment"],
    ["Forgery","Card Programmer|Crucible|Embosser|Fountain Pen|Graver|Grinding Stone|Hand Drill|Hole Punch|Hot Foil Stamper|Lump of Coal|Perforator|Permanent Marker|Polishing Pad|Printer|Scissors|Sewing Kit|Thimble|Wax Seal Stamp",1,"Equipment"],
    ["Forgery","Adhesive Plastic|Aluminum Plate|Bank Statement|Binder|Bond Paper|Bonded Latex|Brass Ingot|Candle|Cardstock|Certificate Seal|Crushed Enamel|Glow Stick|Glue|Inkwell|Lanyard|Medical Bill|PVC Cards|Picture Frame|Toner",3,"Consumable"],
    ["Arson","Diesel|Fire Extinguisher|Gasoline|Hydrogen Tank|Kerosene|Magnesium Shavings|Methane Tank|Oxygen Tank|Potassium Nitrate|Sand|Thermite",3,"Consumable"]
  ];
  const reusableCrimeItems=new Set(ocReference.flatMap(([, , tools])=>tools.split("|").filter(Boolean).map(normalize)));
  const consumedCrimeItems=new Set(ocReference.flatMap(([, , , materials])=>materials.split("|").filter(Boolean).map(normalize)));
  function categoryStockDefault(name,category){
    if(!["Tool","Enhancer","Material"].includes(category))return 0;
    const key=normalize(name);
    if(key==="blankdvds")return 1;
    if(consumedCrimeItems.has(key))return 3;
    return category==="Material"&&!reusableCrimeItems.has(key)?3:1;
  }
  const reserveDefaults=[
    ["Xanax","Drug",12],["Ecstasy","Drug",2],["Erotic DVD","Booster",5],
    ["Small First Aid Kit","Medical",20],["First Aid Kit","Medical",10],["Morphine","Medical",10]
  ];
  const ocLevelBands=[[1,2],[3,4],[5,6],[7,8],[9,10]];
  let ocEnabled=new Set(ocLevelBands.map(([lo])=>lo));
  let ocOwner=null,restockTab="urgent",restockForecastDays=7,restockRules=new Map();
  const restockSettingsKey=owner=>"torn-city-guide:restock-settings:"+owner;
  function loadOcFilters(){
    const owner=String(tornGuideApi.state.identity?.id??"guest");
    if(owner===ocOwner)return;
    ocOwner=owner;restockTab="urgent";restockForecastDays=7;restockRules=new Map();ocEnabled=new Set(ocLevelBands.map(([lo])=>lo));
    try{
      const settings=JSON.parse(localStorage.getItem(restockSettingsKey(owner)));
      if(Number.isInteger(settings?.forecastDays)&&settings.forecastDays>=1&&settings.forecastDays<=28)restockForecastDays=settings.forecastDays;
      if(Array.isArray(settings?.items)){
        for(const rule of settings.items){
          if(typeof rule?.key==="string"&&typeof rule.monitored==="boolean"&&
            (rule.minimum===null||(Number.isSafeInteger(rule.minimum)&&rule.minimum>=0)))restockRules.set(rule.key,rule);
        }
      }
      const stored=settings?.ocBands??JSON.parse(localStorage.getItem("torn-city-guide:oc-bands:"+owner));
      if(Array.isArray(stored))ocEnabled=new Set(stored.filter(v=>ocLevelBands.some(([lo])=>lo===v)));
    }catch{}
  }
  function restockSettings(categories){
    const groups=[...categories].sort(([a],[b])=>a.localeCompare(b)).map(([category,items])=>{
      const rows=[...items.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(item=>{
        const rule=restockRules.get(item.key),monitored=rule?.monitored??item.target>0;
        return '<div class="restock-setting-row" data-restock-item="'+esc(item.key)+'" data-initial-monitor="'+monitored+'" data-default-monitor="'+(item.target>0)+'">'+
          '<label><input type="checkbox" data-restock-monitor '+(monitored?"checked":"")+'> '+esc(item.name)+'</label>'+
          '<input type="number" data-restock-minimum min="0" max="'+Number.MAX_SAFE_INTEGER+'" step="1" value="'+(rule?.minimum??"")+
          '" placeholder="'+(item.target||1)+'" aria-label="'+esc("Minimum stock for "+item.name)+'"></div>';
      }).join("");
      return '<details class="restock-settings-category" data-collapse-key="restock-category:'+esc(category)+'"><summary>'+esc(category)+' ('+items.size+')</summary>'+
        '<div class="restock-settings-actions"><button type="button" data-restock-all="true">Select all</button><button type="button" data-restock-all="false">Deselect all</button></div>'+rows+'</details>';
    }).join("");
    return '<template data-restock-dialog><dialog class="restock-settings-dialog" aria-labelledby="restock-settings-title"><form>'+
      '<header><h2 id="restock-settings-title">Restock settings</h2><button type="button" data-restock-close aria-label="Close">×</button></header>'+
       '<div class="restock-settings-content"><label class="restock-forecast">Urgent forecast (days) <input name="forecastDays" type="number" min="1" max="28" step="1" required value="'+restockForecastDays+'"></label><fieldset><legend>Optional OC difficulty</legend><div class="rec-oc-filters">'+
      ocLevelBands.map(([lo,hi])=>'<label><input type="checkbox" name="ocBand" value="'+lo+'" '+(ocEnabled.has(lo)?"checked":"")+'> '+lo+'–'+hi+'</label>').join("")+
      '</div></fieldset><p class="fine-print">Leave a minimum blank to use the suggested quantity. Training and assigned OC requirements are always checked.</p>'+groups+
      '</div><footer><span role="status" data-restock-status></span><button type="submit">Save settings</button></footer></form></dialog></template>';
  }
  function openRestockSettings(view,button){
    if(document.querySelector(".restock-settings-dialog[open]"))return;
    const template=view.querySelector("[data-restock-dialog]");
    const dialog=template?.content.firstElementChild.cloneNode(true);
    if(!dialog)return;
    const owner=ocOwner;
    document.body.append(dialog);
    dialog.addEventListener("click",event=>{
      if(event.target.closest("[data-restock-close]"))dialog.close();
      const bulk=event.target.closest("[data-restock-all]");
      if(bulk)for(const control of bulk.closest("details").querySelectorAll("[data-restock-monitor]"))control.checked=bulk.dataset.restockAll==="true";
    });
    dialog.addEventListener("close",()=>{
      dialog.remove();
      (button.isConnected?button:view.querySelector("[data-restock-settings]"))?.focus();
    },{once:true});
    dialog.querySelector("form").addEventListener("submit",event=>{
      event.preventDefault();
      if(owner!==String(tornGuideApi.state.identity?.id??"guest")){dialog.close();return;}
      const items=new Map(restockRules);
      for(const row of dialog.querySelectorAll("[data-restock-item]")){
        const key=row.dataset.restockItem,monitored=row.querySelector("[data-restock-monitor]").checked;
        const value=row.querySelector("[data-restock-minimum]").value;
        const minimum=value===""?null:Number(value);
        if(monitored===(row.dataset.initialMonitor==="true")&&minimum===(items.get(key)?.minimum??null))continue;
        if(minimum===null&&monitored===(row.dataset.defaultMonitor==="true"))items.delete(key);
        else items.set(key,{key,monitored,minimum});
      }
      const values=new FormData(event.currentTarget);
      const bands=new Set(values.getAll("ocBand").map(Number)),forecastDays=Number(values.get("forecastDays"));
      try{writeAccountValue(restockSettingsKey(owner),JSON.stringify({items:[...items.values()],ocBands:[...bands],forecastDays}));}
      catch{dialog.querySelector("[data-restock-status]").textContent="Settings could not be saved.";return;}
      restockRules=items;ocEnabled=bands;restockForecastDays=forecastDays;
      dialog.close();
      refreshRecommendations(view);
    });
    dialog.showModal();
  }
  const recommendationTypes=[["restock","Restock"],["consume","Actions"],["growth","Training Program"],["crime","Crime"],["education","Education"],["money","Money"]];
  let recIncomplete=true,recUniques=false,incompleteUniquesOnly=true,crimeOverride="auto";
  let recOwner=null,recEnabled=new Set(recommendationTypes.map(([id])=>id)),recExpanded=new Set();
  function loadRecFilters(){
    const owner=String(tornGuideApi.state.identity?.id??"guest");
    if(recOwner===owner)return;
    recOwner=owner;incompleteUniquesOnly=true;try{incompleteUniquesOnly=localStorage.getItem("torn-city-guide:crime-incomplete-uniques:"+owner)!=="false";}catch{}crimeOverride="auto";try{const saved=localStorage.getItem("torn-city-guide:crime-override:"+owner);if(crimes.some(([name])=>name===saved))crimeOverride=saved;}catch{}growthTab="summary";try{const saved=localStorage.getItem("torn-city-guide:growth-tab:"+owner);if(["summary","steps","build","collapsed"].includes(saved))growthTab=saved;}catch{}recExpanded=new Set();try{const saved=JSON.parse(localStorage.getItem("torn-city-guide:rec-expanded:"+owner));if(Array.isArray(saved))recExpanded=new Set(saved.filter(id=>recommendationTypes.some(([key])=>key===id)));}catch{}recIncomplete=true;recUniques=false;try{recIncomplete=localStorage.getItem("torn-city-guide:crime-incomplete:"+owner)!=="false";recUniques=localStorage.getItem("torn-city-guide:crime-uniques:"+owner)==="true";}catch{}recEnabled=new Set(recommendationTypes.map(([id])=>id));
    try{const v=JSON.parse(localStorage.getItem("torn-city-guide:rec-types:"+owner));if(Array.isArray(v))recEnabled=new Set(v.filter(id=>recommendationTypes.some(([key])=>key===id)));}catch{}
  }
  let growthSettingsOpen=false;
  function excludeOwned(){try{return localStorage.getItem("torn-city-guide:growth-exclude-owned:"+String(tornGuideApi.state.identity?.id??"guest"))!=="false";}catch{return true;}}
  const recGearIcon='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.09a2 2 0 0 1 1 1.73v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.51a2 2 0 0 1 1-1.73l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';
  const recRefreshIcon='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M5.5 8a7 7 0 0 1 11.6-2L20 12M4 12l2.9 6A7 7 0 0 0 18.5 16"/></svg>';
  const recRoutes={restock:"#inventory",growth:"#stats",calendar:"#calendar",consume:"#calendar",crime:"#crime",education:"#education",money:"#stocks"};
  const recIconButton=(label,icon,attributes="",available=true)=>'<button type="button" class="rec-header-button" aria-label="'+esc(label)+'" title="'+esc(label+(available?"":" (not configured)"))+'" '+attributes+(available?"":" disabled")+'>'+icon+'</button>';
  function energyWarSettings(){
    const defaults={mode:"scheduled",adjustment:60,lead:120};
    try{
      const data=JSON.parse(localStorage.getItem("torn-city-guide:energy-war:"+String(tornGuideApi.state.identity?.id??"guest")));
      if(!data)return defaults;
      const bounded=(value,min,max,fallback)=>Number.isInteger(value)?Math.max(min,Math.min(max,value)):fallback;
      return {mode:["off","scheduled","faction"].includes(data.mode)?data.mode:defaults.mode,
        adjustment:bounded(data.adjustment,-120,120,60),lead:bounded(data.lead===2&&!data.version?120:data.lead,0,120,120)};
    }catch{return defaults;}
  }
  function autoTrainingWatch(){
    try{return localStorage.getItem("torn-city-guide:growth-watch:"+String(tornGuideApi.state.identity?.id??"guest"))!=="false";}catch{return true;}
  }
  function growthSettings(){
    if(!growthSettingsOpen)return "";
    const war=energyWarSettings();
    return '<div class="growth-settings-panel"><label><input type="checkbox" data-growth-watch '+(autoTrainingWatch()?"checked":"")+'> Automatically detect completed training actions</label><small>Read-only Torn API checks while a training session or recommended paid action is visible. No game actions are performed.</small><label><input type="checkbox" data-growth-exclude-owned '+(excludeOwned()?"checked":"")+'> Inventory value not counted toward budget</label>'+
      '<small>Only additional purchases count when enabled. Points refills remain priced; unverified inventory is not credited.</small>'+
      '<label>War mode <select data-energy-war="mode">'+[["scheduled","Scheduled ranked wars"],["faction","Only wars with a published mode"],["off","Off"]]
        .map(([id,label])=>'<option value="'+id+'" '+(war.mode===id?"selected":"")+'>'+label+'</option>').join("")+'</select></label>'+
      '<label>Xanax cooldown adjustment (minutes) <input type="number" min="-120" max="120" step="1" value="'+war.adjustment+'" data-energy-war="adjustment"></label>'+
      '<label>Clear cooldown before war (minutes) <input type="number" min="0" max="120" step="1" value="'+war.lead+'" data-energy-war="lead"></label>'+
      '<small>Adjustment applies to a 7-hour Xanax estimate. Default +60 allows 8 hours per dose. Training ends before four cooldowns plus the clearance buffer.</small><button type="button" data-activity-settings>Rehab &amp; activity budget settings</button></div>';
  }

  function recTileStart(id,label,crimeRefreshIds=[]){
    const settings=id==="growth"?recIconButton("Training settings",recGearIcon,"data-growth-settings"):
      id==="consume"?recIconButton("Activity settings",recGearIcon,'data-activity-settings aria-haspopup="dialog"'):
      id==="restock"?recIconButton("Restock settings (minimums)",recGearIcon,'data-restock-settings aria-haspopup="dialog"'):
      id==="crime"?recIconButton("Crime settings",recGearIcon,'data-rec-crime-settings aria-haspopup="dialog"'):
      id==="calendar"?recIconButton("Calendar settings",recGearIcon,'data-activity-settings aria-haspopup="dialog"'):
      recIconButton(label+" settings",recGearIcon,"",false);
    const refresh=id==="crime"?recIconButton("Refresh crime progress",recRefreshIcon,'data-rec-crime-load="'+crimeRefreshIds.join(",")+'"',crimeRefreshIds.length>0):
      id==="consume"?recIconButton("Refresh Actions",recRefreshIcon,"data-activity-refresh",!recoveryBusy):
      id==="growth"?recIconButton("Refresh Training",recRefreshIcon,'data-growth-session="'+(loadTrainingSession()?"refresh":"war-refresh")+'"',!recoveryBusy):
      id==="money"?recIconButton("Refresh price history",recRefreshIcon,"data-rec-history"):
      id==="calendar"?recIconButton("Refresh Calendar",recRefreshIcon,"data-activity-refresh",!recoveryBusy):
      recIconButton("Refresh "+label,recRefreshIcon,"",false);
    const refill=id==="crime"?refillIndicator("nerve"):id==="growth"?refillIndicator("energy"):"";
    return '<details class="rec-tile" data-rec-group="'+esc(id)+'" '+(recExpanded.has(id)?"open":"")+'><summary class="rec-tile-heading"><a class="rec-tile-link" href="'+recRoutes[id]+'" title="Open '+esc(label)+' guide">'+esc(label)+'</a>'+refill+'<span class="rec-header-actions">'+settings+refresh+'</span></summary><div class="rec-tile-body">';
  }
  const recTileEnd='</div></details>';
  const recItem=(title,detail,link)=>'<li><div><strong>'+esc(title)+'</strong><small>'+esc(detail)+'</small></div>'+(link?'<a href="'+esc(link)+'">View</a>':"")+'</li>';
  // Wiki target groups and unique conditions; recommended skill bands are
  // conservative editorial estimates, not a measured success probability.
  const pickTargets=[
    ["Drunk Man",0,"Stumbling|Distracted","Any","Bottle of Beer × 6",true],
    ["Drunk Woman",0,"Stumbling|Distracted","Any","Bottle of Pumpkin Brew × 2",true],
    ["Elderly Man",0,"Walking","Any","Bag of Tootsie Rolls",true],
    ["Elderly Woman",0,"Walking","Any","Opium"],
    ["Homeless Person",0,"Begging|Loitering","Any","Morphine × 4, Soap on a Rope, Brick × 3, Toothbrush"],
    ["Junkie",0,"Stumbling|Loitering","Stumbling","Ecstasy, LSD, PCP, Speed"],
    ["Young Man",0,"Listening to music|On the phone|Walking","Any","Ketamine"],
    ["Young Woman",0,"Distracted|Listening to music|On the phone|Walking","Any","Ecstasy"],
    ["Businessman",1,"Walking|On the phone","Any","Speed × 2"],
    ["Businesswoman",1,"Walking|On the phone","Any","Glasses"],
    ["Jogger",1,"Walking|Jogging","Walking","Can of Crocozade",true],
    ["Laborer",1,"Walking|Distracted|On the phone","Walking","Megaphone"],
    ["Postal Worker",1,"Distracted|Walking","Distracted","Lottery Voucher"],
    ["Student",1,"Listening to music|On the phone|Running|Walking","Any","Laptop, Cannabis, Coin Purse, Cell Phone",true],
    ["Thug",1,"Loitering|Running|Walking","Loitering","PCP, Cut-Throat Razor, Billfold (male target)"],
    ["Classy Lady",2,"On the phone|Walking","On the phone","Pair of High Heels"],
    ["Cyclist",2,"Cycling","Cycling","Mountain Bike",true,100],
    ["Gang Member",2,"Loitering","Loitering","Red, Purple and Blue Spray Cans, Wire Cutters",true],
    ["Rich Kid",2,"Listening to music|On the phone|Walking","Listening to music","Six Pack of Alcohol",true],
    ["Sex Worker",2,"Soliciting|Distracted|On the phone","Soliciting","Thong"],
    ["Mobster",3,"Walking","Walking","Cash reward",true,100],
    ["Police Officer",3,"Running|Walking","Running","Billfold, Police Badge"]
  ];
  const crimeIds={"Search for Cash":1,"Bootlegging":2,"Graffiti":3,"Shoplifting":4,"Pickpocketing":5,"Card Skimming":6,"Burglary":7,"Hustling":8,"Disposal":9,"Cracking":10,"Forgery":11,"Scamming":12,"Arson":13};
  const crimeAdvice={
    "Search for Cash":"Choose Trash, Subway or Junkyard with favorable opportunity. Beach and Cemetery require tools; Fountain requires CS 75.",
    "Bootlegging":"Copy DVDs to build stock; sell when stock and skill support it. Online store requires CS 50, education and a computer.",
    "Graffiti":"Start in initial districts and build reputation. Check paint, tools and unlocks before attempting later districts.",
    "Shoplifting":"Start with Sally's Sweet Shop or Bits 'n' Bobs; check security and avoid unfavorable windows.",
    "Card Skimming":"Install skimmers at accessible low-risk locations. Collect details when live risk is acceptable; keep spare skimmers.",
    "Hustling":"Start with manageable crowds and low suspicion. Demonstrate and persuade before riskier plays.",
    "Disposal":"Choose simpler available jobs and favorable methods; skip dangerous jobs until skill and tools support them.",
    "Burglary":"Scout residential locations first; build confidence by casing. Avoid commercial or industrial locations at low skill.",
    "Cracking":"Start with shorter accessible passwords and adequate rig capacity; use guesses and brute force according to clues.",
    "Forgery":"Start with earliest unlocked documents and required materials; complete preparation before more complex projects.",
    "Scamming":"Use early unlocked campaigns and follow the in-game mark position and available persuasion actions.",
    "Arson":"Choose small accessible jobs, inspect the target and required materials, and avoid difficult jobs until conditions improve."
  };
  function crimeProgress(name){return tornGuideApi.readCrimeProgress?.(crimeIds[name])?.crimes??null;}
  function pickUniqueState(name){
    if(name==="Police Officer"&&tornMeritGuide.model().some(x=>normalize(x.name)==="pigrustler"&&x.done===true))return true;
    const uniques=crimeProgress("Pickpocketing")?.uniques;
    if(!Array.isArray(uniques))return null;
    const raw=payload("itemCatalog","items"),catalog=Array.isArray(raw)?raw:Object.entries(raw||{}).map(([id,x])=>({...x,id:x.id??id}));
    const rewardNames=u=>(u.rewards?.items??[]).map(x=>normalize(x.name??catalog.find(i=>String(i.id)===String(x.id??x.item_id))?.name));
    if(name==="Police Officer")return uniques.some(u=>rewardNames(u).includes("policebadge"))?true:null;
    if(name==="Thug")return uniques.some(u=>{const r=rewardNames(u);return ["pcp","cutthroatrazor","billfold"].every(x=>r.includes(x));})?true:null;
    return null;
  }
  // Game reference data: https://wiki.torn.com/wiki/Burglary and the
  // corresponding crime pages linked in the tile footer. Approximate CS
  // thresholds retain the wiki's question mark. Other unique examples are selective.
  const burglaryTargets=[["Residential",0,[["Beach Hut",1,"Jemmy","Cash"],["Bungalow",1,"Window Breaker","Soap on a Rope, Xanax, Vitamins, Toothbrush",["Soap on a Rope","Xanax","Vitamins","Toothbrush"]],["Mobile Home",1,"Rope","Claymore Mine, Luger, WWII Helmet",["Claymore Mine","Luger","WWII Helmet"]],["Tool Shed",1,"Lockpicks","Flashlight",["Flashlight"]],["Cottage","3?","Window Breaker","Jacket, Lawyer Business Card",["Jacket","Lawyer Business Card"]],["Apartment",14,"Credit Card","Personal Computer, High-Speed Drive, Blank DVDs",["Personal Computer","High-Speed Drive","Blank DVDs"]],["Suburban Home",22,"Window Breaker","Lottery Voucher",["Lottery Voucher"]],["Secluded Cabin",30,"Jemmy","Pack of Cuban Cigars, Windproof Lighter, Cigar Cutter",["Pack of Cuban Cigars","Windproof Lighter","Cigar Cutter"]],["Farmhouse",38,"Window Breaker","Turkey Baster, Bull Semen",["Turkey Baster","Bull Semen"]],["Lake House",46,"Jemmy","Box of Medical Supplies ×2",["Box of Medical Supplies"]],["Luxury Villa","69?","Window Breaker","Persian Rug",["Persian Rug"]],["Manor House",100,"Lockpicks","Chandelier",["Chandelier"]]]],["Commercial",1,[["Funeral Parlor",25,"Lockpicks","Empty Blood Bag, Bone Saw, Bone, Cassock",["Empty Blood Bag","Bone Saw","Bone","Cassock"]],["Market",25,"Jemmy","Fanny Pack",["Fanny Pack"]],["Postal Office",25,"Credit Card","Stamp Collection",["Stamp Collection"]],["Self-Storage Facility",25,"Skeleton Key","Opium ×4",["Opium"]],["Cleaning Agency","29?","Jemmy","Tumble Dryer",["Tumble Dryer"]],["Barbershop","35?","Lockpicks","Cut-Throat Razor",["Cut-Throat Razor"]],["Liquor Store","43?","Skeleton Key","Six Pack of Alcohol",["Six Pack of Alcohol"]],["Dentists Office","47?","Credit Card","Latex Gloves, Gold Tooth ×6",["Latex Gloves","Gold Tooth"]],["Chiropractors","56?","Window Breaker","Xanax ×3",["Xanax"]],["Recruitment Agency","77?","Window Breaker","Jade Buddha, Bowling Trophy",["Jade Buddha","Bowling Trophy"]],["Advertising Agency","100?","Skeleton Key","Can of Damp Valley ×2",["Can of Damp Valley"]]]],["Industrial",2,[["Dockside Warehouse",50,"Lockpicks","Erotic DVD",["Erotic DVD"]],["Farm Storage Unit",50,"Jemmy","Cattle Prod",["Cattle Prod"]],["Shipyard",50,"Jemmy","Anchor",["Anchor"]],["Printing Works","54?","Window Breaker","Hot Foil Stamper",["Hot Foil Stamper"]],["Brewery","60?","Rope","Empty Box, Bottle of Stinky Swamp Punch ×6",["Empty Box","Bottle of Stinky Swamp Punch"]],["Truckyard","68?","Skeleton Key","Can of Munster",["Can of Munster"]],["Old Factory","77?","Window Breaker","Empty Box, Small Explosive Device",["Empty Box","Small Explosive Device"]],["Slaughterhouse","84?","Skeleton Key","Bloody Apron",["Bloody Apron"]],["Paper Mill","91?","Skeleton Key","Cash"],["Foundry","96?","Jemmy","Yasukuni Sword",["Yasukuni Sword"]],["Fertilizer Plant","100?","Lockpicks","Truck Nuts",["Truck Nuts"]]]]];
  const crimeOptions={"Search for Cash":[["Search locations",[["Trash","2 N","Trash collection meter; unique examples: candy (CS 1), Morphine (CS 25)."],["Subway","2 N","Ridership meter; Glasses at rush hour; Card Skimmers with Lost and Found Office Key."],["Junkyard","2 N","Crushing meter; Mountain Bike at CS 5 with rating ≤49%."],["Beach","2 N · Metal Detector","Tide meter; Cemetery Key at CS 50; other unique rewards have tide requirements."],["Cemetery","2 N · Cemetery Key","Groundskeeping status; unique examples at CS 80."],["Fountain","2 N · CS 75","Coin collection meter; Lucky Quarter at CS 80."]]]],"Bootlegging":[["Activities",[["Copy DVDs","2 N","Blank DVDs and computer; build inventory across genres."],["Sell counterfeit DVDs","5 N","Copied stock; unique rewards at CS 55 (ammo), 70 (Lottery Voucher), 85 (Rosary Beads), 100 (eDVD)."],["Online store","10 N · CS 50","Computer and Web Design and Development education."],["Collect funds","1 N","Available once online store is established."]]]],"Graffiti":[["Districts · 3 N per attempt",[["East Side","Initial","Paint Mask CS 35; Residential unlock CS 50; crew at CS 70 / reputation 5."],["West Side","Initial","Ladder CS 15; Red-Light District unlock CS 50."],["North Side","Initial","Wire Cutters CS 25; crew at CS 70 / reputation 5; points CS 95."],["Residential District","East Side unique","Reputation-tier cash uniques; additional cash unique at CS 100."],["Red-Light District","West Side unique","Reputation-tier rewards; crew access at CS 70 / reputation 5."],["Financial District","Crew access","Reputation 2: Card Skimmers ×25; reputation 5: Neumune Tablet."],["City Centre","Crew access","Reputation 1: High-Speed Drive and DVDs; reputation 5: $500,000."]]]],"Shoplifting":[["Stores · selected unique examples",[["Sally's Sweet Shop","Security meter","Jawbreaker: CS 20, camera disabled."],["Bits 'n' Bobs","Security meter","Cut-Throat Razor + Shaving Foam: CS 1; Flashlight: CS 20; Duct Tape: CS 30, camera disabled; Mountain Bike: CS 90."],["TC Clothing","Cameras / checkpoints","Raincoat: CS 20, checkpoint disabled; Scissors + Tailor's Dummy: CS 40, camera disabled."],["Super Store","Security meter","DSLR Camera: CS 1, checkpoint disabled."],["Pharmacy","Cameras / checkpoints","Melatonin CS 5, cameras active; Tyrosine CS 10, cameras off / checkpoint active."],["Cyber Force","Cameras / guard","RF Detector CS 1, cameras disabled; Office Chair CS 60 (reported), guard off duty."],["Jewelry Store","Cameras / guard","Gold Teeth CS 20, guard active; Diamond Ring + Latex Gloves CS 40, guard active."],["Big Al's Gun Shop","Cameras / guards","Full Body Armor CS 1, cameras off / guards on break."]]]],"Card Skimming":[["Locations · install 6 N",[["Bus Station","CS 1",""],["Subway Station","CS 1",""],["College Campus","CS 1",""],["Post Office","CS 1",""],["Gas Station","CS 25",""],["Airport Terminal","CS 50",""],["Casino Lobby","CS 75",""],["Bank Branch","CS 100",""]]],["Actions",[["Install","Card Skimmer + Spy Camera","One pair per location."],["Recover","Live risk / collected details","Equipment returns after successful recovery."],["Sell details","Collected records","No documented unique rewards."]]]],"Hustling":[["Games",[["Cornhole","2 N","Technique progression"],["Snail Racing","2 N","Technique progression"],["Find The Lady","2 N","Technique progression"],["Shell Game","2 N","Technique progression"]]],["Audience actions",[["Gather / demonstrate / persuade","Audience interest","Review current audience and interest."],["Play to win / lose","Game technique","Review in-game suspicion and interest."],["Shill","CS 60","Optional assistant."],["Pickpocket","CS 80","Optional assistant."]]]],"Disposal":[["Daily jobs",[["Building Debris","Unique available","LSD, Vicodin, Xanax, Permanent Markers"],["Old Furniture","Unique available","Hard Drive, eCPU, CPU, HPCPU"],["Documents","Unique available","Box of Medical Supplies ×2"],["Broken Appliance","Unique available","Stash Box"],["Firearm","Unique available","M249 SAW"],["Murder Weapon","Unique available","Diamond Bladed Knife"],["Industrial Waste","Unique available","Special ammo"],["General Waste","Unique available","Assorted candy"],["Body Part","Unique available","Combat Gloves"],["Dead Body","Unique available","Epinephrine, Melatonin, Serotonin, Tyrosine"],["Vehicle","Unique available","Cash"],["Biological Waste","Job-specific requirements","No unique listed in the current reference."]]],["In-game overview",[["Daily reset","00:00 TCT","Review available jobs, in-game methods and equipment; one attempt per job."]]]],"Cracking":[["In-game jobs",[["Password targets","4–10 characters","Review target complexity, encryption and progress."],["Rig","CS 1","Computer or laptop."],["Additional chassis","CS 25 / 50 / 75","Review the rig's displayed capacity."],["Brute force","7 N","Use the in-game action; no documented uniques."]]]],"Forgery":[["Project unlocks",[["CS 1","Starter projects","Driver's License, Parking Permit, Concert Ticket, Collection Bucket"],["CS 25","Intermediate projects","Diploma, Birth Certificate, License Plate, Ordination Certificate, Court Order"],["CS 50","Advanced projects","Skeleton Key, Prescription, Travel Visa, ID Badge, Medical License"],["CS 75","Advanced projects","Bank Check, Police Badge, ATM Key, Passport, Government Contract"]]],["Preparation",[["Project requirements","Varies by project","Review the in-game material list, timers and risk before starting."]]]],"Scamming":[["In-game campaign unlocks",[["Delivery / Family / Prize","CS 1",""],["Charity / Tech support","CS 20",""],["Vacation / Tax","CS 40",""],["Advance-fee / Job","CS 60",""],["Romance / Investment","CS 80",""]]],["Activities",[["Addresses / campaigns / responses","In-game progress","Review current campaign and target indicators; no documented uniques."]]]],"Arson":[["In-game job types",[["Small targets","Job-specific","Review target size and job objectives."],["Larger targets","Job-specific","Review difficulty and requirements."],["Unique contracts","16 documented","Unique jobs have a special marker; review the job's listed reward and unlock."],["Collect","2 N","Collect completed contract payment."]]]]};
  function crimeItemStatus(name){
    const evidence=crimeInventoryEvidence(name);
    return evidence.retained?"unknown":evidence.status;
  }
  function burglaryCollected(){
    const uniques=crimeProgress("Burglary")?.uniques;
    if(!Array.isArray(uniques))return new Set();
    const raw=payload("itemCatalog","items"),catalog=Array.isArray(raw)?raw:Object.entries(raw||{}).map(([id,x])=>({...x,id:x.id??id}));
    const signature=names=>[...new Set(names.map(normalize))].sort().join("|");
    const targets=burglaryTargets.flatMap(([, ,rows])=>rows).filter(row=>row[4]);
    const matches=new Map();
    for(const row of targets){const key=signature(row[4]);matches.set(key,[...(matches.get(key)??[]),row[0]]);}
    const collected=new Set();
    for(const u of uniques){
      const items=u.rewards?.items;
      if(!Array.isArray(items)||!items.length)continue;
      const names=items.map(x=>x.name??catalog.find(i=>String(i.id)===String(x.id??x.item_id))?.name);
      if(names.some(x=>!x))continue;
      const candidates=matches.get(signature(names));
      if(candidates?.length===1)collected.add(candidates[0]);
    }
    return collected;
  }
  function burglaryRows(cs,risk,only,allCollected){
    const maxTier={low:0,medium:1,high:2}[risk]??0,known=burglaryCollected();
    const groups=burglaryTargets.filter(([,tier])=>tier<=maxTier).map(([group,tier,targets])=>{
      const rows=targets.filter(([name])=>!only||!allCollected&&!known.has(name)).map(([name,min,item,reward])=>{
        const done=allCollected||known.has(name),approx=typeof min==="string",level=Number(String(min).replace("?",""));
        const lock=!approx&&cs!=null&&cs<level,owned=crimeItemStatus(item);
        return '<li class="rec-crime-option'+(lock?" is-locked":"")+'"><div class="rec-crime-option-head"><strong class="rec-pick-risk-'+tier+'">'+esc(name)+'</strong><small>'+esc("CS "+min+(lock?" · Locked":""))+'</small></div><div class="rec-crime-option-reward">'+esc(reward)+(done?' <small>Collected</small>':"")+'</div><small>Unique requires '+esc(item)+' · <span data-item-status="'+owned+'">'+esc(owned)+'</span></small></li>';
      });
      return rows.length?'<details class="rec-crime-option-group" data-collapse-key="crime-option:'+esc(group)+'" open><summary><strong>'+esc(group)+'</strong><small>'+rows.length+' targets</small></summary><ul>'+rows.join("")+'</ul></details>':"";
    }).join("");
    return '<li class="rec-crime-options"><div><strong>Burglary targets</strong><small>District difficulty is an estimate. CS? indicates an unconfirmed unlock. Cash-only and unverified unique matches remain visible.</small>'+(groups||'<small>No incomplete targets at this risk level.</small>')+'</div></li>';
  }
  function crimeOptionRows(name,cs,risk,only,allCollected){
    if(name==="Burglary")return burglaryRows(cs,risk,only,allCollected);
    if(tornCrimeStates.data[name])return tornCrimeStates.render(name,{cs,only,allCollected,uniques:crimeProgress(name)?.uniques,catalog:payload("itemCatalog","items"),itemStatus:crimeItemStatus,owner:String(tornGuideApi.state.identity?.id??"guest")});
    const groups=crimeOptions[name];
    if(!groups)return "";
    return '<li class="rec-crime-options"><div><strong>Available activities &amp; reference options</strong><small>Static in-game reference; check live availability and requirements. Unique examples are not a complete collected-reward list.</small>'+groups.map(([heading,rows])=>'<details class="rec-crime-option-group" data-collapse-key="crime-reference-option:'+esc(heading)+'" open><summary><strong>'+esc(heading)+'</strong></summary><ul>'+rows.map(([label,meta,detail])=>'<li class="rec-crime-option"><div class="rec-crime-option-head"><strong>'+esc(label)+'</strong><small>'+esc(meta)+'</small></div>'+(detail?'<div class="rec-crime-option-reward">'+esc(detail)+'</div>':"")+'</li>').join("")+'</ul></details>').join("")+'</div></li>';
  }
  const crimeRiskRank={"Starter":0,"Low":0,"Low–Medium":1,"Medium":1,"Variable":1,"Medium–High":2,"High":2};
  function crimeFocus(prefs={},interests=[]){
    const selected=new Set(interests),priority=prefs.priority??"growth",jail=["low","medium","high"].includes(prefs.jailRisk)?prefs.jailRisk:"low";
    const goal=priority==="completion"?"completion":priority==="crime"?"progression":priority==="networth"?"economics":selected.has("OC")?"oc":selected.has("Merits")?"completion":selected.has("Crime")?"progression":"secondary";
    return {goal,priority,jail,maxRisk:{low:0,medium:1,high:2}[jail],financialRisk:prefs.risk??"low",odRisk:prefs.odRisk??"medium",interested:priority==="crime"||priority==="completion"||selected.has("Crime")||selected.has("OC")};
  }
  function crimeScenario(v){
    const parse=x=>typeof x==="string"&&/^\d+$/.test(x.trim())&&Number.isSafeInteger(Number(x))?Number(x):null;
    const [attempts,nerve,cash,items,cost]=["attempts","nerve","cash","items","cost"].map(k=>parse(v?.[k]));
    if([attempts,nerve,cash,items,cost].some(x=>x===null)||attempts<=0||nerve<=0||!Number.isSafeInteger(cash+items))return null;
    return {attempts,nerve,cash,items,cost,netCash:cash-cost,valuedNet:cash+items-cost,cashPerNerve:(cash-cost)/nerve,valuePerNerve:(cash+items-cost)/nerve,nervePerAttempt:nerve/attempts};
  }
  const blankBatch=()=>({crime:"",attempts:"",nerve:"",cash:"",items:"",cost:""});
  function scenarioSlots(p){
    const slots=Array.isArray(p?.scenarios)?p.scenarios:[p?.scenario];
    return Array.from({length:3},(_,i)=>({...blankBatch(),...(slots[i]&&typeof slots[i]==="object"?slots[i]:{})}));
  }
  function compareCrimeScenarios(slots,haircut=0,mode="cash"){
    if(!Number.isFinite(haircut)||haircut<0||haircut>100)return [];
    return slots.flatMap((s,i)=>{const r=crimeScenario(s);if(!r)return [];return [{...r,slot:i,crime:crimes.some(x=>x[0]===s.crime)?s.crime:"Unspecified",downsidePerNerve:(r.netCash+r.items*(1-haircut/100))/r.nerve}];}).sort((a,b)=>(mode==="value"?b.valuePerNerve-a.valuePerNerve:mode==="downside"?b.downsidePerNerve-a.downsidePerNerve:b.cashPerNerve-a.cashPerNerve)||a.slot-b.slot);
  }
  function nerveHeadroom(current,cap,minutes,reserve=0){
    if(![current,cap,minutes,reserve].every(Number.isSafeInteger)||current<0||cap<=0||minutes<0||minutes>10080||reserve<0||reserve>current)return null;
    const low=Math.floor(minutes/5),high=Math.ceil(minutes/5);
    const waste=spend=>{const room=Math.max(0,cap-(current-spend));return {low:Math.max(0,low-room),high:Math.max(0,high-room)};};
    const available=current-reserve,spend=high===0?0:Math.min(available,Math.max(0,current+high-cap));
    return {low,high,room:Math.max(0,cap-current),minutesToCap:Math.max(0,cap-current)*5,spend,available,without:waste(0),after:waste(spend),overCap:current>cap};
  }
  function progressionReview(rows,focus,mode="all"){
    return rows.map(x=>({...x,inRisk:crimeRiskRank[x.risk]<=focus.maxRisk,remaining:Number.isSafeInteger(x.total)&&x.total>0&&Number.isSafeInteger(x.uniques)&&x.uniques>=0?Math.max(0,x.total-x.uniques):null})).filter(x=>mode==="all"||mode==="risk"&&x.inRisk||mode==="unfinished"&&x.inRisk&&(x.cs===null||x.cs<100)||mode==="uniques"&&x.inRisk&&x.total>0&&(x.remaining===null||x.remaining>0));
  }
  function resourceEconomics(v){
    const num=k=>typeof v?.[k]==="string"&&/^\d+$/.test(v[k].trim())&&Number.isSafeInteger(Number(v[k]))?Number(v[k]):null;
    const purchase=num("purchase"),gain=num("gain"),cost=num("cost"),nerve=num("nerve"),cooldown=num("cooldown"),room=num("room");
    const equipment=purchase!==null&&gain!==null?{purchase,gain,payback:gain>0?Math.ceil(purchase/gain):null}:null;
    const consumable=cost!==null&&nerve!==null&&nerve>0&&cooldown!==null&&room!==null?{cost,nerve,cooldown,room,usable:Math.min(nerve,room),perNerve:cost/nerve,perUsable:room>0?cost/Math.min(nerve,room):null,wasted:Math.max(0,nerve-room)}:null;
    return {equipment,consumable};
  }
  function equipmentReview(items,{crime="all",scope="all",maxRisk=2,riskByCrime={}}={}){
    return items.filter(x=>(crime==="all"||x.crime===crime)&&(scope==="all"||scope==="risk"&&(riskByCrime[x.crime]??Infinity)<=maxRisk||scope==="missing"&&x.owned?.status==="missing"||scope==="unknown"&&(x.owned?.status==="unknown"||x.owned?.retained)||scope==="skill"&&Number.isFinite(x.min)&&Number.isFinite(x.cs)&&x.cs<x.min));
  }
  function crimeOutcomeSummary(rows){
    const clean=rows.filter(x=>!x.possibleOverlap),success=clean.filter(x=>x.kind.endsWith(":success")).length,fail=clean.filter(x=>x.kind.endsWith(":fail")).length,known=clean.filter(x=>Number.isSafeInteger(x.nerve)&&x.nerve>0);
    return {success,fail,overlap:rows.length-clean.length,known:known.length,nerve:known.length?known.reduce((n,x)=>n+x.nerve,0):null,rate:success+fail?100*success/(success+fail):null,clean:clean.length};
  }
  function crimeRecommendation(risk,completion,refreshIds){
    if(tornGuideApi.crimeVersion?.()===1)return '<li><div><strong>Crimes 1.0 detected</strong><small>Use the legacy crime report; Crimes 2.0 skill and unique recommendations do not apply.</small><a href="https://torn.report/crimes" target="_blank" rel="noopener noreferrer">Old Crimes report</a></div></li>';
    const riskRank=crimeRiskRank;
    const maxRisk={low:0,medium:1,high:2}[risk]??0;
    const all=crimes.map(([name,r,detail],i)=>{const progress=crimeProgress(name),cs=skill(name)??(Number.isFinite(progress?.skill)?progress.skill:null),total=reference.find(x=>x[0]===name)?.[2]??0;return {name,r,detail,i,cs,rank:riskRank[r]??2,total,uniqueCount:Array.isArray(progress?.uniques)?new Set(progress.uniques.map(u=>u.id)).size:null};});
    const allowed=all.filter(x=>x.rank<=maxRisk);
    const manual=all.find(x=>x.name===crimeOverride);
    const card=x=>{
      const ref=reference.find(y=>y[0]===x.name);
      const equipmentText=ref?equipment(ref).filter(y=>!y[3]||x.cs!=null&&x.cs>=y[3]).map(([name,cat])=>name+": "+({true:"owned",false:"missing",null:"unknown"}[inventoryStatus(name,cat)])).join(" · "):"";
      const uniqueText=x.total?x.uniqueCount==null?"Unique collection not loaded":x.uniqueCount+" / "+x.total+" Uniques Collected":"No documented unique outcomes";
      return '<li><div><strong>'+esc(x.name)+(x.cs===null?"":" "+number(x.cs))+'</strong>'+(x.cs===null?'<small>Skill unavailable</small>':"")+(x.name==="Pickpocketing"?"":'<p>'+esc(crimeAdvice[x.name]??x.detail)+'</p>')+'<small>'+esc(uniqueText)+'</small>'+(equipmentText?'<small>'+esc(equipmentText)+'</small>':"")+'</div></li>'+(x.name==="Pickpocketing"?pickpocketRows(x.cs,risk,incompleteUniquesOnly,x.uniqueCount!==null&&x.total>0&&x.uniqueCount>=x.total):crimeOptionRows(x.name,x.cs,risk,incompleteUniquesOnly,x.uniqueCount!==null&&x.total>0&&x.uniqueCount>=x.total));
    };
    if(manual){refreshIds.push(crimeIds[manual.name]);return (manual.rank>maxRisk?'<li><div><strong>Manual review exceeds selected Jail Risk</strong><small>Explicit override bypasses the qualitative difficulty filter; review in-game conditions.</small></div></li>':"")+card(manual);}
    if(recUniques){
      const scope=allowed.filter(x=>!recIncomplete||x.cs!==null&&x.cs<100);
      const unknownSkill=recIncomplete?allowed.filter(x=>x.total>0&&x.cs===null):[];
      const missing=scope.filter(x=>x.total>0&&x.uniqueCount!==null&&x.uniqueCount<x.total).sort((a,b)=>a.rank-b.rank||b.cs-a.cs||a.i-b.i);
      const unknown=scope.filter(x=>x.total>0&&x.uniqueCount===null);
      const shown=incompleteUniquesOnly?missing:scope.filter(x=>x.total>0&&x.uniqueCount!==null).sort((a,b)=>a.rank-b.rank||b.cs-a.cs||a.i-b.i);
      refreshIds.push(...new Set([...shown,...unknown,...unknownSkill].map(x=>crimeIds[x.name])));
      const summary='<li><div><strong>Unique hunt</strong><small>'+missing.length+' crimes with remaining documented uniques · '+unknown.length+' awaiting collection data. '+(recIncomplete?"Only crimes below 100 CS are included.":"CS 100 crimes are included.")+' Check in-game stars and requirements; counts are not a mapping of individual missing rewards.</small></div></li>';
      return summary+shown.map(card).join("")+(unknown.length?'<li><div><strong>Awaiting unique data</strong><small>'+esc(unknown.map(x=>x.name).join(", "))+'</small></div></li>':"")+(unknownSkill.length?'<li><div><strong>Awaiting crime skill data</strong><small>'+esc(unknownSkill.map(x=>x.name).join(", "))+'</small></div></li>':"")+(!missing.length&&!unknown.length&&!unknownSkill.length?'<li><div><strong>No remaining documented uniques in the selected filters.</strong></div></li>':"");
    }
    const eligible=allowed.filter(x=>x.cs!==null&&(!recIncomplete||x.cs<100));
    const rank=(a,b)=>(risk==="low"?a.rank-b.rank:b.cs-a.cs)||a.rank-b.rank||a.i-b.i;
    const chosen=[...eligible].sort((a,b)=>completion&&!recIncomplete?Number(a.cs>=100)-Number(b.cs>=100)||rank(a,b):rank(a,b))[0];
    if(!chosen){
      const unknown=allowed.filter(x=>x.cs===null);
      refreshIds.push(...unknown.map(x=>crimeIds[x.name]));
      return '<li><div><small>'+(unknown.length?"Crime skill data unavailable.":recIncomplete?"No unfinished crimes at this risk level.":"No crimes at this risk level.")+'</small></div></li>';
    }
    refreshIds.push(crimeIds[chosen.name]);return card(chosen);
  }
  function crimeFooter(refreshIds){
    const names=Object.keys(crimeIds).filter(name=>refreshIds.includes(crimeIds[name]));
    const requirements=names.length===1?'<a href="'+wiki(names[0])+'" target="_blank" rel="noopener noreferrer">Unique requirements</a>':
      names.length?'<details class="rec-unique-links" data-collapse-key="crime-unique-links"><summary>Unique requirements</summary>'+names.map(name=>'<a href="'+wiki(name)+'" target="_blank" rel="noopener noreferrer">'+esc(name)+'</a>').join("")+'</details>':
      '<a href="https://wiki.torn.com/wiki/Crimes_2.0" target="_blank" rel="noopener noreferrer">Unique requirements</a>';
    return '<footer class="rec-crime-actions rec-crime-footer">'+requirements+'<a href="https://torn.report/uniques" target="_blank" rel="noopener noreferrer">Unique tracker</a></footer>';
  }
  function openCrimeSettings(view,button){
    if(document.querySelector(".crime-settings-dialog[open]"))return;
    const owner=recOwner;
    const dialog=document.createElement("dialog");
    dialog.className="restock-settings-dialog crime-settings-dialog";
    dialog.setAttribute("aria-labelledby","crime-settings-title");
    dialog.innerHTML='<form><header><h2 id="crime-settings-title">Crime settings</h2><button type="button" data-crime-settings-close aria-label="Close settings">×</button></header>'+
      '<div class="crime-settings-content"><label><input type="checkbox" name="incompleteUniques" '+(incompleteUniquesOnly?"checked":"")+'> Incomplete uniques only</label>'+
      '<small>Hide confirmed collected unique rewards. Unverified rewards remain visible. In Uniques mode, completed crimes are also hidden.</small></div>'+
      '<footer><small role="status" data-crime-settings-status></small><button type="submit">Save</button></footer></form>';
    document.body.append(dialog);
    dialog.addEventListener("click",e=>{if(e.target.closest("[data-crime-settings-close]"))dialog.close();});
    dialog.addEventListener("close",()=>{
      dialog.remove();
      (button.isConnected?button:view.querySelector("[data-rec-crime-settings]"))?.focus();
    },{once:true});
    dialog.querySelector("form").addEventListener("submit",e=>{
      e.preventDefault();
      if(owner!==String(tornGuideApi.state.identity?.id??"guest")){dialog.close();return;}
      const value=dialog.querySelector('[name="incompleteUniques"]').checked;
      try{writeAccountValue("torn-city-guide:crime-incomplete-uniques:"+owner,String(value));}
      catch{dialog.querySelector("[data-crime-settings-status]").textContent="Settings could not be saved.";return;}
      incompleteUniquesOnly=value;
      dialog.close();
      refreshRecommendations(view);
      view.querySelector("[data-rec-crime-settings]")?.focus();
    });
    dialog.showModal();
  }
  function crimeFilters(){
    return '<div class="rec-oc-filters"><div class="rec-crime-settings"><button class="rec-oc-toggle" data-rec-incomplete type="button" aria-pressed="'+recIncomplete+'">&lt;100 only</button><button class="rec-oc-toggle" data-rec-uniques type="button" aria-pressed="'+recUniques+'">Uniques</button><select data-rec-crime-override aria-label="Manual crime override" title="Manual crime override"><option value="auto" '+(crimeOverride==="auto"?"selected":"")+'>Auto</option>'+crimes.map(([name])=>'<option value="'+esc(name)+'" '+(crimeOverride===name?"selected":"")+'>'+esc(name)+'</option>').join("")+'</select></div></div>';
  }
  function pickpocketRows(cs,risk,uniqueOnly=false,allCollected=false){
    const maxTier={low:0,medium:1,high:3}[risk]??0;
    const razor=inventoryStatus("Cut-Throat Razor","Enhancer");
    const avoided=uniqueOnly?pickTargets.filter(x=>pickUniqueState(x[0])===true).map(x=>x[0]):[];
    const riskLabels=["Easy","Moderate","Difficult","Very difficult"];
    const rows=pickTargets.filter(x=>x[1]<=maxTier&&!(uniqueOnly&&allCollected)&&!avoided.includes(x[0])).map(([name,tier,states,condition,reward,needRazor,min=1])=>{
      const done=allCollected||pickUniqueState(name)===true;
      const qualifier=done===true?"Collected":[min>1&&(cs==null||cs<min)?"CS "+min+" required":"",needRazor&&razor!==true?"Cut-Throat Razor required":""].filter(Boolean).join(" · ");
      const unique='<span class="rec-pick-reward">'+esc(reward)+(qualifier?' <small>'+esc(qualifier)+'</small>':"")+'</span>';
      const target='<strong class="rec-pick-risk-'+tier+'">'+esc(name)+' <span class="sr-only">('+riskLabels[tier]+' risk)</span></strong>';
      return '<li><div class="rec-pick-target-heading">'+target+(condition==="Any"?unique:"")+'</div>'+
        (condition==="Any"?"":'<dl>'+condition.split("|").map(state=>'<div><dt>'+esc(state)+'</dt><dd>'+unique+'</dd></div>').join("")+'</dl>')+'</li>';
    });
    return '<li class="rec-pickpocket"><div><strong>Recommended targets</strong>'+(rows.length?'<ul class="rec-pick-targets">'+rows.join("")+'</ul>':'<small>No incomplete unique targets at this risk level.</small>')+'</div></li>';
  }
  function currentActivityWar(now=Date.now()){
    const settings=energyWarSettings(),manual=tornActivityScheduler.events().filter(e=>e.kind==="war"&&e.end>now).sort((a,b)=>a.start-b.start)[0],war=rankedWar(now)??(manual?{start:manual.start,end:manual.end,mode:"manual",source:"Manual Calendar war"}:null);
    if(settings.mode==="off"||settings.mode==="faction"&&!war?.mode)return null;
    return tornActivityScheduler.warWindow(war,settings,now);
  }
  function activityLimits(now=Date.now()){
    const war=currentActivityWar(now),limit=tornActivityScheduler.limits({war,now});
    const account=tornTrainSequence.liveAccountStatus(tornGuideApi.state,now);
    return {...limit,war,away:account.away,statusBlocked:account.blocked,blocked:limit.blocked||account.blocked,reason:account.reason??limit.reason};
  }
  function liveOptimizationContext(prefs=tornRoadmap.preferences(),now=Date.now(),{reviewOnly=false}={}){
    loadOcFilters();loadRecFilters();
    const settings=tornActivityScheduler.settings();
    if(!reviewOnly)tornActivityScheduler.reconcileRehab(now);
    const activity=activityLimits(now);
    const health=tornActivityScheduler.addictionSnapshot(now,settings,activity.war),iconFresh=health.fresh;
    const addictionDebuff=health.penalty==null?[]:[health.penalty],highAddiction=health.blockDrugs;
    const edu=educationModel(),enrolled=Boolean((edu.id!=null&&edu.id!==0&&edu.id!=="0"&&edu.id!=="")||(Number(edu.deadline)>now));
    const inputs=tornTrainSequence.liveInputs(tornGuideApi.state,now,tornBarProjection);
    const perks=inputs.sources.perks.ready?payload("perks","perks"):null,jobPerks=Object.entries(perks||{}).filter(([key])=>/job|company/i.test(key)).flatMap(([,v])=>Array.isArray(v)?v:[]).map(x=>typeof x==="string"?x:[x?.name,x?.description,x?.effect].filter(Boolean).join(" "));
    const protectedEducation=jobPerks.some(x=>/\bRestraint\b|education is unaffected by drug addiction|education.*immune.*addiction/i.test(x));
    const educationRisk=enrolled&&!protectedEducation&&health.penalty!=null&&health.penalty>=5;
    const blockDrugs=highAddiction||educationRisk||health.penalty===null;
    const session=loadTrainingSession();
    if(!reviewOnly)reconcileRollingAction(session,activity,now);
    const remaining=prefs.weeklyBudget==null?null:Math.max(0,prefs.weeklyBudget-trainingSpend(now).reduce((sum,entry)=>sum+entry.cost,0)-(settings.sharedBudget?tornActivityScheduler.weeklySpend(now):0));
    const reserves=tornActivityScheduler.budget(remaining,settings,activity.war,health),budget=reserves.training;
    const warDeadline=activity.war?.cutoff??null;
    const profile=payload("profile","profile"),factionId=Number(profile?.faction_id??profile?.faction?.id);
    if(energyWarSettings().mode!=="off"&&factionId>0&&!inputs.sources.factionWars.ready)
      inputs.criticalIssues.push("Faction war schedule "+inputs.sources.factionWars.status+"; refresh before planning");
    const recoveryHeld=trainingRecoveryHeld();
    if(recoveryHeld)inputs.criticalIssues.push("Restored training session held for manual review");
    const options={blockDrugs:blockDrugs||prefs.odRisk==="low",excludeOwned:excludeOwned(),skipPrograms:recoveryHeld||!!session||activity.blocked||inputs.criticalIssues.length>0,restockForecastDays:recEnabled.has("restock")?restockForecastDays:undefined,naturalOnly:prefs.priority!=="growth",
      deadline:activity.deadline,warStart:activity.war?.start??null,requireDrugClear:warDeadline!==null&&activity.deadline===warDeadline,warXanaxSeconds:activity.war?Math.max(28800,activity.war.cd/1000):28800,reserveXanax:activity.war&&activity.war.cutoff<now+604800000?4:0,liveInputs:inputs};
    return {now,prefs,settings,session,recoveryHeld,activity,health,iconFresh,addictionDebuff,highAddiction,enrolled,protectedEducation,educationRisk,blockDrugs,budget,reserves,options,inputs};
  }
  function recoveryPreview(stage,reviewed,attested,report,requested){
    if(!trainingRecoveryHeld()||String(tornGuideApi.state.identity?.id)!==stage.playerId||tornTrainingRecovery.readStage(localStorage,stage.playerId)?.raw!==stage.raw)throw Error("Account or recovery record changed");
    const review=tornTrainingRecovery.reviewPrefix(stage,reviewed,attested);
    const now=Date.now(),state=tornGuideApi.state,context=liveOptimizationContext(tornRoadmap.preferences(),now,{reviewOnly:true});
    const {activity,options,inputs}=context;
    const fresh=k=>Number(state.fetchedAt?.[k]||0)>=requested&&!state.cachedSources?.[k]&&!state.errors?.[k]&&now-Number(state.fetchedAt[k])<=300000;
    if(activity.blocked||activity.war?.stale||report.warVerified===false||!fresh("travel")||!fresh("education")||!fresh("gymCatalog"))throw Error("Current activity, travel, education, gym or war evidence is unavailable or blocks training");
    if(inputs.criticalIssues.some(x=>x!=="Restored training session held for manual review"))throw Error(inputs.criticalIssues.filter(x=>x!=="Restored training session held for manual review").join(" · "));
    if(review.remaining.some(a=>["xanax","ecstasy"].includes(a.type))&&options.blockDrugs)throw Error("Drug restriction active");
    const categories=new Set(review.remaining.flatMap(a=>["xanax","ecstasy"].includes(a.type)?["Drug"]:a.type==="dvd"?["Booster"]:a.type==="candy"?["Candy"]:[]));
    for(const cat of categories)if(!inputs.sources["inventory:"+cat]?.ready||!fresh("inventory:"+cat)||state.inventoryErrors?.[cat])throw Error("Refresh "+cat+" inventory before previewing");
    if(review.remaining.some(a=>a.type==="refill")&&(!fresh("money")||inputs.points===null))throw Error("Refresh points before previewing");
    // No historical cooldown or watch state is used as fresh evidence.
    const result=tornStatPlanner.replayTrainingSession(review.session,{...options,recoveryPreview:true});
    const preview=tornTrainingRecovery.validatePreview(review,result,{now:Date.now(),deadline:options.deadline,requireDrugClear:options.requireDrugClear,warXanaxSeconds:options.warXanaxSeconds});
    return {...preview,inventoryChecked:[...categories],note:"Read-only timing and Energy preview. Supply affordability and actual expenditures are not verified; no actions are activated."};
  }
  // Cache only the expensive live training forecast. Rebuild scheduling,
  // rehab, restock and presentation from the current context on every render.
  let trainingForecastCache=null,lastForecastCheckAt=0;
  function trainingForecastKey(context,state,readPreference=()=>null){
    const {inputs,options,activity,session,prefs,health}=context;
    const {liveInputs,...policy}=options;
    const keys=["bars","cooldowns","refills","money","battlestats","gym","gymCatalog","perks","icons","profile","travel","education","factionWars","itemCatalog","pointsCatalog","inventory:Drug","inventory:Booster","inventory:Candy"];
    const revisions=keys.map(k=>[k,state.fetchedAt?.[k]??null,!!state.cachedSources?.[k],!!(k.startsWith("inventory:")?state.inventoryErrors?.[k.slice(10)]:state.errors?.[k]),inputs.sources?.[k]?.status??null]);
    const owner=String(inputs.owner??state.identity?.id??"guest");
    const bridge=state.bridge?.fields?.some(k=>k==="energy"||k==="happy")?[state.bridge.playerId,state.bridge.timestamp,state.bridge.fields.filter(k=>k==="energy"||k==="happy").sort()]:null;
    const bar=b=>b?[b.current,b.maximum,b.observedAt,b.source]:null;
    const readiness=v=>v===null||v===undefined?null:v<=0;
    const rawCooldowns=state.data?.cooldowns?.cooldowns??state.data?.cooldowns;
    const preferenceKeys=["build","plan-view"].map(k=>readPreference("torn-city-guide:"+k+":"+owner));
    // Blocked limits can expose a moving 'now' deadline; the identity of
    // the restriction matters, not its current countdown value.
    return JSON.stringify([owner,revisions,bridge,bar(inputs.energy),bar(inputs.happy),
      readiness(inputs.drug),readiness(inputs.booster),inputs.booster==null?null:Math.floor(inputs.booster/1800),
      inputs.refillUsed,inputs.points,inputs.wallet,inputs.criticalIssues,
      context.budget,prefs.priority,prefs.risk,prefs.odRisk,prefs.weeklyBudget,health.penalty,
      {...policy,deadline:activity.blocked?null:policy.deadline},
      activity.blocked,activity.statusBlocked,activity.reason,activity.war?.phase,activity.war?.stale,
      context.recoveryHeld,session?[session.started,session.index,session.lastConfirmed??null]:null,
      preferenceKeys,rawCooldowns?.booster_max??rawCooldowns?.max_booster??null]);
  }
  function forecastKey(context){
    return trainingForecastKey(context,tornGuideApi.state,key=>{try{return localStorage.getItem(key);}catch{return null;}});
  }
  function forecastExpiry(plan,now){
    const program=plan?.program;
    const first=(program?.cycleExecution??program?.execution??[]).find(actionable);
    // A readiness boundary is absolute in the original forecast, not a
    // fresh relative countdown starting at each render.
    const boundary=first?.at>0&&Number.isFinite(program?.generatedAt)?program.generatedAt+first.at*1000:null;
    return Math.min(now+120000,boundary!==null&&boundary>now?boundary:Infinity);
  }
  function forecastReusable(cache,key,now){
    return !!cache&&cache.key===key&&now>=cache.at&&now<cache.expires;
  }
  function liveForecast(context,{reviewOnly=false}={}){
    const {budget,prefs,options,now}=context;
    if(reviewOnly)return tornStatPlanner.homeTrainingAdvice(budget,prefs.risk,options);
    const key=forecastKey(context);
    if(forecastReusable(trainingForecastCache,key,now))return trainingForecastCache.plan;
    const plan=tornStatPlanner.homeTrainingAdvice(budget,prefs.risk,options);
    trainingForecastCache={key,at:now,expires:forecastExpiry(plan,now),plan};
    return plan;
  }
  function checkForecastReassessment(view,route,now=Date.now()){
    if(!view?.isConnected||view.hidden||document.visibilityState==="hidden"||
      !["home","calendar"].includes(route)||recoveryBusy||tornGuideApi.state.loading||
      now-lastForecastCheckAt<5000||!trainingForecastCache)return false;
    lastForecastCheckAt=now;
    // Do not replace a form while a user is editing it. Existing explicit
    // change handlers and the next eligible tick will apply the update.
    if(view.contains(document.activeElement)&&document.activeElement?.matches?.("input,textarea,select,[contenteditable=true]"))return false;
    const context=liveOptimizationContext(tornRoadmap.preferences(),now,{reviewOnly:true});
    if(context.session)return false; // locked sessions use their own watcher
    if(forecastReusable(trainingForecastCache,forecastKey(context),now))return false;
    refreshActivityView(view);return true;
  }
  function currentRehabProposal(context,scheduled,now){
    const {activity,health,settings,inputs,recoveryHeld}=context;
    const profile=payload("profile","profile"),st=tornGuideApi.state;
    const status=String(profile?.status?.state??"").toLowerCase(),stamp=Number(st.fetchedAt?.profile||0);
    const travelAvailable=!recoveryHeld&&Number(st.identity?.level??profile?.level)>=15&&["okay","ok"].includes(status)&&!st.errors?.profile&&!st.cachedSources?.profile&&stamp>0&&stamp<=now&&now-stamp<15*60000&&!activity.blocked;
    return tornActivityScheduler.events().some(e=>e.kind==="rehab"&&!e.completedAt&&e.end>now)?null:tornActivityScheduler.rehabWindow({now,health,war:activity.war,actions:scheduled.map(e=>e.start),drugReady:Number.isFinite(inputs.drug)&&inputs.drug>0?now+inputs.drug*1000:null,s:settings,travelAvailable});
  }
  function trainingRecommendationContext(prefs=tornRoadmap.preferences(),now=Date.now(),{reviewOnly=false,context:provided=null}={}){
    const context=provided??liveOptimizationContext(prefs,now,{reviewOnly});
    const {settings,session,activity,health,iconFresh,addictionDebuff,highAddiction,enrolled,protectedEducation,educationRisk,blockDrugs,budget,reserves,options}=context;
    const plan=liveForecast(context,{reviewOnly});
    // Keep live actions paused. Only the shared Calendar/Timeline receives
    // a conditional forecast after an identifiable return to Torn.
    const returnWindow=!context.recoveryHeld&&activity.statusBlocked?
      tornActivityScheduler.trainingReturnWindow(tornGuideApi.state,now,activity.war):null;
    let scheduled=context.recoveryHeld||activity.statusBlocked||activity.blocked||activity.war?.stale||session&&(sessionDeadlineConflict(session,activity,now)||options.blockDrugs&&session.drugRisk)?[]:activityEventsForTraining(session,plan?.program,now,context.inputs);
    if(returnWindow){
      const projected=tornActivityScheduler.trainingReturnInputs(context.inputs,returnWindow.at);
      if(session){
        scheduled=activityEventsForTraining(session,null,now,context.inputs,returnWindow.at);
        const restricted=scheduled.findIndex(e=>options.blockDrugs&&["xanax","ecstasy"].includes(e.action));
        if(restricted>=0)scheduled=scheduled.slice(0,restricted);
      }else if(projected&&!projected.criticalIssues.length){
        const future=tornStatPlanner.homeTrainingAdvice(budget,prefs.risk,{...options,skipPrograms:false,deadline:returnWindow.deadline,
          requireDrugClear:activity.war?.cutoff!=null&&activity.war.cutoff===returnWindow.deadline,liveInputs:projected,restockForecastDays:undefined});
        scheduled=activityEventsForTraining(null,future?.program,now,projected);
      }
      // Stop the suffix at the first conflict rather than silently dropping
      // individual steps. A drug must clear before a war stacking cutoff.
      const cutoff=returnWindow.deadline,warCutoff=activity.war?.cutoff!=null&&activity.war.cutoff===cutoff;
      const conflict=scheduled.findIndex(e=>e.start<returnWindow.at||e.action==="refill"&&tornActivityScheduler.warRefillReserved(activity.war,e.start)||cutoff!==null&&(e.start>=cutoff||warCutoff&&e.drugCooldownSeconds>0&&e.start+Math.max(e.drugCooldownSeconds*1000,e.action==="xanax"?Math.max(28800000,activity.war?.cd??0):14400000)>cutoff));
      if(conflict>=0)scheduled=scheduled.slice(0,conflict);
      scheduled=scheduled.map(e=>({...e,source:"Post-travel training forecast",returnForecast:{at:returnWindow.at,owner:returnWindow.owner}}));
    }
    const rehab=currentRehabProposal(context,scheduled,now);
    return {...context,plan,avoidWarDrugs:blockDrugs||prefs.odRisk==="low",rehab,scheduled,returnWindow};
  }
  function retainedTimingText(review,fmt=tornActivityScheduler.time){
    if(!review)return "";
    return "Observed cooldown and availability window "+fmt(review.readyAt)+"; retained dose "+fmt(review.due)+" ("+Math.ceil(review.delay/60000)+" min later). "+(review.refillFirst?"A retained refill precedes this dose. ":"Retained action order or timing constraints remain. ")+"Review the plan in Energy; earlier consumption is not verified.";
  }
  function activityEventsForTraining(session,program,now=Date.now(),inputs=null,notBefore=now){
    const valueItems=tornTrainSequence.calendarValuation(inputs);
    const labels={xanax:"Xanax",ecstasy:"Ecstasy",train:"Gym training",candy:"Candy",dvd:"Erotic DVD",refill:"Energy refill",externalHappy:"Coordinated happiness boost"};
    const rows=session?sessionSchedule(session,now,notBefore).filter(x=>!x.done).map(x=>({step:x.step,at:x.due,source:"Active training cycle",timingReview:x.timingReview,cycle:trainingExecutionMode(session)==="structured"?{key:"active-"+session.started,label:session.label==="Maximum Energy"?"Max E":session.label}:null})):
      (program?.execution??[]).map((step,i)=>({step,at:program.generatedAt+step.at*1000,source:"Optimal Budget forecast",candy:program.calendarCandy?.[i],cycle:program.calendarCycles?.[i]})).filter(x=>actionable(x.step));
    return rows.filter(x=>Number.isFinite(x.at)&&labels[x.step.type]).map(({step,at,source,candy,cycle,timingReview},i)=>{
      // Match sessionSchedule for locked sessions; the simulator's post-action
      // drug balance is the duration for a new forecast. No extra gameplay logic.
      const drugCooldownSeconds=step.type==="xanax"||step.type==="ecstasy"?
        session?(step.type==="xanax"?session.timing?.xanaxCD??25200:session.timing?.ecstasyCD??12900):step.after?.drug:null;
      return {id:"training-"+i,kind:"training",sequence:i,cycleKey:cycle?.key,programLabel:cycle?.label,action:step.type,quantity:step.quantity,energy:step.energy,trainCount:step.trainCount,title:labels[step.type]+(step.type==="train"?" · "+number(step.energy)+" E":["candy","dvd"].includes(step.type)?" × "+number(step.quantity):""),start:at,end:at,source,drugCooldownSeconds,items:valueItems(step,candy),...(timingReview?{detail:retainedTimingText(timingReview)}:{})};
    });
  }
  function calendarEvents(training,now=Date.now()){
    const valueItems=tornTrainSequence.calendarValuation(training.inputs);
    const war=training.activity.war;
    let preparation=energyWarAdvice(training,now);
    // A known future war remains visible even while its evidence ages.
    // These are conditional calendar markers only, never action readiness.
    if(war?.phase==="upcoming"&&!training.recoveryHeld&&!preparation?.doses?.length&&(war.stale||preparation?.blocked)){
      preparation={...tornActivityScheduler.warPreparation(war,null,null,false,now),unverified:true};
    }
    return tornActivityScheduler.schedule({now,war,preparation,health:training.health,rehab:training.rehab,training:training.scheduled,limit:training.returnWindow?training.returnWindow.deadline:training.activity.blocked?now:training.activity.deadline}).map(e=>/^war-dose-\d+$/.test(e.id)?{...e,items:valueItems({type:"xanax",quantity:1})}:e);
  }
  // The rail is account-scoped rather than route-scoped. Rebuild war,
  // commitments and API timers from current evidence even on a cold route.
  // Reuse expensive unlocked training forecasts only while their inputs match.
  function railForecastKey(now=Date.now(),context=null){
    const st=tornGuideApi.state,activity=context?.activity??activityLimits(now),session=context?context.session:loadTrainingSession();
    const inputs=context?.inputs??tornTrainSequence.liveInputs(st,now,tornBarProjection);
    let build=null;try{build=localStorage.getItem("torn-city-guide:build:"+String(st.identity?.id??"guest"));}catch{}
    const keys=["profile","travel","bars","cooldowns","refills","battlestats","gym","gymCatalog","perks","icons","money","education","factionWars","itemCatalog","pointsCatalog","inventory:Candy","inventory:Drug","inventory:Booster"];
    return JSON.stringify([st.identity?.id??null,keys.map(k=>[st.fetchedAt?.[k]??null,k.startsWith("inventory:")?st.inventoryErrors?.[k.slice(10)]??null:st.errors?.[k]??null]),st.bridge?.timestamp??null,build,Object.entries(inputs.sources??{}).map(([k,v])=>[k,v.status]),inputs.criticalIssues,!!inputs.energy,!!inputs.happy,inputs.drug!==null,inputs.drug==null?null:inputs.drug<=0,inputs.booster!==null,inputs.booster==null?null:inputs.booster<=0,inputs.refillUsed,context?.health?.penalty??tornActivityScheduler.addictionSnapshot(now,tornActivityScheduler.settings(),activity.war).penalty,tornRoadmap.preferences(),energyWarSettings(),tornActivityScheduler.settings(),tornActivityScheduler.events(),excludeOwned(),trainingRecoveryHeld(),activity.war,activity.blocked,activity.reason,activity.blocked?null:activity.deadline,session?.started??null,session?.index??null,session?.notBefore??null,session?.lastConfirmed??null]);
  }
  function reusableRailForecast(snapshot,owner,key,now,returnWindow=null){
    return !!snapshot&&snapshot.owner===owner&&snapshot.key===key&&Number.isFinite(snapshot.at)&&snapshot.at<=now&&now-snapshot.at<=300000&&Array.isArray(snapshot.rows)&&
      (snapshot.returnWindow?.at??null)===(returnWindow?.at??null)&&(snapshot.returnWindow?.owner??null)===(returnWindow?.owner??null)&&(snapshot.returnWindow?.deadline??null)===(returnWindow?.deadline??null)&&
      snapshot.rows.filter(e=>e.kind==="training").every(e=>e.start>=now&&
        (returnWindow?e.returnForecast?.at===returnWindow.at&&e.returnForecast?.owner===returnWindow.owner&&
          (returnWindow.deadline===null||e.start<returnWindow.deadline):!e.returnForecast));
  }
  function railSchedule(now=Date.now(),snapshot=null){
    const owner=String(tornGuideApi.state.identity?.id??"guest");
    const context=liveOptimizationContext(tornRoadmap.preferences(),now,{reviewOnly:true});
    const {activity,session,inputs,recoveryHeld,options}=context,key=railForecastKey(now,context);
    const returnWindow=!recoveryHeld&&activity.statusBlocked?tornActivityScheduler.trainingReturnWindow(tornGuideApi.state,now,activity.war):null;
    const reuse=reusableRailForecast(snapshot,owner,key,now,returnWindow)&&!recoveryHeld;
    let scheduled=[],rehab=null,nextSnapshot=reuse?snapshot:null;
    const normal=!activity.blocked&&!activity.war?.stale&&!inputs.criticalIssues.length&&!!inputs.energy&&!!inputs.happy&&inputs.drug!==null&&inputs.booster!==null;
    const retainedReady=!recoveryHeld&&session&&!activity.statusBlocked&&!activity.blocked&&!activity.war?.stale&&!sessionDeadlineConflict(session,activity,now)&&!(options.blockDrugs&&session.drugRisk);
    if(retainedReady)scheduled=activityEventsForTraining(session,null,now,inputs);
    else if(reuse&&(normal||returnWindow)){
      scheduled=snapshot.rows.filter(e=>e.kind==="training"&&(!session||returnWindow&&e.returnForecast));
      if(options.blockDrugs&&scheduled.some(e=>["xanax","ecstasy"].includes(e.action)))scheduled=[];
    }
    if(reuse&&!activity.blocked&&!recoveryHeld)rehab=currentRehabProposal(context,scheduled,now);
    if(!reuse&&!recoveryHeld&&(normal||returnWindow||retainedReady)){
      // Build the same forecast on a cold route, without reconciling rehab
      // expenses, activating a session or making a network request.
      const training=trainingRecommendationContext(context.prefs,now,{reviewOnly:true,context});
      if(!retainedReady)scheduled=training.scheduled;
      rehab=training.rehab;
    }
    const rows=calendarEvents({...context,avoidWarDrugs:options.blockDrugs,scheduled,returnWindow,rehab},now);
    const combined=rows.sort((a,b)=>a.start-b.start);
    if(!reuse)nextSnapshot={owner,key,at:now,returnWindow,rows:combined};
    return {rows:combined,war:activity.war,forecast:normal||!!returnWindow||!!retainedReady||!!activity.war&&!activity.war.stale,snapshot:nextSnapshot};
  }
  function rehabPanel(training){
    const {health,rehab,reserves}=training,fmt=tornActivityScheduler.time;
    const warning=health.level==="restricted"?"Drug recommendations restricted until refreshed addiction data clears the threshold.":health.level==="unknown"?"Addiction status unavailable; drug recommendations paused until icons refresh.":health.level==="recommended"?"Rehabilitation recommended.":health.level==="preferred"?"Rehabilitation preferred when a suitable gap exists.":"";
    const active=tornActivityScheduler.events().find(e=>e.kind==="rehab"&&!e.completedAt&&e.end>Date.now());
    const confirmed=tornActivityScheduler.events().filter(e=>e.kind==="rehab"&&e.completedAt).sort((a,b)=>b.completedAt-a.completedAt)[0];
    if(!active&&!rehab&&!confirmed&&!reserves.warReserve&&!reserves.rehabReserve&&!["preferred","recommended","restricted"].includes(health.level))return "";
    return '<div class="activity-rehab-details"><strong>Rehabilitation &amp; activity reserves</strong>'+(warning&&health.level!=="unknown"?'<small>'+esc(warning)+'</small>':"")+
      (active?'<small>Rehab reserved: '+esc(fmt(active.start))+' to '+esc(fmt(active.end))+'</small>':rehab?'<small>Rehab proposal: '+esc(fmt(rehab.start))+' to '+esc(fmt(rehab.end))+' · estimate $'+number(rehab.cost)+(rehab.overlapsCooldown?" · fits cooldown":"")+(rehab.requiresPause?" · pause training":"")+'</small><button type="button" data-activity-rehab>Reserve rehab window</button>':["preferred","recommended","restricted"].includes(health.level)?'<small>No verified travel window yet; check travel eligibility, live status and upcoming commitments.</small>':"")+
      (confirmed?'<small>Last rehab confirmed '+esc(fmt(confirmed.completedAt))+(confirmed.rehabCost==null?" · cost unknown":" · $"+number(confirmed.rehabCost))+'</small>':"")+
      (reserves.warReserve||reserves.rehabReserve?'<small>Reserved cash: war $'+number(reserves.warReserve)+' · rehab $'+number(reserves.rehabReserve)+(reserves.shortfall?" · exceeds available budget":"")+'</small>':"")+'</div>';
  }
  function calendarRenderOptions(training){return {now:training.now,war:training.activity.war,liveDrugSeconds:training.inputs?.owner!=null?training.inputs.drug:null};}
  function calendarCard(training,full=false,events=null){
    return '<small class="fine-print">Recorded activity spending (7 days): $'+number(tornActivityScheduler.weeklySpend())+'</small>'+tornActivityScheduler.render(events??calendarEvents(training,training.now),{full,homeTile:!full,timelineScope:full?"calendar":null,...calendarRenderOptions(training)})+rehabPanel(training)+(full?tornActivityScheduler.manualForm()+tornActivityScheduler.expenseForm():'<a class="fine-print" href="#calendar">Open full Calendar / add commitments</a>');
  }
  function renderCalendar(){
    loadOcFilters();loadRecFilters();
    const training=trainingRecommendationContext(tornRoadmap.preferences());
    activityContext=training;
    const rows=calendarEvents(training,training.now);
    if(typeof tornRightRail!=="undefined")tornRightRail.setSchedule(rows,training.activity.war,"calendar");
    return '<header class="panel topic-header"><h1 id="topic-title" tabindex="-1">Calendar</h1><p>Shared TCT agenda for training, rehabilitation, faction commitments and account timers.</p></header><section class="panel"><div class="panel-heading"><h2>Activity schedule</h2><div class="activity-page-actions"><button type="button" data-activity-settings>Settings</button><button type="button" data-activity-refresh>Refresh</button></div></div><div class="panel-content">'+calendarCard(training,true,rows)+'<p class="fine-print"><a href="https://github.com/vagabond1215/TORN/blob/main/docs/activity-scheduler-plan.md" target="_blank" rel="noopener noreferrer">Scheduling design and limitations</a></p></div></section>';
  }
  let activityContext=null;
  function refreshActivityView(view){
    if(!view?.isConnected)return;
    if(tornGuideApi.routeName()==="calendar"){view.innerHTML=renderCalendar();wireActivity(view);}
    else if(tornGuideApi.routeName()==="home")refreshRecommendations(view);
  }
  function wireActivity(view){
    tornActivityScheduler.wire(view,()=>refreshActivityView(view));
    if(view.dataset.activityActionsBound==="1")return;view.dataset.activityActionsBound="1";
    view.addEventListener("click",async e=>{
      const gear=e.target.closest("[data-activity-settings]"),refresh=e.target.closest("[data-activity-refresh],[data-activity-war-refresh]"),rehab=e.target.closest("[data-activity-rehab]");
      if(gear){e.preventDefault();tornActivityScheduler.settingsDialog(()=>refreshActivityView(view),gear);return;}
      if(refresh&&!recoveryBusy){e.preventDefault();recoveryBusy=true;refresh.disabled=true;
        Promise.resolve(tornGuideApi.loadPage(refresh.hasAttribute("data-activity-war-refresh")?"warProgress":refresh.closest('[data-rec-group="consume"]')?"actions":"calendar",true)).catch(()=>{}).finally(()=>{recoveryBusy=false;refreshActivityView(view);});return;}
      if(rehab&&activityContext?.rehab&&!recoveryBusy){
        const r=activityContext.rehab,owner=recOwner;
        if(!tornActivityScheduler.rehabSnapshot()){
          recoveryBusy=true;rehab.disabled=true;
          try{await tornGuideApi.loadPage("rehabProgress",true);}catch{}finally{recoveryBusy=false;}
          if(owner!==String(tornGuideApi.state.identity?.id??"guest"))return;
        }
        const now=Date.now(),start=Math.max(now,r.start),end=start+r.duration;
        const limit=activityLimits(now),busy=tornActivityScheduler.events().some(x=>x.blocking&&start<x.end&&end>x.start);
        if(limit.blocked||busy||limit.war&&end>limit.war.cutoff){refreshActivityView(view);return;}
        const baseline=tornActivityScheduler.rehabSnapshot(now);
        if(tornActivityScheduler.saveEvent({id:"rehab-"+now,kind:"rehab",title:"Switzerland rehabilitation (reserved)",start,end,blocking:true,rehabBaseline:baseline}))refreshActivityView(view);
      }
    });
  }
  let growthTab="summary";
  const growthTabIds=["summary","steps","build"];
  function nextGrowthTab(current,id,toggle=false){
    return growthTabIds.includes(id)?toggle&&current===id?"collapsed":id:current;
  }
  function growthDetails(tabs){
    if(growthTab!=="collapsed"&&!tabs.some(([id])=>id===growthTab))growthTab="summary";
    const focusTab=growthTab==="collapsed"?"summary":growthTab;
    const tabbar='<div class="growth-tabs" role="tablist" aria-label="Training details">'+tabs.map(([id,label])=>'<button type="button" role="tab" id="growth-tab-'+id+'" aria-controls="growth-panel-'+id+'" aria-selected="'+(growthTab===id)+'" aria-expanded="'+(growthTab===id)+'" tabindex="'+(focusTab===id?"0":"-1")+'" data-growth-tab="'+id+'">'+label+'</button>').join("")+'</div>';
    const panels=tabs.map(([id,,body])=>'<div class="growth-tab-panel" role="tabpanel" id="growth-panel-'+id+'" aria-labelledby="growth-tab-'+id+'" '+(growthTab===id?"":"hidden")+'>'+body+'</div>').join("");
    return tabbar+panels;
  }
  let sessionOwner=null,trainingSession=null,trainingDraft=null,rollingCandidate=null;
  // Undefined means unreadable. Only a verified absence allows a new session.
  let sessionRaw;
  const trainingSpendKey=()=> "torn-city-guide:training-spend:"+String(tornGuideApi.state.identity?.id??"guest");
  function trainingSpend(now=Date.now()){
    try{
      const saved=JSON.parse(localStorage.getItem(trainingSpendKey()));
      return Array.isArray(saved)?saved.filter(entry=>Number.isFinite(entry?.at)&&entry.at>now-7*86400000&&Number.isFinite(entry.cost)&&entry.cost>=0):[];
    }catch{return [];}
  }
  // Keep the seven-day spending view separate from the complete backup record.
  function trainingLedger(){
    const value=localStorage.getItem(trainingSpendKey())??"[]";
    if(typeof tornAccountStorage!=="undefined")tornAccountStorage.validRecords([{section:"training-spend-estimates",value}],sessionOwner);
    const entries=JSON.parse(value);
    if(!Array.isArray(entries))throw Error("Unreadable training spend.");
    return entries;
  }
  function saveTrainingLedger(entries){
    if(entries.length>2000)throw Error("Training spend history full.");
    const value=JSON.stringify(entries);
    if(typeof tornAccountStorage!=="undefined")tornAccountStorage.validRecords([{section:"training-spend-estimates",value}],sessionOwner);
    writeAccountValue(trainingSpendKey(),value);
  }
  function reserveCycleSpend(session,cost){
    const entries=trainingLedger(),prior=entries.find(entry=>entry.started===session.started);
    if(prior){
      if(prior.action||prior.cost!==cost)throw Error("Conflicting training spend. Review the saved cycle.");
      return;
    }
    saveTrainingLedger([...entries,{started:session.started,at:Date.now(),cost}]);
  }
  function retireReviewedTraining(session){
    const owner=sessionOwner,key="torn-city-guide:training-session:"+owner;
    const verify=()=>{
      if(trainingRecoveryHeld()||owner!==String(tornGuideApi.state.identity?.id)||session!==trainingSession||
        JSON.stringify(JSON.parse(localStorage.getItem(key)))!==JSON.stringify(session))throw Error("Saved session changed or is held.");
    };
    verify();
    const historyKey="torn-city-guide:activity-training-history:"+owner;
    const history=JSON.parse(localStorage.getItem(historyKey)??"[]");
    if(!tornTrainingRecovery.validHistory(history))throw Error("Unreadable training history.");
    const record={started:session.started,reason:"Energy review",label:session.label,confirmed:session.actions.slice(0,session.index),
      completed:session.completed??{},confirmedSpend:session.confirmedSpend??0,reservedSpend:session.cycleSpend??null};
    // Archive before removing the active record. A failed write can be retried.
    const prior=history.find(row=>row.started===record.started);
    if(prior){
      if(!Object.keys(record).every(k=>JSON.stringify(prior[k])===JSON.stringify(record[k])))throw Error("Conflicting training history.");
    }else{
      history.push({...record,ended:Date.now()});
      if(!tornTrainingRecovery.validHistory(history))throw Error("History full or incompatible. Preserve the active plan for review.");
      writeAccountValue(historyKey,JSON.stringify(history));
    }
    const reserve=Math.max(session.cycleSpend??0,session.confirmedSpend??0);
    if(session.index&&reserve>0)reserveCycleSpend(session,reserve);
    verify();
    writeAccountValue(key,null);
    sessionRaw=null;trainingSession=null;trainingDraft=null;rollingCandidate=null;
  }
  function accountForCycle(session){
    if(trainingRecoveryHeld()||sessionOwner!==String(tornGuideApi.state.identity?.id??"guest")||!(session.cycleSpend>0))return;
    reserveCycleSpend(session,session.cycleSpend);
  }
  async function reviewNextCycle(view,session){
    if(trainingRecoveryHeld()||recoveryBusy)return;
    const owner=sessionOwner,requested=Date.now();
    recoveryBusy=true;recoveryMessage="Cycle complete · updating the next recommendation…";
    refreshRecommendations(view);
    try{
      await tornGuideApi.loadPage("energy",true);
      if(loadTrainingSession()!==session||sessionOwner!==owner)return;
      const state=tornGuideApi.state,stamps=state.fetchedAt;
      if(["bars","cooldowns","battlestats"].some(key=>(stamps?.[key]??0)<requested||state.errors?.[key])){
        recoveryMessage="Fresh training data unavailable. Refresh to plan the next cycle.";return;
      }
      assertStoredSession(session);
      accountForCycle(session);
      trainingSession=null;if(!saveTrainingSession())return;
      recoveryMessage="Readiness updated.";readinessExpires=Date.now()+3500;
    }catch(error){recoveryMessage="Could not review the next cycle: "+String(error.message??error);}
    finally{recoveryBusy=false;if(view.isConnected)refreshRecommendations(view);}
  }
  function writeAccountValue(key,value){
    const owner=String(key).split(":").at(-1);
    if(typeof tornTrainingRecovery!=="undefined"&&tornTrainingRecovery.journalHeld(localStorage,owner))throw Error("Account restore is pending");
    if(typeof tornAccountStorage!=="undefined")tornAccountStorage.trackedWrite(localStorage,owner,key,value);
    else if(value===null)localStorage.removeItem(key);
    else localStorage.setItem(key,value);
  }
  function trainingRecoveryHeld(){
    const id=tornGuideApi.state.identity?.id;
    if(typeof tornTrainingRecovery!=="undefined")return tornTrainingRecovery.held(localStorage,id);
    // Mixed cached assets must not silently release a stored hold.
    if(!/^[1-9][0-9]{0,14}$/.test(String(id??"")))return false;
    try{return localStorage.getItem("torn-city-guide:training-session-review:v1:"+id)!==null||localStorage.getItem("torn-city-guide:restore-journal:v1:"+id)!==null;}catch{return true;}
  }
  function loadTrainingSession(){
    const owner=String(tornGuideApi.state.identity?.id??"guest");
    if(trainingRecoveryHeld()){sessionOwner=null;trainingSession=null;trainingDraft=null;rollingCandidate=null;return null;}
    if(sessionOwner!==owner){
      sessionOwner=owner;trainingSession=null;rollingCandidate=null;sessionRaw=undefined;
      try{
        const raw=localStorage.getItem("torn-city-guide:training-session:"+owner);
        if(raw===null)sessionRaw=null;
        else{
          const x=JSON.parse(raw);
          if(x?.version===1&&Array.isArray(x.actions)&&x.actions.length<=2000&&Number.isFinite(x.started)&&Number.isInteger(x.index)&&x.index>=0&&x.index<=x.actions.length){
            trainingSession=x;sessionRaw=raw;
          }
        }
      }catch{}
    }
    return trainingSession;
  }
  // Reject visible peer changes. Web Storage cannot make this check atomic.
  function assertStoredSession(session){
    const key="torn-city-guide:training-session:"+sessionOwner;
    if(trainingRecoveryHeld()||sessionOwner!==String(tornGuideApi.state.identity?.id??"guest")||
       session!==trainingSession||sessionRaw===undefined||localStorage.getItem(key)!==sessionRaw)
      throw Error("Saved training changed, is unreadable or is held. Reload and review it.");
    return key;
  }
  function saveTrainingSession(){
    if(trainingRecoveryHeld()||sessionOwner!==String(tornGuideApi.state.identity?.id??"guest"))return false;
    try{
      const key=assertStoredSession(trainingSession),raw=trainingSession?JSON.stringify(trainingSession):null;
      writeAccountValue(key,raw);
      sessionRaw=raw;return true;
    }catch(error){
      // Discard unsaved UI state. Re-read the persisted prefix before retry.
      sessionOwner=null;trainingSession=null;trainingDraft=null;rollingCandidate=null;sessionRaw=undefined;
      recoveryMessage="Training change was not saved. "+String(error.message??error);return false;
    }
  }
  const actionable=x=>Number.isFinite(x.at)&&x.at>=0&&!["wait","autoWait","happyReset"].includes(x.type)&&(x.type!=="train"||x.energy>0)&&(!["candy","dvd"].includes(x.type)||x.quantity>0);
  // Reconcile only future actions. Confirmed steps are immutable; missing live
  // snapshots never imply that an action happened.
  // A gym train/refill/drug confirmation does not invalidate a recent
  // booster observation. Only a confirmed booster can make it pre-action.
  function observedSessionBooster(session,state,now){
    const stamp=Number(state.fetchedAt?.cooldowns||0),raw=state.data?.cooldowns?.cooldowns??state.data?.cooldowns;
    const value=raw?.booster,seconds=typeof value==="object"?value?.remaining??value?.time_left:value;
    if(state.errors?.cooldowns||!(stamp>0&&stamp<=now&&now-stamp<=300000)||seconds==null||seconds===""||!Number.isFinite(Number(seconds))||Number(seconds)<0)return null;
    for(let i=session.index-1;i>=0;i--){
      if(!["candy","dvd"].includes(session.actions[i]?.type))continue;
      const confirmed=session.completed?.[i]??session.lastConfirmed??session.started;
      if(stamp<=confirmed)return null;
      break;
    }
    return {stamp,end:stamp+Number(seconds)*1000,remaining:Math.max(0,Number(seconds)-(now-stamp)/1000)};
  }
  function candyBatchAdvice(session,state,now){
    const step=session.actions[session.index];
    if(step?.type!=="candy")return null;
    const live=observedSessionBooster(session,state,now),cap=session.timing?.boosterCap,unit=session.timing?.candyCD,planned=step.quantity;
    if(!live||!Number.isFinite(cap)||cap<=0||!Number.isFinite(unit)||unit<=0||!Number.isSafeInteger(planned)||planned<=0)return {unknown:true,planned};
    // Torn permits one final booster when the existing cooldown is at
    // (not above) the cap, consistent with the training simulator.
    const available=live.remaining>cap?0:Math.floor((cap-live.remaining)/unit)+1;
    return {planned,available,quantity:Math.min(planned,available),remaining:live.remaining,readyAt:Math.max(now,live.end-cap*1000)};
  }
  function sessionSchedule(session,now=Date.now(),notBefore=now){
    const actions=session.actions,done=session.completed??{},timing=session.timing??{},st=tornGuideApi.state;
    const last=Number(session.lastConfirmed)||session.started;
    const raw=payload("bars","bars"),bridge=st.bridge;
    const bridgeEnergy=bridge?.fields?.includes("energy")&&bridge.timestamp>Number(st.fetchedAt?.bars||0);
    const barAt=bridgeEnergy?bridge.timestamp:Number(st.fetchedAt?.bars||0);
    const e=barAt>=last&&barAt<=now&&now-barAt<=300000&&(bridgeEnergy||!st.errors?.bars&&!st.cachedSources?.bars)?tornBarProjection("energy",raw?.energy,barAt,now):null;
    const cd=payload("cooldowns","cooldowns"),cdAt=Number(st.fetchedAt?.cooldowns||0);
    const cdEnd=key=>{const v=cd?.[key],n=Number(typeof v==="object"?v?.remaining??v?.time_left:v);return cdAt>=last&&v!=null&&Number.isFinite(n)&&n>=0?cdAt+n*1000:0;};
    const observedBooster=observedSessionBooster(session,st,now);
    // A fresh noncached cooldown measured after the last confirmed dose
    // replaces the old estimate, including when it ends earlier.
    const drugRaw=cd?.drug,drugSeconds=typeof drugRaw==="object"?drugRaw?.remaining??drugRaw?.time_left:drugRaw;
    let confirmedDose=null;
    for(let i=session.index-1;i>=0;i--)if(["xanax","ecstasy"].includes(actions[i]?.type)){
      confirmedDose=done[i]??last;break;
    }
    const liveDrug=cdAt>0&&cdAt>=last&&cdAt<=now&&now-cdAt<=300000&&!st.errors?.cooldowns&&!st.cachedSources?.cooldowns&&
      drugSeconds!=null&&drugSeconds!==""&&Number.isFinite(Number(drugSeconds))&&Number(drugSeconds)>=0&&
      (confirmedDose===null||cdAt>confirmedDose);
    let drugClockKnown=liveDrug;
    // Only remove the explicitly identified automatic cooldown portion of
    // a saved interval. Preserve unknown/manual waits, ordering, and any
    // independent not-before restriction. Never mutate persisted actions.
    function spacing(step,prior,index){
      const original=Math.max(0,step.at-prior),next=actions[index+1],
        nextKey=actions.slice(index+1).find(x=>["xanax","ecstasy","train","refill"].includes(x.type));
      const reasons=["xanax","ecstasy"].includes(step.type)?["Drug cooldown","Drug cooldown before Xanax"]:
        step.type==="train"&&next?.type==="xanax"?["Drug cooldown before Xanax"]:
        ["candy","dvd"].includes(step.type)&&nextKey?.type==="ecstasy"?["Drug cooldown before happiness boost"]:[];
      if(!drugClockKnown||!reasons.length||!Array.isArray(step.waitsBefore))return {original,remaining:original,gate:false};
      const valid=w=>Number.isFinite(w.duration)&&w.duration>0&&Number.isFinite(w.end)&&w.end<=step.at&&w.end-w.duration>=prior;
      // Overlapping unclassified or malformed waits cannot be safely removed.
      if(step.waitsBefore.some(w=>!valid(w)))return {original,remaining:original,gate:false};
      const ranges=step.waitsBefore.filter(w=>reasons.includes(w.reason)&&!step.waitsBefore.some(other=>!reasons.includes(other.reason)&&
        w.end-w.duration<other.end&&other.end-other.duration<w.end))
        .map(w=>[w.end-w.duration,w.end]).sort((a,b)=>a[0]-b[0]);
      let covered=0,until=prior;
      for(const [start,end] of ranges){covered+=Math.max(0,end-Math.max(start,until));until=Math.max(until,end);}
      return {original,remaining:Math.max(0,original-covered),gate:covered>0};
    }
    let drugEnd=liveDrug?cdAt+Number(drugSeconds)*1000:Math.max(cdEnd("drug"),session.drugUntil||0),boosterEnd=observedBooster?.end??Math.max(cdEnd("booster"),session.boosterUntil||0),energy=e?.current??null,energyAt=now;
    const cap=e?.maximum??session.maxEnergy??150,cost=session.gym?.energy??10;
    let refillDay=tornTrainSequence.energyRefillUsedToday(now)?Math.floor(now/86400000):session.refillDay??null,previousAt=session.index>0?actions[session.index-1].at:0,previousDue=last;
    const rows=[];
    let pendingDoseSeen=false,energyReview=null;
    for(let i=0;i<actions.length;i++){
      const x=actions[i];if(i<session.index){rows.push({step:x,done:true,due:done[i]??null});continue;}
      if(energyReview){rows.push({step:x,done:false,due:null,energyReview});continue;}
      const gap=spacing(x,previousAt,i);
      let savedFloor=i===session.index?session.notBefore||0:0;
      // Legacy confirmation stored the original relative gap as an
      // absolute floor. Drop only that exact derived value when rebasing.
      if(gap.remaining<gap.original&&savedFloor===last+gap.original*1000)savedFloor=last+gap.remaining*1000;
      let due=Math.max(now,notBefore,previousDue+(x.midnightRefill?0:gap.remaining*1000),savedFloor);
      const isDrug=["xanax","ecstasy"].includes(x.type),gate=isDrug||gap.gate;
      let drugWait=gate&&drugEnd>due,energyWait=false,refillWait=false;
      if(gate)due=Math.max(due,drugEnd);
      const isCandy=x.type==="candy",isBooster=isCandy||x.type==="dvd",unit=isCandy?timing.candyCD??1800:timing.dvdCD??21600;
      let qty=x.quantity??1;
      let happyWait=false,boosterWait=false,boosterPending=false;
      if(isBooster){
        // Max Candy uses the available slots, not a wait for the original full batch.
        const boosterReady=boosterEnd-(timing.boosterCap??86400)*1000+(isCandy?0:Math.max(0,qty-1)*unit*1000);
        boosterWait=boosterReady>due;boosterPending=boosterReady>now;
        due=Math.max(due,boosterReady);
        const next=actions.slice(i+1).find(step=>["xanax","ecstasy","train","refill"].includes(step.type));
        if(next?.type==="ecstasy"){drugWait=drugEnd>now;due=Math.max(due,drugEnd);}
        const immediate=isCandy&&tornTrainSequence.immediateCandyBatch?.(session);
        const leftAtStart=Math.max(0,(boosterEnd-due)/1000);
        const estimate=isCandy&&unit>0?Math.min(qty,Math.max(0,Math.floor(((timing.boosterCap??86400)-leftAtStart)/unit)+1)):qty;
        const delay=tornHappinessBook().active?0:immediate&&estimate>0?
          tornTrainSequence.candyResetWait(due/1000,900,estimate):tornTrainSequence.happyResetWait(due/1000);
        happyWait=delay>0;
        // Unknown or unusually large batches cannot be treated as ready.
        due+=delay===null?900000:delay*1000;
        if(isCandy&&unit>0){
          const left=Math.max(0,(boosterEnd-due)/1000);
          qty=Math.min(qty,Math.max(0,Math.floor(((timing.boosterCap??86400)-left)/unit)+1));
        }
      }
      if(x.midnightRefill&&refillDay===null){const reset=(Math.floor(previousDue/86400000)+1)*86400000;refillWait=reset>now;due=Math.max(due,reset);}
      if(x.type==="refill"&&refillDay!==null){const reset=(refillDay+1)*86400000;refillWait=reset>now;due=Math.max(due,reset);}
      if(energy!==null){
        const regen=t=>{if(energy<cap){const first=energyAt===now?Math.max(0,e.until)*1000:e.interval*1000;const elapsed=t-energyAt;if(elapsed>=first)energy=Math.min(cap,energy+(1+Math.floor((elapsed-first)/(e.interval*1000)))*e.step);}energyAt=t;};
        regen(due);
        if(x.type==="train"){
          const wanted=Number(x.energy);
          if(!Number.isFinite(wanted)||wanted<=0||!Number.isFinite(cost)||cost<=0||wanted%cost!==0){
            energyReview={target:x.energy,available:energy,cap,reason:"Saved training does not match the gym Energy cost."};
          }else{
            if(energy<wanted&&wanted<=cap){energyWait=true;const wait=Math.ceil((wanted-energy)/e.step)*e.interval*1000;due+=wait;regen(due);}else if(i===session.index&&due>now&&e.current<wanted&&wanted<=cap)energyWait=true;
            if(energy<wanted)energyReview={target:wanted,available:Math.floor(energy/cost)*cost,cap,reason:wanted>cap?"Saved training requires Energy above the natural cap; no sufficient projected source precedes it.":"Projected Energy is insufficient for the saved training step."};
            else energy-=wanted;
          }
        }
        if(x.type==="xanax")energy=Math.min(1000,energy+250);
        if(x.type==="refill")energy=Math.max(energy,cap);
      }else if(x.type==="train")energyReview={target:x.energy,available:null,cap,reason:"Current Energy is unverified; cannot validate the saved training amount."};
      if(energyReview){
        // Do not publish a happiness boost whose dependent training is unfunded.
        for(let j=rows.length-1;j>=session.index&&!rows[j].done&&["candy","dvd","ecstasy","externalHappy"].includes(rows[j].step.type);j--)
          rows[j]={step:rows[j].step,done:false,due:null,energyReview};
        rows.push({step:x,done:false,due:null,energyReview});continue;
      }
      const executionSeconds=isCandy&&tornTrainSequence.immediateCandyBatch?.(session)?tornTrainSequence.candyExecutionSeconds(qty):null;
      const readyAt=Math.max(now,notBefore,drugEnd),timingReview=isDrug&&!pendingDoseSeen&&liveDrug&&due-readyAt>=60000?{readyAt,due,delay:due-readyAt,refillFirst:rows.some(r=>!r.done&&r.step.type==="refill"&&r.due>=readyAt&&r.due<=due)}:null;
      rows.push({step:isCandy?{...x,quantity:qty}:x,done:false,due,happyWait,boosterWait,boosterPending,drugWait,energyWait,refillWait,...(executionSeconds!==null?{executionSeconds}:{}),...(timingReview?{timingReview}:{})});
      if(isDrug)pendingDoseSeen=true;
      if(x.type==="xanax"||x.type==="ecstasy"){drugEnd=due+(x.type==="xanax"?timing.xanaxCD??25200:timing.ecstasyCD??12900)*1000;drugClockKnown=true;}
      if(isBooster)boosterEnd=Math.max(due,boosterEnd)+qty*unit*1000;
      if(x.type==="refill")refillDay=Math.floor(due/86400000);
      previousAt=x.at;previousDue=due;
    }
    return rows;
  }
  const sessionTime=at=>at==null?"Confirmed":new Date(at).toLocaleString(undefined,{month:"short",day:"numeric",hour:"2-digit",minute:"2-digit"});
  function sessionActions(execution){
    const actions=[];
    let waits=[];
    for(const step of execution){
      if(["wait","autoWait"].includes(step.type)&&Number.isFinite(step.end)&&step.end>step.at){
        waits.push({reason:step.reason,duration:step.end-step.at,end:step.end});
      }else if(actionable(step)){
        actions.push(waits.length?{...step,waitsBefore:waits}:step);
        waits=[];
      }
    }
    return actions;
  }
  function sessionWaitText(wait,due,actionAt,live){
    const remaining=live?Math.min(wait.duration,Math.max(0,(due-Date.now())/1000-(actionAt-wait.end))):wait.duration;
    return tornTrainSequence.waitTitle(wait.reason??"")+" "+tornTctClock.formatDuration(remaining);
  }
  function sessionSteps(session,names,fmt,notBefore=Date.now()){
    return sessionSchedule(session,Date.now(),notBefore).map(({step:x,done,due,energyReview},i)=>{
      const waits=(energyReview?[]:x.waitsBefore??[]).map((wait,j)=>'<li class="growth-session-wait"><time></time><span data-session-wait="'+i+'" data-wait-index="'+j+'">'+
        esc(sessionWaitText(wait,due,x.at,i===session.index))+'</span></li>').join("");
      return waits+'<li data-session-row="'+i+'" class="'+(done?"growth-step-done":i===session.index?"growth-step-next":"")+'"><time data-session-time>'+esc(energyReview?"Review required":sessionTime(due))+'</time><span>'+(done?"✓ ":"")+esc(x.type==="candy"?"Max Candy":x.type==="train"?"Train "+session.stat:names[x.type]??x.type)+(x.type==="dvd"?" × "+fmt(x.quantity):"")+(i===session.index?" · Next":"")+'</span></li>';
    }).join("");
  }
  function prepState(plan,blockDrugs){
    if(trainingRecoveryHeld())return {ready:false,label:"Restored training session held for review",due:null};
    const program=plan?.program,raw=payload("bars","bars"),st=tornGuideApi.state;
    const inputs=tornTrainSequence.liveInputs(st,Date.now(),tornBarProjection),projected=inputs.energy;
    const cd=payload("cooldowns","cooldowns"),drug=cd?.drug;
    const remaining=drug==null?null:Math.max(0,Number(typeof drug==="object"?drug.remaining??drug.time_left:drug)-(Date.now()-Number(st.fetchedAt?.cooldowns||Date.now()))/1000);
    if(!program||!projected||!inputs.happy)return {ready:false,label:"Load current Energy and Happiness",due:null};
    const generated=Number(program.generatedAt),activity=activityLimits(inputs.now);
    if(inputs.criticalIssues.length||!Number.isFinite(generated)||inputs.now-generated>300000||
      program.source==="optimal-budget"&&(inputs.drug===null||inputs.booster===null))
      return {ready:false,label:"Refresh live training data before starting",due:null};
    const profile=payload("profile","profile"),factionId=Number(profile?.faction_id??profile?.faction?.id);
    if(energyWarSettings().mode!=="off"&&factionId>0&&!inputs.sources.factionWars.ready)
      return {ready:false,label:"Refresh faction war schedule before starting",due:null};
    if(activity.blocked||program.deadline&&inputs.now>=program.deadline-60000)return {ready:false,label:"Scheduled activity prevents training",due:null};
    if((program.cycleExecution??program.execution??[]).some(x=>x.type==="refill"&&tornActivityScheduler.warRefillReserved(activity.war,inputs.now+x.at*1000)))return {ready:false,label:"Refill reserved for war; refresh training plan",due:null};
    if(activity.deadline!=null&&activity.deadline<generated+program.horizonSeconds*1000+60000&&activity.deadline!==program.deadline)
      return {ready:false,label:"Activity deadline changed; refresh training plan",due:null};
    const e=projected.current,cap=projected.maximum,cost=Number(plan.gym?.energy)||10;
    const first=(program.cycleExecution??program.execution).find(actionable),startsZero=program.startEnergy==="zero"&&program.id!=="natural";
    if(program.source==="optimal-budget"||program.source==="natural"){
      if(blockDrugs&&program.drugRisk)return {ready:false,label:"Drug restriction active",due:null};
      if(!first)return {ready:false,label:"No trainable cycle available",due:null};
      if(trainingExecutionMode(program)!=="structured"&&first.at>0){
        const {due,waitKind}=opportunityWaitState(program,inputs.now);
        // A forecast reaching its time is not fresh evidence. Recompute
        // before allowing Start, avoiding a second copy of the initial wait.
        return {ready:false,label:due>inputs.now?"Wait for the projected opportunity; verify readiness":"Refresh to verify training readiness",due,waitKind};
      }
      return {ready:true,label:"Ready to follow "+program.label,due:null};
    }
    if(blockDrugs&&program.drugRisk)return {ready:false,label:"Drug restriction active",due:null};
    if(startsZero){
      if(remaining===null)return {ready:false,label:"Check drug cooldown",due:null};
      const alreadyStacked=e>=cap+250;
      if(alreadyStacked)return {ready:false,label:"Existing Energy stack detected · review before starting",due:null};
      // For a zero-E jump, spend natural energy as close to the first Xanax as possible.
      let wait=remaining;
      if(e>0&&e%cost!==0&&e<cap){let n=1;while(n<=cost&&Math.min(cap,e+n*projected.step)%cost!==0)n++;if(n<=cost)wait=Math.max(wait,projected.until+(n-1)*projected.interval);}
      if(wait>0)return {ready:false,label:e>0?"Wait, then train to 0 E and take Xanax":"Wait for first Xanax",waitKind:wait>remaining?"energy":"drug",nextAction:e>0?"Train to 0 E, then take Xanax":"Take Xanax",due:Date.now()+wait*1000};
      if(e>0)return {ready:false,label:"Train "+plan.stat+" · "+Math.floor(e/cost)*cost+" E, then start at 0 E and take Xanax",due:null};
      return {ready:true,label:"Ready to begin Xanax stack",due:null};
    }
    if(program.id!=="natural"&&e<cap){const wait=projected.until+Math.max(0,Math.ceil((cap-e)/projected.step)-1)*projected.interval;return {ready:false,label:"Regenerate to "+cap+" E ("+e+" / "+cap+")",waitKind:"energy",nextAction:"Start "+program.label,due:Date.now()+wait*1000};}
    if(first?.type==="xanax"&&remaining>0)return {ready:false,label:"Wait for Xanax cooldown",waitKind:"drug",nextAction:"Take Xanax",due:Date.now()+remaining*1000};
    return {ready:true,label:"Ready to start "+program.label,due:null};
  }
  let recoveryBusy=false,recoveryMessage="",readinessExpires=0;
  function recoverySnapshot(now=Date.now()){
    const input=tornTrainSequence.liveInputs(tornGuideApi.state,now,tornBarProjection),E=input.energy,H=input.happy;
    if(!E||!H||input.drug===null||input.booster===null)return null;
    return {energy:E.current,cap:E.maximum,happy:H.current,maxHappy:H.maximum,drug:input.drug,booster:input.booster,at:now};
  }
  // Compare actual API snapshots, not extrapolated bars or the planned
  // starting state. A newly observed cooldown alone is not proof of a dose.
  function trainingWatchSnapshot(session,now=Date.now()){
    if(!session)return null;
    const st=tornGuideApi.state,stamps=st.fetchedAt??{},bars=payload("bars","bars"),cd=payload("cooldowns","cooldowns"),refills=payload("refills","refills");
    const barAt=Number(stamps.bars)||0,cdAt=Number(stamps.cooldowns)||0,statAt=Number(stamps.battlestats)||0,refillAt=Number(stamps.refills)||0;
    if(!barAt||!cdAt||barAt>now||cdAt>now||Math.abs(barAt-cdAt)>60000||now-Math.min(barAt,cdAt)>120000||st.errors?.bars||st.errors?.cooldowns||st.cachedSources?.bars||st.cachedSources?.cooldowns||
      Number(st.bridge?.timestamp||0)>barAt)return null;
    const val=x=>x==null?null:Number.isFinite(Number(x))?Number(x):null;
    const seconds=x=>val(typeof x==="object"?x?.remaining??x?.time_left:x);
    const entry=payload("battlestats","battlestats")?.[session.statKey];
    const stat=!st.errors?.battlestats&&statAt&&Math.abs(statAt-cdAt)<=60000?val(typeof entry==="object"?entry?.value:entry):null;
    const energy=val(bars?.energy?.current),cap=val(bars?.energy?.maximum),happy=val(bars?.happy?.current),maxHappy=val(bars?.happy?.maximum),drug=seconds(cd?.drug),booster=seconds(cd?.booster);
    const rawUsed=refills?.energy_refill_used??refills?.energy?.used;
    const refillUsed=!st.errors?.refills&&!st.cachedSources?.refills&&refillAt&&Math.floor(refillAt/86400000)===Math.floor(now/86400000)&&typeof rawUsed==="boolean"?rawUsed:null;
    if([energy,cap,happy,maxHappy,drug,booster].some(x=>x===null||x<0)||cap<=0)return null;
    return {at:Math.min(barAt,cdAt),barAt,cdAt,statAt,refillAt,energy,cap,happy,maxHappy,drug,booster,stat,refillUsed};
  }
  function detectWatchedAction(step,before,after,timing={},gymCost=10){
    if(!step||!before||!after||after.barAt<=before.barAt||after.cdAt<=before.cdAt)return false;
    const elapsed=Math.max(0,(after.at-before.at)/1000);
    if(elapsed>180||elapsed<0)return false; // avoid inferring individual actions over long gaps
    const regen=Math.ceil(elapsed/300)*5+5;
    const drugJump=after.drug-Math.max(0,before.drug-elapsed);
    const boostJump=after.booster-Math.max(0,before.booster-elapsed);
    const energyGain=after.energy-before.energy,happyGain=after.happy-before.happy;
    const drugMatch=(target,tolerance)=>drugJump>1800&&Math.abs(drugJump-target)<=tolerance+elapsed;
    if(step.type==="xanax"){
      const expected=Math.min(250,Math.max(0,1000-before.energy));
      return expected>0&&energyGain>=expected-5&&energyGain<=expected+regen&&drugMatch(timing.xanaxCD??25200,5400);
    }
    if(step.type==="ecstasy"){
      const expected=Math.min(99999,before.happy*2)-before.happy;
      return expected>0&&happyGain>=Math.max(1,expected-25)&&happyGain<=expected+25&&Math.abs(energyGain)<=regen&&drugMatch(timing.ecstasyCD??12900,3600);
    }
    if(step.type==="candy"||step.type==="dvd"){
      const qty=Number(step.quantity??1),unit=step.type==="candy"?timing.candyCD??1800:timing.dvdCD??21600;
      const predicted=Math.max(0,(step.after?.happy??0)-(step.before?.happy??0));
      return qty>0&&predicted>0&&Math.abs(boostJump-qty*unit)<=60+elapsed&&happyGain>=Math.max(1,predicted-25)&&happyGain<=predicted+25;
    }
    if(step.type==="refill"){
      return before.refillUsed===false&&after.refillUsed===true&&after.refillAt>before.refillAt&&Math.floor(before.at/86400000)===Math.floor(after.at/86400000)&&energyGain>0&&after.energy>=after.cap;
    }
    if(step.type==="train"){
      const expected=Math.max(0,Number(step.energy)||0),gain=after.stat-before.stat;
      return before.stat!=null&&after.stat!=null&&after.statAt>before.statAt&&gain>0&&expected>=gymCost&&
        before.energy-after.energy>=Math.max(gymCost,expected-regen)&&before.energy-after.energy<=expected+regen;
    }
    return false;
  }
  // Only the currently recommended paid action is observed. A candidate is
  // in memory, not a recoverable training session or a purchase transaction.
  function rollingEvidence(candidate,after){
    const before=candidate?.sample,step=candidate?.step;
    if(!before||!after||after.barAt<=before.barAt||after.cdAt<=before.cdAt||after.at<=before.at)return "pending";
    if(detectWatchedAction(step,before,after,candidate.timing,candidate.gymCost))return "confirmed";
    const elapsed=(after.at-before.at)/1000,drug=after.drug-Math.max(0,before.drug-elapsed),boost=after.booster-Math.max(0,before.booster-elapsed);
    const suspect=step.type==="xanax"?drug>1800||after.energy-before.energy>=100:
      step.type==="candy"?boost>60:step.type==="refill"?before.refillUsed===false&&after.refillUsed===true:false;
    return suspect?"review":"unchanged";
  }
  function rollingReceipt(entries,candidate,after,manual=false){
    const started=candidate.sample.at,at=after.at,action=candidate.step.type,cost=candidate.cost;
    if(!["xanax","candy","refill"].includes(action)||!Number.isFinite(cost)||cost<0||!Number.isSafeInteger(started)||!Number.isSafeInteger(at)||at<=started)return null;
    if(entries.some(e=>e.started===started||e.action===action&&(e.started<at&&started<e.at||
      action==="refill"&&Math.floor(e.at/86400000)===Math.floor(at/86400000))))return entries;
    return [...entries,{started,at,cost,action,source:manual?"Manual action estimate":"Observed action estimate"}];
  }
  function settleRollingAction(candidate,after,manual=false){
    if(trainingRecoveryHeld()||candidate!==rollingCandidate||candidate.owner!==String(tornGuideApi.state.identity?.id??"")||loadTrainingSession())return false;
    try{
      assertStoredSession(null);
      const entries=trainingLedger(),next=rollingReceipt(entries,candidate,after,manual);
      if(!next)return false;
      if(next!==entries)saveTrainingLedger(next);
      else if(!entries.some(e=>e.started===candidate.sample.at&&e.at===after.at&&e.action===candidate.step.type&&e.cost===candidate.cost)){
        candidate.issue="Overlapping training estimate. Review saved spend before continuing.";return false;
      }
      rollingCandidate=null;
      recoveryMessage="Training action accounted for (estimated budget impact).";readinessExpires=Date.now()+3500;
      return true;
    }catch(error){candidate.issue="Could not record the action estimate: "+String(error.message??error);return false;}
  }
  function reconcileRollingAction(session,activity,now=Date.now()){
    const candidate=rollingCandidate;
    if(!candidate)return false;
    if(session||trainingRecoveryHeld()||candidate.owner!==String(tornGuideApi.state.identity?.id??"")){rollingCandidate=null;return false;}
    if(!autoTrainingWatch()||activity.blocked||activity.war?.stale||activity.war?.active)return false;
    const after=trainingWatchSnapshot(candidate,now),result=rollingEvidence(candidate,after);
    if(result==="pending"){
      // A split API update must not erase the old pre-action baseline.
      const stamps=tornGuideApi.state.fetchedAt??{};
      if(Number(stamps.bars)>candidate.sample.barAt||Number(stamps.cooldowns)>candidate.sample.cdAt){
        const changed=!candidate.pending;candidate.pending=true;return changed;
      }
      return false;
    }
    const wasPending=!!candidate.pending;
    delete candidate.pending;
    if(result==="confirmed")return settleRollingAction(candidate,after);
    if(result==="review"){
      if(candidate.issue)return false;
      candidate.issue="Account changes do not prove the recommended action. Verify consumption before recording its estimate.";
      return true;
    }
    if(result==="unchanged"&&!candidate.issue)candidate.sample=after;
    return wasPending;
  }
  function prepareRollingAction(plan,training,prep){
    if(!autoTrainingWatch()||trainingRecoveryHeld()||training.activity.blocked||training.activity.war?.stale||training.activity.war?.active||!tornGuideApi.state.identity?.id||!tornGuideApi.isConnected())return null;
    if(rollingCandidate?.issue||rollingCandidate?.pending)return rollingCandidate;
    const program=plan.program,step=(program?.cycleExecution??[]).find(actionable);
    if(!prep.ready||trainingExecutionMode(program)!=="batch"||!["xanax","candy","refill"].includes(step?.type)){rollingCandidate=null;return null;}
    const sample=trainingWatchSnapshot({statKey:plan.statKey});
    if(!sample||step.type==="refill"&&sample.refillUsed!==false)return null;
    const cost=tornTrainSequence.rollingActionEstimate(program,step,training.inputs,training.options?.reserveXanax??0);
    if(cost===null||!Number.isFinite(cost))return null;
    const owner=String(tornGuideApi.state.identity.id);
    if(rollingCandidate?.owner===owner&&rollingCandidate.step.type===step.type){
      // A reconciled, unchanged sample may update the recommended quantity
      // and estimate. Never replace an unresolved observation baseline.
      if(rollingCandidate.sample.at===sample.at){rollingCandidate.step=step;rollingCandidate.cost=cost;rollingCandidate.timing=program.timing??{};}
      return rollingCandidate;
    }
    rollingCandidate={owner,step,sample,cost,statKey:plan.statKey,timing:program.timing??{},gymCost:plan.gym?.energy??10};
    return rollingCandidate;
  }
  function observeTrainingStep(session,sample=trainingWatchSnapshot(session)){
    if(trainingRecoveryHeld()||!session||!sample||session.index>=session.actions.length)return false;
    const step=session.actions[session.index],after=Math.max(session.started,session.lastConfirmed??0);
    const watch=session.watch;
    if(!watch||watch.index!==session.index||!watch.sample){session.watch={index:session.index,sample};saveTrainingSession();return false;}
    const before=watch.sample;
    if(sample.at<=before.at||sample.barAt<=after||sample.cdAt<=after)return false;
    if(!detectWatchedAction(step,before,sample,session.timing,session.gym?.energy??10)){
      // Don't overwrite a promising pre-action baseline with a split/cached
      // update. Retry on the next fresh snapshot, then fall back to manual.
      const elapsed=(sample.at-before.at)/1000;
      const suspect=["xanax","ecstasy"].includes(step.type)?sample.drug>Math.max(0,before.drug-elapsed)+1800||
        (step.type==="xanax"?sample.energy-before.energy>=100:sample.happy-before.happy>=100):
        ["candy","dvd"].includes(step.type)?sample.booster>Math.max(0,before.booster-elapsed)+60:
        step.type==="refill"?before.refillUsed===false&&sample.refillUsed===true:
        step.type==="train"?sample.stat!=null&&before.stat!=null&&sample.stat>before.stat:false;
      if(!suspect||elapsed>180){
        session.watch={index:session.index,sample,...(watch.issue?{issue:watch.issue}:{})};saveTrainingSession();
      }else if(!watch.issue){
        watch.issue="Observed changes do not yet confirm this step. Refresh or verify in Torn, then use Mark done if appropriate.";saveTrainingSession();
      }
      return false;
    }
    const i=session.index;
    session.completed??={};session.recovered??={};
    session.completed[i]=sample.at;session.recovered[i]=true;
    session.index++;session.lastConfirmed=sample.at;
    const next=session.actions[session.index];
    session.notBefore=next&&!next.midnightRefill?sample.at+Math.max(0,next.at-step.at)*1000:0;
    session.drugUntil=sample.cdAt+sample.drug*1000;session.boosterUntil=sample.cdAt+sample.booster*1000;
    if(step.type==="refill")session.refillDay=Math.floor(sample.at/86400000);
    if(sample.stat!=null&&Number.isFinite(step.after?.stat))session.statCheckpoint={actual:sample.stat,projected:step.after.stat};
    session.watch={index:session.index,sample};if(!saveTrainingSession())return false;
    recoveryMessage="Training progress detected.";readinessExpires=Date.now()+3500;
    return true;
  }
  let watchRequestAt=0,watchRetryAt=0,watchPending=false;
  function watchTraining(view,{resume=false}={}){
    if(!view||view.hidden||!view.isConnected||tornGuideApi.routeName()!=="home"||!autoTrainingWatch()||recoveryBusy)return;
    const session=loadTrainingSession();
    if(!session){watchRollingAction(view,{resume});return;}
    if(session.index>=session.actions.length||activityLimits().blocked||sessionDeadlineConflict(session,activityLimits())||warTraining&&(energyWarAdvice(warTraining)?.active||warTraining.blockDrugs&&session.drugRisk))return;
    const st=tornGuideApi.state;
    if(!st.identity)return;
    if(observeTrainingStep(session)){
      if(session.index>=session.actions.length)void reviewNextCycle(view,session);
      else refreshRecommendations(view);
      return;
    }
    const now=Date.now(),next=sessionSchedule(session)[session.index];
    const due=next?.due??now,interval=next?.energyReview||due>now+60000?120000:30000;
    if(watchPending||st.loading||now<watchRetryAt||now-watchRequestAt<(resume?30000:interval))return;
    watchRequestAt=now;watchPending=true;
    const owner=sessionOwner,started=session.started;
    void tornGuideApi.loadPage("trainingProgress",true).then(result=>{
      if(result?.failures||result?.discarded)watchRetryAt=Date.now()+120000;
      if(owner!==sessionOwner||loadTrainingSession()?.started!==started||!view.isConnected||!autoTrainingWatch()||tornGuideApi.routeName()!=="home"||recoveryBusy)return;
      const active=loadTrainingSession();
      if(active.index<active.actions.length&&observeTrainingStep(active)){
        if(active.index>=active.actions.length)void reviewNextCycle(view,active);
        else refreshRecommendations(view);
      }
    }).catch(()=>{watchRetryAt=Date.now()+120000;}).finally(()=>{watchPending=false;});
  }
  function watchRollingAction(view){
    const candidate=rollingCandidate,activity=activityLimits(),now=Date.now(),st=tornGuideApi.state;
    if(!candidate||candidate.owner!==String(st.identity?.id??"")||activity.blocked||activity.war?.stale||activity.war?.active)return;
    if(reconcileRollingAction(null,activity,now)){refreshRecommendations(view);return;}
    if(candidate.issue||watchPending||st.loading||now<watchRetryAt||now-watchRequestAt<30000)return;
    watchRequestAt=now;watchPending=true;
    void tornGuideApi.loadPage("trainingProgress",true).then(result=>{
      if(result?.failures||result?.discarded)watchRetryAt=Date.now()+120000;
      if(candidate.owner!==String(tornGuideApi.state.identity?.id??"")||!view.isConnected||view.hidden||!autoTrainingWatch()||tornGuideApi.routeName()!=="home"||recoveryBusy||loadTrainingSession())return;
      if(reconcileRollingAction(null,activityLimits()))refreshRecommendations(view);
    }).catch(()=>{watchRetryAt=Date.now()+120000;}).finally(()=>{watchPending=false;});
  }
  function matchTrainingCheckpoint(session,live,stat,statsAt,cooldownsAt,refillUsed){
    const from=session.index,actions=session.actions;
    // A manually attested variable batch invalidates the old gain anchor
    // until a subsequent individually observed stat checkpoint is available.
    if(!session.statCheckpoint&&actions.slice(0,from).some(a=>a.reason==="Manual Max Candy; quantity unverified"))return null;
    const after=Math.max(session.started,session.lastConfirmed??0);
    const first=actions[from]?.before?.stat;
    if(!Number.isFinite(stat)||!Number.isFinite(first)||statsAt<=after||
      cooldownsAt<=after||Math.abs(statsAt-cooldownsAt)>120000)return null;
    const anchor=session.statCheckpoint;
    const offset=anchor?anchor.actual-anchor.projected:0;
    const actual=stat-(first+offset);
    if(actual<=0)return null;
    let usedDrug=false,usedBooster=false,crossedRefill=false,best=null;
    for(let i=from;i<Math.min(actions.length,from+20);i++){
      const step=actions[i],end=step.after;
      if(step.type==="candy")break; // Do not infer a variable batch from projected downstream stats.
      usedDrug||=["xanax","ecstasy"].includes(step.type);
      usedBooster||=["candy","dvd"].includes(step.type);
      crossedRefill||=step.type==="refill";
      if(crossedRefill&&!refillUsed)break;
      if(step.type!=="train"||!Number.isFinite(end?.stat))continue;
      const expected=end.stat-first,statError=Math.abs(actual-expected);
      if(expected<=0||statError>Math.max(1,expected*.2))continue;
      const elapsed=Math.max(0,(cooldownsAt-after)/1000);
      const comparisons=[];
      if(usedDrug)comparisons.push([end.drug,live.drug,2700]);
      if(usedBooster)comparisons.push([end.booster,live.booster,Math.max(1800,end.booster*.08)]);
      let lower=0,upper=elapsed;
      for(const [planned,observed,tolerance] of comparisons){
        if(!Number.isFinite(planned)||!Number.isFinite(observed)){upper=-1;break;}
        lower=Math.max(lower,planned-observed-tolerance);
        // A cleared cooldown may have reached zero at any point since the checkpoint.
        if(observed>0)upper=Math.min(upper,planned-observed+tolerance);
      }
      if(lower>upper)continue;
      const score=statError/expected;
      if(!best||score<best.score)best={index:i+1,projected:end.stat,score};
    }
    return best;
  }
  function reconcileTrainingProgress(session,live=recoverySnapshot()){
    if(trainingRecoveryHeld()||!session||session.index>=session.actions.length||!live||!session.statKey)return false;
    const state=tornGuideApi.state;
    if(state.errors?.battlestats)return false;
    const entry=payload("battlestats","battlestats")?.[session.statKey],raw=typeof entry==="object"?entry?.value:entry;
    const stat=raw==null?NaN:Number(raw);
    const refill=tornTrainSequence.energyRefillUsedToday();
    const match=matchTrainingCheckpoint(session,live,stat,Number(state.fetchedAt?.battlestats||0),Number(state.fetchedAt?.cooldowns||0),refill);
    if(!match)return false;
    session.completed??={};session.recovered??={};
    for(let i=session.index;i<match.index;i++){
      session.completed[i]=null;session.recovered[i]=true;
      if(session.actions[i].type==="refill")session.refillDay=Math.floor(live.at/86400000);
    }
    session.index=match.index;session.lastConfirmed=live.at;session.notBefore=0;
    session.statCheckpoint={actual:stat,projected:match.projected};
    session.watch={index:session.index,sample:trainingWatchSnapshot(session)};
    if(live.drug!=null)session.drugUntil=live.at+live.drug*1000;
    if(live.booster!=null)session.boosterUntil=live.at+live.booster*1000;
    if(!saveTrainingSession())return false;
    recoveryMessage="Training progress detected.";
    readinessExpires=Date.now()+3500;
    return true;
  }
  function recoveryPanel(){
    return recoveryMessage?'<small role="status" '+(["Readiness updated.","Training progress detected."].includes(recoveryMessage)?'data-readiness-status':"")+'>'+esc(recoveryMessage)+'</small>':"";
  }
  // The status reports detector readiness, not a guarantee that a game
  // action has occurred. Disabled/idle and needs-action share the red cross;
  // the accessible tooltip distinguishes the reason.
  function classifyWatch({enabled=true,connected=true,session=null,war=null,blocked=false,restricted=false,busy=false,retry=false,sample=null,now=Date.now()}={}){
    const result=(state,detail)=>({state,label:"API auto-detection: "+(state==="active"?"Active":state==="inactive"?"Inactive":"Requires action")+" · "+detail});
    if(!enabled)return result("inactive","Disabled in Energy settings.");
    if(!connected)return result("action","Connect the Torn API.");
    if(war?.stale)return result("action","Last known war schedule; refresh to verify.");
    if(war?.phase==="active")return result("inactive","Active war; training detection paused.");
    if(war?.phase==="stacking"){
      if(busy)return result("active","Refreshing war preparation.");
      if(war.energy==null||war.due==null)return result("action","Refresh Energy, cooldowns or Xanax inventory.");
      return result("active","Watching war preparation; projections update from account data.");
    }
    const step=session?.actions?.[session.index];
    if(!step)return result("inactive",session?"Cycle complete. Start or review the next cycle.":"Start a training plan to enable monitoring.");
    if(blocked||restricted)return result("action","Training paused by an activity deadline or drug restriction.");
    if(busy)return result("active","Refreshing or reconciling account data.");
    if(retry)return result("action","API check failed. Waiting to retry; use Refresh if needed.");
    if(!["xanax","ecstasy","candy","dvd","refill","train"].includes(step.type))return result("action","This step requires manual confirmation.");
    if(!sample)return result("action","Fresh Energy, Happiness and cooldown data needed. Refresh if this persists.");
    if(step.type==="train"&&sample.stat==null)return result("action","Fresh battle-stat data required to confirm training.");
    if(step.type==="refill"&&sample.refillUsed==null)return result("action","Current daily refill status required.");
    if(session.watch?.index!==session.index||!session.watch?.sample)return result("action","Waiting for a fresh pre-action baseline. Refresh before acting.");
    if(session.watch.issue)return result("action",session.watch.issue);
    if(now-session.watch.sample.at>180000)return result("action","Observation baseline expired. Refresh before acting.");
    return result("active","Watching the current step; read-only API checks every 30 seconds when ready, or two minutes while waiting.");
  }
  function growthWatchStatus(session,training,war=null,now=Date.now()){
    if(!session&&!war&&rollingCandidate&&autoTrainingWatch()&&tornGuideApi.isConnected()){
      const issue=rollingCandidate.issue||rollingCandidate.pending||training?.activity?.blocked||now<watchRetryAt;
      return {state:issue?"action":"active",label:issue?"Rolling action estimate requires review or fresh account data.":"Watching the recommended action; no training session is locked."};
    }
    return classifyWatch({enabled:autoTrainingWatch(),connected:!!tornGuideApi.state.identity&&tornGuideApi.isConnected(),session,war,
      blocked:!!training?.activity?.blocked||!!(session&&training?.activity&&sessionDeadlineConflict(session,training.activity,now)),
      restricted:!!(session?.drugRisk&&training?.blockDrugs),busy:recoveryBusy||watchPending,retry:now<watchRetryAt,sample:war?null:trainingWatchSnapshot(session,now),now});
  }
  function growthWatchIndicator(status){
    return '<span class="growth-watch-status" data-growth-watch-status="'+status.state+'" role="img" tabindex="0" aria-label="'+esc(status.label)+'" data-tooltip="'+esc(status.label)+'"><span aria-hidden="true">'+(status.state==="active"?"✓":"×")+'</span></span>';
  }
  function updateGrowthWatchIndicator(view,now=Date.now()){
    const el=view?.querySelector("[data-growth-watch-status]");
    if(!el)return;
    const war=el.closest("[data-war-counter]")&&warTraining?energyWarAdvice(warTraining,now):null;
    const status=growthWatchStatus(loadTrainingSession(),warTraining,war,now);
    if(el.dataset.growthWatchStatus!==status.state){el.dataset.growthWatchStatus=status.state;el.firstElementChild.textContent=status.state==="active"?"✓":"×";}
    if(el.getAttribute("aria-label")!==status.label){el.setAttribute("aria-label",status.label);el.dataset.tooltip=status.label;}
  }
  // Presentation only: the scheduler owns due times and action selection.
  function energyAction(step,stat,fmt){
    if(!step)return "Review the training plan";
    if(step.type==="train")return "Train "+(stat||"selected stat")+(step.energy>0?" · "+fmt(step.energy)+" E":"");
    if(step.type==="xanax")return "Take Xanax";
    if(step.type==="ecstasy")return "Take Ecstasy";
    if(step.type==="refill")return "Use points Energy refill";
    if(step.type==="candy")return "Use Max Candy";
    if(step.type==="dvd")return "Use Erotic DVD × "+fmt(step.quantity??1);
    if(step.type==="externalHappy")return "Arrange external Happiness boost";
    return "Review "+step.type;
  }
  function energySessionStatus(session,row,now=Date.now()){
    if(!row?.step)return "Training Cycle Complete";
    if(row.energyReview)return "Training Energy Requires Review";
    const {step,due}=row;
    if(due>now){
      if(row.drugWait)return "Waiting for Drug Cooldown";
      if(row.boosterPending||row.boosterWait)return "Waiting for Booster Cooldown";
      if(row.refillWait)return "Waiting for Daily Refill";
      if(row.energyWait)return "Waiting for Energy";
      if(row.happyWait)return "Waiting for Happiness Reset";
      return "Waiting for Scheduled Step";
    }
    const kind=String(session.label||"").toLowerCase();
    if(step.type==="xanax"&&/jump/.test(kind)){
      if(kind.includes("99k"))return "Stacking for 99k Happy Jump";
      if(kind.includes("mini"))return "Stacking for Mini Jump";
      if(kind.includes("low"))return "Stacking for Low-stat Jump";
      return "Stacking for Happy Jump";
    }
    if(step.type==="xanax")return "Preparing Energy";
    if(["candy","dvd","ecstasy","externalHappy"].includes(step.type))return "Boosting Happiness";
    if(step.type==="train")return "Ready to Train";
    if(step.type==="refill")return "Ready for Energy Refill";
    return "Ready for Next Step";
  }
  function trainingExecutionMode(program){
    if(!program)return "structured";
    const id=program.id??program.sequence?.[0]?.id??(program.label==="Natural training"?"natural":null);
    const rows=(program.actions??program.cycleExecution??[]).filter(actionable);
    if(!rows.length)return "structured";
    if(id==="natural"&&rows.length===1&&rows[0].type==="train")return "continuous";
    if(!["maxenergy","prewarxanax","prewarrefill","candytrain"].includes(id))return "structured";
    if(rows.some(x=>!["train","xanax","candy","refill"].includes(x.type))||
      rows.filter(x=>x.type==="xanax").length>1||rows.filter(x=>x.type==="refill").length>1||
      rows.at(-1).end-rows[0].at>300)return "structured";
    return "batch";
  }
  function opportunityWaitState(program,now){
    const execution=program.cycleExecution??program.execution??[],first=execution.find(actionable);
    if(!first)return {due:null,waitKind:"opportunity"};
    const generated=program.generatedAt;
    const wait=execution.find(x=>["wait","autoWait"].includes(x.type)&&x.end<=first.at&&generated+x.end*1000>now);
    const reason=wait?.reason??"";
    const waitKind=reason==="Happiness reset"?"happy":reason.startsWith("Booster cooldown")?"booster":
      reason.startsWith("Drug cooldown")?"drug":reason==="Daily points refill"?"refill":
      reason==="Full Energy"||first.type==="train"?"energy":first.type==="xanax"?"drug":"opportunity";
    return {due:generated+(wait?.end??first.at)*1000,waitKind};
  }
  function energyPrepStatus(prep,program,stat,fmt){
    if(!program)return {status:"Training Plan Unavailable",next:prep.label};
    const first=(program.cycleExecution??program.execution??[]).find(actionable);
    if(prep.ready&&trainingExecutionMode(program)!=="structured")return {status:first?.type==="train"?"Ready to Train":"Training opportunity",next:energyAction(first,stat,fmt)};
    if(prep.ready)return {status:"Ready to Start",next:"Start "+program.label+(first?" · "+energyAction(first,stat,fmt):"")};
    if(prep.due!=null){
      const status=({energy:"Waiting for Energy",drug:"Waiting for Drug Cooldown",booster:"Waiting for Booster Cooldown",happy:"Waiting for Happiness Reset",refill:"Waiting for Daily Refill"})[prep.waitKind]??"Waiting for Training Opportunity";
      return {status,next:prep.nextAction??energyAction(first,stat,fmt)};
    }
    return {status:"Preparation Required",next:prep.label};
  }
  function gymMembership(gym){
    const name=gym?.name;
    if(!name)return '<div class="growth-instruction">Gym membership unavailable.</div>';
    return '<div class="growth-instruction">Member at '+(name==="Gun Shop"?"the ":"")+'<strong>'+esc(name)+'</strong>.'+(gym.energy!=null?' <strong>'+esc(gym.energy)+' E/train</strong>':"")+'</div>';
  }
  function candyActionDisplay(session,row,now=Date.now()){
    if(row?.energyReview)return null;
    const advice=candyBatchAdvice(session,tornGuideApi.state,now);
    if(!advice)return null;
    if(advice.unknown)return {status:"Verify Booster Cooldown",label:"Use Max Candy",due:null,review:true};
    return {status:energySessionStatus(session,row,now),label:"Use Max Candy",due:row.due,review:false};
  }
  // Mark done is a manual attestation, not evidence of an exact candy count.
  // Keep the original estimated quantity for the legacy record format; do
  // not present it as measured consumption or retain obsolete projections.
  function confirmMaxCandy(session,step,sample,now){
    const before=session.watch?.index===session.index?session.watch.sample:null;
    const exact=before&&sample&&detectWatchedAction(step,before,sample,session.timing,session.gym?.energy??10);
    if(exact){session.boosterUntil=sample.cdAt+sample.booster*1000;return;}
    session.actions[session.index]={...step,reason:"Manual Max Candy; quantity unverified"};
    session.periods=[1,7,28].map(days=>({days,gain:null,value:null,energy:null,costs:null}));
    delete session.statCheckpoint;
    // Bound the possible remaining cooldown until a new post-action
    // observation replaces it. Do not assume the old 49-candy estimate.
    const cap=session.timing?.boosterCap??86400,unit=session.timing?.candyCD??1800;
    session.boosterUntil=Math.max(session.boosterUntil||0,now+(cap+unit)*1000);
  }
  function sessionPanel(plan,training,names,fmt){
    const session=loadTrainingSession(),program=plan.program;
    const prep=prepState(plan,training.blockDrugs);
    trainingDraft={plan,training,prep,owner:sessionOwner};
    const mode=trainingExecutionMode(session??program);
    let label,heading="",status,due=null,controls="",boosterWait=false;
    if(session){
      const step=session.actions[session.index];
      heading=mode==="structured"?(step?session.label+" · "+session.index+" / "+session.actions.length+" confirmed":"All cycle actions confirmed"):session.label+" · "+(step?"Current opportunity":"Confirmed");
      if(!step){status=mode==="structured"?"Training Cycle Complete":"Training Complete";label=mode==="structured"?"Review next cycle":"Refresh training readiness";controls='<button type="button" data-growth-session="review" '+(recoveryBusy?"disabled":"")+'>'+(mode==="structured"?"Plan next cycle":"Refresh")+'</button>';}
      else if(training.blockDrugs&&session.drugRisk){status="Drug Restriction Active";label="Cancel and replan";}
      else {const next=sessionSchedule(session)[session.index],candy=candyActionDisplay(session,next);due=next?.energyReview?null:candy?candy.due:next?.due??Date.now();boosterWait=Boolean(next?.boosterWait)&&!candy?.review;status=candy?.status??energySessionStatus(session,next);label=next?.energyReview?"Review saved plan · "+next.energyReview.reason:candy?.label??energyAction(step,session.stat,fmt);controls='<button type="button" data-growth-session="done" '+(recoveryBusy||next?.energyReview?'disabled':'')+'>Mark done</button>';}
    }else{
      const display=energyPrepStatus(prep,program,plan.stat,fmt);status=display.status;label=display.next;due=prep.due;
      const first=(program?.cycleExecution??[]).find(actionable);
      if(mode==="continuous"||mode==="batch"&&first?.type==="train"){
        if(!rollingCandidate?.issue&&!rollingCandidate?.pending)rollingCandidate=null;
        heading=mode==="continuous"?"Natural Energy · Continuous":program.label+" · Next opportunity";
        // No session or spend reservation is needed for a free gym action.
        controls=prep.ready?'<a class="button secondary" href="https://www.torn.com/gym.php" target="_blank" rel="noopener noreferrer">Open Gym</a>':'';
      }else{
        if(mode==="batch")heading=(program?.label??"Training")+" · Next opportunity";
        const rolling=prepareRollingAction(plan,training,prep);
        if(rolling&&!rolling.issue&&!rolling.pending){
          const href=rolling.step.type==="refill"?"https://www.torn.com/page.php?sid=points":"https://www.torn.com/item.php";
          controls='<a class="button secondary" href="'+href+'" target="_blank" rel="noopener noreferrer">'+(rolling.step.type==="refill"?"Open Points":"Open Items")+'</a><button type="button" data-growth-session="rolling-review">Review consumption</button>';
        }else controls='<button type="button" data-growth-session="start" '+(!prep.ready?"disabled":"")+'>'+(mode==="batch"?"Track action":"Start")+'</button>';
      }
    }
    if(!session&&rollingCandidate?.issue){
      heading="Consumption review";status="Verify Training Action";label=energyAction(rollingCandidate.step,plan.stat,fmt)+" · Estimated budget impact $"+fmt(rollingCandidate.cost)+". "+rollingCandidate.issue;due=null;
      controls='<button type="button" data-growth-session="rolling-confirm" '+(recoveryBusy?"disabled":"")+'>Confirm estimate</button><button type="button" data-growth-session="rolling-dismiss">Not performed</button>';
    }else if(!session&&rollingCandidate?.pending){
      heading="Consumption check";status="Verifying account data";label="Waiting for matching Energy and cooldown observations.";due=null;controls="";
    }
    const refreshLabel=recoveryBusy?"Refreshing…":session?"Continue / Refresh":"Refresh training readiness";
    const cornerControls='<div class="growth-counter-actions">'+growthWatchIndicator(growthWatchStatus(session,training))+
      '<button type="button" data-growth-session="refresh" aria-label="'+refreshLabel+'" title="'+refreshLabel+'" '+(recoveryBusy?"disabled":"")+'><span aria-hidden="true">↻</span></button>'+
      '<button type="button" data-growth-session="stop" aria-label="Cancel training program" title="Cancel training program and return to Start" '+(!session||session.index>=session.actions.length?"disabled":"")+'><span aria-hidden="true">×</span></button></div>';
    return '<div class="growth-next-step" '+(session?.actions[session.index]?.type==="candy"?'data-growth-candy ':'')+(due!=null?'data-growth-due="'+due+'"':"")+' data-ready="'+(session?due!=null&&due<=Date.now():prep.ready&&!rollingCandidate?.issue&&!rollingCandidate?.pending)+'">'+'<div class="growth-counter-header"><small class="growth-counter-title">'+esc(heading)+'</small>'+cornerControls+'</div><strong class="growth-next-clock growth-stage" data-growth-stage>'+esc(status)+'</strong><strong class="growth-next-clock" data-growth-clock '+(due==null?"hidden":"")+'>'+esc(due==null?"":due<=Date.now()?"Ready":tornTctClock.formatDuration((due-Date.now())/1000))+'</strong><span data-growth-step>Next: '+esc(label)+'</span>'+'<div class="growth-session-controls">'+controls+barWarning("happy")+barWarning("energy")+'</div>'+
      (boosterWait?'<small>Already trained? Refresh to check for completed steps.</small>':"")+
      recoveryPanel()+'</div>';
  }
  function replayPanel(session,fmt,notBefore=Date.now()){
    if(!session)return "";
    const rows=sessionSchedule(session,Date.now(),notBefore),pending=rows.filter(x=>!x.done&&!x.energyReview).map(x=>x.step),costs={};
    const timingReview=rows.find(x=>x.timingReview)?.timingReview,energyReview=rows.find(x=>x.energyReview)?.energyReview;
    for(const x of pending)if(["xanax","ecstasy","candy","dvd","refill"].includes(x.type))costs[x.type]=(costs[x.type]||0)+(x.quantity??1);
    const hasSequence=session.source==="optimal-budget"&&Array.isArray(session.sequence)&&session.sequence.some(cycle=>!cycle.partial);
    return '<div class="growth-replay">'+(hasSequence?"":'<strong class="growth-accent">'+esc(session.label.startsWith("LOW#")?"Low-stat Jump":session.label)+'</strong>')+
      '<div class="growth-replay-line"><small>'+session.index+'/'+session.actions.length+' confirmed</small><small>ETA: <span data-growth-finish>'+esc(energyReview?"Review required":sessionTime(rows.at(-1)?.due))+'</span></small></div>'+
      (energyReview?'<small class="fine-print">'+esc(energyReview.reason+" Saved target: "+energyReview.target+" E; "+(energyReview.available===null?"available Energy unknown":energyReview.available+" E projected")+". Refresh account evidence or review the training plan before continuing.")+'</small><button type="button" data-growth-session="replan">Review and replan</button>':"")+
      (timingReview?'<small class="fine-print">'+esc(retainedTimingText(timingReview))+'</small>':"")+
      (Object.keys(costs).length?'<small class="growth-remaining-items" title="Remaining consumables">'+Object.entries(costs).map(([name,q])=>esc(name==="candy"?"Max candy":q+" "+name)).join(" · ")+'</small>':"")+'</div>';
  }
  function growthPlanSequence(program){
    if(program?.source!=="optimal-budget"||!Array.isArray(program.sequence)||!program.sequence.length)return "";
    const names={natural:"Natural Training",maxenergy:"Maximum Energy",mini:"Mini Jump",low:"Low-stat Jump",jump:"Happy Jump",maxhappy:"99k Happy Jump",custom:"Custom",prewarxanax:"Xanax Training",prewarrefill:"Refill Training",candytrain:"Candy Training"};
    const cycles=program.sequence.filter(cycle=>!cycle.partial),groups=[];
    if(!cycles.length)return "";
    if(cycles.every(x=>["natural","maxenergy","prewarxanax","prewarrefill","candytrain"].includes(x.id))&&trainingExecutionMode(program)!=="structured")
      return '<div class="growth-optimal-plan"><strong class="growth-accent">Current weekly program: Adaptive Energy training</strong><p class="fine-print">Rolling forecast of natural Energy, affordable boosts and refills; next action re-evaluated from observed state.</p>'+(program.deadline?'<small>'+esc("Bounded projection until "+tornActivityScheduler.time(program.deadline))+'</small>':"")+'</div>';
    for(const [i,cycle] of cycles.entries()){
      const last=groups.at(-1);
      if(last?.id===cycle.id)last.count++;
      else groups.push({id:cycle.id,first:i+1,count:1});
    }
    // Group adjacent identical cycles only; preserve the weekly order.
    return '<div class="growth-optimal-plan"><strong class="growth-accent">Current weekly program:</strong><ol class="growth-cycle-groups" aria-label="Projected seven-day training cycles">'+groups.map((g,i)=>{
      const name=names[g.id]??g.id,range=g.count===1?String(g.first):g.first+"–"+(g.first+g.count-1);
      return '<li'+(i===0?' class="growth-cycle-current" aria-current="step"':"")+'><span class="growth-cycle-range">'+esc(range)+'</span><span class="growth-cycle-name">'+esc(name)+'</span>'+(g.count>1?'<span class="growth-cycle-count" aria-label="'+g.count+' cycles">×'+g.count+'</span>':"")+'</li>';
    }).join("")+'</ol>'+(program.deadline?'<small>'+esc("Bounded projection until "+tornActivityScheduler.time(program.deadline))+'</small>':"")+'</div>';
  }
  function growthPeriodSummary(periods,fmt,confirmed){
    const estimates=tornTrainSequence.periodPurchases(periods??[1,7,28].map(days=>({days})),confirmed,{liveInputs:warTraining?.inputs,reserveXanax:warTraining?.options?.reserveXanax??0});
    const money=value=>value==null?"—":"$"+fmt(value);
    // Compact large values for small tiles; exact figures remain available
    // in the title, accessible name and purchase tooltip.
    const compact=value=>{
      if(value==null||!Number.isFinite(value))return "—";
      const magnitude=Math.abs(value);
      for(const [limit,suffix] of [[1e12,"T"],[1e9,"B"],[1e6,"M"],[1e3,"K"]]){
        if(magnitude>=limit)return Number((value/limit).toPrecision(3))+suffix;
      }
      return fmt(value);
    };
    const shortMoney=value=>value==null?"—":"$"+compact(value);
    const shortGain=value=>value==null?"—":"+"+compact(value);
    const shortEnergy=value=>value==null?"—":compact(value);
    return '<div class="growth-metrics" aria-label="Training projections"><div class="growth-period growth-period-head"><span>Days</span><span>Gain</span><span title="Estimated purchases">Buy</span><span title="Consumed item value">Value</span><span title="Energy used">Energy</span></div>'+estimates.map(period=>{
      const {days,gain,value,energy,cost,items}=period;
      const purchaseList=!items?"Purchase estimate unavailable":items.length
        ?items.map(item=>fmt(item.quantity)+" × "+item.name+(item.price==null?" (price unavailable)":"")).join(", ")
        :"No purchases needed";
      const tooltipId="growth-purchases-"+days;
      const horizonHint=days>7?'Conditional longer-term forecast: current build target, gym, perks, prices and budget policy assumed; future purchases are estimates. Unavailable if the forecast exceeds a known activity deadline.':'';
      return '<div class="growth-period"><strong'+(horizonHint?' title="'+esc(horizonHint)+'" aria-label="'+days+' day conditional forecast"':"")+'>'+days+'d</strong>'+
        '<strong class="growth-accent" title="'+esc(gain==null?"Unavailable":"+"+fmt(gain))+'" aria-label="Stat gain '+esc(fmt(gain))+'">'+shortGain(gain)+'</strong>'+
        '<span class="growth-cost" tabindex="0" aria-label="Purchase cost '+esc(money(cost))+'" aria-describedby="'+tooltipId+'">'+shortMoney(cost)+
        '<span class="growth-purchases" id="'+tooltipId+'" role="tooltip">'+esc(money(cost)+" · "+purchaseList)+'</span></span>'+
        '<span title="'+esc(money(value))+'" aria-label="Consumed value '+esc(money(value))+'">'+shortMoney(value)+'</span>'+
        '<span title="'+esc(energy==null?"Unavailable":fmt(energy)+" E")+'" aria-label="Energy '+esc(fmt(energy))+'">'+shortEnergy(energy)+'</span></div>';
    }).join("")+'</div>';
  }
  function timeUntilBarFull(key){
    const state=tornGuideApi.state,bars=payload("bars","bars"),bridge=state.bridge;
    const snapshot=state.fetchedAt?.bars;
    const bridgeAt=bridge?.fields?.includes(key)&&bridge.timestamp>Number(snapshot||0)?bridge.timestamp:null;
    if((!snapshot||state.errors?.bars)&&!bridgeAt)return null;
    const bar=tornBarProjection(key,bars?.[key],bridgeAt??snapshot);
    if(!bar||bar.current>=bar.maximum)return null;
    return bar.until+(Math.ceil((bar.maximum-bar.current)/bar.step)-1)*bar.interval;
  }
  function barWarning(key){
    const remaining=timeUntilBarFull(key);
    const [label,icon]=key==="happy"?["Low Happy","🍬"]:["Low Energy","⚡"];
    return '<span class="growth-bar-warning" data-growth-bar-warning="'+key+'" tabindex="0" aria-label="'+label+'" aria-describedby="growth-bar-timing-'+key+'" '+(remaining===null?"hidden":"")+'>'+
      '<span class="growth-warning-icon" aria-hidden="true">'+icon+'</span>'+
      '<span class="growth-bar-tooltip" role="tooltip"><strong>'+label+'</strong>'+
      '<span id="growth-bar-timing-'+key+'" data-growth-bar-timing>'+(remaining===null?"":tornTctClock.formatDuration(remaining)+" until full")+'</span></span></span>';
  }
  function plannedSteps(execution,names,fmt){
    const clock=t=>Number.isFinite(t)?(Math.floor(t/86400)>0?"D"+(Math.floor(t/86400)+1)+" · ":"")+Math.floor(t%86400/3600)+"h "+Math.floor(t%3600/60)+"m":"";
    return execution.filter(step=>(step.type!=="train"||step.energy>0)&&
      (!["candy","dvd"].includes(step.type)||step.quantity>0)).map(step=>{
      const wait=["wait","autoWait"].includes(step.type);
      const duration=wait&&Number.isFinite(step.end)&&Number.isFinite(step.at)?Math.max(0,step.end-step.at):null;
      let label=names[step.type]??step.type;
      if(wait){
        label=tornTrainSequence.waitTitle(step.reason??"")+(duration===null?"":" "+tornTctClock.formatDuration(duration));
      }else{
        if(step.type==="train")label+=" · "+fmt(step.energy)+" E";
        if(["candy","dvd"].includes(step.type))label+=" × "+fmt(step.quantity);
        if(step.reason)label+=" · "+step.reason;
      }
      return '<li><time>'+esc(clock(step.at))+'</time><span>'+esc(label)+'</span></li>';
    }).join("");
  }
  function rankedWar(now){
    const state=tornGuideApi.state;
    const war=payload("factionWars","wars")?.ranked;
    const start=Number(war?.start)*1000,end=Number(war?.end)*1000;
    if(!Number.isFinite(start)||start<=0||end>0&&end<=now||Number(war?.winner)>0)return null;
    const mode=typeof war.template?.mode==="string"?war.template.mode:null;
    const freshness=tornTrainSequence.liveSourceState(state,"factionWars",now);
    return {start,end:end>0?end:null,mode,stale:!freshness.ready,source:"Faction API"};
  }
  function warStackAdvice(war,settings,live,held,avoidDrugs,now){
    return tornActivityScheduler.warPreparation(war,live,held,avoidDrugs,now);
  }
  function energyWarAdvice(training,now=Date.now()){
    const settings=energyWarSettings(),war=currentActivityWar(now);
    if(!war)return null;
    if(trainingRecoveryHeld())return {...war,first:war.cutoff,due:null,doses:[],blocked:true,active:now>=war.cutoff,label:"War schedule retained; training recovery must be reviewed before stacking advice."};
    const state=tornGuideApi.state,inventory=state.inventory.Drug;
    const catalog=payload("itemCatalog","items"),items=Array.isArray(catalog)?catalog:Object.values(catalog||{});
    const xanax=items.find(item=>normalize(item.name)==="xanax");
    const held=Array.isArray(inventory)&&!state.inventoryErrors?.Drug?inventory.reduce((sum,item)=>{
      const id=item.id??item.item_id??item.item?.id;
      return normalize(item.name??item.item?.name)==="xanax"||xanax&&id!=null&&String(id)===String(xanax.id)?
        sum+Math.max(0,Number(item.quantity??item.amount)||0):sum;
    },0):null;
    const fresh=key=>Number(state.fetchedAt?.[key]||0)>0&&now-Number(state.fetchedAt[key])<5*60000&&!state.errors?.[key];
    const stockFresh=Number(state.fetchedAt?.["inventory:Drug"]||0)>0&&now-Number(state.fetchedAt["inventory:Drug"])<5*60000;
    const live=fresh("bars")&&fresh("cooldowns")?recoverySnapshot(now):null,blocked=tornTrainSequence.liveAccountStatus(state,now).blocked;
    const advice=war.stale||blocked?{phase:war.phase,first:war.cutoff,due:null,doses:[],label:war.stale?"Last known war schedule · refresh to verify":"Training and war stacking paused · verify player status"}:warStackAdvice(war,settings,live,stockFresh?held:null,training.avoidWarDrugs,now);
    return {...war,...advice,blocked,drugWait:!war.stale&&!blocked&&live?.drug>0,active:now>=war.cutoff,attacks:tornActivityScheduler.warAttackSummary(war,now)};
  }
  function warAttackPanel(summary){
    return '<small>'+(summary?"Recent outgoing ranked-war attacks: "+number(summary.attacks)+" · respect "+number(summary.respect)+(summary.limited?" · history truncated":""):"Attack data not loaded or unavailable")+'</small><button type="button" data-activity-war-refresh>Refresh war attacks</button>';
  }
  function warProgressText(advice){
    return advice.energy==null?"Stack and readiness unverified":number(advice.energy)+" / 1,000 E · "+advice.doses.length+" future doses"+(advice.projectedEnergy==null?"":" · "+number(advice.projectedEnergy)+" E projected");
  }
  function warDisplay(advice,now=Date.now()){
    if(advice.stale||advice.blocked||advice.due==null&&advice.phase!=="active")return {status:"Verify War Readiness",next:advice.label};
    if(advice.phase==="active")return {status:"Ranked War Active",next:advice.label};
    if(advice.drugWait&&advice.doses?.length&&advice.due>now)return {status:"Waiting for Drug Cooldown",next:advice.label.replace(/^Wait, then /,"")};
    if(advice.doses?.length)return {status:"Stacking for Ranked War",next:advice.label.replace(/^Wait, then /,"")};
    return {status:"Preserving Energy for War",next:advice.label};
  }
  function warCounter(advice){
    const display=warDisplay(advice);
    return '<div class="growth-next-step" data-war-counter data-ready="'+(advice.due!=null&&advice.due<=Date.now()&&!advice.stale&&!advice.blocked)+'" '+(advice.due!=null?'data-war-due="'+advice.due+'"':"")+'><div class="growth-counter-header"><small class="growth-counter-title">Ranked war · '+esc((typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(advice.start,false,true))+(advice.mode?" · "+esc(advice.mode):"")+'</small><div class="growth-counter-actions">'+growthWatchIndicator(growthWatchStatus(null,warTraining,advice))+
      '<button type="button" data-growth-session="war-refresh" aria-label="Refresh war preparation" title="Refresh war preparation" '+(recoveryBusy?"disabled":"")+'><span aria-hidden="true">↻</span></button></div></div><strong class="growth-next-clock growth-stage" data-war-stage>'+esc(display.status)+'</strong><strong class="growth-next-clock" data-war-clock>'+
      esc(advice.stale?"Verify":advice.phase==="active"?"Active":advice.due==null?"Verify":advice.due>Date.now()?tornTctClock.formatDuration((advice.due-Date.now())/1000):"Ready")+
      '</strong><span data-war-step>Next: '+esc(display.next)+'</span>'+
      (advice.phase==="active"&&!advice.stale?warAttackPanel(advice.attacks):'<small data-war-progress>'+esc(warProgressText(advice))+'</small>')+recoveryPanel()+'</div>';
  }
  let warTraining=null;
  function recoveryHoldPanel(){
    const id=tornGuideApi.state.identity?.id;
    try{if(localStorage.getItem("torn-city-guide:restore-journal:v1:"+id)!==null)return '<div class="growth-card"><div class="growth-warning"><strong>Account Restore Interrupted</strong><p>Training is held until the restore journal is resolved in Settings → Data &amp; Backup.</p></div></div>';}catch{}
    const stage=typeof tornTrainingRecovery==="undefined"?{error:"Recovery module unavailable; reload the guide."}:tornTrainingRecovery.readStage(localStorage,tornGuideApi.state.identity?.id),session=stage?.session;
    return '<div class="growth-card"><div class="growth-warning"><strong>Restored Training Session Held</strong><p>Training recommendations, detection and cycle accounting are paused. Imported actions will not resume automatically.</p>'+
      (session?'<p>'+esc(session.label)+' · '+esc(session.stat)+' · '+session.index+' / '+session.actions.length+' confirmed</p><small>Backup created: '+esc(sessionTime(stage.backupCreatedAt))+' · Last confirmation: '+esc(session.lastConfirmed==null?"Unknown":sessionTime(session.lastConfirmed))+' · Estimated cycle cost: '+esc(session.cycleSpend==null?"Unknown":"$"+number(session.cycleSpend))+'</small>':'<p>'+esc(stage?.error??"Recovery state unavailable")+'</p>')+
      '<p>Open Settings → Data &amp; Backup to inspect recovery evidence or release the hold without resuming.</p></div></div>';
  }
  function growthBuildContent(plan){
    const p=plan?.stats?.length?plan:tornStatPlanner.homeBuildProgress();
    if(!p?.stats?.length)return '<p class="fine-print">Build data unavailable. Select a build in Stats → Gym and load battle stats.</p>';
    const fmt=v=>v==null?"Unavailable":number(Math.round(v)),perc=v=>Number.isFinite(v)?v.toFixed(1)+"%":"Unavailable";
    const max=Math.max(1,...p.stats.map(s=>s.target));
    const stats=p.stats.map(s=>'<div class="growth-stat '+(s.key===p.statKey?"is-target":"")+'"><div class="growth-stat-label"><strong>'+esc(s.label)+'</strong><span>'+fmt(s.current)+' / '+fmt(s.target)+'</span></div><div class="growth-stat-track" title="Current '+fmt(s.current)+'; build target '+fmt(s.target)+'"><span class="growth-target-bar" style="width:'+Math.min(100,s.target/max*100)+'%"></span><span class="growth-current-bar" style="width:'+Math.min(100,s.current/max*100)+'%"></span></div></div>').join("");
    return '<div class="growth-build-content"><div class="growth-row"><strong>'+esc(p.build)+'</strong></div>'+stats+'<small>'+fmt(p.remaining)+' remaining to build target · '+perc(p.modifier)+' modeled gain modifier</small></div>';
  }
  function pausedTrainingDetails(training,session){
    if(!session)return growthDetails([["summary","Summary",'<p class="fine-print">Training plan remains paused until readiness is verified.</p>'],["build","Build",growthBuildContent(training.plan)]]);
    const fmt=v=>v==null?"Unavailable":number(Math.round(v)),names={xanax:"Xanax",ecstasy:"Ecstasy",candy:"Candy",dvd:"Erotic DVD",refill:"Points refill"};
    const resume=training.returnWindow?.at??Date.now();
    return growthDetails([["summary","Summary",growthPlanSequence(session)+replayPanel(session,fmt,resume)+growthPeriodSummary(session.periods,fmt,session.actions.slice(0,session.index))],["steps","Steps",'<small>Conditional timing; verify readiness before acting.</small><div class="growth-execution"><ol>'+sessionSteps(session,names,fmt,resume)+'</ol></div>'],["build","Build",growthBuildContent(training.plan)]]);
  }
  function growthCard(training,prefs,showCounter=true){
    if(trainingRecoveryHeld())return recoveryHoldPanel();
    const activeSession=loadTrainingSession();
    const p=training.plan;
    let setup=growthSettings()+(prefs.weeklyBudget==null&&prefs.priority==="growth"?'<div class="growth-warning">Set a weekly training budget in Focus. <button type="button" data-growth-budget>Set budget</button></div>':"");
    warTraining=training;
    const war=energyWarAdvice(training);
    if(war?.active&&!training.activity.statusBlocked)return '<div class="growth-card">'+setup+(showCounter?warCounter(war):"")+(activeSession?'<small>'+(war.stale?"Training session retained; verify war schedule before replanning.":"Training session held; reconciling before war preparation.")+'</small>':"")+pausedTrainingDetails(training,activeSession)+'</div>';
    if(training.activity.blocked){
      const hospital=hospitalAdvice(tornGuideApi.state,training.now);
      return '<div class="growth-card">'+setup+(hospital?(showCounter?hospitalCounter(hospital,training.now):""):'<div class="growth-warning">Paused · '+esc(training.activity.reason==="Player traveling"?"Traveling":training.activity.reason??"reserved activity")+'</div>')+pausedTrainingDetails(training,activeSession)+'</div>';
    }
    if(activeSession&&sessionDeadlineConflict(activeSession,training.activity))return '<div class="growth-card">'+setup+'<div class="growth-warning">Current cycle conflicts with '+esc(training.activity.reason??"a scheduled activity")+'. Confirming completed actions and replanning the remainder.</div>'+recoveryPanel()+'</div>';
    if(training.activity.deadline!=null)setup+='<small data-activity-cutoff="'+training.activity.deadline+'">Training cutoff: '+esc(tornActivityScheduler.time(training.activity.deadline))+' · '+esc(training.activity.reason??"activity")+'</small>';
    if(war)setup+='<small data-war-switch="'+war.first+'">Ranked war starts '+esc((typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(war.start,false,true))+(war.mode?" · "+esc(war.mode):"")+'</small>';
    if(activeSession&&!p?.stats){const fmt=v=>v==null?"Unavailable":number(Math.round(v));const names={xanax:"Xanax",ecstasy:"Ecstasy",candy:"Candy",dvd:"Erotic DVD",refill:"Points refill"};return '<div class="growth-card">'+setup+gymMembership(activeSession.gym)+(showCounter?sessionPanel(p??{},training,names,fmt):"")+growthDetails([["summary","Summary",growthPlanSequence(activeSession)+replayPanel(activeSession,fmt)+growthPeriodSummary(activeSession.periods,fmt,activeSession.actions.slice(0,activeSession.index))],["steps","Steps",'<div class="growth-execution"><ol>'+sessionSteps(activeSession,names,fmt)+'</ol></div>'],["build","Build",growthBuildContent(p)]])+'</div>';}
    if(p?.needsBuild||!p?.stats){
      const summary='<p class="fine-print">'+esc(p?.detail??"Load battle stats and choose a build in Stats → Gym.")+'</p>';
      return '<div class="growth-card">'+setup+growthDetails([["summary","Summary",summary],["steps","Steps",'<p class="fine-print">No training steps available.</p>'],["build","Build",growthBuildContent(p)]])+'</div>';
    }
    const prog=p.program,fmt=v=>v==null?"Unavailable":number(Math.round(v)),perc=v=>Number.isFinite(v)?v.toFixed(1)+"%":"Unavailable";
    const chips=p.perks.map(x=>'<span class="growth-perk" title="'+esc(x.items.map(y=>y.text).join("; "))+'">'+esc(x.group==="book"?"Book active":x.group.charAt(0).toUpperCase()+x.group.slice(1))+' '+(x.total>0?"+":"")+perc(x.total)+'</span>');
    if(p.bliss)chips.push('<span class="growth-perk">Ignorance Is Bliss</span>');
    if(training.educationRisk)chips.push('<span class="growth-warning">Education risk · no drugs</span>');
    const names={xanax:"Xanax",ecstasy:"Ecstasy",candy:"Candy",dvd:"Erotic DVD",train:"Train "+p.stat,refill:"Points refill",wait:"Wait",autoWait:"Wait",externalHappy:"External happiness"};
    const execution=plannedSteps(prog?.cycleExecution??prog?.execution??[],names,fmt);
    const timer=showCounter?sessionPanel(p,training,names,fmt):"";
    const instruction=gymMembership(p.gym??activeSession?.gym);
    const build=growthBuildContent(p);
    const perkChips=chips.length?'<div class="growth-perks">'+chips.join("")+'</div>':"";
    const summary=activeSession?growthPlanSequence(activeSession)+replayPanel(activeSession,fmt)+growthPeriodSummary(activeSession.periods,fmt,activeSession.actions.slice(0,activeSession.index)):
      prog?'<div class="growth-plan">'+(prog.source==="optimal-budget"?growthPlanSequence(prog):'<strong class="growth-accent growth-program-title">'+esc(prog.label)+'</strong>')+growthPeriodSummary(prog.periods,fmt)+'</div>':
      '<p class="fine-print">No training program available. Set a budget and review Stats.</p>';
    const session=loadTrainingSession();
    const steps=session?'<div class="growth-execution"><small>Confirmed times and adjusted estimates (local time).</small><ol>'+sessionSteps(session,names,fmt)+'</ol></div>':prog?'<div class="growth-execution"><small>Elapsed time from simulation start. Follow live cooldowns; estimates may change.</small><ol>'+execution+'</ol></div>':'<p class="fine-print">No training steps available.</p>';
    const mode=trainingExecutionMode(session??prog);
    const tabs=[["summary","Summary",summary+perkChips],...(mode==="structured"?[["steps","Steps",steps]]:[]),["build","Build",build]];
    return '<div class="growth-card">'+setup+instruction+timer+growthDetails(tabs)+'</div>';
  }
  function refillStatus(kind,now=Date.now()){
    const state=tornGuideApi.state,stamp=Number(state.fetchedAt?.refills||0);
    const refill=payload("refills","refills");
    const used=refill?.[kind+"_refill_used"]??refill?.[kind]?.used;
    if(!stamp||state.errors?.refills||typeof used!=="boolean")return "";
    const day=Math.floor(now/86400000);
    if(kind==="energy"&&!(used&&Math.floor(stamp/86400000)===day)&&tornActivityScheduler.warRefillReserved(currentActivityWar(now),now))return "Refill reserved for war";
    return used&&Math.floor(stamp/86400000)===day
      ?"Refill in "+tornTctClock.formatDuration(Math.ceil(((day+1)*86400000-now)/1000))
      :"Refill Available";
  }
  function refillIndicator(kind){
    const status=refillStatus(kind);
    return '<a class="rec-header-refill rec-'+kind+'-refill '+(status==="Refill Available"?"is-available":"")+'" data-rec-refill="'+kind+'" href="https://www.torn.com/page.php?sid=points" title="'+(kind==="energy"?"Energy":"Nerve")+' refill · Points shop" '+(status?"":"hidden")+'>'+esc(status)+'</a>';
  }
  let deadlineRetryAt=0,lastActivityState=null,lastRehabCheck=0,lastWarCheck=0;
  function sessionDeadlineConflict(session,activity,now=Date.now()){
    if(trainingRecoveryHeld()||!session||session.index>=session.actions.length)return false;
    const rows=sessionSchedule(session,now);
    return activity.blocked||rows.some(x=>!x.done&&!x.energyReview&&(x.step.type==="refill"&&tornActivityScheduler.warRefillReserved(activity.war,x.due)||
      activity.deadline!=null&&x.executionSeconds>0&&x.due+x.executionSeconds*1000>=activity.deadline))||tornActivityScheduler.conflicts(rows.filter(x=>!x.energyReview),activity.deadline,now,activity.war?.cutoff===activity.deadline,Math.max(28800000,activity.war?.cd??0));
  }
  async function replanActivityConflict(view,session){
    if(trainingRecoveryHeld()||recoveryBusy||Date.now()<deadlineRetryAt)return;
    recoveryBusy=true;const owner=sessionOwner,requested=Date.now();
    recoveryMessage="Activity deadline · verifying completed training before replanning.";
    try{
      await tornGuideApi.loadPage("energy",true);
      if(sessionOwner!==owner||loadTrainingSession()!==session)return;
      const st=tornGuideApi.state;
      if(["bars","cooldowns","battlestats"].some(k=>Number(st.fetchedAt?.[k]||0)<requested||st.errors?.[k]))throw Error("Fresh training data unavailable");
      const activity=activityLimits();
      if(activity.statusBlocked||activity.war?.stale){
        recoveryMessage="Training session retained; verify account status and war schedule.";return;
      }
      assertStoredSession(session);
      observeTrainingStep(session);reconcileTrainingProgress(session);
      assertStoredSession(session);
      if(!sessionDeadlineConflict(session,activity)&&session.index<session.actions.length)return;
      // Preserve the completed prefix; unknown partial-cycle spend is
      // conservatively charged at the old cycle estimate, never refunded.
      const historyKey="torn-city-guide:activity-training-history:"+owner;
      const history=JSON.parse(localStorage.getItem(historyKey)??"[]");
      const completed={started:session.started,reason:"activity deadline",label:session.label,confirmed:session.actions.slice(0,session.index),completed:session.completed??{},reservedSpend:session.cycleSpend??null};
      if(!tornTrainingRecovery.validHistory(history))throw Error("Unreadable training history.");
      const prior=history.find(row=>row.started===session.started);
      if(prior){
        if(!Object.keys(completed).every(k=>JSON.stringify(prior[k])===JSON.stringify(completed[k])))throw Error("Conflicting training history.");
      }else{
        history.push({...completed,ended:Date.now()});
        if(!tornTrainingRecovery.validHistory(history))throw Error("Training history full or incompatible.");
        writeAccountValue(historyKey,JSON.stringify(history));
      }
      accountForCycle(session);
      trainingSession=null;if(!saveTrainingSession())return;
      recoveryMessage="Training reconciled · activity deadline applied.";readinessExpires=Date.now()+3500;
    }catch(error){deadlineRetryAt=Date.now()+120000;recoveryMessage="Training paused: "+String(error.message??error)+". Refresh to retry.";}
    finally{recoveryBusy=false;if(view.isConnected)refreshActivityView(view);}
  }
  function tickGrowth(){
    const view=document.getElementById("topic-view"),route=tornGuideApi.routeName();
    if(route==="home"&&view?.isConnected&&!view.hidden){
      const now=Date.now();
      for(const board of view.querySelectorAll("[data-crime-state-expires]")){
        if(Number(board.dataset.crimeStateExpires)>now||board.contains(document.activeElement))continue;
        const name=board.querySelector("[data-crime-observation]")?.dataset.crimeName;
        if(!name)continue;
        const progress=crimeProgress(name),cs=skill(name)??(Number.isFinite(progress?.skill)?progress.skill:null),total=reference.find(x=>x[0]===name)?.[2]??0;
        const count=Array.isArray(progress?.uniques)?new Set(progress.uniques.map(x=>x.id)).size:null;
        board.outerHTML=crimeOptionRows(name,cs,tornRoadmap.preferences().jailRisk,incompleteUniquesOnly,count!==null&&total>0&&count>=total);
      }
    }
    if(view?.isConnected&&!view.hidden&&(route==="home"||route==="calendar")){
      const activity=activityLimits(),session=loadTrainingSession();
      const now=Date.now();
      if(!trainingRecoveryHeld()&&activity.war?.phase==="stacking"&&autoTrainingWatch()&&tornGuideApi.isConnected()&&!recoveryBusy&&!tornGuideApi.state.loading&&now-lastWarCheck>=120000){
        lastWarCheck=now;void tornGuideApi.loadPage("warPreparation",true).catch(()=>{});
      }
      const pendingRehab=tornActivityScheduler.events().some(e=>e.kind==="rehab"&&!e.completedAt&&!e.recoveryReview&&e.rehabBaseline&&e.start<=now&&e.end+86400000>now);
      if(pendingRehab&&!recoveryBusy&&!tornGuideApi.state.loading&&now-lastRehabCheck>=300000){lastRehabCheck=now;void tornGuideApi.loadPage("rehabProgress",false).catch(()=>{});}
      const key=[activity.war?.phase??"",activity.deadline??"",activity.blocked,activity.reason??""].join("|");
      // A deadline at 'now' changes each second; compare the reservation
      // identity while blocked rather than rebuilding the UI every tick.
      const stableKey=activity.blocked?[activity.war?.phase??"","blocked",activity.reason??""].join("|"):key;
      if(lastActivityState!==null&&lastActivityState!==stableKey&&!recoveryBusy)refreshActivityView(view);
      lastActivityState=stableKey;
      if(!activity.statusBlocked&&!activity.war?.stale&&sessionDeadlineConflict(session,activity)&&!recoveryBusy&&Date.now()>=deadlineRetryAt){void replanActivityConflict(view,session);return;}
    }else lastActivityState=null;
    checkForecastReassessment(view,route);
    // Re-evaluate the small medical plan on minute boundaries and when
    // account evidence changes; render countdown locally each second.
    for(const el of document.querySelectorAll("[data-hospital-counter]")){
      const now=Date.now(),state=tornGuideApi.state,stamps=state.fetchedAt??{},key=[state.identity?.id,Math.floor(now/60000),stamps.profile,stamps.cooldowns,stamps.perks,stamps.icons,stamps["inventory:Medical"],state.errors?.profile,state.errors?.cooldowns,state.inventoryErrors?.Medical].join("|");
      const raw=state.data?.profile?.profile??state.data?.profile,t=raw?.status?.until,until=typeof t==="number"&&Number.isFinite(t)&&t>0?(t<1e12?t*1000:t):null;
      const clock=el.querySelector("[data-hospital-clock]");if(clock)clock.textContent=until>now?tornTctClock.formatDuration((until-now)/1000):"Verify";
      if(el.dataset.hospitalKey===key)continue;el.dataset.hospitalKey=key;
      const model=hospitalAdvice(state,now);
      if(!model){if(view&&!recoveryBusy)refreshRecommendations(view);break;}
      el.querySelector("[data-hospital-next]").textContent="Next: "+model.next;
      el.querySelector("[data-hospital-detail]").textContent=model.detail;
      const link=el.querySelector("[data-hospital-link]");link.hidden=!model.link;if(model.link)link.setAttribute("href",model.link);else link.removeAttribute("href");
    }
    for(const el of document.querySelectorAll("[data-action-due]")){
      const clock=el.querySelector("[data-action-clock]"),seconds=(Number(el.dataset.actionDue)-Date.now())/1000;
      if(clock)clock.textContent=seconds>0?tornTctClock.formatDuration(seconds):"Verify arrival";
    }
    watchTraining(view);
    updateGrowthWatchIndicator(view);
    for(const indicator of document.querySelectorAll("[data-rec-refill]")){
      const status=refillStatus(indicator.dataset.recRefill);
      indicator.hidden=!status;
      indicator.classList.toggle("is-available",status==="Refill Available");
      if(indicator.textContent!==status)indicator.textContent=status;
    }
    if(readinessExpires&&Date.now()>=readinessExpires){
      readinessExpires=0;
      if(["Readiness updated.","Training progress detected."].includes(recoveryMessage))recoveryMessage="";
      document.querySelector("[data-readiness-status]")?.remove();
    }
    for(const warning of document.querySelectorAll("[data-growth-bar-warning]")){
      if(warning.parentElement.closest("[hidden]"))continue;
      const remaining=timeUntilBarFull(warning.dataset.growthBarWarning);
      warning.hidden=remaining===null;
      const timing=warning.querySelector("[data-growth-bar-timing]");
      const value=remaining===null?"":tornTctClock.formatDuration(remaining)+" until full";
      if(timing.textContent!==value)timing.textContent=value;
    }
    const warPanel=document.querySelector("[data-war-counter]"),warSwitch=document.querySelector("[data-war-switch]");
    if(warPanel&&warTraining&&!warPanel.closest("[hidden]")){
      const war=energyWarAdvice(warTraining);
      if(war?.active){
        const clock=warPanel.querySelector("[data-war-clock]"),step=warPanel.querySelector("[data-war-step]");
        const value=war.stale?"Verify":war.phase==="active"?"Active":war.due==null?"Verify":war.due>Date.now()?tornTctClock.formatDuration((war.due-Date.now())/1000):"Ready";
        const display=warDisplay(war),stage=warPanel.querySelector("[data-war-stage]");
        warPanel.dataset.ready=String(war.due!=null&&war.due<=Date.now()&&!war.stale&&!war.blocked);
        if(war.due==null)delete warPanel.dataset.warDue;else warPanel.dataset.warDue=String(war.due);
        if(clock.textContent!==value)clock.textContent=value;
        if(stage&&stage.textContent!==display.status)stage.textContent=display.status;
        if(step.textContent!=="Next: "+display.next)step.textContent="Next: "+display.next;
        const progress=warPanel.querySelector("[data-war-progress]");if(progress)progress.textContent=warProgressText(war);
      }else refreshRecommendations(document.getElementById("topic-view"));
    }else if(warSwitch&&Number(warSwitch.dataset.warSwitch)<=Date.now()){
      refreshRecommendations(document.getElementById("topic-view"));
    }
    const el=document.querySelector("[data-growth-due],[data-growth-candy]");if(!el||el.closest("[hidden]"))return;
    if(!recoveryBusy&&autoTrainingWatch()){
      const active=loadTrainingSession();
      if(reconcileTrainingProgress(active)){
        const view=document.getElementById("topic-view");
        if(view){
          if(active.index>=active.actions.length)void reviewNextCycle(view,active);
          else refreshRecommendations(view);
        }
        return;
      }
    }
    const session=loadTrainingSession();if(session&&session.index<session.actions.length){const rows=sessionSchedule(session),next=rows[session.index],candy=candyActionDisplay(session,next);
      const due=candy?candy.due:next.due;
      if(due==null)delete el.dataset.growthDue;else el.dataset.growthDue=String(due);
      const stage=el.querySelector("[data-growth-stage]"),step=el.querySelector("[data-growth-step]");
      const status=candy?.status??energySessionStatus(session,next),label="Next: "+(next.energyReview?"Review saved plan · "+next.energyReview.reason:candy?.label??energyAction(next.step,session.stat,number));
      if(candy||next.energyReview){const done=el.querySelector('[data-growth-session="done"]'),clock=el.querySelector("[data-growth-clock]");
        if(done)done.disabled=recoveryBusy||!!next.energyReview;
        if(clock){clock.hidden=due==null;if(due==null)clock.textContent="";}
        if(due==null)el.dataset.ready="false";
      }
      if(stage&&stage.textContent!==status)stage.textContent=status;
      if(step&&step.textContent!==label)step.textContent=label;
      const finish=document.querySelector("[data-growth-finish]");if(finish)finish.textContent=rows.some(x=>x.energyReview)?"Review required":sessionTime(rows.at(-1)?.due);for(const row of document.querySelectorAll("[data-session-row]")){const x=rows[Number(row.dataset.sessionRow)],t=row.querySelector("[data-session-time]");if(x&&t){const value=x.energyReview?"Review required":sessionTime(x.due);if(t.textContent!==value)t.textContent=value;}}}
    if(session&&session.index<session.actions.length){
      const action=session.actions[session.index],due=Number(el.dataset.growthDue);
      for(const span of document.querySelectorAll('[data-session-wait="'+session.index+'"]')){
        const wait=action.waitsBefore?.[Number(span.dataset.waitIndex)];
        if(wait){
          const value=sessionWaitText(wait,due,action.at,true);
          if(span.textContent!==value)span.textContent=value;
        }
      }
    }
    const remaining=(Number(el.dataset.growthDue)-Date.now())/1000;
    if(!Number.isFinite(remaining))return;
    const ready=remaining<=0;
    const clock=el.querySelector("[data-growth-clock]");
    if(!session&&ready&&trainingDraft){
      if(trainingExecutionMode(trainingDraft.plan?.program)!=="structured"){
        // Re-evaluate from the live provider; do not turn an expired forecast
        // into a ready button or add a new polling loop.
        // If the provider still returns the same expired wait, avoid
        // rebuilding the entire Home workspace every second.
        if(view&&!recoveryBusy&&el.dataset.opportunityRechecked!=="1"&&!tornGuideApi.state.loading&&document.visibilityState!=="hidden"){
          const expired=el.dataset.growthDue;el.dataset.opportunityRechecked="1";
          trainingForecastCache=null;
          refreshRecommendations(view);
          const next=view.querySelector("[data-growth-due]");
          if(next?.dataset.growthDue===expired)next.dataset.opportunityRechecked="1";
        }
        return;
      }
      // Countdown expiry does not prove readiness: recheck the Start control.
      const prep=prepState(trainingDraft.plan,trainingDraft.training.blockDrugs);
      const display=energyPrepStatus(prep,trainingDraft.plan?.program,trainingDraft.plan?.stat,number),stage=el.querySelector("[data-growth-stage]"),step=el.querySelector("[data-growth-step]"),button=el.querySelector('[data-growth-session="start"]');
      el.dataset.ready=String(prep.ready);
      if(prep.due==null)delete el.dataset.growthDue;else el.dataset.growthDue=String(prep.due);
      if(clock){clock.hidden=prep.due==null;clock.textContent=prep.due==null?"":tornTctClock.formatDuration(Math.max(0,(prep.due-Date.now())/1000));}
      if(stage&&stage.textContent!==display.status)stage.textContent=display.status;
      if(step&&step.textContent!=="Next: "+display.next)step.textContent="Next: "+display.next;
      if(button)button.disabled=!prep.ready;
      return;
    }
    el.dataset.ready=String(ready);
    const value=ready?"Ready":tornTctClock.formatDuration(remaining);
    if(clock&&clock.textContent!==value)clock.textContent=value;
  }
  function affordableMissionBooks(missions,now=Date.now()){
    if(!Number.isSafeInteger(missions?.credits)||!Array.isArray(missions?.rewards))return [];
    return missions.rewards.filter(offer=>String(offer?.details?.type).toLowerCase()==="book"&&
      typeof offer.details.name==="string"&&offer.details.name.trim()&&
      Number.isSafeInteger(offer.amount)&&offer.amount>0&&
      Number.isSafeInteger(offer.cost)&&offer.cost>0&&offer.cost<=missions.credits&&
      Number.isFinite(offer.expires_at)&&offer.expires_at*1000>now);
  }
  function collectActions(readyItems,stocks,now){
    const ready=[...readyItems];
    if(!tornGuideApi.state.errors?.missions){
      for(const book of affordableMissionBooks(payload("missions","missions"))){
        ready.push({id:"mission:"+book.details.name,category:"collection",title:book.details.name,detail:"Mission reward · "+number(book.cost)+" Mission Credits",link:"https://www.torn.com/loader.php?sid=missions",status:"review"});
      }
    }
    for(const stock of stocks.filter(x=>x.ready===true&&x.active&&!x.passive&&x.freq>0&&x.description.trim()&&x.description!=="Benefit unavailable")
      .sort((a,b)=>a.ticker.localeCompare(b.ticker))){
      ready.push({id:"stock:"+stock.ticker,category:"collection",title:"Collect "+stock.ticker+" dividend",detail:stock.description,link:"#stocks",status:tornActivityScheduler.activityFresh("stocks",now,15*60000)?"ready":"review"});
    }
    return ready;
  }
  // Minimize added medical cooldown for an immediate complete release.
  // Last item may cross the cap, but every preceding use must be below it.
  // Costs are multiples of 150 seconds (also supports the half-CD book).
  function hospitalMedicalPlan(seconds,remaining,cap,items){
    if(!Number.isFinite(seconds)||seconds<=0||!Number.isFinite(remaining)||remaining<0||!Number.isFinite(cap)||remaining>=cap)return null;
    const usable=items.filter(x=>Number.isSafeInteger(x.count)&&x.count>0&&Number.isSafeInteger(x.remove)&&x.remove>0&&Number.isSafeInteger(x.cd)&&x.cd>0&&x.cd%150===0);
    const max=Math.min(216,Math.floor((cap-remaining-1e-6)/150));
    let best=null;
    for(const [lastIndex,last] of usable.entries()){
      const dp=Array(max+1).fill(null);dp[0]={remove:0,count:0,quantities:Array(usable.length).fill(0)};
      for(const [i,item] of usable.entries()){
        const cost=item.cd/150,limit=Math.min(item.count-(i===lastIndex?1:0),Math.floor(max/cost));
        for(let n=0;n<limit;n++)for(let j=max;j>=cost;j--){
          const prior=dp[j-cost];if(!prior)continue;
          const remove=prior.remove+item.remove,count=prior.count+1,old=dp[j];
          if(!old||remove>old.remove||remove===old.remove&&count<old.count){
            const quantities=[...prior.quantities];quantities[i]++;
            dp[j]={remove,count,quantities};
          }
        }
      }
      for(let j=0;j<=max;j++){
        const prior=dp[j];if(!prior||prior.remove+last.remove<seconds)continue;
        const cd=j*150+last.cd,count=prior.count+1;
        if(best&&(cd>best.cd||cd===best.cd&&count>=best.count))continue;
        const uses=usable.flatMap((x,i)=>prior.quantities[i]?[{name:x.name,quantity:prior.quantities[i]}]:[]);
        if(uses.at(-1)?.name===last.name)uses.at(-1).quantity++;
        else uses.push({name:last.name,quantity:1});
        best={cd,count,remove:prior.remove+last.remove,uses};
      }
    }
    return best;
  }
  function hospitalAdvice(state,now){
    if(!state.identity?.id)return null;
    const data=state.data??{},raw=data.profile?.profile??data.profile,st=raw?.status;
    if(!/^hospital(?:ized)?$/i.test(String(st?.state??"").trim()))return null;
    const stamp=k=>Number(state.fetchedAt?.[k]||0),fresh=(k,ttl)=>stamp(k)>0&&stamp(k)<=now&&now-stamp(k)<=ttl&&!state.errors?.[k];
    const t=st.until,until=typeof t==="number"&&Number.isFinite(t)&&t>0?(t<1e12?t*1000:t):null;
    const result=(next,detail,link=null)=>({until,next,detail,link});
    if(!until||until<=now||!fresh("profile",900000))return result("Verify hospital status","Refresh to confirm your current restriction.");
    const left=Math.ceil((until-now)/1000);
    const iconRoot=data.icons?.icons??data.icons,iconLines=fresh("icons",900000)&&iconRoot&&typeof iconRoot==="object"?Object.values(iconRoot).map(x=>typeof x==="string"?x:[x?.title,x?.description].filter(Boolean).join(" ")):[];
    const reason=[st.description,st.details].filter(x=>typeof x==="string").join(" ");
    const radiation=/radiation|irradiated|dirty bomb/i.test(reason);
    if(!radiation&&iconLines.some(x=>/\bearly discharge\b/i.test(x)&&/available|eligible/i.test(x)&&!/unavailable|not available|not eligible/i.test(x)))return result("Use Early Discharge","No medical cooldown added.","https://www.torn.com/hospitalview.php");
    const cd=data.cooldowns?.cooldowns??data.cooldowns,v=cd?.medical,n=typeof v==="object"?v?.remaining??v?.time_left:v;
    if(!fresh("cooldowns",300000)||n==null||n===""||!Number.isFinite(Number(n))||Number(n)<0)return result("Refresh medical cooldown","Cannot verify item capacity.");
    const medical=Math.max(0,Number(n)-(now-stamp("cooldowns"))/1000);
    const perks=fresh("perks",3600000)?data.perks?.perks??data.perks:null;
    const lines=group=>Object.entries(perks||{}).filter(([k])=>new RegExp("^"+group+"(?:_?perks)?$","i").test(k)).flatMap(([,v])=>Array.isArray(v)?v:[]).map(x=>typeof x==="string"?x:[x?.name,x?.effect,x?.description].filter(Boolean).join(" "));
    // Account perk text is aggregate; never add duplicate representations.
    const bonus=(group,max)=>Math.max(0,...lines(group).filter(x=>/medical(?: item)? effectiveness/i.test(x)).map(x=>Number(x.match(/(\d+(?:\.\d+)?)\s*%/)?.[1])).filter(x=>Number.isFinite(x)&&x>=0&&x<=max));
    const effectiveness=1+(bonus("education",20)+bonus("faction",30))/100;
    const cap=tornActivityScheduler.railCooldownCaps({data:{cooldowns:data.cooldowns,perks},errors:{}}).medical.seconds;
    const medHalf=lines("book").some(x=>/decreases? all medical cooldowns by 50\s*%/i.test(x));
    const held=state.inventory?.Medical;
    if(!fresh("inventory:Medical",900000)||state.inventoryErrors?.Medical||!Array.isArray(held))return result("Refresh medical inventory","Check held items before spending medical cooldown.");
    const catalog=data.itemCatalog?.items??data.itemCatalog,byId=new Map((Array.isArray(catalog)?catalog:Object.values(catalog||{})).filter(Boolean).map(x=>[String(x.id),x.name]));
    const names=new Map();
    for(const x of held){
      const name=String(x?.name??x?.item?.name??byId.get(String(x?.id??x?.item_id??x?.item?.id))??"").trim(),q=Number(x?.amount??x?.quantity);
      if(name&&Number.isSafeInteger(q)&&q>0)names.set(name,(names.get(name)||0)+q);
    }
    const items=[],add=(name,minutes,cooldown)=>{if(names.get(name)>0)items.push({name,count:names.get(name),remove:Math.floor(minutes*60*effectiveness+1e-6),cd:cooldown*60*(medHalf?.5:1)});};
    if(radiation)add("Neumune Tablet",180,180);
    else{
      add("Small First Aid Kit",20,10);add("First Aid Kit",40,15);add("Morphine",70,20);
      const blood=String(raw.blood_type??raw.bloodType??"").toUpperCase().trim(),valid=/^(?:O|A|B|AB)[+-]$/;
      const compatible=donor=>donor==="O-"||valid.test(blood)&&valid.test(donor)&&(donor.endsWith("-")||blood.endsWith("+"))&&(donor.slice(0,-1)==="O"||blood.slice(0,-1)==="AB"||donor.slice(0,-1)===blood.slice(0,-1));
      if(lines("education").some(x=>/withdraw and deliver blood|intravenous therapy/i.test(x)))for(const name of names.keys()){
        const m=name.match(/^Blood Bag\s*:\s*((?:O|A|B|AB)[+-])$/i);
        if(m&&compatible(m[1].toUpperCase()))add(name,120,30);
      }
    }
    const best=hospitalMedicalPlan(left,medical,cap,items);
    if(best)return result("Use "+best.uses.map(x=>x.quantity+" × "+x.name).join(" + "),"+"+Math.round(best.cd/60*10)/10+" min med CD · lowest immediate-release cost among verified items","#inventory");
    if(medical>=cap){
      const wait=Math.floor(medical-cap)+1;
      if(wait<left)return result(radiation?"Wait for medical cooldown":"Request a revive or wait","Medical items available in "+tornTctClock.formatDuration(wait)+".",radiation?null:"https://www.torn.com/hospitalview.php");
    }
    return result(radiation?"Wait / review Neumune":"Request a revive or wait",radiation?"Normal medical items and revives cannot clear radiation hospitalization.":"No verified held combination clears the remaining time now. Revives add no medical cooldown.",radiation?"#inventory":"https://www.torn.com/hospitalview.php");
  }
  function hospitalCounter(model,now){
    return '<div class="growth-next-step hospital-counter" data-hospital-counter><strong class="growth-next-clock growth-stage">Hospitalized</strong><strong class="growth-next-clock" data-hospital-clock>'+esc(model.until>now?tornTctClock.formatDuration((model.until-now)/1000):"Verify")+'</strong><span data-hospital-next>Next: '+esc(model.next)+'</span><small data-hospital-detail>'+esc(model.detail)+'</small><a data-hospital-link '+(model.link?'href="'+esc(model.link)+'"':'hidden')+'>View</a></div>';
  }
  // Advisory-only action selection. No automatic game actions or new polls.
  // Pure arbitration boundary: no provider fetches, purchases or race entries.
  // All candidate economics are conditional on a full load; a failed trip
  // can lose its fare. Current stock or reference-price savings are not
  // calibrated arrival probabilities.
  function opportunityDecision({now,owner,focus,risk,interests=[],settings={},home=false,blocked=false,war=null,held=false,session=false,reviewPending=false,
    raceKnown=false,race=null,racingEvidence=null,racingGoal=null,travelReady=false,minimumTripDuration=0,trainingKnown=false,scheduled=[],hardDeadline=null,energy=null,rehab=null,travelCandidates=[]}){
    const selected=new Set(interests),protect=focus==="growth"||selected.has("Training"),minute=60000;
    const chanceFloor=Math.max({low:90,medium:75,high:55}[risk]??90,Number.isFinite(settings.minimumTripChance)?Math.max(0,Math.min(100,settings.minimumTripChance)):0);
    const minimum=Number.isFinite(settings.minimumTripValue)?Math.max(0,settings.minimumTripValue):0;
    const result=(mode,reason,extra={})=>({mode,reason,chanceFloor,minimum,...extra});
    if(!home||owner==null||blocked||held||war?.stale||["stacking","active"].includes(war?.phase)||war?.active)return result("hold","Protected activity or account status.");
    if(reviewPending||session)return result("training","Finish or review the current training commitment.");
    const times=scheduled.filter(x=>Number.isFinite(x.start)).sort((a,b)=>a.start-b.start);
    if(times.some(x=>x.start<=now))return result("training","Training action is due; reassess after completion.");
    if(!trainingKnown&&protect)return result("hold","Training readiness is not verified.");
    const hard=Number.isFinite(hardDeadline)?hardDeadline:Infinity;
    const next=times[0];
    // Permit only a small delay for a future independent Xanax opportunity.
    // Any other action at the same timestamp protects the original boundary.
    const slack=next?.action==="xanax"&&!next.cycleKey&&times.filter(x=>x.start===next.start).length===1?
      Math.max(0,Math.min(15,Number(settings.xanaxDelayMinutes)||0))*minute:0;
    const later=times.find(x=>x.start>next?.start)?.start??Infinity;
    const trainingDeadline=next?Math.min(next.start+slack,later):Infinity;
    const deadline=Math.min(hard,trainingDeadline);
    // Projected tick phase is conservative when estimated: do not grant
    // another whole interval based on a guessed first tick.
    let energyRoom=null;
    if(energy&&[energy.current,energy.maximum,energy.step,energy.interval].every(Number.isFinite)&&energy.maximum>0&&energy.current>=0&&energy.step>0&&energy.interval>0){
      const ticks=Math.max(0,Math.floor((energy.maximum-energy.current)/energy.step));
      const first=energy.phaseSource==="API"&&Number.isFinite(energy.nextTick)?Math.max(0,Math.min(energy.interval,energy.nextTick)):0;
      energyRoom=(first+ticks*energy.interval)*1000;
    }
    const tripDeadline=Math.min(deadline,protect?energyRoom===null?now:now+energyRoom:Infinity);
    if(deadline<=now)return result("training","Next protected commitment is due.",{deadline,tripDeadline,energyRoom});
    if(race)return result("race-active","An existing race must be respected; do not depart.",{deadline,tripDeadline,energyRoom});
    if(!raceKnown)return result("hold","Current race status is unverified.",{deadline,tripDeadline,energyRoom});
    if(rehab&&rehab.urgent&&travelReady&&Number.isFinite(rehab.start)&&rehab.start<=now&&Number.isFinite(rehab.end)&&rehab.end>now&&rehab.end<=tripDeadline)
      return result("rehab-review","Addiction restriction makes rehabilitation the priority; verify funding and return.",{deadline,tripDeadline,energyRoom,rehab});
    const eligible=[];
    if(selected.has("Travel")&&travelReady&&tripDeadline>now&&Array.isArray(travelCandidates))for(const x of travelCandidates){
      if(!x||String(x.owner)!==String(owner)||x.calibrated!==true||typeof x.destination!=="string"||!x.destination.trim()||
        ![x.observedAt,x.validThrough,x.departureAt,x.returnBy,x.fullLoadChance,x.successNet,x.failureNet].every(Number.isFinite)||
        x.observedAt>now||now-x.observedAt>300000||x.validThrough<x.departureAt||x.departureAt<now||x.departureAt>now+minute||
        x.returnBy<=x.departureAt||x.returnBy>tripDeadline||x.fullLoadChance<chanceFloor/100||x.fullLoadChance>1||x.successNet<=0||x.failureNet>0)continue;
      const expected=x.fullLoadChance*x.successNet+(1-x.fullLoadChance)*x.failureNet;
      if(!Number.isFinite(expected)||expected<=0||expected<minimum)continue;
      eligible.push({...x,expected,perHour:expected*3600000/(x.returnBy-x.departureAt)});
    }
    eligible.sort((a,b)=>b.perHour-a.perHour||b.expected-a.expected||a.returnBy-b.returnBy);
    const racingWindow=racingEvidence&&String(racingEvidence.owner)===String(owner)&&typeof tornRacingModel!=="undefined"?
      tornRacingModel.raceWindow(racingEvidence,now,deadline,{pointGoal:!!racingGoal&&(racingGoal.toNext>0||racingGoal.buildShortfall>0),skillGoal:focus==="completion"||selected.has("Merits")}):{status:"unknown",scenario:null,reason:"Verify race eligibility and duration before joining."};
    const raceReview=selected.has("Racing")&&deadline>now&&racingWindow.status!=="no-cars";
    const travelReview=selected.has("Travel")&&travelReady&&Number.isFinite(minimumTripDuration)&&minimumTripDuration>=0&&tripDeadline>now&&now+minimumTripDuration<=tripDeadline;
    const common={deadline,tripDeadline,energyRoom,raceReview,racingWindow};
    if(settings.activityPriority==="racing"&&raceReview)return result("race-review","Explicit racing preference; "+racingWindow.reason,common);
    if(eligible.length)return result("trip-review","Estimated full-load value and timing meet the policy; verify stock and funding before departure.",{...common,candidate:eligible[0]});
    if(settings.activityPriority==="travel"&&travelReview)return result("travel-check","Travel review preferred; no qualifying arrival forecast is verified.",common);
    if(raceReview)return result("race-review",(travelReview?"No qualifying trip is verified. ":"")+racingWindow.reason,common);
    if(travelReview)return result("travel-check","Compare timing only; arrival stock probability and trip value are unverified.",common);
    return result("none","No compatible secondary activity verified.",common);
  }
  function actionSelection({focus,training,travel,war,hospital=null,items=[],interests=[],home=false,held=false,opportunity=null}){
    const selected=new Set(interests),unique=new Map();
    const trip=travel?.rows.find(x=>x.id==="api-flight"||x.id==="live-flight-verify"||x.railRehabStop?.abroad);
    const baseMode=hospital?"hospital":held?"held":trip?"travel":war?.active&&!training.activity.statusBlocked?"war":
      !training.activity.blocked&&(training.session||training.plan?.program)&&(training.session||focus==="growth"||selected.has("Training"))?"training":"focus";
    const secondary=["race-review","trip-review","rehab-review","travel-check"].includes(opportunity?.mode);
    const mode=secondary&&["training","focus"].includes(baseMode)&&!training.session&&!training.activity.blocked&&home?opportunity.mode:baseMode;
    const primaryId={"race-review":"race-review","trip-review":"travel-review","travel-check":"travel-review","rehab-review":"rehab-window"}[mode];
    for(const item of items){
      if(!item||!item.id||item.id===primaryId||unique.has(item.id)||!["ready","review"].includes(item.status))continue;
      if(item.requiresHome&&!home||item.category==="consumable"&&held)continue;
      if(item.interest&&!selected.has(item.interest))continue;
      unique.set(item.id,!home&&item.category==="collection"?{...item,status:"review",detail:item.detail+" · verify access from current location"}:item);
    }
    const rank=x=>x.status==="ready"?0:1;
    const priority=x=>x.category==="background"?x.priority:100;
    return {mode,trip:trip??null,actions:[...unique.values()].sort((a,b)=>priority(a)-priority(b)||rank(a)-rank(b)||a.title.localeCompare(b.title))};
  }
  // Long-running background slots are independent of the selected Focus.
  // A missing payload, expired timer or failed read is not proof of idleness.
  function backgroundActions(state,now,education,health={},protectedEducation=false){
    if(!state.identity?.id)return [];
    const minute=60000,object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
    const fresh=(key,age)=>Number.isFinite(state.fetchedAt?.[key])&&state.fetchedAt[key]>0&&state.fetchedAt[key]<=now+1000&&now-state.fetchedAt[key]<=age&&!state.errors?.[key];
    const slot=key=>{const root=state.data?.[key];return object(root)&&Object.hasOwn(root,key)?root[key]:undefined;};
    const out=[],add=(id,title,detail,link,priority)=>out.push({id,category:"background",title,detail,link,status:"review",requiresHome:true,priority});
    if(fresh("job",360*minute)&&slot("job")===null)
      add("background-job","Get a job","Build working stats, income and job perks.","#jobs",0);
    const edu=slot("education"),eduKnown=fresh("education",360*minute)&&object(edu)&&Array.isArray(edu.complete)&&Object.hasOwn(edu,"current");
    const catalogKnown=education?.known&&Array.isArray(education.courses)&&education.courses.length>0&&fresh("educationCatalog",7*1440*minute);
    const remaining=catalogKnown?education.courses.some(c=>!education.ids.has(String(c.id))):true;
    if(eduKnown&&edu.current===null&&remaining){
      const penaltyKnown=Number.isFinite(health.penalty)&&health.penalty>=0;
      const risky=!protectedEducation&&penaltyKnown&&health.penalty>=5;
      const needsHealth=!protectedEducation&&!penaltyKnown;
      const title=risky?"Rehab before starting education":needsHealth?"Check addiction before enrolling":!catalogKnown?"Review education options":"Start an education course";
      const detail=risky?"Reduce addiction first to protect course progress.":needsHealth?"Refresh addiction status before enrolling to protect course progress.":!catalogKnown?"Verify remaining courses, prerequisites and cost; the course catalog is unavailable or stale.":"Choose an available course and check prerequisites and cost.";
      add("background-education",title,detail,"#education",1);
    }
    // Course CMT1520 unlocks virus coding. Match the completed ID against
    // the existing catalog, never infer unlock from absence of a timer.
    const unlocked=eduKnown&&catalogKnown&&education.courses.some(c=>String(c.code??c.course_code??"").replace(/\s/g,"").toUpperCase()==="CMT1520"&&education.ids.has(String(c.id)));
    const virus=slot("virus");
    const ended=x=>object(x)&&typeof x.until==="number"&&Number.isSafeInteger(x.until)&&x.until>0&&x.until*1000<=now;
    if(unlocked&&fresh("virus",15*minute)){
      if(virus===null)add("background-virus","Start coding a virus","Use a computer or laptop to choose an unlocked virus.","#inventory",2);
      else if(ended(virus))add("background-virus","Review finished virus","Check completion and start the next unlocked virus.","#inventory",2);
    }
    const money=slot("money");
    if(fresh("money",15*minute)&&object(money)&&Object.hasOwn(money,"city_bank")){
      if(money.city_bank===null)add("background-bank","Start a bank investment","Compare terms and invest only funds not needed for training, war or other commitments.","#money",3);
      else if(ended(money.city_bank))add("background-bank","Collect / renew bank investment","Review matured funds, current rates and cash needs before reinvesting.","#money",3);
    }
    return out;
  }
  function actionModel(training,prefs,interests,items,count,forecastSnapshot=null){
    const now=training.now,state=tornGuideApi.state,war=energyWarAdvice(training,now),travel=tornActivityScheduler.railLiveTravel(state,now,training.settings);
    const home=tornGuideApi.isConnected()&&!training.activity.statusBlocked&&!training.recoveryHeld;
    const fresh=k=>tornActivityScheduler.activityFresh(k,now,5*60000);
    const raceState=typeof tornRacingModel!=="undefined"?tornRacingModel.commitment(state.data?.races,{now,observedAt:state.fetchedAt?.races,cached:!!state.cachedSources?.races,error:!!state.errors?.races}):{known:false,race:null};
    const race=raceState.race,raceKnown=raceState.known;
    const racingGoal=home&&interests.includes("Racing")&&typeof tornRacingGuide!=="undefined"?tornRacingGuide.progressionGoal():null;
    const racingEvidence=interests.includes("Racing")&&typeof tornRacingModel!=="undefined"?tornRacingModel.opportunityEvidence(tornGuideApi.racingView?.(),{owner:state.identity?.id,now}):null;
    const nextTraining=training.scheduled.find(e=>e.start>=now)?.start??Infinity;
    const nextWar=war?.active?war.doses?.find(d=>d.at>=now)?.at??war.start:Infinity;
    const manual=tornActivityScheduler.events().filter(e=>e.blocking&&e.end>now);
    const nextManual=manual.length?Math.max(now,Math.min(...manual.map(e=>e.start))):Infinity;
    const deadline=Math.min(war?.active?Infinity:training.activity.deadline??Infinity,nextTraining,nextWar,nextManual);
    const gap=Number.isFinite(deadline)?Math.max(0,deadline-now):null;
    const window=gap===null?"No verified next commitment":Math.floor(gap/60000)+" min before next commitment";
    const candidates=[...items,...(home?backgroundActions(state,now,educationModel(),training.health,training.protectedEducation):[])];
    if(home&&fresh("bars")&&!training.activity.statusBlocked&&!training.recoveryHeld&&crimeFocus(prefs,interests).interested&&Number(payload("bars","bars")?.nerve?.current)>0)
      candidates.push({id:"crime-review",category:"crime",title:"Review available crimes",detail:"Use available Nerve independently of reserved Energy; "+(war?.active||war?.phase==="active"?"protect war availability; review jail risk.":gap!==null?"review the "+Math.floor(gap/60000)+" min commitment window and jail risk.":"verify timing and jail risk.")+" No automatic action.",link:"#crime",status:"review",requiresHome:true});
    const hospital=hospitalAdvice(state,now);
    const money=payload("money","money"),bars=payload("bars","bars"),profile=payload("profile","profile"),energy=bars?.energy;
    const wallet=money?.wallet??money?.cash,energyCurrent=energy?.current,energyMax=energy?.maximum;
    // Without a verified energy bar and next tick, use the shorter 10-minute tick as a conservative bound.
    const room=fresh("bars")&&Number.isFinite(energyCurrent)&&Number.isFinite(energyMax)?Math.max(0,Math.floor((energyMax-energyCurrent)/5)-1)*600000:null;
    const externalBlocking=tornActivityScheduler.externalEvents(now).filter(x=>x.blocking&&x.end>now),eventDeadline=Math.min(deadline,...externalBlocking.map(x=>Math.max(now,x.start)));
    const eventContext={focus:prefs.priority,deadline:eventDeadline,wallet:fresh("money")&&Number.isSafeInteger(wallet)&&wallet>=0?wallet:null,trainingReserve:training.budget,energyRoomMs:room,canTravel:home&&!hospital&&!training.activity.blocked&&!race&&raceKnown&&!war?.stale&&war?.phase!=="active"&&war?.phase!=="stacking"&&fresh("profile")&&fresh("travel")&&["okay","ok"].includes(String(profile?.status?.state??"").toLowerCase())&&Number(state.identity?.level??profile?.level)>=15&&interests.includes("Travel")&&training.settings.travel!=="business"};
    // Never propose departure on an overdue training step or without a verified deadline.
    if(training.scheduled.some(e=>e.start<=now)||training.session&&!training.scheduled.length)eventContext.canTravel=false;
    const hardDeadline=Math.min(training.activity.deadline??Infinity,nextWar,nextManual,...externalBlocking.map(x=>Math.max(now,x.start)));
    const travelReady=home&&!hospital&&raceKnown&&!race&&!war?.stale&&fresh("profile")&&fresh("travel")&&
      ["okay","ok"].includes(String(profile?.status?.state??"").toLowerCase())&&Number(state.identity?.level??profile?.level)>=15&&training.settings.travel!=="business";
    // No production forecast producer is approved. Never pass raw candidates
    // or current stock directly into the shared evaluator.
    const forecast=typeof tornTravelForecast!=="undefined"?tornTravelForecast.forActions(forecastSnapshot,{now,owner:state.identity?.id,mode:training.settings.travel}):
      {status:"unavailable",reason:"Arrival forecast adapter unavailable.",candidates:[]};
    const opportunity=opportunityDecision({now,owner:state.identity?.id,focus:prefs.priority,risk:prefs.risk,interests,settings:training.settings,home:home&&!hospital,
      blocked:training.activity.blocked,war,held:training.recoveryHeld,session:!!training.session,reviewPending:!!(rollingCandidate?.issue||rollingCandidate?.pending),
      raceKnown,race,racingEvidence,racingGoal,travelReady,minimumTripDuration:tornActivityScheduler.merchandiseOpportunities(now,Infinity,training.settings)[0]?.duration??Infinity,
      trainingKnown:!!training.plan?.program,scheduled:training.scheduled,hardDeadline,energy:training.inputs?.energy,
      rehab:training.rehab?{...training.rehab,urgent:training.health?.blockDrugs||training.educationRisk}:null,travelCandidates:forecast.candidates});
    // Keep event shopping reviews conditional and inside the shared window;
    // race preference cannot be overridden by an unverified stock idea.
    if(["hold","training","race-active","rehab-review"].includes(opportunity.mode)||opportunity.mode==="race-review"&&training.settings.activityPriority==="racing")eventContext.canTravel=false;
    const secondaryRoutes=tornActivityScheduler.merchandiseOpportunities(now,Math.min(eventDeadline,opportunity.tripDeadline??Infinity),training.settings);
    if(!secondaryRoutes.length)eventContext.canTravel=false;
    // Primary and secondary cards consume the same timing/hold policy.
    const reviewBlocked=["hold","training","race-active","rehab-review"].includes(opportunity.mode);
    if(home&&race&&interests.includes("Racing"))candidates.push({id:"race-status",category:"racing",title:race.status==="open"?"Review scheduled race":"Race in progress",detail:"Existing race commitment; "+(race.reportedEnd?"Reported end "+tornActivityScheduler.time(race.reportedEnd)+" (verify completion). ":"Finish unverified. ")+"Do not depart while entered.",link:"#racing",status:"review",requiresHome:true});
    if(!reviewBlocked&&raceKnown&&!race&&opportunity.raceReview)
      candidates.push({id:"race-review",category:"racing",title:"Review a race",detail:(opportunity.mode==="trip-review"?"Alternative to the proposed trip · ":"")+(Number.isFinite(opportunity.deadline)?"Finish by "+tornActivityScheduler.time(opportunity.deadline):"No verified next commitment")+" · "+opportunity.racingWindow.reason,link:"#racing",status:"review",requiresHome:true});
    if(!reviewBlocked&&travelReady&&interests.includes("Travel")&&secondaryRoutes.length&&!(opportunity.mode==="race-review"&&training.settings.activityPriority==="racing")){
      const routeText=secondaryRoutes.map(x=>x.destination+" ("+Math.ceil(x.duration/60000)+" min)").join(", ");
      candidates.push({id:"travel-review",category:"travel",title:"Compare merchandise travel routes",detail:"Timing only: "+routeText+" · "+forecast.reason+" · verify eligibility, fare, stock at arrival, capacity, funding and net profit; not a specific purchase recommendation.",link:"https://www.torn.com/travelagency.php",status:"review",requiresHome:true,interest:"Travel"});
    }
    // A future rehab proposal remains visible as a calendar review, not an
    // instruction to fly now; do not suppress planned health work.
    if(home&&training.rehab&&training.health?.fresh&&training.health.penalty>=3&&!training.activity.blocked&&!war?.stale&&war?.phase!=="active"&&war?.phase!=="stacking")
      candidates.push({id:"rehab-window",category:"travel",title:"Review Switzerland rehab",detail:"Proposed window "+tornActivityScheduler.time(training.rehab.start)+" · verify race status, cash and return margin.",link:"#calendar",status:"review",requiresHome:true});
    return {...actionSelection({focus:prefs.priority,training,travel,war,hospital,items:candidates,interests,home:home&&!hospital,held:training.recoveryHeld,opportunity}),war,travel,hospital,now,eventContext,eventRoutes:secondaryRoutes,opportunity,forecast};
  }
  function actionPrimary(model,training){
    const p=training.plan,fmt=v=>v==null?"Unavailable":number(Math.round(v)),names={xanax:"Xanax",ecstasy:"Ecstasy",candy:"Candy",dvd:"Erotic DVD",refill:"Points refill"};
    warTraining=training;
    if(model.mode==="hospital")return hospitalCounter(model.hospital,model.now);
    if(model.mode==="held")return '<div class="growth-warning">Training recovery held · inspect Settings → Data &amp; Backup.</div>';
    if(model.mode==="war")return warCounter(model.war);
    if(model.mode==="training"&&!sessionDeadlineConflict(training.session,training.activity))return sessionPanel(p??{},training,names,fmt);
    if(["race-review","trip-review","travel-check","rehab-review"].includes(model.mode)){
      const o=model.opportunity,trip=o.candidate,kind=model.mode;
      const title=kind==="race-review"?"Review a race":kind==="rehab-review"?"Review Switzerland rehab":kind==="trip-review"?"Review trip to "+trip.destination:"Compare travel routes";
      const link=kind==="race-review"?"#racing":kind==="rehab-review"?"#calendar":"https://www.torn.com/travelagency.php";
      const deadline=kind==="race-review"?o.deadline:o.tripDeadline;
      const limit=Number.isFinite(deadline)?'Return / finish by '+tornActivityScheduler.time(deadline):"No verified next commitment; check duration.";
      const details=trip?"Estimated expected profit $"+fmt(trip.expected)+" · "+Math.round(trip.fullLoadChance*100)+"% full-load chance · Return "+tornActivityScheduler.time(trip.returnBy):kind==="travel-check"?"Minimum expected net $"+fmt(o.minimum)+" · Minimum full-load chance "+o.chanceFloor+"% · "+(model.forecast?.reason??"Arrival forecast unavailable."):"";
      return '<div class="growth-next-step"><small>Activity opportunity · Review only</small><strong class="growth-stage">'+esc(title)+'</strong><span>'+esc(o.reason)+'</span><small>'+esc(limit)+'</small>'+(details?'<small>'+esc(details)+'</small>':"")+'<a href="'+link+'">'+(kind==="race-review"?"Open Racing":kind==="rehab-review"?"View Calendar":"Open Travel Agency")+'</a></div>';
    }
    if(model.mode==="travel"){
      const trip=model.trip,stop=model.travel.rows.find(x=>x.railRehabStop),back=model.travel.rows.find(x=>x.railReturnForecast);
      const flying=trip.id==="api-flight",due=flying?trip.end:null,status=flying?trip.title:trip.id==="live-flight-verify"?"Verify arrival":"In "+(stop?.railRehabStop?.destination??"destination");
      const next=stop?(stop.railRehabStop.needsRehab===false?"Review purchases and return":"Rehab & stock up"):flying?"Verify arrival before acting":"Refresh travel status";
      return '<div class="growth-next-step" '+(due!==null?'data-action-due="'+due+'"':"")+'><small>Travel</small><strong class="growth-next-clock growth-stage">'+esc(status)+'</strong><strong class="growth-next-clock" data-action-clock>'+esc(due===null?"Verify":tornTctClock.formatDuration((due-model.now)/1000))+'</strong><span>Next: '+esc(next)+'</span>'+(back?'<small>Estimated return: '+esc(tornActivityScheduler.time(back.end))+'</small>':"")+'<a href="#calendar">View itinerary</a></div>';
    }
    return '<div class="growth-next-step"><small>Primary focus · '+esc(training.prefs.priority)+'</small><strong class="growth-stage">'+esc(training.activity.blocked?"Verify activity readiness":"Review available actions")+'</strong><small>'+esc(training.activity.blocked?training.activity.reason??"Activity is blocked":"Compatible actions are listed below; all gameplay remains manual.")+'</small></div>';
  }
  function actionCard(model,training){
    const priority=model.actions.filter(x=>x.category==="background"),other=model.actions.filter(x=>x.category!=="background");
    const list=(items,plain=false)=>'<ul class="crime-recommendations rec-advice">'+items.map(x=>recItem(x.title,(plain?"":x.status==="review"?"Review · ":"Ready · ")+x.detail,x.link)).join("")+'</ul>';
    const eventActions=typeof tornEventsGuide!=="undefined"?tornEventsGuide.homeActions(model.now,model.eventContext,model.eventRoutes):[];
    const eventHtml=eventActions.length?'<div class="action-opportunities event-action-opportunities">'+tornEventActions.render(eventActions,tornGuideApi.state)+'</div>':"";
    return actionPrimary(model,training)+eventHtml+(priority.length?'<div class="action-opportunities"><strong>Priority activities</strong>'+list(priority,true)+'</div>':"")+
      (other.length?'<div class="action-opportunities"><strong>Also available / review</strong>'+list(other)+'</div>':priority.length?"":'<div class="action-opportunities"><p class="fine-print">No additional verified opportunities.</p></div>');
  }
  function adviceSections(count,trainingRecommendation){
    const prefs=tornRoadmap.preferences(),activities=tornRoadmap.selectedStyles(),growth=prefs.priority==="growth",completion=prefs.priority==="completion",risk=prefs.risk;
    const rows={growth:[],consume:[],crime:[],education:[],money:[]};
    const add=(key,title,detail,link)=>rows[key].push(key==="consume"?{id:title.split(" · ")[0],category:"consumable",title,detail,link,status:"ready",requiresHome:true}:recItem(title,detail,link));
    const n=v=>v!=null&&v!==""&&Number.isFinite(Number(v))?Number(v):null;
    const {iconFresh,addictionDebuff,highAddiction,enrolled,protectedEducation,educationRisk,blockDrugs,plan}=trainingRecommendation;
    if(educationRisk){
      const detail="Active education course · addiction-related battle-stat penalty "+Math.max(...addictionDebuff)+"%. Avoid all drugs until addiction is reduced. Course dismissal has been reported at 5%; typical threshold around 6–7% varies with underlying addiction. Restarting loses progress.";
      add("education","Education dismissal risk",detail,"#education");
    }else if(enrolled&&highAddiction&&protectedEducation)add("education","Education protected by Restraint","The active job perk protects enrollment, but addiction still affects other gameplay; consider rehabilitation.","#education");
    const bars=payload("bars","bars"),cd=payload("cooldowns","cooldowns");
    const energy=n(bars?.energy?.current),cap=n(bars?.energy?.maximum),happy=n(bars?.happy?.current),happyCap=n(bars?.happy?.maximum),nerve=n(bars?.nerve?.current);
    const drug=n(cd?.drug),booster=n(cd?.booster);
    const program=plan?.program, costs=program?.costs??{};
    // Training owns all training consumables. Only recommend independent
    // crime consumables when their shared cooldowns leave training untouched.
    const session=loadTrainingSession(),now=Date.now();
    const upcoming=session?sessionSchedule(session,now).filter(x=>!x.done).map(x=>({type:x.step.type,due:x.due})):program?(program.execution??[]).filter(actionable).map(x=>({type:x.type,due:now+x.at*1000})):[];
    const warPlan=trainingRecommendation.activity.war?.phase==="stacking";
    const knownPlan=!!session||!!program||warPlan;
    const nextBooster=upcoming.find(x=>["candy","dvd"].includes(x.type));
    const usesDrugs=upcoming.some(x=>["xanax","ecstasy"].includes(x.type));
    const crimePriority=completion||prefs.priority==="crime";
    const crimeActivity=crimePriority||activities.some(x=>["Crime","OC"].includes(x));
    const nerveRoom=nerve!=null&&n(bars?.nerve?.maximum)!=null&&nerve<n(bars.nerve.maximum);
    const cdStamp=Number(tornGuideApi.state.fetchedAt?.cooldowns||0);
    const cooldownKnown=cdStamp>0&&now-cdStamp<=120000&&!tornGuideApi.state.errors?.cooldowns;
    const elapsed=Math.max(0,(now-cdStamp)/1000);
    const drugLeft=cooldownKnown&&drug!==null?Math.max(0,drug-elapsed):null;
    const boosterLeft=cooldownKnown&&booster!==null?Math.max(0,booster-elapsed):null;
    const marijuana=count("Cannabis","Drug");
    if(!warPlan&&!trainingRecommendation.activity.statusBlocked&&!trainingRecoveryHeld()&&tornActivityScheduler.activityFresh("bars",now,300000)&&tornActivityScheduler.activityFresh("inventory:Drug",now,300000)&&crimeActivity&&nerveRoom&&iconFresh&&!highAddiction&&!blockDrugs&&prefs.odRisk!=="low"&&drugLeft===0&&marijuana>0&&(crimePriority||knownPlan&&!usesDrugs)){
      add("consume","Cannabis · 1 ("+number(marijuana)+" held)",crimePriority&&usesDrugs?"Completion priority: Cannabis may delay training drugs. The locked plan will wait for the drug cooldown.":"No remaining training drug steps. Use for Nerve; normal drug cooldown is 60–90 minutes.","#crime");
    }
    const alcohol=tornGuideApi.state.inventory.Alcohol;
    if(!trainingRecommendation.activity.statusBlocked&&!trainingRecoveryHeld()&&tornActivityScheduler.activityFresh("bars",now,300000)&&tornActivityScheduler.activityFresh("inventory:Alcohol",now,300000)&&crimeActivity&&nerveRoom&&knownPlan&&boosterLeft!==null&&Array.isArray(alcohol)&&!tornGuideApi.state.inventoryErrors?.Alcohol){
      const held=alcohol.reduce((sum,x)=>sum+Math.max(0,Math.floor(n(x.amount??x.quantity)??0)),0);
      const timing=session?.timing??program?.timing??{};
      const boosterCap=Math.max(0,Number(timing.boosterCap)||86400);
      // One hour normally; conservatively allow 30% extra if alcohol-specific
      // cooldown modifiers are not modeled. Never exceed the known cap.
      const unit=4680;
      const room=Math.max(0,boosterCap-boosterLeft);
      // Require the entire resulting cooldown to clear before the first
      // planned candy/DVD, rather than merely allowing one more booster.
      const window=nextBooster?Math.max(0,(nextBooster.due-now)/1000-boosterLeft):Infinity;
      // A not-yet-started plan may be started immediately; its estimated
      // preparation timing is not a guaranteed free booster window.
      const warWindow=warPlan?Math.max(0,(trainingRecommendation.activity.war.start-now)/1000-boosterLeft):Infinity;
      const safeWindow=Math.min(!session&&nextBooster?0:window,warWindow);
      const amount=Math.max(0,Math.min(held,Math.floor(room/unit),Math.floor(safeWindow/unit),Math.ceil(n(bars.nerve.maximum)-nerve)));
      if(amount>0)add("consume","Alcohol · up to "+number(amount),number(held)+" held · "+(nextBooster?"Cooldown clears before the next training booster at "+sessionTime(nextBooster.due):"No remaining candy or DVD steps")+" · Conservative cooldown allowance.","#crime");
    }
    const crimeRefreshIds=[];
    rows.crime.push(crimeRecommendation(prefs.jailRisk,completion,crimeRefreshIds));

    loadEducationPreference();
    const m=educationModel();
    if(m.known&&m.courses.length){
      const groups=educationPaths.filter(([name])=>name!=="Other Perks");
      const preferred=educationView.groupBy==="effect"&&educationView.effect!=="all"?educationView.effect:null;
      const weights={"Gym Perks":growth?5:1,"Passive Battle Stats":activities.some(x=>["War","Mug","Bounty","Attack"].includes(x))?4:1,"Company Perks":prefs.priority==="company"||activities.includes("Business")?5:0,"Crime Perks":activities.some(x=>["Crime","OC"].includes(x))?5:1,"Jail Perks":activities.includes("Jail")?5:0,"Medical Perks":activities.includes("Revive")?5:0,"Attacking Perks":activities.some(x=>["War","Mug","Bounty","Attack"].includes(x))?4:0};
      const ranked=m.courses.filter(c=>!m.ids.has(String(c.id))&&String(c.id)!==String(m.id)).map(c=>{
        const effect=educationEffectText(c),code=educationCode(c);
        const req=c.prerequisites??c.requirements;
        const ids=Array.isArray(req)?req.map(x=>String(typeof x==="object"?x.id??x.course_id:x)):null;
        const unmet=ids&&ids.some(id=>!m.ids.has(id));
        const matches=([name,codes,pattern])=>codes.split(" ").includes(code)||pattern?.test(effect);
        const score=preferred?(preferred==="Other Perks"?Number(!groups.some(matches)):Number(groups.some(g=>g[0]===preferred&&matches(g)))*100):groups.reduce((sum,g)=>sum+(matches(g)?(weights[g[0]]||0):0),0);
        return {c,effect,score,unmet};
      }).filter(x=>!x.unmet&&x.score>0).sort((a,b)=>b.score-a.score);
      for(const x of ranked.slice(0,3))add("education",x.c.name??x.c.title??"Course",x.effect+" · Verify enrollment prerequisites in Torn","#education");
    }
    if(!rows.education.length)add("education",growth?"Prioritize Sports Science / education reductions":"Prioritize Business or useful income-related courses","Course completion or prerequisites may be unavailable. Open Education to compare available courses.","#education");
    const money=payload("money","money"),wallet=n(money?.wallet??money?.cash),bank=n(money?.city_bank?.amount??money?.city_bank),cayman=n(money?.cayman_bank?.amount??money?.cayman_bank);
    const stocks=stockRows(),collectionStocks=tornGuideApi.state.errors?.stocks?[]:stocks,company=prefs.priority==="company"||activities.includes("Business"),education=prefs.priority==="education";
    const financialRisk={
      low:{travel:"Prefer short trips, carry only the purchase amount, and keep spare cash protected.",trade:"Prefer small transactions and trusted counterparties; avoid holding large sale proceeds in your wallet.",mug:"Prefer targets with well-understood combat and retaliation risk; account for Energy opportunity cost.",gamble:"Avoid gambling as an income strategy; preserve training and investment funds."},
      medium:{travel:"Compare profit per hour on short and longer routes; limit carried cash to planned purchases.",trade:"Consider moderately sized trades with verified prices, safe settlement and a predefined exposure limit.",mug:"Compare likely net proceeds with Energy, medical costs and retaliation risk; avoid uncertain targets.",gamble:"Treat gambling only as entertainment with a separate fixed loss limit; never use essential funds."},
      high:{travel:"Consider longer routes or higher-value cargo only when net profit justifies time and exposure; protect reserves.",trade:"Consider larger trades and price volatility within a predefined loss limit; verify settlement and liquidity.",mug:"Consider higher-variance opportunities only after checking combat odds, protection and retaliation; preserve reserves.",gamble:"High financial risk tolerance does not improve gambling odds. Use a separate entertainment limit and never chase losses."}
    }[risk]??{};
    if(activities.includes("Travel"))add("money","Travel · financial exposure",financialRisk.travel,"#money");
    if(activities.includes("Trade"))add("money","Trading · settlement and cash",financialRisk.trade,"#money");
    if(activities.includes("Mug"))add("money","Mugging · expected net return",financialRisk.mug,"#attacking");
    if(activities.includes("Gambling"))add("money","Gambling · loss limit",financialRisk.gamble,"#money");
    const options=stocks.filter(x=>x.shares!==null&&x.nextCost>0&&(x.nextRoi!=null||["TCP","TGP","TCI","WSU"].includes(x.ticker))).map(x=>{
      const strategic=(company&&["TCP","TGP"].includes(x.ticker)?100:0)+(education&&x.ticker==="WSU"?100:0)+(x.ticker==="TCI"?35:0)+(growth&&x.ticker==="WSU"?50:0);
      const history=tornInvestmentHistory.get(x.ticker,x.price);
      const timing=history?(history.year<=.15?45:history.month<=.15?25:history.month>=.85?-30:0):0;
      return {...x,strategic,history,score:strategic+timing+Math.min(50,x.nextRoi??0)};
    }).sort((a,b)=>b.score-a.score);
    for(const stock of options.slice(0,5)){
      const timing=stock.history?" · 30d "+Math.round(stock.history.month*100)+"% of range · 1y "+Math.round(stock.history.year*100)+"% of range":" · Historical price unavailable";
      const action=stock.history?.month>=.85&&stock.strategic>=100?"Watch / wait for entry: ":"";
      add("money",action+stock.ticker+" · "+stock.description,"$"+number(Math.round(stock.nextCost))+" to next block"+(stock.nextRoi==null?"":" · "+stock.nextRoi.toFixed(1)+"% annual marginal dividend ROI")+timing+(wallet!==null&&wallet<stock.nextCost?" · Not affordable from wallet alone":""),"#stocks");
    }
    if(bank!==null&&bank<2000000000)add("money","City bank · "+number(2000000000-bank)+" capacity remaining","Compare the available investment term and current rate before depositing.","#money");
    if(cayman>0)add("money","Cayman bank · $"+number(cayman),"Existing deposit; compare withdrawal availability with investment requirements.","#money");
    if(!options.length)add("money","Investment data unavailable","Open Stocks to load prices and holdings.","#stocks");
    const model=actionModel(trainingRecommendation,prefs,activities,collectActions(rows.consume,collectionStocks,now),count);
    const inActions=recEnabled.has("consume")&&["training","war","hospital"].includes(model.mode);
    return recommendationTypes.filter(([id])=>id!=="restock"&&recEnabled.has(id)).map(([id,label])=>recTileStart(id,label,crimeRefreshIds)+(id==="growth"?growthCard(trainingRecommendation,prefs,!inActions):id==="consume"?actionCard(model,trainingRecommendation):((id==="crime"?crimeFilters():id==="money"?'<div class="rec-oc-filters"><small>Public Tornsy data, no Torn key</small></div>':"")+'<ul class="crime-recommendations rec-advice">'+rows[id].join("")+'</ul>'+(id==="crime"?crimeFooter(crimeRefreshIds):"")))+recTileEnd).join("");
  }

  function recommendations(){
    loadOcFilters();loadRecFilters();
    const st=tornGuideApi.state,raw=payload("itemCatalog","items");
    const catalog=Array.isArray(raw)?raw:Object.values(raw||{});
    const itemsByName=new Map(catalog.map(x=>[normalize(x.name),x]));
    const itemsById=new Map(catalog.map(x=>[String(x.id),x]));
    const ready=cat=>Array.isArray(st.inventory[cat])&&!st.inventoryErrors[cat];
    const qty=x=>Math.max(0,Number(x.amount??x.quantity??0)||0);
    const category=x=>{const t=x?.type?.name??x?.type??x?.category?.name??x?.category;return typeof t==="string"?t:null;};
    const matches=(x,name)=>normalize(x.name??x.item?.name??itemsById.get(String(x.id??x.item_id??x.item?.id))?.name)===normalize(name);
    function count(name,hint){
      const cat=category(itemsByName.get(normalize(name)))||hint;
      // Search all fetched categories for positive holdings first; missing stock
      // is only inferred when the matching catalog category was fully loaded.
      const all=Object.entries(st.inventory).filter(([k])=>ready(k)).flatMap(([,list])=>list);
      if(cat&&ready(cat))return st.inventory[cat].filter(x=>matches(x,name)).reduce((n,x)=>n+qty(x),0);
      const owned=all.filter(x=>matches(x,name)).reduce((n,x)=>n+qty(x),0);
      return owned||null;
    }
    const prefs=tornRoadmap.preferences(),trainingRecommendation=trainingRecommendationContext(prefs);activityContext=trainingRecommendation;
    const program=trainingRecommendation.plan?.program,session=loadTrainingSession(),now=Date.now();
    const planCosts=session?{}:program?.restockCosts??{};
    if(session&&!sessionDeadlineConflict(session,trainingRecommendation.activity)&&!(session.drugRisk&&trainingRecommendation.blockDrugs)){
      const end=now+restockForecastDays*86400000;
      for(const {step,done,due} of sessionSchedule(session,now)){
        if(!done&&Number.isFinite(due)&&due<=end&&["xanax","ecstasy","dvd","candy","alcohol","refill"].includes(step.type)){
          planCosts[step.type]=(planCosts[step.type]??0)+(step.quantity??1);
        }
      }
    }
    const trainingSource=(session?.label??program?.label??"Training plan")+" · "+restockForecastDays+"-day forecast";
    const buckets={training:new Map(),current:new Map(),stock:new Map(),crime:new Map(),oc:new Map()};
    const settingsCategories=new Map(), activeOptional=new Set(), rowCategories=new Map();
    function setting(name,hint,target=0,aggregate=false){
      const nameKey=normalize(name);
      const cat=category(itemsByName.get(nameKey))||rowCategories.get(nameKey)||hint||"Other";
      if(cat==="Book")return null;
      const baseline=aggregate?0:categoryStockDefault(name,cat);
      target=Math.max(target,baseline);
      if(nameKey==="blankdvds")target=1;
      const key=aggregate?"category:"+cat:nameKey;
      if(!aggregate)rowCategories.set(nameKey,cat);
      if(!settingsCategories.has(cat))settingsCategories.set(cat,new Map());
      const group=settingsCategories.get(cat),existing=group.get(key);
      if(existing)existing.target=Math.max(existing.target,target);
      else group.set(key,{name,key,target,baseline,category:cat,aggregate});
      return key;
    }
    for(const item of catalog){
      const cat=category(item);
      if(item?.name&&tornGuideApi.inventoryTypes.includes(cat))setting(item.name,cat);
    }
    for(const cat of tornGuideApi.inventoryTypes){
      for(const item of ready(cat)?st.inventory[cat]:[]){
        const name=item.name??item.item?.name??itemsById.get(String(item.id??item.item_id??item.item?.id))?.name;
        if(name)setting(name,cat);
      }
    }
    function add(bucket,item,hint,target,reason,level,custom=false){
      const key=normalize(item),optional=bucket==="stock"||bucket==="crime"||bucket==="oc";
      const cat=category(itemsByName.get(key))||rowCategories.get(key)||hint;
      if(cat==="Book"||/^book\s*:/i.test(item))return;
      if(optional&&!custom){
        setting(item,hint,target);
        activeOptional.add(key);
        const rule=restockRules.get(key);
        if(rule?.monitored===false)return;
        target=rule?.minimum??settingsCategories.get(cat??"Other")?.get(key)?.target??target;
      }
      if(bucket==="stock"&&restockRules.get(key)?.monitored===false)return;
      if(bucket==="training"&&cat&&!trainingRecommendation.inputs.sources["inventory:"+cat]?.ready)return;
      const observed=count(item,hint);
      const n=bucket==="training"&&key==="xanax"&&observed!==null?Math.max(0,observed-trainingRecommendation.options.reserveXanax):observed;
      if(n===null||n>=target)return;
      const marketPrice=bucket==="training"&&!trainingRecommendation.inputs.sources.itemCatalog.ready?null:market(item);
      const purchase=bucket==="stock"?reservePurchase(itemsByName.get(key),marketPrice):null;
      if(bucket==="stock"&&!purchase)return;
      const map=buckets[bucket],old=map.get(key);
      if(old){old.target=Math.max(old.target,target);if(!old.reasons.includes(reason))old.reasons.push(reason);old.level=Math.min(old.level,level??99);return;}
      map.set(key,{item,owned:n,target,reasons:[reason],price:purchase?.price??marketPrice,priceSource:purchase?.source,level:level??99});
    }
    // Assigned OC items take precedence over elective stockpiling. API slot
    // formats vary; only recommend exact requirements explicitly attributed to us.
    const oc=payload("organizedcrime","organizedcrime");
    const slots=oc?.slots??oc?.crime?.slots??[];
    const self=String(st.identity?.id??"");
    for(const slot of Array.isArray(slots)?slots:Object.values(slots||{})){
      const member=slot.user??slot.member??slot.participant;
      if(!self||String(member?.id??member?.user_id??slot.user_id??slot.member_id??"")!==self)continue;
      const needs=slot.item_requirements??slot.required_items??slot.items??(slot.item_requirement?[slot.item_requirement]:[]);
      for(const req of Array.isArray(needs)?needs:Object.values(needs||{})){
        if(req?.is_available===true||req?.available===true||req?.fulfilled===true)continue;
        const item=itemsById.get(String(req?.id??req?.item_id??req?.item?.id));
        const name=req?.item?.name??req?.name??item?.name;
        if(name)add("current",name,category(item),Math.max(1,Number(req.quantity??req.amount??1)||1),oc?.name??oc?.crime?.name??"Assigned OC");
      }
    }
    for(const ref of reference){
      const cs=skill(ref[0]);
      if(cs===null||cs<=1)continue;
      for(const [item,cat,reason,min] of equipment(ref)){
        if(min&&cs<min)continue;
        if(cs>=100&&cat==="Enhancer")continue;
        add("crime",item,cat,1,ref[0]+" · "+reason);
      }
    }
    for(const [name,names,target,usage] of extraCrimeItems){
      const cs=skill(name);if(cs===null||cs<=1)continue;
      for(const item of names.split("|")){
        const cat=category(itemsByName.get(normalize(item)));
        const role=usage==="Equipment"&&["Tool","Enhancer"].includes(cat)?cat:usage;
        add("crime",item,cat,target,name+" "+role);
      }
    }
    for(const [level,name,tools,materials] of ocReference){
      if(!ocEnabled.has(level%2?level:level-1))continue;
      for(const item of tools.split("|").filter(Boolean))add("oc",item,null,1,"L"+level+" "+name+" · reusable",level);
      for(const item of materials.split("|").filter(Boolean))add("oc",item,null,1,"L"+level+" "+name+" · Consumable",level);
    }
    // The selected weekly program is the same object used by growth and consumable advice.
    const trainingItems=[["Xanax","Drug","xanax"],["Ecstasy","Drug","ecstasy"],["Erotic DVD","Booster","dvd"]];
    for(const [name,cat,key] of trainingItems){
      if(planCosts[key]>0&&!(cat==="Drug"&&trainingRecommendation.blockDrugs))add("training",name,cat,planCosts[key],trainingSource);
    }
    const categoryDefaults=[["Candy",50],["Alcohol",25],["Energy Drink",5]];
    const categoryReserve=(bucket,cat,target,reason,custom=false)=>{
      if(bucket==="stock"&&!custom){
        const key=setting(cat+" (any type)",cat,target,true),rule=restockRules.get(key);
        activeOptional.add(key);
        if(rule?.monitored===false)return;
        target=rule?.minimum??target;
      }
      if(!ready(cat)||!(target>0)||bucket==="training"&&cat==="Candy"&&!trainingRecommendation.inputs.sources["inventory:Candy"].ready)return;
      const owned=st.inventory[cat].reduce((n,x)=>n+qty(x),0);
      if(owned<target)buckets[bucket].set(cat,{item:cat+" (any type)",owned,target,reasons:[reason],price:null,level:99});
    };
    if(planCosts.candy>0)categoryReserve("training","Candy",planCosts.candy,trainingSource+" · Match planned happiness tier");
    if(planCosts.alcohol>0)categoryReserve("training","Alcohol",planCosts.alcohol,trainingSource);
    for(const [name,cat,target] of reserveDefaults){
      if(cat==="Drug"&&trainingRecommendation.blockDrugs)continue;
      add("stock",name,cat,target,"Optional reserve");
    }
    for(const [cat,target] of categoryDefaults){
      categoryReserve("stock",cat,target,"Optional category reserve");
    }
    for(const group of settingsCategories.values())for(const item of group.values()){
      const rule=restockRules.get(item.key);
      if(!(rule?.monitored??item.baseline>0)||activeOptional.has(item.key))continue;
      if(item.category==="Drug"&&trainingRecommendation.blockDrugs)continue;
      if(item.aggregate)categoryReserve("stock",item.category,rule.minimum??1,"Custom minimum",true);
      else add("stock",item.name,item.category,rule?.minimum??(item.target||1),rule?"Custom minimum":"Default reserve",undefined,true);
    }
    if(planCosts.refill>0){
      const owned=trainingRecommendation.inputs.points,target=planCosts.refill*30;
      if(Number.isFinite(owned)&&owned>=0&&owned<target){
        const raw=trainingRecommendation.inputs.sources.pointsCatalog.ready?payload("pointsCatalog","pointsmarket"):null;
        const prices=Object.values(raw||{}).map(x=>Number(x?.cost??x?.price??x?.cost_per_point)).filter(x=>Number.isFinite(x)&&x>0);
        buckets.training.set("points",{item:"Points",owned,target,price:prices.length?Math.min(...prices):null,reasons:[trainingSource],level:99});
      }
    }
    for(const [key,optional] of buckets.oc){
      const assigned=buckets.current.get(key);
      if(!assigned)continue;
      assigned.target=Math.max(assigned.target,optional.target);
      assigned.reasons.push(...optional.reasons.filter(reason=>!assigned.reasons.includes(reason)));
      buckets.oc.delete(key);
    }
    // Allocate only incremental purchases as targets rise across tabs.
    // Keep the training forecast separate from crime, OC and elective stock.
    const covered=new Map();
    for(const group of [buckets.training,buckets.current,buckets.crime,buckets.oc,buckets.stock]){
      for(const [key,item] of group){
        const previous=covered.get(key)??item.owned;
        if(previous>=item.target){group.delete(key);continue;}
        item.missing=item.target-previous;
        covered.set(key,item.target);
      }
    }
    const moneyValue=value=>value==null?"—":"$"+number(value);
    const rows=items=>items.map(x=>{
      const defaultReserve=x.reasons.length===1&&x.reasons[0]==="Default reserve";
      const stock='<span class="restock-stock" title="Current / needed">'+number(x.owned)+'/'+number(x.target)+'</span>';
      const priceSource=x.priceSource??"Market value",total=moneyValue(x.price===null?null:x.missing*x.price);
      return '<li class="restock-row"><div class="restock-line">'+
        '<div class="restock-item"><strong>'+esc(x.item)+'</strong>'+(defaultReserve?stock:"")+'</div><span title="Quantity to buy">× '+number(x.missing)+'</span>'+
        '<span title="'+priceSource+' per unit" aria-label="'+priceSource+' '+moneyValue(x.price)+'">'+moneyValue(x.price)+'</span>'+
        '<span title="Total purchase cost" aria-label="Total '+total+'">'+total+'</span></div>'+
        (defaultReserve?"":'<div class="restock-line restock-source"><small>'+esc(x.reasons.join(" · "))+'</small>'+stock+'</div>')+'</li>';
    }).join("");
    const sorted=group=>[...group.values()].sort((a,b)=>a.level-b.level||a.item.localeCompare(b.item));
    const tabs=[
      ["urgent","Urgent",sorted(buckets.training),trainingRecommendation.recoveryHeld?"Training recovery held; no purchase forecast.":!program&&!session?"No current training forecast.":(!trainingRecommendation.inputs.sources["inventory:Drug"].ready||!trainingRecommendation.inputs.sources["inventory:Booster"].ready||!trainingRecommendation.inputs.sources["inventory:Candy"].ready||trainingRecommendation.inputs.points===null)?"Training stock or points unverified; refresh before estimating shortages.":"No training shortages within "+restockForecastDays+" days."],
      ["crime","Crime",sorted(buckets.crime),"No crime shortages identified."],
      ["oc","OC",[...sorted(buckets.current),...sorted(buckets.oc)],"No OC shortages identified."],
      ["reserves","Reserves",sorted(buckets.stock),"No reserve shortages identified."]
    ];
    const tabbar='<div class="restock-tabs" role="group" aria-label="Restock categories">'+tabs.map(([key,label])=>
      '<button type="button" data-restock-tab="'+key+'" aria-controls="restock-panel-'+key+'" aria-pressed="'+(restockTab===key)+'">'+label+'</button>').join("")+'</div>';
    const panels=tabs.map(([key,,items,empty])=>'<div class="restock-tab-panel" id="restock-panel-'+key+'" data-restock-panel="'+key+'" '+(restockTab===key?"":"hidden")+'>'+
      (items.length?'<ul class="crime-recommendations">'+rows(items)+'</ul>':'<p class="fine-print">'+esc(empty)+'</p>')+'</div>').join("");
    const pending=tornGuideApi.inventoryTypes.filter(c=>!["Book","Collectible"].includes(c)&&!ready(c));
    const trainingUnverified=["Drug","Booster","Candy"].filter(c=>!trainingRecommendation.inputs.sources["inventory:"+c].ready);
    const controls='<div class="rec-type-toggles" role="group" aria-label="Recommendation types">'+recommendationTypes.map(([id,label])=>'<button type="button" class="rec-oc-toggle" data-rec-type="'+id+'" aria-pressed="'+recEnabled.has(id)+'">'+esc(label)+'</button>').join("")+'</div>';
    const restock=recEnabled.has("restock")?recTileStart("restock","Restock")+tabbar+panels+(pending.length?'<p class="fine-print restock-inventory-note">Inventory unavailable: '+esc(pending.join(", "))+'</p>':"")+(trainingUnverified.length?'<p class="fine-print restock-inventory-note">Training inventory unverified: '+esc(trainingUnverified.join(", "))+'</p>':"")+recTileEnd+restockSettings(settingsCategories):"";
    const priority=tornRoadmap.preferences().priority,first=["consume",...({growth:["growth"],completion:["crime"],crime:["crime"],networth:["money"],company:["money","education"],education:["education"]}[priority]??[])];
    trainingRecommendation.calendarRows=calendarEvents(trainingRecommendation,trainingRecommendation.now);
    if(typeof tornRightRail!=="undefined")tornRightRail.setSchedule(trainingRecommendation.calendarRows,trainingRecommendation.activity.war,"home");
    return '<section class="home-recommendations" data-home-recommendations><nav class="rec-titlebar" aria-label="Recommendation filters">'+controls+'</nav>'+'<div class="rec-tile-grid" data-rec-priority="'+esc(first.join(","))+'">'+restock+adviceSections(count,trainingRecommendation)+(!recEnabled.size?'<p class="fine-print">Select recommendation types above.</p>':"")+'</div></section>';
  }

  // Keep independent tile heights while retaining the existing priority order.
  let recMasonryObserver=null,recMasonryGrid=null,recMasonryFrame=0;
  function layoutRecommendations(view){
    const grid=view.querySelector(".rec-tile-grid");
    if(grid===recMasonryGrid&&grid?.isConnected)return;
    recMasonryObserver?.disconnect();
    if(recMasonryFrame)cancelAnimationFrame(recMasonryFrame);
    recMasonryFrame=0;recMasonryGrid=grid;
    if(!grid||typeof ResizeObserver==="undefined")return;
    const tiles=[...grid.querySelectorAll(":scope > .rec-tile")];
    if(!tiles.length)return;
    const pack=()=>{
      if(!grid.isConnected)return;
      const gap=parseFloat(getComputedStyle(grid).columnGap)||10;
      const heights=tiles.map(tile=>Math.ceil(tile.getBoundingClientRect().height+gap));
      if(heights.some(h=>h<=gap))return;
      for(let i=0;i<tiles.length;i++){
        const span="span "+heights[i];
        if(tiles[i].style.gridRowEnd!==span)tiles[i].style.gridRowEnd=span;
      }
      grid.classList.add("rec-masonry");
    };
    const schedule=()=>{if(!recMasonryFrame)recMasonryFrame=requestAnimationFrame(()=>{recMasonryFrame=0;pack();});};
    recMasonryObserver=new ResizeObserver(schedule);
    for(const tile of tiles)recMasonryObserver.observe(tile);
    pack();
  }
  function refreshRecommendations(view){
    const panel=view.querySelector("[data-home-recommendations]");if(!panel)return;
    const opened=[...panel.querySelectorAll(".rec-group")].map(el=>[el.querySelector("summary")?.textContent?.replace(/ \(\d+\)$/,""),el.open]);
    panel.outerHTML=recommendations();
    const fresh=view.querySelector("[data-home-recommendations]");
    for(const el of fresh?.querySelectorAll(".rec-group")||[]){
      const name=el.querySelector("summary")?.textContent?.replace(/ \(\d+\)$/,"");
      const prior=opened.find(([key])=>key===name);if(prior)el.open=prior[1];
    }
    layoutRecommendations(view);
  }
  function wireRecommendations(view){
    wireActivity(view);
    layoutRecommendations(view);
    if(view.dataset.ocRecommendationsBound==="1")return;
    view.dataset.ocRecommendationsBound="1";
    const checkAfterReturn=()=>{
      if(document.visibilityState==="visible")watchTraining(view,{resume:true});
    };
    document.addEventListener("visibilitychange",checkAfterReturn);
    window.addEventListener("focus",checkAfterReturn);
    view.addEventListener("toggle",e=>{
      if(!e.target.isConnected)return;
      if(e.target.matches?.("details.rec-tile[data-rec-group]")){
        loadRecFilters();
        const id=e.target.dataset.recGroup;
        if(!recommendationTypes.some(([key])=>key===id))return;
        if(e.target.open)recExpanded.add(id);else recExpanded.delete(id);
        try{writeAccountValue("torn-city-guide:rec-expanded:"+recOwner,JSON.stringify([...recExpanded]));}catch{}
      }
    },true);
    view.addEventListener("change",e=>{if(e.target.matches("[data-growth-exclude-owned]")){try{writeAccountValue("torn-city-guide:growth-exclude-owned:"+String(tornGuideApi.state.identity?.id??"guest"),String(e.target.checked));}catch{}refreshRecommendations(view);}});
    view.addEventListener("change",event=>{
      if(event.target.matches("[data-crime-observation]")){
        const el=event.target,{crimeName,crimeTarget,crimeField}=el.dataset;
        const owner=String(tornGuideApi.state.identity?.id??"guest");
        if(!tornCrimeStates.save(owner,localStorage,crimeName,crimeTarget,crimeField,el.value)){
          el.setCustomValidity("Enter a whole percentage from 0 to 100, or clear the reading.");el.reportValidity();return;
        }
        el.setCustomValidity("");
        const board=el.closest(".crime-state-board"),active=el===document.activeElement;
        const progress=crimeProgress(crimeName),cs=skill(crimeName)??(Number.isFinite(progress?.skill)?progress.skill:null),total=reference.find(x=>x[0]===crimeName)?.[2]??0;
        const count=Array.isArray(progress?.uniques)?new Set(progress.uniques.map(u=>u.id)).size:null;
        const next=tornCrimeStates.render(crimeName,{cs,only:incompleteUniquesOnly,allCollected:count!==null&&total>0&&count>=total,uniques:progress?.uniques,catalog:payload("itemCatalog","items"),itemStatus:crimeItemStatus,owner});
        if(board){board.outerHTML=next;if(active){const input=[...view.querySelectorAll("[data-crime-observation]")].find(x=>x.dataset.crimeName===crimeName&&x.dataset.crimeTarget===crimeTarget&&x.dataset.crimeField===crimeField);input?.focus({preventScroll:true});}}
        return;
      }
      if(event.target.matches("[data-growth-watch]")){
        try{writeAccountValue("torn-city-guide:growth-watch:"+String(tornGuideApi.state.identity?.id??"guest"),String(event.target.checked));}catch{}
        const session=loadTrainingSession();if(session){delete session.watch;saveTrainingSession();}
        if(!event.target.checked&&rollingCandidate&&!rollingCandidate.issue){
          if(rollingCandidate.pending){delete rollingCandidate.pending;rollingCandidate.issue="Automatic detection is disabled. Review the pending observation before recording an estimate.";}
          else rollingCandidate=null;
        }
        refreshRecommendations(view);return;
      }
      if(event.target.matches("[data-rec-crime-override]")){
        const value=event.target.value;
        if(value!=="auto"&&!crimes.some(([name])=>name===value))return;
        crimeOverride=value;
        recExpanded.add("crime");
        try{writeAccountValue("torn-city-guide:crime-override:"+recOwner,value);}catch{}
        refreshRecommendations(view);
        view.querySelector("[data-rec-crime-override]")?.focus();
        return;
      }
      const key=event.target.dataset.energyWar;
      if(!key)return;
      const settings=energyWarSettings();
      if(key==="mode")settings.mode=event.target.value;
      else if(event.target.value!==""&&event.target.validity.valid)settings[key]=Number(event.target.value);
      else {event.target.value=settings[key];return;}
      try{writeAccountValue("torn-city-guide:energy-war:"+recOwner,JSON.stringify({...settings,version:2}));}catch{}
      refreshRecommendations(view);
      view.querySelector('[data-energy-war="'+key+'"]')?.focus();
    });
    function selectGrowthTab(id,focus=false,toggle=false){
      if(!growthTabIds.includes(id)||!view.querySelector('[data-growth-tab="'+id+'"]'))return;
      growthTab=nextGrowthTab(growthTab,id,toggle);try{writeAccountValue("torn-city-guide:growth-tab:"+recOwner,growthTab);}catch{}
      for(const el of view.querySelectorAll("[data-growth-tab]")){
        const selected=el.dataset.growthTab===growthTab,focused=el.dataset.growthTab===id;
        el.setAttribute("aria-selected",String(selected));el.setAttribute("aria-expanded",String(selected));el.tabIndex=focused?0:-1;if(focused&&focus)el.focus({preventScroll:true});
      }
      for(const el of view.querySelectorAll(".growth-tab-panel"))el.hidden=el.id!=="growth-panel-"+growthTab;
    }
    view.addEventListener("keydown",e=>{const btn=e.target.closest("[data-growth-tab]");if(!btn)return;const ids=[...btn.closest(".growth-tabs").querySelectorAll("[data-growth-tab]")].map(el=>el.dataset.growthTab),i=ids.indexOf(btn.dataset.growthTab);let next;if(e.key==="ArrowRight")next=ids[(i+1)%ids.length];else if(e.key==="ArrowLeft")next=ids[(i+ids.length-1)%ids.length];else if(e.key==="Home")next=ids[0];else if(e.key==="End")next=ids.at(-1);else return;e.preventDefault();selectGrowthTab(next,true);});
    view.addEventListener("click",e=>{
      const eventLink=e.target.closest("[data-home-event]");if(eventLink){tornEventsGuide.openEvent(eventLink.dataset.homeEvent,eventLink.dataset.homeEventPage);return;}

      // Links navigate normally; non-interactive summary areas expand the tile.
      const headerAction=e.target.closest(".rec-header-actions");
      if(headerAction)e.preventDefault();
      const crimeGear=e.target.closest("[data-rec-crime-settings]");
      if(crimeGear){openCrimeSettings(view,crimeGear);return;}
      const restockChoice=e.target.closest("[data-restock-tab]");
      if(restockChoice){
        restockTab=restockChoice.dataset.restockTab;
        for(const button of view.querySelectorAll("[data-restock-tab]"))button.setAttribute("aria-pressed",String(button.dataset.restockTab===restockTab));
        for(const panel of view.querySelectorAll("[data-restock-panel]"))panel.hidden=panel.dataset.restockPanel!==restockTab;
        return;
      }
      const restockButton=e.target.closest("[data-restock-settings]");
      if(restockButton){e.preventDefault();openRestockSettings(view,restockButton);return;}
      const tab=e.target.closest("[data-growth-tab]");if(tab){selectGrowthTab(tab.dataset.growthTab,true,true);return;}
      const gear=e.target.closest("[data-growth-settings]");
      if(gear){e.preventDefault();e.stopPropagation();growthSettingsOpen=!growthSettingsOpen;recExpanded.add("growth");try{writeAccountValue("torn-city-guide:rec-expanded:"+recOwner,JSON.stringify([...recExpanded]));}catch{}refreshRecommendations(view);return;}
      if(e.target.closest("[data-growth-budget]")){if(!tornRoadmap.activitiesOpen())tornRoadmap.toggleActivities();document.querySelector('#home-activities [data-home-pref="weeklyBudget"]')?.focus();return;}
      const sessionButton=e.target.closest("[data-growth-session]");
      if(sessionButton&&!sessionButton.disabled){if(trainingRecoveryHeld()){refreshRecommendations(view);return;}const action=sessionButton.dataset.growthSession,session=loadTrainingSession();
       if(action==="replan"||action==="stop"&&session&&sessionSchedule(session).some(row=>row.energyReview)){
        if(!session||recoveryBusy||watchPending||!sessionSchedule(session).some(row=>row.energyReview))return;
        if(!window.confirm("Retire the remaining plan? Confirmed actions will be saved in local history. Existing spend and the cycle budget reservation will be retained. A fresh recommendation requires verified readiness."))return;
        try{
          retireReviewedTraining(session);
          recoveryMessage="Saved confirmed history. Review the updated recommendation.";
          refreshActivityView(view);
        }catch(error){window.alert("Could not retire plan. Reload and review saved progress. "+error.message);}
        return;
       }
       if(action==="war-refresh"&&!recoveryBusy){
        recoveryBusy=true;recoveryMessage="Refreshing war and Energy data…";
        refreshRecommendations(view);
        tornGuideApi.loadPage("energy",true).then(()=>{
          recoveryMessage="Readiness updated.";readinessExpires=Date.now()+3500;
        }).catch(error=>{recoveryMessage="Refresh failed: "+String(error.message??error);})
          .finally(()=>{recoveryBusy=false;if(view.isConnected)refreshRecommendations(view);});
        return;
      }
      if(!session&&action.startsWith("rolling-")){
        const candidate=rollingCandidate;
        if(!candidate||candidate.owner!==String(tornGuideApi.state.identity?.id??"")||activityLimits().blocked)return;
        if(action==="rolling-review"){candidate.issue="Verify whether the recommended action was performed. Refresh before confirming its estimated budget impact.";}
        else if(action==="rolling-dismiss"){rollingCandidate=null;recoveryMessage="Consumption not recorded.";}
        else if(action==="rolling-confirm"&&candidate.issue&&!recoveryBusy){
          const after=trainingWatchSnapshot(candidate);
          if(!after||after.at<=candidate.sample.at||after.barAt<=candidate.sample.barAt||after.cdAt<=candidate.sample.cdAt)
            candidate.issue="Fresh post-action account data required. Refresh, then confirm the estimate.";
          else settleRollingAction(candidate,after,true);
        }
        refreshRecommendations(view);return;
      }
      if((action==="review"||action==="refresh")&&session&&session.index>=session.actions.length){void reviewNextCycle(view,session);return;}
      if(action==="refresh"&&!recoveryBusy){recoveryBusy=true;recoveryMessage="Refreshing Energy, Happiness and cooldowns…";const owner=sessionOwner,started=session?.started,index=session?.index,requested=Date.now();refreshRecommendations(view);(async()=>{try{
        await tornGuideApi.loadPage("energy",true);
        const current=loadTrainingSession(),st=tornGuideApi.state;
        if(sessionOwner!==owner||current?.started!==started||current?.index!==index)return;
        const live=recoverySnapshot();
        if(!live||Number(st.fetchedAt?.cooldowns||0)<requested||Math.max(Number(st.fetchedAt?.bars||0),Number(st.bridge?.timestamp||0))<requested){recoveryMessage="Fresh account data unavailable. Try Refresh again.";return;}
        if(!current&&reconcileRollingAction(null,activityLimits()))return;
        if(observeTrainingStep(current)||reconcileTrainingProgress(current,live)){
          if(current.index>=current.actions.length){recoveryBusy=false;await reviewNextCycle(view,current);}
        }else {recoveryMessage="Readiness updated.";readinessExpires=Date.now()+3500;}
      }catch(error){recoveryMessage="Refresh failed: "+String(error.message??error);}finally{recoveryBusy=false;if(view.isConnected)refreshRecommendations(view);}})();return;}
      if(action==="start"&&!session&&trainingDraft?.owner===sessionOwner&&trainingExecutionMode(trainingDraft.plan?.program)!=="continuous"&&!(trainingExecutionMode(trainingDraft.plan?.program)==="batch"&&(trainingDraft.plan?.program?.cycleExecution??[]).find(actionable)?.type==="train")&&!rollingCandidate?.issue&&!rollingCandidate?.pending&&prepState(trainingDraft.plan,trainingDraft.training.blockDrugs).ready){const p=trainingDraft.plan,prog=p.program;recoveryMessage="";rollingCandidate=null;trainingSession={version:1,label:prog.label,source:prog.source,sequence:prog.sequence,deadline:prog.deadline,stat:p.stat,statKey:p.statKey,budget:tornRoadmap.preferences().weeklyBudget,excludeOwned:excludeOwned(),confirmedSpend:0,periods:prog.periods,drugRisk:prog.drugRisk,started:Date.now(),index:0,actions:sessionActions(prog.cycleExecution??prog.execution),cycleSpend:prog.cycleSpend,notBefore:0,completed:{},timing:prog.timing??{},gym:p.gym,maxEnergy:payload("bars","bars")?.energy?.maximum};trainingSession.watch={index:0,sample:trainingWatchSnapshot(trainingSession)};saveTrainingSession();}else if(action==="done"&&session&&session.actions[session.index]&&!sessionButton.disabled&&!sessionSchedule(session)[session.index]?.energyReview&&!sessionDeadlineConflict(session,activityLimits())){const old=session.actions[session.index],next=session.actions[session.index+1],now=Date.now(),timing=session.timing??{};session.completed??={};session.completed[session.index]=now;session.lastConfirmed=now;recoveryMessage="";if(old.type==="xanax"||old.type==="ecstasy")session.drugUntil=now+(old.type==="xanax"?timing.xanaxCD??25200:timing.ecstasyCD??12900)*1000;if(old.type==="candy")confirmMaxCandy(session,old,trainingWatchSnapshot(session,now),now);else if(old.type==="dvd")session.boosterUntil=Math.max(now,session.boosterUntil||0)+(old.quantity??1)*(timing.dvdCD??21600)*1000;if(old.type==="refill")session.refillDay=Math.floor(now/86400000);session.index++;session.notBefore=next&&!next.midnightRefill?now+Math.max(0,next.at-old.at)*1000:0;delete session.watch;if(saveTrainingSession()&&session.index>=session.actions.length){void reviewNextCycle(view,session);return;}}else if(action==="stop"){trainingSession=null;recoveryMessage="";saveTrainingSession();}refreshRecommendations(view);return;}
      const btn=e.target.closest("[data-rec-type],[data-rec-incomplete],[data-rec-uniques],[data-rec-history],[data-rec-crime-load]");
      if(!btn||!btn.closest("[data-home-recommendations]"))return;
      if(btn.hasAttribute("data-rec-crime-load")){
        e.preventDefault();
        btn.disabled=true;btn.setAttribute("aria-busy","true");
        void (async()=>{
          try{
            for(const id of btn.dataset.recCrimeLoad.split(","))await tornGuideApi.loadCrimeProgress(Number(id));
            refreshRecommendations(view);
            view.querySelector("[data-rec-crime-load]")?.focus();
          }catch(error){
            if(btn.isConnected){btn.disabled=false;btn.removeAttribute("aria-busy");btn.title=String(error.message??error);}
          }
        })();
        return;
      }
      if(btn.hasAttribute("data-rec-uniques")){recUniques=!recUniques;try{writeAccountValue("torn-city-guide:crime-uniques:"+recOwner,String(recUniques));}catch{}refreshRecommendations(view);view.querySelector("[data-rec-uniques]")?.focus();return;}
      if(btn.hasAttribute("data-rec-incomplete")){recIncomplete=!recIncomplete;try{writeAccountValue("torn-city-guide:crime-incomplete:"+recOwner,String(recIncomplete));}catch{}refreshRecommendations(view);view.querySelector("[data-rec-incomplete]")?.focus();return;}
      if(btn.hasAttribute("data-rec-history")){btn.disabled=true;tornInvestmentHistory.refresh().finally(()=>{if(location.hash==="#home")refreshRecommendations(view);});return;}
      if(btn.dataset.recType){
        const id=btn.dataset.recType;
        if(recEnabled.has(id))recEnabled.delete(id);else recEnabled.add(id);
        try{writeAccountValue("torn-city-guide:rec-types:"+recOwner,JSON.stringify([...recEnabled]));}catch{}
        refreshRecommendations(view);
        view.querySelector('[data-rec-type="'+id+'"]')?.focus();return;
      }
    });
  }

  const workspaceTabs=[["overview","Overview"],["progress","Progress"],["planning","Planning"],["reference","Reference"],["history","History"]];
  let workspacePrefs=null,historyPage=0,historyOwner=null,workspaceNotice="",workspaceBusy=false;
  function workspace(){return workspacePrefs??=tornWorkspace.preference("crime",workspaceTabs,{tab:"overview",historyQuery:"",historyDate:"",historyOutcome:"all",scenario:{attempts:"",nerve:"",cash:"",items:"",cost:""},scenarioMode:"cash",itemHaircut:"0",nerveMinutes:"120",nerveReserve:"0",progressFilter:"all",equipmentCrime:"all",equipmentScope:"all",resourceQuote:{purchase:"",gain:"",cost:"",nerve:"",cooldown:"",room:""}});}
  function currentTab(){return workspace().get().tab;}
  const show=v=>v===null||v===undefined?"—":number(v);
  const crimePanel=(title,body)=>tornWorkspace.panel(title,body);
  const timeLabel=at=>Number.isFinite(at)&&at>0?(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(at,false,true):"Not yet observed";
  function progressRows(){
    return crimes.map(([name,risk,tip])=>{
      const p=crimeProgress(name),cs=skill(name)??(Number.isFinite(p?.skill)?p.skill:null),ref=reference.find(x=>x[0]===name),total=ref?.[2]??null;
      return {name,risk,tip,cs,total,uniques:Array.isArray(p?.uniques)?new Set(p.uniques.map(u=>u.id).filter(id=>id!=null)).size:null,loaded:!!p,ref};
    });
  }
  function focusMarkup(rows){
    const prefs=typeof tornRoadmap!=="undefined"?tornRoadmap.preferences():{},interests=typeof tornRoadmap!=="undefined"?tornRoadmap.selectedStyles():[],c=crimeFocus(prefs,interests);
    const eligible=rows.filter(x=>crimeRiskRank[x.risk]<=c.maxRisk),known=eligible.filter(x=>x.cs!==null),unfinished=known.filter(x=>x.cs<100);
    const goals={completion:"Skill milestones and documented uniques",progression:"Reliable CE / CS progression",economics:"Compare cash and item value per Nerve",oc:"Support organized crime readiness and CE progression",secondary:"Use Nerve as a secondary activity"};
    const s=tornGuideApi.state,now=Date.now(),b=s.data.bars?.bars?.nerve,at=s.fetchedAt?.bars,barFresh=tornGuideApi.isConnected()&&Number.isFinite(at)&&at>0&&at<=now&&now-at<300000&&!s.errors?.bars&&!s.cachedSources?.bars;
    const limits=typeof tornActivityScheduler!=="undefined"&&typeof tornTrainSequence!=="undefined"?activityLimits(now):null;
    const war=limits?.war,protectedWar=war?.active||["active","stacking"].includes(war?.phase),blocked=limits?.statusBlocked||limits?.away;
    const timing=blocked?"Account status or location restricts action; review only.":protectedWar?"War commitment: protect availability and Energy; review jail risk.":!limits?"Commitment status unavailable; check Calendar.":limits.blocked?"Protected activity or uncertain timing; review Calendar before acting.":"Check next commitments and in-game availability before attempting a crime.";
    const stat=(l,v)=>'<div><small>'+esc(l)+'</small><strong>'+esc(v)+'</strong></div>';
    return '<div class="workspace-metrics">'+stat("Global priority",c.priority)+stat("Crime goal",goals[c.goal])+stat("Jail Risk",c.jail)+stat("Financial Risk / OD Risk",c.financialRisk+" / "+c.odRisk)+stat("Eligible reference categories",eligible.length+" / "+rows.length)+stat("Unfinished observed skills",unfinished.length)+stat("Nerve (recent observation)",barFresh&&Number.isSafeInteger(b?.current)&&Number.isSafeInteger(b?.maximum)?b.current+" / "+b.maximum:"—")+'</div><p class="fine-print">'+esc(c.interested?"Crime / OC interest or explicit focus is active.":"Crime remains optional; no dedicated focus or Crime/OC interest selected.")+' '+esc(timing)+'</p><p>Within the selected qualitative Jail Risk range: '+esc(eligible.map(x=>x.name).join(", ")||"None")+'.</p><p class="fine-print">Category risk is a reference filter, not a predicted success or jail chance. Financial Risk informs review of costs and item value, OD Risk is handled by existing consumable safeguards. Crime uses Nerve rather than reserved Energy; travel, war, training, rehab, racing and OC deadlines still affect availability. Check live requirements, skill and inventory.</p><p><a href="#home">Edit shared interests, priority and risk</a> · <a href="#calendar">Activity calendar</a> · <a href="#war">War</a> · <a href="#racing">Racing</a> · <a href="#money">Financial planning</a> · <a href="#education">Education</a> · <a href="#jobs">Jobs</a></p>';
  }
  const crimeOptionsMarkup=(values,selected)=>values.map(([k,l])=>'<option value="'+esc(k)+'" '+(k===selected?"selected":"")+'>'+esc(l)+'</option>').join("");
  const crimeMetric=(l,v)=>'<div><small>'+esc(l)+'</small><strong>'+esc(v??"—")+'</strong></div>';
  const crimeNum=n=>Number.isFinite(n)?n.toLocaleString("en-US",{maximumFractionDigits:2}):"—";
  const crimeCash=n=>n==null?"—":(n<0?"−$":"$")+crimeNum(Math.abs(n));
  function scenarioMarkup(){
    const p=workspace().get(),slots=scenarioSlots(p),mode=["cash","value","downside"].includes(p.scenarioMode)?p.scenarioMode:"cash",haircut=/^\d+$/.test(p.itemHaircut??"")&&Number(p.itemHaircut)<=100?Number(p.itemHaircut):0;
    const labels=[["attempts","All attempts (incl. failures)"],["nerve","Total Nerve spent"],["cash","Cash received ($)"],["items","Estimated item value ($)"],["cost","All known input costs ($)"]];
    const compared=compareCrimeScenarios(slots,haircut,mode);
    const forms=slots.map((v,i)=>{
      const r=crimeScenario(v);
      return '<details '+(i===0?'open':'')+' class="war-efficiency"><summary>'+esc("Slot "+(i+1)+(v.crime?" · "+v.crime:""))+'</summary><form data-crime-scenario="'+i+'" class="money-budget"><div class="money-budget-inputs"><label>Crime category<select name="crime">'+crimeOptionsMarkup([["","Unspecified"],...crimes.map(([n])=>[n,n])],v.crime)+'</select></label>'+labels.map(([k,l])=>'<label>'+esc(l)+'<input name="'+k+'" type="number" min="'+(["attempts","nerve"].includes(k)?1:0)+'" step="1" max="9007199254740991" required value="'+esc(typeof v[k]==="string"?v[k]:"")+'"></label>').join("")+'</div><button type="submit">Save scenario</button></form><div class="workspace-metrics">'+[["Net cash",crimeCash(r?.netCash)],["Net cash + item valuation",crimeCash(r?.valuedNet)],["Net cash / Nerve",crimeCash(r?.cashPerNerve)],["Net value / Nerve",crimeCash(r?.valuePerNerve)],["Nerve / attempt",crimeNum(r?.nervePerAttempt)]].map(([k,v])=>crimeMetric(k,v)).join("")+'</div></details>';
    }).join("");
    return '<p class="fine-print">Manual same-batch scenarios only. Include failures, all costs and explicit zeros. Three saved slots; prior single scenario retained in slot 1. Item values are not cash receipts.</p>'+forms+'<div class="attack-filters"><label>Rank by<select data-crime-review="scenarioMode">'+crimeOptionsMarkup([["cash","Net cash / Nerve"],["value","Net total value / Nerve"],["downside","Downside value / Nerve"]],mode)+'</select></label><label>Item value reduction (%)<input type="number" data-crime-review="itemHaircut" min="0" max="100" step="1" value="'+haircut+'"></label></div><p class="fine-print">Explicit item valuation stress only; no predicted odds. Ranking does not override Jail Risk or readiness.</p>'+(compared.length?'<div class="workspace-table-wrap"><table class="workspace-table crime-table"><thead><tr><th>Slot / crime</th><th>Attempts</th><th>Nerve</th><th>Cash / Nerve</th><th>Value / Nerve</th><th>Downside / Nerve</th></tr></thead><tbody>'+compared.map(x=>'<tr><td data-label="Slot / crime">'+esc((x.slot+1)+" · "+x.crime)+'</td><td data-label="Attempts">'+crimeNum(x.attempts)+'</td><td data-label="Nerve">'+crimeNum(x.nerve)+'</td><td data-label="Cash / Nerve">'+crimeCash(x.cashPerNerve)+'</td><td data-label="Value / Nerve">'+crimeCash(x.valuePerNerve)+'</td><td data-label="Downside / Nerve">'+crimeCash(x.downsidePerNerve)+'</td></tr>').join("")+'</tbody></table></div>':'<p>No complete saved batch comparisons.</p>')+'<p class="fine-print">Hidden CE, critical-failure losses and future availability are not monetized. Do not count unsold items as available cash.</p>';
  }
  function nerveMarkup(){
    const p=workspace().get(),s=tornGuideApi.state,b=s.data.bars?.bars?.nerve,now=Date.now(),at=s.fetchedAt?.bars,valid=tornGuideApi.isConnected()&&Number.isFinite(at)&&at>0&&at<=now&&now-at<300000&&!s.errors?.bars&&!s.cachedSources?.bars;
    const minutes=/^\d+$/.test(p.nerveMinutes??"")?Number(p.nerveMinutes):null,reserve=/^\d+$/.test(p.nerveReserve??"")?Number(p.nerveReserve):null;
    const v=valid?nerveHeadroom(b?.current,b?.maximum,minutes,reserve):null,span=(x,y)=>x===y?String(x):x+"–"+y;
    const limits=typeof tornActivityScheduler!=="undefined"&&typeof tornTrainSequence!=="undefined"?activityLimits(now):null,deadline=limits?.deadline;
    return tornWorkspace.apiSource("Nerve","bars",300000)+'<p class="fine-print">Plan a manual period away from crime activity (travel, racing, war or offline time), starting from the observed bar. Exact next tick unknown; regeneration is a range at 1 Nerve per 5 minutes. No refill or consumables assumed.</p><div class="attack-filters"><label>Period (minutes)<input type="number" data-crime-review="nerveMinutes" min="0" max="10080" step="1" value="'+esc(p.nerveMinutes)+'"></label><label>Keep at least Nerve<input type="number" data-crime-review="nerveReserve" min="0" step="1" value="'+esc(p.nerveReserve)+'"></label></div>'+(v?'<div class="workspace-metrics">'+[["Observed room",v.room],["Approx. minutes to cap",v.minutesToCap],["Possible regeneration ticks",span(v.low,v.high)],["Potential capped ticks without spending",span(v.without.low,v.without.high)],["Headroom to create (at most)",v.spend],["Potential capped ticks after",span(v.after.low,v.after.high)]].map(([k,v])=>crimeMetric(k,v)).join("")+'</div>':'<p>Recent valid Nerve observation and reserve no larger than current bar required.</p>')+'<p class="fine-print">'+esc(limits?.statusBlocked||limits?.away?"Account unavailable; no action recommended.":limits?.blocked?"Protected commitment is active; do not infer permission to spend.":Number.isFinite(deadline)?"Next protected commitment: "+timeLabel(deadline)+"; compare manually.":"No verified protected deadline in this review. Check the Calendar.")+' '+(v?.overCap?"Bar is over cap; no natural regeneration assumed until room is created. ":"")+'Headroom is arithmetic, not a recommended crime or guarantee of avoiding jail. Do not sacrifice a protected commitment to avoid capped ticks. <a href="#calendar">Open Calendar</a> · <a href="#home">Shared activity review</a>.</p>';
  }
  function progressMarkup(rows){
    const known=rows.filter(x=>x.cs!==null),done=known.filter(x=>x.cs>=100).length,mode=["all","risk","unfinished","uniques"].includes(workspace().get().progressFilter)?workspace().get().progressFilter:"all",scope=progressionReview(rows,crimeFocus(typeof tornRoadmap!=="undefined"?tornRoadmap.preferences():{},typeof tornRoadmap!=="undefined"?tornRoadmap.selectedStyles():[]),mode);
    const filters='<div class="attack-filters"><label>Progression scope<select data-crime-review="progressFilter">'+crimeOptionsMarkup([["all","All crimes"],["risk","Within Jail Risk"],["unfinished","Unfinished / unknown skill within risk"],["uniques","Remaining / unknown uniques within risk"]],mode)+'</select></label><small>Showing '+scope.length+' / '+rows.length+' categories</small></div>';
    return '<div class="workspace-metrics">'+[["Skills observed",known.length+" / "+rows.length],["CS 100",done+" / "+rows.length],["Unique details observed",rows.filter(x=>x.uniques!==null).length+" / "+rows.length]].map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div>'+tornWorkspace.apiSource("Crime skills","skills")+'<p class="fine-print">Unknown values are not zero. Unique totals use the existing documented reference, not a guarantee of all available rewards.</p>'+filters+'<div class="workspace-table-wrap"><table class="crime-table workspace-table"><thead><tr><th>Crime</th><th>Skill</th><th>Documented uniques</th><th>Remaining reference count</th><th>Detail status</th></tr></thead><tbody>'+scope.map(x=>'<tr><td data-label="Crime">'+esc(x.name)+'</td><td data-label="Skill">'+show(x.cs)+(x.cs===null?'':'<div class="workspace-progress"><span style="width:'+Math.max(0,Math.min(100,x.cs))+'%"></span></div>')+'</td><td data-label="Uniques">'+(x.total>0?show(x.uniques)+" / "+x.total:"No documented count")+'</td><td data-label="Remaining reference count">'+show(x.remaining)+'</td><td data-label="Detail status">'+(x.loaded?"Retained observation":"Not loaded")+' <button type="button" class="text-button" data-crime-load="'+crimeIds[x.name]+'" '+(!tornGuideApi.isConnected()||workspaceBusy?"disabled":"")+'>Refresh</button></td></tr>').join("")+'</tbody></table></div>';
  }
  function equipmentMarkup(rows){
    const p=workspace().get(),crime=crimes.some(x=>x[0]===p.equipmentCrime)?p.equipmentCrime:"all",scope=["all","risk","missing","unknown","skill"].includes(p.equipmentScope)?p.equipmentScope:"all";
    const prefs=typeof tornRoadmap!=="undefined"?tornRoadmap.preferences():{},focus=crimeFocus(prefs),riskByCrime=Object.fromEntries(crimes.map(([name,r])=>[name,crimeRiskRank[r]]));
    const items=rows.flatMap(x=>planningEquipment(x.ref).map(([name,cat,reason,min])=>({crime:x.name,name,cat,reason,min,cs:x.cs,owned:crimeInventoryEvidence(name),price:market(name)})));
    const visible=equipmentReview(items,{crime,scope,maxRisk:focus.maxRisk,riskByCrime});
    return tornWorkspace.apiSource("Item values","itemCatalog")+'<p class="fine-print">Documented tools, enhancers, materials and rig components. Alternatives and project supplies are not all required together. Installed or loaded equipment may be outside inventory; not owned requires a complete category observation. Prices are market values, not purchase quotes. No aggregate shopping total or guaranteed eligibility.</p><div class="attack-filters"><label>Crime<select data-crime-review="equipmentCrime">'+crimeOptionsMarkup([["all","All crimes"],...crimes.map(([n])=>[n,n])],crime)+'</select></label><label>Equipment scope<select data-crime-review="equipmentScope">'+crimeOptionsMarkup([["all","All reference items"],["risk","Within Jail Risk"],["missing","Confirmed not owned"],["unknown","Unknown / retained ownership"],["skill","Below listed skill threshold"]],scope)+'</select></label><small>Showing '+visible.length+' / '+items.length+' references</small></div><div class="workspace-table-wrap"><table class="crime-table workspace-table"><thead><tr><th>Crime</th><th>Item</th><th>Requirement / purpose</th><th>Inventory</th><th>Market value</th><th>Review</th></tr></thead><tbody>'+visible.map(x=>'<tr><td data-label="Crime">'+esc(x.crime)+'</td><td data-label="Item">'+esc(x.name)+'</td><td data-label="Purpose">'+esc(x.reason)+(x.min?' · CS '+x.min:'')+'</td><td data-label="Inventory">'+esc(inventoryOwnershipLabel(x.owned))+'</td><td data-label="Market value">'+crimeCash(x.price)+'</td><td data-label="Review">'+esc(x.min&&x.cs===null?"Skill unknown":x.min&&x.cs<x.min?"Below referenced skill":x.owned.status==="missing"?"Review acquisition only if needed":x.owned.status==="owned"&&!x.owned.retained?"Observed in inventory":"Verify ownership")+'</td></tr>').join("")+'</tbody></table></div><p><a href="#inventory">Inventory and restock planning</a> · <a href="#money">Funding and reserves</a></p>';
  }
  function resourceMarkup(){
    const v=workspace().get().resourceQuote??{},r=resourceEconomics(v),e=r.equipment,c=r.consumable;
    const fields=[["purchase","Equipment purchase price ($)"],["gain","Extra net cash per comparable batch ($)"],["cost","Consumable cost ($)"],["nerve","Nerve gained (entered)"],["cooldown","Cooldown added (minutes)"],["room","Usable Nerve headroom (entered)"]];
    return '<p class="fine-print">Manual independent scenarios; leave unknown fields blank. Extra net cash must be measured or explicitly assumed relative to a comparable batch after ongoing costs. No CE or CS benefit is converted into money. Enter actual in-game consumable effect including relevant perks or event effects; no automatic multiplier.</p><form data-crime-resource class="money-budget"><div class="money-budget-inputs">'+fields.map(([k,l])=>'<label>'+esc(l)+'<input name="'+k+'" type="number" min="0" max="9007199254740991" step="1" value="'+esc(typeof v[k]==="string"?v[k]:"")+'"></label>').join("")+'</div><button type="submit">Save resource scenarios</button></form><div class="workspace-metrics">'+[["Equipment break-even batches",e?.payback==null?(e?"No positive extra cash":"—"):crimeNum(e.payback)],["Extra net cash / batch",crimeCash(e?.gain)],["Cost / nominal Nerve",crimeCash(c?.perNerve)],["Cost / usable Nerve",crimeCash(c?.perUsable)],["Potential unusable Nerve",c?.wasted],["Cooldown added (minutes)",c?.cooldown]].map(([k,v])=>crimeMetric(k,v)).join("")+'</div><p class="fine-print">A positive scenario is not evidence of an actual return. The cooldown is an entered cost, not permission to use a consumable. Existing Home action review owns drug/booster availability and safeguards, including training, war, education and OD Risk. Verify current bar, cost and cooldown before use. <a href="#home">Review shared actions</a> · <a href="#calendar">Activity calendar</a>.</p>';
  }
  function benefitMarkup(){
    const m=typeof educationModel==="function"&&tornGuideApi.isConnected()?educationModel():null,course=m?.courses?.find(x=>String(x.code??x.course_code??"").toUpperCase()==="PSY3690"),courseStatus=m?.known&&course?(m.ids.has(String(course.id))?"Reported completed":String(m.id)===String(course.id)?"Reported in progress":"Not confirmed completed"):"Completion unavailable";
    const merit=typeof meritLevel==="function"&&tornGuideApi.isConnected()?meritLevel("Crime Progression"):null;
    const events=typeof tornEventCatalog!=="undefined"?["patrick","420","beer"].map(id=>tornEventCatalog.find(id)).filter(Boolean):[];
    const row=(title,detail,route)=>'<tr><th scope="row">'+esc(title)+'</th><td>'+esc(detail)+'</td><td><a href="'+route+'">Review</a></td></tr>';
    return '<div class="workspace-table-wrap"><table class="workspace-table"><thead><tr><th>Benefit or commitment</th><th>Evidence / planning relevance</th><th>Workspace</th></tr></thead><tbody>'+row("Psychology: PSY3690","Reference: +10% crime experience and skill progression. "+courseStatus+".","#education")+row("Law career: Federal Judge","Reference: permanent +5% CE / CS growth. Verify career completion in Jobs; no inferred unlock.","#jobs")+row("Crime Progression merits",Number.isSafeInteger(merit)&&merit>=0&&merit<=10?"Reported level "+merit+" / 10; verify current upgrade cost.":"Level unavailable; review merit allocation.","#merits")+row("Faction Criminality / organized crime","Review faction perks, scheduled role, required items and timing. No hidden CE or role-success estimate.","#faction-management")+row("Completion and unique rewards","Review remaining reference counts and specific in-game requirements.","#crime")+events.map(e=>row(e.name,e.benefit+" · recurring reference; check current event dates.","#events")).join("")+'</tbody></table></div>'+tornWorkspace.apiSource("Education","education")+tornWorkspace.apiSource("Merits","merits")+'<p class="fine-print">Reference benefits are not assumed active. No stacked bonus calculation, event eligibility, job unlock, or current OC readiness inferred. Use current event and progression workspaces; keep OD and financial risk settings authoritative.</p>';
  }
  function historyMarkup(){
    const p=workspace().get(),all=typeof tornLogGuide!=="undefined"?tornLogGuide.crimeEvents():[],q=String(p.historyQuery??"").toLowerCase(),day=String(p.historyDate??""),outcome=String(p.historyOutcome??"all");
    const rows=all.filter(x=>(!q||x.text.toLowerCase().includes(q))&&(!day||new Date(x.at).toISOString().slice(0,10)===day)&&(outcome==="all"||x.kind.endsWith(":"+outcome)));
    const stats=crimeOutcomeSummary(rows),{success,fail}=stats;
    const pages=Math.max(1,Math.ceil(rows.length/50));historyPage=Math.min(Math.max(0,historyPage),pages-1);
    return '<div class="workspace-metrics">'+[["Recognized records",number(rows.length)],["Confirmed successes",number(success)],["Confirmed failures",number(fail)],["Known Nerve spent",stats.known?number(stats.nerve)+(stats.known<stats.clean?" + unknown":""):"—"],["Observed success share",outcome==="all"&&stats.rate!==null?stats.rate.toFixed(1)+"%":"—"],["Nerve coverage",stats.known+" / "+stats.clean]].map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+esc(v)+'</strong></div>').join("")+'</div><p class="fine-print">Recognized subset of the shared Log archive, not lifetime totals. '+stats.overlap+' possibly overlapping records excluded from summary. Observed success share is among recognized outcomes only; hidden or unrecognized attempts can bias it. Outcome-filtered rates are suppressed. Cash, item costs and all critical failures are not consistently available; no net profit per Nerve is calculated.</p>'+(rows.length?'<div class="workspace-table-wrap"><table class="crime-table workspace-table"><thead><tr><th>TCT</th><th>Activity</th><th>Outcome</th><th>Nerve</th><th>Source</th></tr></thead><tbody>'+rows.slice(historyPage*50,(historyPage+1)*50).map(x=>'<tr><td data-label="TCT">'+esc(timeLabel(x.at))+'</td><td data-label="Activity">'+esc(x.text)+'</td><td data-label="Outcome">'+(x.kind.endsWith(":success")?"Success":"Failure")+'</td><td data-label="Nerve">'+show(x.nerve)+'</td><td data-label="Source">'+esc(x.source)+(x.possibleOverlap?" · Possible overlap":"")+'</td></tr>').join("")+'</tbody></table></div>':'<p>No recognized crime events in the currently available archive. <a href="#log">Open Log</a> to inspect and collect sources.</p>')+'<div class="attack-actions"><button type="button" data-crime-history-page="-1" '+(historyPage===0?"disabled":"")+'>Previous</button><span>Page '+(historyPage+1)+' / '+pages+'</span><button type="button" data-crime-history-page="1" '+(historyPage>=pages-1?"disabled":"")+'>Next</button></div>';
  }
  function historyPanel(){
    const p=workspace().get();
    return crimePanel("Observed crime history",'<p class="fine-print">Uses the existing Log collector without additional API requests. The current shared archive has a bounded session view; reload persistence is a separate outstanding improvement.</p><div class="attack-filters"><label>Search<input type="search" data-crime-history="historyQuery" value="'+esc(p.historyQuery??"")+'"></label><label>UTC date<input type="date" data-crime-history="historyDate" value="'+esc(p.historyDate??"")+'"></label><label>Outcome<select data-crime-history="historyOutcome">'+[["all","All"],["success","Success"],["fail","Failure"]].map(([v,k])=>'<option value="'+v+'" '+(v===p.historyOutcome?"selected":"")+'>'+k+'</option>').join("")+'</select></label></div><div data-crime-history-results>'+historyMarkup()+'</div>');
  }
  function paintHistory(){if(typeof document==="undefined"||location.hash!=="#crime"||currentTab()!=="history")return;const el=document.querySelector("[data-crime-history-results]");if(el)el.innerHTML=historyMarkup();}
  function wireWorkspace(view){
    if(view.dataset.crimeWorkspaceBound)return;view.dataset.crimeWorkspaceBound="1";
    const draw=()=>{if(location.hash==="#crime")view.innerHTML=render()+tornToolsGuide.contextLinks("crime");};
    view.addEventListener("click",async e=>{
      if(location.hash!=="#crime")return;
      const b=e.target.closest('[data-workspace-route="crime"],[data-workspace-refresh="crime"],[data-crime-load],[data-crime-history-page]');if(!b||b.disabled)return;
      if(b.dataset.workspaceTab&&workspaceTabs.some(x=>x[0]===b.dataset.workspaceTab)){workspace().patch({tab:b.dataset.workspaceTab});historyPage=0;draw();view.querySelector('[data-workspace-route="crime"][data-workspace-tab="'+currentTab()+'"]')?.focus({preventScroll:true});if(tornGuideApi.isConnected()&&["overview","progress","planning"].includes(currentTab()))void tornGuideApi.loadPage("crime").catch(()=>{});return;}
      if(b.dataset.crimeHistoryPage){historyPage+=Number(b.dataset.crimeHistoryPage);paintHistory();return;}
      if(!tornGuideApi.isConnected()||workspaceBusy)return;
      const owner=tornGuideApi.state.identity?.id;workspaceBusy=true;workspaceNotice="";tornWorkspace.beginRefresh(b);const refreshControl=view.querySelector("[data-workspace-refresh=\"crime\"]");if(refreshControl){refreshControl.dataset.guideRefreshLocal="true";tornWorkspace.syncRefreshButtons(view,tornGuideApi.isConnected(),tornGuideApi.state.loading);}
      try{if(b.dataset.crimeLoad)await tornGuideApi.loadCrimeProgress(Number(b.dataset.crimeLoad));else await tornGuideApi.loadPage("crime",true);if(owner===tornGuideApi.state.identity?.id)workspaceNotice="Refresh completed; existing observations retained where a read was unavailable.";}
      catch(err){if(owner===tornGuideApi.state.identity?.id)workspaceNotice=String(err.message??err);}
      finally{workspaceBusy=false;draw();}
    });
    const change=e=>{if(location.hash!=="#crime")return;const k=e.target.dataset.crimeHistory;if(!["historyQuery","historyDate","historyOutcome"].includes(k))return;workspace().patch({[k]:String(e.target.value).slice(0,120)});historyPage=0;paintHistory();};
    view.addEventListener("input",change);view.addEventListener("change",change);
    view.addEventListener("change",e=>{if(location.hash!=="#crime")return;const k=e.target.dataset.crimeReview,raw=String(e.target.value);if(k==="scenarioMode"){if(!["cash","value","downside"].includes(raw))return;}else if(k==="progressFilter"){if(!["all","risk","unfinished","uniques"].includes(raw))return;}else if(k==="equipmentCrime"){if(raw!=="all"&&!crimes.some(([n])=>n===raw))return;}else if(k==="equipmentScope"){if(!["all","risk","missing","unknown","skill"].includes(raw))return;}else if(["itemHaircut","nerveMinutes","nerveReserve"].includes(k)){if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw))||Number(raw)>({itemHaircut:100,nerveMinutes:10080,nerveReserve:Number.MAX_SAFE_INTEGER}[k]))return;}else return;workspace().patch({[k]:raw});draw();view.querySelector("[data-crime-review="+k+"]")?.focus({preventScroll:true});});
    view.addEventListener("submit",e=>{if(location.hash!=="#crime"||!e.target.matches("[data-crime-resource]"))return;e.preventDefault();const d=new FormData(e.target),v=Object.fromEntries(["purchase","gain","cost","nerve","cooldown","room"].map(k=>[k,String(d.get(k)??"")]));if(Object.values(v).some(x=>x!==""&&(!/^\d+$/.test(x)||!Number.isSafeInteger(Number(x))))){workspaceNotice="Enter valid whole-number scenario values.";draw();return;}workspaceNotice=workspace().patch({resourceQuote:v})?"Manual resource scenarios saved.":"Browser storage unavailable.";draw();});
    view.addEventListener("submit",e=>{if(location.hash!=="#crime"||!e.target.matches("[data-crime-scenario]"))return;e.preventDefault();const slot=Number(e.target.dataset.crimeScenario);if(![0,1,2].includes(slot))return;const d=new FormData(e.target),v=Object.fromEntries(["crime","attempts","nerve","cash","items","cost"].map(k=>[k,String(d.get(k)??"")]));if(!crimes.some(([n])=>n===v.crime))v.crime="";if(!crimeScenario(v)){workspaceNotice="Enter complete valid scenario totals.";draw();return;}workspaceNotice=workspace().update(p=>{const scenarios=scenarioSlots(p);scenarios[slot]=v;return {scenarios};})?"Manual scenario saved.":"Browser storage unavailable.";draw();});
  }

  function render(){
    if(tornGuideApi.crimeVersion?.()===1)return '<header class="panel topic-header"><h1 id="topic-title" tabindex="-1">Crimes 1.0</h1><p>Legacy crime system detected. Crimes 2.0 guidance and unique tracking are not applicable.</p></header><section class="panel"><div class="panel-content"><a href="https://torn.report/crimes" target="_blank" rel="noopener noreferrer">Old Crimes report</a> · <a href="https://wiki.torn.com/wiki/Crimes_1.0" target="_blank" rel="noopener noreferrer">Legacy crime reference</a></div></section>';
    const bars=tornGuideApi.state.data.bars;
    const nerve=bars && bars.bars && bars.bars.nerve;
    const tab=currentTab(),owner=tornGuideApi.state.identity?.id??"guest";if(historyOwner!==owner){historyOwner=owner;historyPage=0;workspaceNotice="";}
    const rows=progressRows(),head='<div class="activity-workspace">'+tornWorkspace.navigation("crime","Crime",workspaceTabs,tab,{connected:tornGuideApi.isConnected(),busy:tornGuideApi.state.loading,localBusy:workspaceBusy,allowed:["overview","progress","planning"].includes(tab)})+'<div class="activity-workspace-content">';
    let out=workspaceNotice?'<p class="fine-print" role="status">'+esc(workspaceNotice)+'</p>':"";
    if(tab==="progress")out+=crimePanel("Crime skill and unique progression",progressMarkup(rows));
    if(tab==="history")out+=historyPanel();
    if(tab==="overview"){
    out+=crimePanel("Crime focus and commitments",focusMarkup(rows));
    out+='<section class="panel"><div class="panel-heading"><h2>How crimes and nerve work</h2></div><div class="panel-content">';
    if(nerve)out+='<p class="crime-nerve">Your nerve right now: <strong>'+esc(number(nerve.current))+' / '+esc(number(nerve.maximum))+'</strong> <small>(total bar, including bonuses, not necessarily your NNB)</small></p>';
    out+='<p><strong>Crimes 2.0 is the current system.</strong> It launched in June 2023 and became the default for new players in January 2024. Many older Crimes 1.0 guides are obsolete for Crimes 2.0; existing legacy accounts may be an exception.</p>'+
      '<div class="crime-definitions"><p><strong>CE = Crime Experience:</strong> hidden, account-wide experience gained through successful crimes. Higher CE helps your natural nerve bar grow and affects organized-crime success. <strong>NNB = Natural Nerve Bar:</strong> the base nerve capacity earned through CE; it grows in 5-nerve increments. Merits, factions and jobs can add nerve above NNB.</p>'+
      '<p><strong>CS = Crime Skill:</strong> your visible level <em>within each crime</em>, typically up to level 100. Skill makes that crime more effective and unlocks activities; increasing Search for Cash skill does not directly increase Burglary skill. The <em>CE you earned</em> doing safe early crimes is what prepares you for tougher crimes later.</p></div>'+
      '<p><strong>Why difficulty matters:</strong> success adds CE and CS. An ordinary (orange) fail gives no progress; a critical (red) fail can remove CE, CS and your crime-chain bonus. Safer crimes build a chain that increases later CE/CS rewards. Individual subcrimes also depend on opportunity, security, timing, equipment and your skill.</p>'+
      '<p class="fine-print">Nerve regenerates at 1 every 5 minutes below its cap. A larger displayed maximum is not itself proof that your hidden CE increased.</p></div></section>';
    out+=crimePanel("Current progression",'<p>Skills observed: '+rows.filter(x=>x.cs!==null).length+' / '+rows.length+' · CS 100: '+rows.filter(x=>x.cs!==null&&x.cs>=100).length+'</p><p><button type="button" data-workspace-route="crime" data-workspace-tab="progress">Open progress</button> <a href="#home">Home recommendations</a> · <a href="#calendar">Activity calendar</a></p><p class="fine-print">Skill and unique observations are read-only; hidden crime experience is not estimated.</p>');
    }
    if(tab==="planning"){
    out+=crimePanel("Crime focus and commitments",focusMarkup(rows))+crimePanel("Manual profitability scenario",scenarioMarkup())+crimePanel("Nerve headroom and commitments",nerveMarkup());
    out+='<section class="panel"><div class="panel-heading"><h2>Recommended completion order</h2></div><div class="panel-content">'+
      '<p><strong>Safe completionist route:</strong> Search for Cash → Bootlegging → Graffiti → Shoplifting / Card Skimming → Pickpocketing / Hustling → Disposal / Burglary → Cracking → Forgery / Scamming / Arson.</p>'+
      '<p>Aim to approach <strong>CS 100</strong> in early crimes before taking on difficult targets; you can work on skimmers and time-gated Disposal jobs in parallel once safe. This is a <em>suggested</em> path, not a hard unlock order. If your goal is CE/NNB rather than every honor, a faster alternative is <strong>Graffiti → Hustling → Disposal → Cracking</strong>, once you have enough CE to avoid critical failures.</p>'+
      '<p class="fine-print">Crimes are not uniformly harder just because they appear later: the subcrime, target and current opportunity can matter more than the category. If a harder option is failing repeatedly, return to a safer option to rebuild CE and your crime chain.</p></div></section>';
    out+=crimePanel("Equipment & supplies checklist",equipmentMarkup(rows))+crimePanel("Equipment payback and consumable economics",resourceMarkup())+crimePanel("Crime progression benefits and events",benefitMarkup());
    }
    if(tab==="reference"){
    out+='<section class="panel"><div class="panel-heading"><h2>Each crime at a glance</h2></div><div class="panel-content"><p class="fine-print">Difficulty labels are qualitative, not official success percentages; they assume a relatively new player and vary by subcrime.</p>'+
      '<div class="crime-table-scroll"><table class="crime-table"><thead><tr><th>Crime</th><th>Relative difficulty</th><th>When and how to approach it</th></tr></thead><tbody>'+
      crimes.map(([name,difficulty,tip])=>'<tr><th>'+esc(name)+'</th><td>'+esc(difficulty)+'</td><td>'+esc(tip)+'</td></tr>').join("")+
      '</tbody></table></div></div></section>';
    out+=detailSections();
    }
    if(tab==="planning"){
    out+='<section class="panel"><div class="panel-heading"><h2>Progress efficiently</h2></div><div class="panel-content"><ul class="crime-tips">'+
      '<li>Favor consistent success over expensive, high-risk attempts. Build CE and your crime chain before chasing difficult subcrimes.</li>'+
      '<li>Consider Crime Progression merits, your faction Criminality perks, relevant education, the Law starter career benefit and matching enhancers. They can increase CE and CS gains.</li>'+
      '<li>Use appropriate equipment and crime-specific conditions; hitting CS 100 is a milestone, not a guarantee that every target will succeed.</li></ul>'+
      '<p class="fine-print">References: <a href="https://wiki.torn.com/wiki/Crimes_2.0" target="_blank" rel="noopener noreferrer">Official Crimes 2.0 wiki</a> · <a href="https://wiki.torn.com/wiki/Nerve" target="_blank" rel="noopener noreferrer">Nerve and NNB</a> · <a href="https://www.torn.com/forums.php?p=threads&t=16385729" target="_blank" rel="noopener noreferrer">Community progression guide</a>.</p></div></section>';
    }
    return head+out+'</div></div>';
  }
  function syncNerve(){
    const bars=tornGuideApi.state.data.bars;
    const nerve=bars&&bars.bars&&bars.bars.nerve;
    const value=document.querySelector(".crime-nerve strong");
    if(nerve&&value)value.textContent=number(nerve.current)+" / "+number(nerve.maximum);
  }
  return {render,wireWorkspace,currentTab,crimeFocus,crimeScenario,scenarioSlots,compareCrimeScenarios,nerveHeadroom,progressionReview,resourceEconomics,equipmentReview,crimeOutcomeSummary,planningInventoryCategories,paintHistory,renderCalendar,wireCalendar:wireActivity,liveOptimizationContext,trainingRecommendationContext,railForecastKey,railSchedule,recoveryPreview,crimes,syncNerve,recommendations,wireRecommendations,refreshRecommendations,tickGrowth};
})();
