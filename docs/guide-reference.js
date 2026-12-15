"use strict";
// Static reference content; independent of account data, grants and API refresh.
const tornGuideReference=(()=>{
  const key="torn-city-guide:reference-tile:v1";
  const groups=Object.freeze([
    ["Dashboard",["calendar","log"]],
    ["Character",["stats","inventory","merits","education","jobs"]],
    ["Activities",["crime","attacking","racing","events"]],
    ["Finances",["money","stocks"]],
    ["Faction",["faction","faction-management","war"]],
    ["Resources",["checklist","tools"]]
  ]);
  const extras={
    home:["Use Actions for your next recommended activity, and Training Program for the current training cycle.","Check Timeline for cooldowns, training and faction commitments."],
    events:["Check the personal event slot in Torn before beginning.","Record actual rewards and permanent upgrades; manual entries are not live game data."],
    calendar:["Review upcoming commitments in TCT and allow enough time for drug cooldown clearance before war.","Treat tentative projections as plans, not confirmed actions."],
    log:["Capture loaded personal log entries through the optional Companion.","Personal log history stays local; missing entries are not proof that an activity did not occur."],
    checklist:["Use the checklist to track progression and daily routines. Adapt milestones to your actual character."],
    inventory:["Load only the categories you need. Check the snapshot time before planning purchases or consumption."],
    merits:["Review attainable honors and medals before committing resources to a merit goal."],
    education:["Review current course progress and the requirements of the next course before enrolling."],
    stocks:["Compare benefits, holding requirements and market value; estimates are not guaranteed returns."],
    jobs:["Compare career benefits and job perks against your training or income goals."],
    racing:["Review the track, suitable car and available racing points before upgrading."],
    "faction-management":["Review activity flags with context. Last action alone does not establish long-term activity or growth.","Verify evidence before changing membership or financial records."],
    profile:["Use the minimum access needed for your tools. Keep keys private and only remember them on a trusted device."]
  };
  const esc=x=>String(x??"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[s]));
  function normalize(value){return {open:value?.open===true,placement:value?.placement==="right"?"right":"center"};}
  let prefs=normalize(null),route="home",chosen=null,media=null,initialized=false;
  try{prefs=normalize(JSON.parse(localStorage.getItem(key)||"null"));}catch{}
  function layout(state,wide){const p=normalize(state);return {open:p.open,placement:p.placement,effective:p.open&&p.placement==="right"&&wide?"right":"center"};}
  function inRail(){return layout(prefs,media?.matches===true).effective==="right";}
  function content(id,catalog){
    if(id==="home"||id==="profile")return {title:id==="home"?"Using the Guide":"Account & API",points:extras[id]};
    const topic=Object.hasOwn(catalog,id)?catalog[id]:null;
    if(!topic)return {title:"Using the Guide",points:extras.home};
    return {title:topic.title,points:topic.prompts??extras[id]??[topic.intro]};
  }
  function available(catalog){return ["home",...groups.flatMap(x=>x[1]).filter(id=>id!=="faction-management"&&Object.hasOwn(catalog,id)),"profile"];}
  function buttonMarkup(){
    return '<button type="button" class="rail-visibility-toggle guide-reference-toggle" data-guide-reference-toggle aria-controls="guide-reference-tile" aria-pressed="'+prefs.open+'" aria-expanded="'+prefs.open+'" aria-label="Toggle Guide materials" title="Guide materials"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v15M12 5C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 1z"/></svg></button>';
  }
  function syncButton(){const b=document.querySelector("[data-guide-reference-toggle]");if(b){b.setAttribute("aria-pressed",String(prefs.open));b.setAttribute("aria-expanded",String(prefs.open));}}
  function render(){
    const tile=document.getElementById("guide-reference-tile"),center=document.getElementById("guide-reference-center"),rail=document.getElementById("guide-right-rail");
    if(!tile||!center||!rail)return;
    const target=inRail()?rail:center;if(tile.parentElement!==target){if(target===rail)rail.prepend(tile);else center.append(tile);}
    tile.hidden=!prefs.open;syncButton();
    if(!prefs.open)return;
    const catalog=topics,id=chosen??route,guide=content(id,catalog),ids=available(catalog);
    const options=ids.map(k=>'<option value="'+esc(k)+'" '+(k===chosen?'selected':'')+'>'+esc(content(k,catalog).title)+'</option>').join("");
    // A manually browsed guide does not navigate away or load any API data.
    tile.innerHTML='<div class="panel-heading"><h2 id="guide-reference-title">Guide · '+esc(guide.title)+'</h2><button class="text-button" type="button" data-guide-reference-close aria-label="Close Guide materials">×</button></div><div class="panel-content"><label class="guide-reference-picker">Topic<select data-guide-reference-topic><option value="" '+(chosen===null?'selected':'')+'>Current page</option>'+options+'</select></label><ul>'+guide.points.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul><div class="guide-reference-actions"><button class="button secondary" type="button" data-guide-reference-place>'+(prefs.placement==="right"?"Move to center":"Move to right pane")+'</button><small>'+(prefs.placement==="right"&&!media?.matches?"Center on narrow screens.":"Reference only · no API requests.")+'</small></div></div>';
  }
  function apply(next,focusSelector=null){
    const was=inRail();prefs=normalize(next);try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}
    render();if(was!==inRail())tornRightRail.render();
    if(focusSelector)document.querySelector(focusSelector)?.focus({preventScroll:true});
  }
  function setRoute(next){if(next!==route){route=next;chosen=null;}render();}
  function init(){
    if(initialized)return;initialized=true;
    media=typeof window.matchMedia==="function"?window.matchMedia("(min-width: 901px)"):null;
    media?.addEventListener?.("change",()=>{render();tornRightRail.render();});
    document.addEventListener("click",event=>{
      if(event.target.closest("[data-guide-reference-toggle]")){apply({...prefs,open:!prefs.open});return;}
      if(event.target.closest("[data-guide-reference-close]")){apply({...prefs,open:false},"[data-guide-reference-toggle]");return;}
      if(event.target.closest("[data-guide-reference-place]"))apply({...prefs,placement:prefs.placement==="right"?"center":"right"},"[data-guide-reference-place]");
    });
    document.addEventListener("change",event=>{
      if(!event.target.matches("[data-guide-reference-topic]"))return;
      const value=event.target.value;if(value&&!available(topics).includes(value))return;
      chosen=value||null;render();document.querySelector("[data-guide-reference-topic]")?.focus({preventScroll:true});
    });
  }
  return {groups,normalize,layout,content,available,buttonMarkup,inRail,setRoute,init};
})();
if(typeof module!=="undefined")module.exports=tornGuideReference;
