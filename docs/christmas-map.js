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
 const initial=()=>({x:78,y:26,span:52,anchors:[],position:null,expanded:false,message:""});
 let state=initial(),epoch=0;
 const coord=n=>Number.isInteger(n)&&Math.abs(n)<=1000;
 const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 const percent=(n,center,span)=>50+(n-center)*100/span;
 function reset(){state=initial();epoch++;}
 function parseCapture(raw){
  if(!raw||raw.schemaVersion!==1||raw.mapId!==mapId||!Array.isArray(raw.objects)||raw.objects.length>20000)throw new Error("Choose a supported official Christmas Town checkpoint.");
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
 function positionStyle(x,y){return 'left:'+percent(x,state.x,state.span)+'%;top:'+percent(-y,-state.y,state.span)+'%';}
 function coordLabel(x,y){return x+","+y;}
 function marker([id,name,x,y,group],day){
  const status=group?(day[group]?.[id]?"done":"pending"):"service";
  return '<button type="button" class="ct-map-marker '+status+'" tabindex="-1" data-ct-map-point="'+id+'" data-ct-x="'+x+'" data-ct-y="'+y+'" style="'+positionStyle(x,y)+'" title="'+name+' · '+coordLabel(x,y)+'" aria-label="'+name+' '+coordLabel(x,y)+' · '+status+'"><span aria-hidden="true">'+(status==="done"?"✓":status==="service"?"◆":"●")+'</span></button>';
 }
 function render(day={}){
  const anchors=state.anchors.map(([x,y])=>'<i class="ct-map-anchor" data-ct-x="'+x+'" data-ct-y="'+y+'" style="'+positionStyle(x,y)+'" aria-hidden="true"></i>').join("");
  const player=state.position?'<b class="ct-map-player" data-ct-x="'+state.position[0]+'" data-ct-y="'+state.position[1]+'" style="'+positionStyle(...state.position)+'" aria-label="Last observed position '+state.position.join(",")+'" title="Last observed position '+state.position.join(",")+'">+</b>':"";
  const center=coordLabel(Math.round(state.x),Math.round(state.y));
  return '<section class="ct-map-panel'+(state.expanded?' is-expanded':'')+'" data-ct-map><div class="ct-map-heading"><h3>Town map</h3><button type="button" class="button secondary" data-ct-action="expand" aria-expanded="'+state.expanded+'">'+(state.expanded?"Compact":"Expand")+'</button></div>'+
  '<div class="ct-map-toolbar"><label>Find a location <select data-ct-locate><option value="">Choose landmark</option>'+locations.map(([id,name,x,y])=>'<option value="'+id+'">'+name+' · '+coordLabel(x,y)+'</option>').join("")+'</select></label><div class="ct-map-controls"><button type="button" class="button secondary" data-ct-action="zoom-out" aria-label="Zoom out">−</button><button type="button" class="button secondary" data-ct-action="zoom-in" aria-label="Zoom in">+</button><button type="button" class="button secondary" data-ct-action="reset">Fit</button></div></div>'+
  '<div data-ct-viewport class="ct-map-viewport" tabindex="0" role="group" aria-label="Town map. Drag or arrow keys to pan. Plus and minus to zoom." style="--ct-grid:'+100/state.span+'%">'+anchors+locations.map(l=>marker(l,day)).join("")+player+'</div>'+
  '<div class="ct-map-controls ct-map-directions" aria-label="Pan map"><button type="button" data-ct-action="left" aria-label="Pan west">←</button><button type="button" data-ct-action="up" aria-label="Pan north">↑</button><button type="button" data-ct-action="down" aria-label="Pan south">↓</button><button type="button" data-ct-action="right" aria-label="Pan east">→</button><span data-ct-center>Center '+center+'</span></div>'+
  '<p class="ct-map-legend"><span class="done">✓ Done</span><span class="pending">● Pending</span><span class="service">◆ Location</span><span>· Observed anchor</span></p>'+
  '<p data-ct-map-status role="status">'+(state.message||"Select a marker or location to center the map.")+'</p><p class="ct-map-note">Schematic reference only · '+state.anchors.length+' observed anchors'+(state.position?' · Last observed position '+state.position.join(","):'')+'. Unmarked areas are unknown. Santa roams.</p>'+
  '<label class="ct-map-import">Import coordinate checkpoint <input type="file" data-ct-import accept=".json,application/json"></label><p class="ct-map-note">Session only; import again after reload. No image URLs are loaded.</p></section>';
 }
 function update(view){
  for(const el of view.querySelectorAll("[data-ct-x][data-ct-y]")){
   el.style.left=percent(Number(el.dataset.ctX),state.x,state.span)+"%";
   el.style.top=percent(-Number(el.dataset.ctY),-state.y,state.span)+"%";
  }
  const vp=view.querySelector("[data-ct-viewport]");if(vp){vp.style.setProperty("--ct-grid",100/state.span+"%");vp.style.backgroundPosition=percent(0,state.x,state.span)+"% "+percent(0,-state.y,state.span)+"%";}
  const center=view.querySelector("[data-ct-center]");if(center)center.textContent="Center "+coordLabel(Math.round(state.x),Math.round(state.y));
  const status=view.querySelector("[data-ct-map-status]");if(status)status.textContent=state.message||"Select a marker or location to center the map.";
 }
 function focus(id,view){const l=locations.find(x=>x[0]===id);if(!l)return;state.x=l[2];state.y=l[3];state.message=l[1]+" · "+coordLabel(l[2],l[3]);update(view);}
 function action(id,view,draw){
  if(id==="expand"){state.expanded=!state.expanded;draw('[data-ct-action="expand"]');return;}
  if(id==="reset"){state.x=78;state.y=26;state.span=52;}
  else if(id==="zoom-in"||id==="zoom-out")state.span=clamp(state.span*(id==="zoom-in"?.75:1.333333),8,156);
  else{const step=state.span/6;if(id==="left")state.x-=step;else if(id==="right")state.x+=step;else if(id==="up")state.y+=step;else if(id==="down")state.y-=step;}
  state.x=clamp(state.x,-1000,1000);state.y=clamp(state.y,-1000,1000);update(view);
 }
 function wire(view,draw,active){
  let drag=null;
  view.addEventListener("click",e=>{if(!active())return;const b=e.target.closest("[data-ct-action],[data-ct-map-point],[data-ct-focus]");if(!b)return;if(b.dataset.ctAction)action(b.dataset.ctAction,view,draw);else focus(b.dataset.ctMapPoint||b.dataset.ctFocus,view);});
  view.addEventListener("change",async e=>{if(!active())return;const el=e.target;if(el.matches("[data-ct-locate]")){focus(el.value,view);return;}if(!el.matches("[data-ct-import]")||!el.files?.[0])return;
   const ticket=++epoch,file=el.files[0];try{
    if(file.size>2000000)throw new Error("Checkpoint is too large.");
    const incoming=parseCapture(JSON.parse(await file.text()));
    if(!active()||ticket!==epoch)return;state.anchors=mergePoints(state.anchors,incoming.anchors);if(incoming.position)state.position=incoming.position;
    state.message="Checkpoint imported: "+state.anchors.length+" unique anchors.";draw();
   }catch(err){if(!active()||ticket!==epoch)return;state.message="Import failed. Check the official checkpoint format and size.";update(view);el.value="";}
  });
  view.addEventListener("keydown",e=>{if(!active()||!e.target.matches("[data-ct-viewport]"))return;const keys={ArrowLeft:"left",ArrowRight:"right",ArrowUp:"up",ArrowDown:"down","+":"zoom-in","=":"zoom-in","-":"zoom-out",Home:"reset"};if(keys[e.key]){e.preventDefault();action(keys[e.key],view,draw);}});
  view.addEventListener("pointerdown",e=>{const vp=e.target.closest("[data-ct-viewport]");if(!active()||!vp||e.target.closest("button")||e.button!==0)return;drag={vp,id:e.pointerId,x:e.clientX,y:e.clientY,cx:state.x,cy:state.y};vp.setPointerCapture(e.pointerId);});
  view.addEventListener("pointermove",e=>{if(!active()||!drag||drag.id!==e.pointerId||!drag.vp.isConnected)return;const r=drag.vp.getBoundingClientRect();if(r.width&&r.height){state.x=clamp(drag.cx-(e.clientX-drag.x)*state.span/r.width,-1000,1000);state.y=clamp(drag.cy+(e.clientY-drag.y)*state.span/r.height,-1000,1000);update(view);}});
  for(const event of ["pointerup","pointercancel","lostpointercapture"])view.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});
 }
 return {render,wire,reset,parseCapture,mergePoints,locations:locations.map(row=>row.slice())};
})();
if(typeof module!=="undefined")module.exports=tornChristmasMap;
