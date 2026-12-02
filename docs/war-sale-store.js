"use strict";
// Small, explicitly confirmed settlement values, scoped to verified player and faction.
// Synchronous writes finish before the UI acknowledges Set; independent of API and IndexedDB.
const tornWarSaleStore=(()=>{
 const valid=x=>Number.isSafeInteger(x)&&x>0;
 function idKey(id){
  const s=String(id);
  if(!/^[1-9]\d*$/.test(s)&&!/^log:[1-9]\d*:(?:[1-9]\d*|open)$/.test(s))throw Error("Select a war before setting its sale value.");
  return s;
 }
 function key(scope,id){
  if(!valid(scope?.owner)||!valid(scope?.faction))throw Error("Verified faction access required.");
  return "torn-guide:war-sale:v1:"+JSON.stringify([scope.owner,scope.faction,idKey(id)]);
 }
 function decode(raw){
  if(raw===null)return null;
  const x=JSON.parse(raw);
  if(x?.version!==1||!Number.isSafeInteger(x.gross)||x.gross<0||!valid(x.at))throw Error("Saved sale value is invalid.");
  return x;
 }
 function load(storage,scope,id,aliases=[]){
  const k=key(scope,id);let best=decode(storage.getItem(k)),from=k;
  for(const alias of new Set(aliases)){
   const ak=key(scope,alias);if(ak===k)continue;
   const x=decode(storage.getItem(ak));
   if(x&&(!best||x.at>best.at)){best=x;from=ak;}
  }
  // Preserve an explicitly confirmed value when a local-news war is matched
  // to its verified numeric ID. Retain alias data for offline use.
  if(best&&from!==k)storage.setItem(k,JSON.stringify(best));
  return best;
 }
 function save(storage,scope,id,gross,aliases=[],at=Date.now()){
  if(!Number.isSafeInteger(gross)||gross<0||!valid(at))throw Error("Invalid sale value.");
  const old=load(storage,scope,id,aliases);
  const x={version:1,gross,at:Math.max(at,(old?.at??0)+1)};
  storage.setItem(key(scope,id),JSON.stringify(x));
  // Mirror known aliases so an offline/local-news view also sees the latest edit.
  for(const alias of new Set(aliases)){const k=key(scope,alias);try{storage.setItem(k,JSON.stringify(x));}catch{/* canonical value is already committed */}}
  return x;
 }
 return {key,decode,load,save};
})();
if(typeof module!=="undefined")module.exports=tornWarSaleStore;
