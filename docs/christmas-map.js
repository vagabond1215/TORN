"use strict";
// Guide-specific schematic. No Torn artwork, external requests, game actions or durable storage.
const tornChristmasMap=(()=>{
 const mapId="5be8379b241ebe455993a48e";
 const locations=[
  ["present","Present Pick",60,24,"tasks"],["wheel","Spin the Wheel",83,21,"tasks"],
  ["wreath","Christmas Wreath",97,6,"games"],["ginger","Gingerbread Men",68,28,"games"],
  ["hangman","Hangman",82,25,"games"],["claws","Santa Claws",82,5,"games"],
  ["snowball","Snowball Shooter",75,27,"games"],["word","Word Fixer",73,11,"games"],
  ["garland","Garland Assemble",76,6,"games"],["typing","Typocalypse",70,4,"games"],
  ["exchange","Coupon Exchange",77,48,null],["pot","Pot",79,23,null]
 ];
 // Reuse existing legacy map links as ID evidence. The screenshot supplies names,
 // not IDs or landmark coordinates; bind those maps only to a confirmed checkpoint.
 const legacy=(typeof tornEventWalkthrough!=="undefined"?tornEventWalkthrough:require("./event-walkthrough.js")).maps;
 const listed=["Torzen Chests","Tinseltown","Police Navidad","daily loot","vexyyy's loot map","iribuya LOOT FUN","Small map","Endless Road","My Loot & Keys","StarTorn Valley","Rickmas Torn"];
 const initial=key=>({x:key===mapId?78:0,y:key===mapId?26:0,span:key===mapId?52:32,anchors:[],visited:[],position:null,waypoints:[],message:""});
 const esc=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const safeId=id=>typeof id==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(id);
 const cleanName=value=>typeof value==="string"?value.trim().replace(/\s+/g," "):"";
 const validName=name=>name.length>0&&name.length<=80&&!/[\x00-\x1f\x7f]/.test(name);
 const catalog=new Map(),mapStates=new Map();
 let selected=mapId,state,epoch=0,expanded=false,pending=null,serial=0;
 function reset(){
  epoch++;pending=null;expanded=false;serial=0;catalog.clear();mapStates.clear();
  for(const [name,id] of legacy)catalog.set(id,{key:id,name,nativeId:id,source:"reference"});
  for(const [i,name] of listed.entries()){const key="listed-"+i;catalog.set(key,{key,name,nativeId:null,source:"listed"});}
  selected=mapId;state=initial(selected);mapStates.set(selected,state);
 }
 function selectMap(key){
  if(!catalog.has(key))return false;
  if(key===selected)return true;
  epoch++;if(pending)state.message="Checkpoint not linked.";pending=null;selected=key;
  if(!mapStates.has(key))mapStates.set(key,initial(key));
  state=mapStates.get(key);return true;
 }
 const currentMap=()=>catalog.get(selected);
 const activeLocations=()=>[...(selected===mapId?locations:[]),...state.waypoints];
 function addMap(value){
  const name=cleanName(value);
  if(!validName(name))throw new Error("Enter a map name of 1–80 characters.");
  const known=[...catalog.values()].find(m=>m.name.toLowerCase()===name.toLowerCase());
  if(known){selectMap(known.key);return known.key;}
  if(catalog.size>=100)throw new Error("Session map limit reached.");
  const key="custom-"+(++serial);catalog.set(key,{key,name,nativeId:null,source:"manual"});selectMap(key);return key;
 }
 function addWaypoint(value,p){
  const name=cleanName(value);
  if(!validName(name)||!Array.isArray(p)||p.length!==2||!p.every(coord))throw new Error("Enter a waypoint name and valid X,Y coordinates.");
  if(state.waypoints.length>=100)throw new Error("Waypoint limit reached for this map.");
  const id="waypoint-"+(++serial);state.waypoints.push([id,name,...p,null]);return id;
 }
 function removeWaypoint(id){const i=state.waypoints.findIndex(row=>row[0]===id);if(i<0)return false;state.waypoints.splice(i,1);return true;}
 function recordPosition(p){if(!Array.isArray(p)||p.length!==2||!p.every(coord))throw new Error("Enter valid X,Y coordinates.");state.position=p.slice();state.x=p[0];state.y=p[1];}
 reset();
 const coord=n=>Number.isInteger(n)&&Math.abs(n)<=1000;
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 // A fixed 4:3 desktop viewport preserves equal distances in each axis.
 const aspect=4/3;
 const percent=(n,center,span)=>50+(n-center)*100/span;
 const project=(x,y,cx,cy,span)=>[percent(x,cx,span*aspect),percent(-y,-cy,span)];
 const gridOrigin=(center,span)=>percent(Math.floor(center),center,span)/(1-1/span);
 function gridStyle(){return '--ct-grid-x:'+100/(state.span*aspect)+'%;--ct-grid-y:'+100/state.span+'%;background-position:'+gridOrigin(state.x,state.span*aspect)+'% '+gridOrigin(-state.y,state.span)+'%';}
 function fitBounds(points){const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);return {x:(minX+maxX)/2,y:(minY+maxY)/2,span:clamp(Math.max((maxX-minX+8)/aspect,maxY-minY+8),16,2000)};}
 function parseCoordinate(value){const m=/^\s*(-?\d+)\s*,\s*(-?\d+)\s*$/.exec(String(value));if(!m)return null;const p=[Number(m[1]),Number(m[2])];return p.every(coord)?p:null;}
 function parseCapture(raw,expectedId=mapId){
  if(raw?.schemaVersion===2){
   const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(coord);
   const name=cleanName(raw.mapName);
   if(raw.source!=="torn-guide-companion"||typeof raw.mapId!=="string"||!(/^[a-f0-9]{24}$/.test(raw.mapId))||(expectedId!==null&&raw.mapId!==expectedId)||!validName(name)||!Array.isArray(raw.visited)||raw.visited.length>5000||!Array.isArray(raw.waypoints)||raw.waypoints.length>100||!validPoint(raw.lastPosition)||raw.visited.some(p=>!validPoint(p)))throw new Error("Invalid Companion checkpoint.");
   const visited=mergePoints([],raw.visited.map(p=>p.slice())),seen=new Set(visited.map(p=>p.join(",")));
   if(!seen.has(raw.lastPosition.join(",")))throw new Error("Invalid last observed position.");
   const waypoints=[];
   for(const row of raw.waypoints){const label=cleanName(row?.name);if(!validName(label)||!coord(row?.x)||!coord(row?.y)||!seen.has([row.x,row.y].join(",")))throw new Error("Invalid Companion waypoint.");waypoints.push({name:label,x:row.x,y:row.y});}
   return {anchors:[],visited,waypoints,position:raw.lastPosition.slice(),mapName:name};
  }
  if(!raw||raw.schemaVersion!==1||!safeId(raw.mapId)||(expectedId!==null&&raw.mapId!==expectedId)||!Array.isArray(raw.objects)||raw.objects.length>20000)throw new Error("Choose a supported checkpoint for this map.");
  const points=new Map();
  for(const row of raw.objects){
   if(!row||!coord(row.x)||!coord(row.y))throw new Error("Checkpoint contains invalid coordinates.");
   points.set(row.x+","+row.y,[row.x,row.y]);
   if(points.size>5000)throw new Error("Checkpoint exceeds the schematic limit.");
  }
  const last=Array.isArray(raw.captures)?raw.captures.at(-1)?.avatar:null;
  const position=Array.isArray(last)&&last.length===2&&last.every(coord)?last:null;
  return {anchors:[...points.values()],position};
 }
 function mergePoints(a,b){const points=new Map([...a,...b].map(p=>[p.join(","),p]));if(points.size>5000)throw new Error("Merged checkpoint exceeds the schematic limit.");return [...points.values()];}
 // Never infer a map from its coordinates. Known IDs must match; an unknown ID
 // is staged for explicit name/ID confirmation and may not belong to another map.
 function stageCapture(raw){
  pending=null;const m=currentMap(),incoming=parseCapture(raw,m.nativeId);
  if([...catalog.values()].some(other=>other.key!==selected&&other.nativeId===raw.mapId))throw new Error("Checkpoint belongs to a different map.");
  const anchors=mergePoints(state.anchors,incoming.anchors);
  const next={key:selected,nativeId:raw.mapId,anchors,visited:mergePoints(state.visited,incoming.visited??[]),waypoints:incoming.waypoints??[],position:incoming.position,mapName:incoming.mapName??null};
  validateWaypoints(next.waypoints);
  if(!m.nativeId){pending=next;return false;}
  applyCapture(next);return true;
 }
 // Companion files include a verified active map name/ID. Match native ID
 // first, then an unbound exact name. An unfamiliar map still needs explicit
 // confirmation before any data is associated; v1 imports remain selected-map only.
 function stageCompanion(raw){
  const incoming=parseCapture(raw,null);
  if(!incoming.mapName)throw new Error("Choose a Companion v2 checkpoint.");
  const existing=[...catalog.values()].find(m=>m.nativeId===raw.mapId);
  if(existing)selectMap(existing.key);
  else{
   const matching=[...catalog.values()].find(m=>m.name.toLowerCase()===incoming.mapName.toLowerCase());
   if(matching&&!matching.nativeId)selectMap(matching.key);
   else{
    const suffix=" ("+raw.mapId+")",name=matching?incoming.mapName.slice(0,80-suffix.length)+suffix:incoming.mapName;
    const conflict=[...catalog.values()].find(m=>m.name.toLowerCase()===name.toLowerCase());
    if(conflict?.nativeId&&conflict.nativeId!==raw.mapId)throw new Error("Add a unique map name before importing.");
    addMap(name);
   }
  }
  return stageCapture(raw);
 }
 function validateWaypoints(rows){
  const key=(name,x,y)=>JSON.stringify([name.toLowerCase(),x,y]),seen=new Set(state.waypoints.map(w=>key(w[1],w[2],w[3]))),added=[];
  for(const w of rows){const k=key(w.name,w.x,w.y);if(!seen.has(k)){seen.add(k);added.push(w);}}
  if(seen.size>100)throw new Error("Merged waypoint limit reached.");
  return added;
 }
 function applyCapture(next){
  if(next.key!==selected)throw new Error("Selected map changed.");
  const m=currentMap();if(m.nativeId&&m.nativeId!==next.nativeId)throw new Error("Checkpoint belongs to a different map.");
  const added=validateWaypoints(next.waypoints),visited=mergePoints(state.visited,next.visited);
  m.nativeId=next.nativeId;state.anchors=next.anchors;state.visited=visited;if(next.position)state.position=next.position;
  for(const w of added)addWaypoint(w.name,[w.x,w.y]);
  state.message="Checkpoint imported: "+state.anchors.length+" unique anchors, "+state.visited.length+" observed positions, "+added.length+" new waypoints.";pending=null;
 }
 function confirmCapture(){if(!pending)return false;applyCapture(pending);return true;}
 function positionStyle(x,y){const p=project(x,y,state.x,state.y,state.span);return 'left:'+p[0]+'%;top:'+p[1]+'%';}
 function coordLabel(x,y){return x+","+y;}
 function marker([id,name,x,y,group],day){
  const status=group?(day[group]?.[id]?"done":"pending"):"service";
  return '<button type="button" class="ct-map-marker '+status+'" tabindex="-1" data-ct-map-point="'+id+'" data-ct-x="'+x+'" data-ct-y="'+y+'" style="'+positionStyle(x,y)+'" title="'+esc(name)+' · '+coordLabel(x,y)+'" aria-label="'+esc(name)+' '+coordLabel(x,y)+' · '+status+'"><span aria-hidden="true">'+(status==="done"?"✓":status==="service"?"◆":"●")+'</span></button>';
 }
 function render(day={}){
  const m=currentMap(),points=activeLocations(),known=points.length||state.anchors.length||state.visited.length||state.position;
  const anchors=state.anchors.map(([x,y])=>'<i class="ct-map-anchor" data-ct-x="'+x+'" data-ct-y="'+y+'" style="'+positionStyle(x,y)+'" aria-hidden="true"></i>').join("");
  const visited=state.visited.map(([x,y])=>'<i class="ct-map-visited" data-ct-x="'+x+'" data-ct-y="'+y+'" style="'+positionStyle(x,y)+'" aria-hidden="true"></i>').join("");
  const player=state.position?'<b class="ct-map-player" data-ct-x="'+state.position[0]+'" data-ct-y="'+state.position[1]+'" style="'+positionStyle(...state.position)+'" aria-label="Last observed position '+state.position.join(",")+'" title="Last observed position '+state.position.join(",")+'">+</b>':"";
  const center=coordLabel(Math.round(state.x),Math.round(state.y));
  const options=[...catalog.values()].map(row=>'<option value="'+esc(row.key)+'" '+(row.key===selected?'selected':'')+'>'+esc(row.name)+'</option>').join("");
  const waypointOptions=state.waypoints.map(([id,name,x,y])=>'<option value="'+id+'">'+esc(name)+' · '+coordLabel(x,y)+'</option>').join("");
  const prompt=pending?'<div class="ct-map-confirm" role="group" aria-label="Confirm map association"><p>Link checkpoint ID <code>'+esc(pending.nativeId)+'</code> to <strong>'+esc(m.name)+'</strong>? '+(pending.mapName?'Captured map: '+esc(pending.mapName)+'. ':'')+'Confirm only if this is the map you captured.</p><div class="ct-map-controls"><button type="button" class="button secondary" data-ct-action="confirm-import">Link &amp; import</button><button type="button" class="button secondary" data-ct-action="cancel-import">Cancel</button></div></div>':"";
  return '<section class="ct-map-panel'+(expanded?' is-expanded':'')+'" data-ct-map data-ct-map-key="'+esc(selected)+'"><div class="ct-map-heading"><h3>Town maps</h3><button type="button" class="button secondary" data-ct-action="expand" aria-expanded="'+expanded+'">'+(expanded?"Compact":"Expand")+'</button></div>'+
  '<div class="ct-map-toolbar ct-map-selector"><label>Map <select data-ct-map-select>'+options+'</select></label><button type="button" class="button secondary" data-ct-action="map-tools">Add map</button></div>'+
  '<div class="ct-map-toolbar"><label>Find a location <select data-ct-locate '+(points.length?'':'disabled')+'><option value="">'+(points.length?"Choose landmark or waypoint":"No landmarks recorded")+'</option>'+points.map(([id,name,x,y])=>'<option value="'+id+'">'+esc(name)+' · '+coordLabel(x,y)+'</option>').join("")+'</select></label><div class="ct-map-controls"><button type="button" class="button secondary" data-ct-action="zoom-out" aria-label="Zoom out">−</button><button type="button" class="button secondary" data-ct-action="zoom-in" aria-label="Zoom in">+</button><button type="button" class="button secondary" data-ct-action="reset">Fit</button></div></div>'+
  '<div class="ct-map-coordinate-row"><label>Center / observed coordinates <input data-ct-coordinate type="text" placeholder="X,Y" maxlength="22"></label><button type="button" class="button secondary" data-ct-action="coordinate">Center</button><button type="button" class="button secondary" data-ct-action="record-position">Record position</button><button type="button" class="button secondary" data-ct-action="player" '+(state.position?'':'disabled')+'>Last position</button></div>'+
  '<div data-ct-viewport class="ct-map-viewport" tabindex="0" role="group" aria-label="'+esc(m.name)+'. Drag or arrow keys to pan. Plus and minus to zoom." style="'+gridStyle()+'">'+anchors+visited+points.map(l=>marker(l,day)).join("")+player+'<span class="ct-map-north" aria-hidden="true">N ↑</span></div>'+
  '<div class="ct-map-controls ct-map-directions" aria-label="Pan map"><button type="button" data-ct-action="left" aria-label="Pan west">←</button><button type="button" data-ct-action="up" aria-label="Pan north">↑</button><button type="button" data-ct-action="down" aria-label="Pan south">↓</button><button type="button" data-ct-action="right" aria-label="Pan east">→</button><span data-ct-center>Center '+center+'</span></div>'+
  '<p class="ct-map-legend"><span class="done">✓ Done</span><span class="pending">● Pending</span><span class="service">◆ Location / waypoint</span><span>· Legacy anchor</span><span class="visited">· Observed player position</span></p>'+
  '<p data-ct-map-status role="status">'+esc(state.message||(known?"Select a marker or location to center the map.":"No coordinates recorded for this map yet. Enter an observed position or import a checkpoint."))+'</p><p class="ct-map-note">Schematic reference only · '+state.anchors.length+' legacy anchors · '+state.visited.length+' observed player positions'+(state.position?' · Last observed position '+state.position.join(","):'')+'. Unmarked areas are unknown.'+(selected===mapId?' Santa roams.':'')+'</p>'+
  '<details class="ct-map-tools" data-ct-map-tools><summary>Custom maps &amp; waypoints</summary><div class="ct-map-coordinate-row"><label>Map name<input data-ct-map-name type="text" maxlength="80" placeholder="Enter another map name"></label><button type="button" class="button secondary" data-ct-action="add-map">Add / select map</button></div>'+
  '<div class="ct-map-coordinate-row"><label>Waypoint name<input data-ct-waypoint-name type="text" maxlength="80" placeholder="e.g. Chest, cave entrance"></label><label>Waypoint coordinates<input data-ct-waypoint-coordinate type="text" maxlength="22" placeholder="X,Y"></label><button type="button" class="button secondary" data-ct-action="add-waypoint">Add waypoint</button></div>'+
  (waypointOptions?'<div class="ct-map-coordinate-row"><label>Remove waypoint<select data-ct-waypoint-remove>'+waypointOptions+'</select></label><button type="button" class="button secondary" data-ct-action="remove-waypoint">Remove</button></div>':"")+'</details>'+
  '<label class="ct-map-import">Import coordinate checkpoint for '+esc(m.name)+' <input type="file" data-ct-import accept=".json,application/json"></label><p class="ct-map-note"><a href="./torn-companion.user.js" target="_blank" rel="noopener noreferrer">Install / update Companion</a> · On Torn, start recording, mark waypoints, then download a checkpoint.</p><label class="ct-map-import">Import Companion checkpoint (match by map ID/name) <input type="file" data-ct-companion-import accept=".json,application/json"></label>'+prompt+
  '<p class="ct-map-note">Session only; maps, waypoints and imports reset on reload or account change. '+(m.nativeId?'Checkpoint ID: '+esc(m.nativeId)+'.':'No checkpoint ID linked yet.')+' No image URLs are loaded.</p></section>';
 }
 function update(view){
  for(const el of view.querySelectorAll("[data-ct-x][data-ct-y]")){
   const p=project(Number(el.dataset.ctX),Number(el.dataset.ctY),state.x,state.y,state.span);
   el.style.left=p[0]+"%";el.style.top=p[1]+"%";
  }
  const vp=view.querySelector("[data-ct-viewport]");if(vp){vp.style.setProperty("--ct-grid-x",100/(state.span*aspect)+"%");vp.style.setProperty("--ct-grid-y",100/state.span+"%");vp.style.backgroundPosition=gridOrigin(state.x,state.span*aspect)+"% "+gridOrigin(-state.y,state.span)+"%";}
  const center=view.querySelector("[data-ct-center]");if(center)center.textContent="Center "+coordLabel(Math.round(state.x),Math.round(state.y));
  const status=view.querySelector("[data-ct-map-status]");if(status)status.textContent=state.message||"Select a marker or location to center the map.";
 }
 function focus(id,view){const l=activeLocations().find(x=>x[0]===id);if(!l)return;state.x=l[2];state.y=l[3];state.message=l[1]+" · "+coordLabel(l[2],l[3]);update(view);}
 function action(id,view,draw){
  if(id==="expand"){expanded=!expanded;draw('[data-ct-action="expand"]');return;}
  if(id==="map-tools"){const details=view.querySelector("[data-ct-map-tools]");details.open=true;view.querySelector("[data-ct-map-name]")?.focus();return;}
  if(id==="confirm-import"||id==="cancel-import"){if(id==="confirm-import"){try{confirmCapture();}catch(err){pending=null;state.message=err.message;}}else{epoch++;pending=null;state.message="Checkpoint not linked.";}draw("[data-ct-import]");return;}
  if(id==="add-map"||id==="add-waypoint"||id==="remove-waypoint"||id==="record-position"){
   try{
    if(id==="add-map"){addMap(view.querySelector("[data-ct-map-name]")?.value);state.message="Selected "+currentMap().name+".";draw("[data-ct-map-select]");return;}
    if(id==="add-waypoint"){const key=addWaypoint(view.querySelector("[data-ct-waypoint-name]")?.value,parseCoordinate(view.querySelector("[data-ct-waypoint-coordinate]")?.value));const l=activeLocations().find(row=>row[0]===key);[state.x,state.y]=[l[2],l[3]];state.message="Waypoint added: "+l[1]+" · "+coordLabel(l[2],l[3]);}
    if(id==="remove-waypoint"){removeWaypoint(view.querySelector("[data-ct-waypoint-remove]")?.value);state.message="Waypoint removed.";}
    if(id==="record-position"){recordPosition(parseCoordinate(view.querySelector("[data-ct-coordinate]")?.value));state.message="Recorded position "+state.position.join(",");}
    draw(id==="record-position"?'[data-ct-action="record-position"]':undefined);if(id!=="record-position"){const tools=view.querySelector("[data-ct-map-tools]");tools.open=true;view.querySelector("[data-ct-waypoint-name]")?.focus({preventScroll:true});}
   }catch(err){state.message=err.message;update(view);}return;
  }
  if(id==="coordinate"){const p=parseCoordinate(view.querySelector("[data-ct-coordinate]")?.value);if(!p){state.message="Enter valid X,Y coordinates.";update(view);return;}state.x=p[0];state.y=p[1];state.message="Centered at "+p.join(",");}
  else if(id==="player"){if(!state.position)return;[state.x,state.y]=state.position;state.message="Last observed position "+state.position.join(",");}
  else if(id==="reset"){const points=[...activeLocations().map(l=>[l[2],l[3]]),...state.anchors,...state.visited,...(state.position?[state.position]:[])];if(points.length){Object.assign(state,fitBounds(points));state.message="Fit known locations and imported anchors.";}else{const {x,y,span}=initial(selected);Object.assign(state,{x,y,span});state.message="No known coordinates to fit on this map.";}}
  else if(id==="zoom-in"||id==="zoom-out")state.span=clamp(state.span*(id==="zoom-in"?.75:1.333333),8,2000);
  else{const step=state.span/6;if(id==="left")state.x-=step;else if(id==="right")state.x+=step;else if(id==="up")state.y+=step;else if(id==="down")state.y-=step;}
  state.x=clamp(state.x,-1000,1000);state.y=clamp(state.y,-1000,1000);update(view);
 }
 function wire(view,draw,active){
  let drag=null;
  view.addEventListener("click",e=>{if(!active())return;const b=e.target.closest("[data-ct-action],[data-ct-map-point],[data-ct-focus]");if(!b)return;if(b.dataset.ctAction)action(b.dataset.ctAction,view,draw);else if(b.dataset.ctFocus){const changed=selected!==mapId;selectMap(mapId);focus(b.dataset.ctFocus,view);if(changed)draw('[data-ct-map-select]');}else focus(b.dataset.ctMapPoint,view);});
  view.addEventListener("change",async e=>{if(!active())return;const el=e.target;if(el.matches("[data-ct-map-select]")){if(selectMap(el.value))draw("[data-ct-map-select]");return;}if(el.matches("[data-ct-locate]")){focus(el.value,view);return;}const companion=el.matches("[data-ct-companion-import]");if((!companion&&!el.matches("[data-ct-import]"))||!el.files?.[0])return;
   const ticket=++epoch,file=el.files[0];pending=null;try{
    if(file.size>2000000)throw new Error("Checkpoint is too large.");
    const raw=JSON.parse(await file.text());
    if(!active()||ticket!==epoch)return;
    try{if(!(companion?stageCompanion(raw):stageCapture(raw))){state.message="Confirm the map association before importing.";draw('[data-ct-action="confirm-import"]');}else draw(companion?"[data-ct-companion-import]":"[data-ct-import]");}
    catch(err){pending=null;state.message="Import failed. Check checkpoint format, limits and map ID.";draw();}
   }catch(err){if(!active()||ticket!==epoch)return;pending=null;state.message="Import failed. Check the checkpoint format, size and selected map ID.";draw();}
  });
  view.addEventListener("keydown",e=>{if(!active())return;if(e.key==="Enter"&&e.target.matches("[data-ct-coordinate]")){e.preventDefault();action("coordinate",view,draw);return;}if(!e.target.matches("[data-ct-viewport]"))return;const keys={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down","+":"zoom-in","=":"zoom-in","-":"zoom-out",Home:"reset"};if(keys[e.key]){e.preventDefault();action(keys[e.key],view,draw);}});
  view.addEventListener("pointerdown",e=>{const vp=e.target.closest("[data-ct-viewport]");if(!active()||!vp||e.target.closest("button")||e.button!==0)return;vp.focus({preventScroll:true});drag={vp,map:selected,id:e.pointerId,x:e.clientX,y:e.clientY,cx:state.x,cy:state.y};vp.setPointerCapture(e.pointerId);});
  view.addEventListener("pointermove",e=>{if(!active()||!drag||drag.map!==selected||drag.id!==e.pointerId||!drag.vp.isConnected)return;const r=drag.vp.getBoundingClientRect();if(r.width&&r.height){state.x=clamp(drag.cx-(e.clientX-drag.x)*state.span*aspect/r.width,-1000,1000);state.y=clamp(drag.cy+(e.clientY-drag.y)*state.span/r.height,-1000,1000);update(view);}});
  view.addEventListener("wheel",e=>{const vp=e.target.closest("[data-ct-viewport]");if(!active()||!vp||(!e.ctrlKey&&document.activeElement!==vp))return;e.preventDefault();if(e.deltaY)action(e.deltaY<0?"zoom-in":"zoom-out",view,draw);},{passive:false});
  for(const event of ["pointerup","pointercancel","lostpointercapture"])view.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
 }
 return {render,wire,reset,parseCapture,mergePoints,project,fitBounds,parseCoordinate,selectMap,addMap,addWaypoint,removeWaypoint,recordPosition,stageCapture,stageCompanion,confirmCapture,mapCatalog:()=>[...catalog.values()].map(row=>({...row})),locations:locations.map(row=>row.slice())};
})();
if(typeof module!=="undefined")module.exports=tornChristmasMap;
