"use strict";
// Confirmed sale plus editable settlement inputs, scoped by verified owner/faction/war.
// Preserve v1 sale records; independent field clocks prevent an alias tax edit
// from overwriting a newer sale or vice versa.
const tornWarSaleStore=(()=>{
 const valid=x=>Number.isSafeInteger(x)&&x>0;
 function idKey(id){const s=String(id);if(!/^[1-9]\d*$/.test(s)&&!/^log:[1-9]\d*:(?:[1-9]\d*|open)$/.test(s))throw Error("Select a war before setting its sale value.");return s;}
 function scopeKey(scope){if(!valid(scope?.owner)||!valid(scope?.faction))throw Error("Verified faction access required.");return [scope.owner,scope.faction];}
 function key(scope,id){return "torn-guide:war-sale:v1:"+JSON.stringify([...scopeKey(scope),idKey(id)]);}
 const mapKey=s=>"torn-guide:war-sale-aliases:v1:"+JSON.stringify(scopeKey(s));
 function validTax(v){return typeof v==="string"&&/^\d{1,3}(?:\.\d{1,2})?$/.test(v)&&Number(v)<=100;}
 function cleanAdjustments(rows){
  if(!Array.isArray(rows)||rows.length>500)throw Error("Invalid adjustment draft.");
  return rows.map(x=>{if(!x||["to","amount","why"].some(k=>typeof x[k]!=="string"||x[k].length>10000))throw Error("Invalid adjustment draft.");return {to:x.to,amount:x.amount,why:x.why};});
 }
 function cleanBudgets(rows){
  if(!Array.isArray(rows)||rows.length>500)throw Error("Invalid allocation rules.");
  const names=new Set();
  return rows.map(x=>{
   const name=typeof x?.name==="string"?x.name.trim():"",k=name.toLowerCase();
   if(!name||name.length>60||names.has(k)||/^(?:general(?: funds)?|xanax)$/i.test(name)||!["percent","flat"].includes(x.mode)||!Number.isSafeInteger(x.value)||x.value<0||x.mode==="percent"&&x.value>10000)throw Error("Invalid allocation rule.");
   names.add(k);return {name,mode:x.mode,value:x.value};
  });
 }
 function marketEnd(x){
  if(x===null)return null;
  if(!Number.isSafeInteger(x?.value)||x.value<0||!valid(x.end)||!["manual historical","near-end catalog"].includes(x.source)||!valid(x.at)||x.source==="near-end catalog"&&(x.at>x.end*1000||x.end*1000-x.at>900000))throw Error("Invalid war-end market value.");
  return {value:x.value,end:x.end,at:x.at,source:x.source};
 }
 function xanaxBasis(x){
  if(!valid(x?.price)||!valid(x.end)||!valid(x.at))throw Error("Invalid Xanax allocation valuation.");
  return {price:x.price,end:x.end,at:x.at};
 }
 function actualCost(x){
  if(x!==null&&(!Number.isSafeInteger(x)||x<0))throw Error("Invalid actual Xanax cost.");
  return x;
 }
 function decode(raw){
  if(raw===null)return null;
  const x=JSON.parse(raw);
  if(x?.version===1&&Number.isSafeInteger(x.gross)&&x.gross>=0&&valid(x.at))return {version:2,at:x.at,gross:x.gross,grossAt:x.at};
  if(x?.version!==2||!valid(x.at))throw Error("Saved sale value is invalid.");
  const out={version:2,at:x.at};
  if(Object.hasOwn(x,"gross")){if(!Number.isSafeInteger(x.gross)||x.gross<0||!valid(x.grossAt))throw Error("Saved sale value is invalid.");out.gross=x.gross;out.grossAt=x.grossAt;}
  if(Object.hasOwn(x,"commission")){if(x.commission!==null&&(!Number.isSafeInteger(x.commission)||x.commission<0)||!valid(x.commissionAt))throw Error("Saved trader commission is invalid.");out.commission=x.commission;out.commissionAt=x.commissionAt;}
  if(Object.hasOwn(x,"marketEnd")){if(!valid(x.marketEndAt))throw Error("Invalid war-end market timestamp.");out.marketEnd=marketEnd(x.marketEnd);out.marketEndAt=x.marketEndAt;}
  if(Object.hasOwn(x,"xanaxBasis")){if(!valid(x.xanaxBasisAt))throw Error("Invalid Xanax valuation timestamp.");out.xanaxBasis=xanaxBasis(x.xanaxBasis);out.xanaxBasisAt=x.xanaxBasisAt;}
  if(Object.hasOwn(x,"actualXanax")){if(!valid(x.actualXanaxAt))throw Error("Invalid actual cost timestamp.");out.actualXanax=actualCost(x.actualXanax);out.actualXanaxAt=x.actualXanaxAt;}
  if(Object.hasOwn(x,"tax")){if(!validTax(x.tax)||!valid(x.taxAt))throw Error("Saved tax rate is invalid.");out.tax=x.tax;out.taxAt=x.taxAt;}
  if(Object.hasOwn(x,"budgets")){if(!valid(x.budgetsAt))throw Error("Invalid allocation save timestamp.");out.budgets=cleanBudgets(x.budgets);out.budgetsAt=x.budgetsAt;}
  if(Object.hasOwn(x,"adjustments")){if(!valid(x.adjustmentsAt))throw Error("Saved adjustments are invalid.");out.adjustments=cleanAdjustments(x.adjustments);out.adjustmentsAt=x.adjustmentsAt;}
  return out;
 }
 function mappings(storage,scope){
  const raw=storage.getItem(mapKey(scope)),rows=raw===null?[]:JSON.parse(raw);
  if(!Array.isArray(rows))throw Error("Saved war links invalid.");
  return rows.filter(x=>Array.isArray(x)&&x.length===2&&/^log:[1-9]\d*:(?:[1-9]\d*|open)$/.test(x[0])&&/^[1-9]\d*$/.test(x[1]));
 }
 function link(storage,scope,alias,id){
  alias=idKey(alias);id=idKey(id);
  if(!alias.startsWith("log:")||id.startsWith("log:"))throw Error("Invalid war link.");
  const rows=mappings(storage,scope),old=rows.find(x=>x[0]===alias);
  if(old&&old[1]!==id)throw Error("Conflicting saved war link.");
  if(!old)storage.setItem(mapKey(scope),JSON.stringify([...rows,[alias,id]]));
 }
 function related(storage,scope,id,aliases){
  const ids=new Set([idKey(id),...aliases.map(idKey)]),rows=mappings(storage,scope);
  for(const [a,b] of rows)if(ids.has(a)||ids.has(b)){ids.add(a);ids.add(b);}
  // A canonical ID can have more than one verified local-news alias.
  for(const [a,b] of rows)if(ids.has(b))ids.add(a);
  return [...ids];
 }
 function combine(a,b){
  if(!a)return b;if(!b)return a;
  const out={...a,at:Math.max(a.at,b.at)};
  for(const field of ["gross","commission","marketEnd","xanaxBasis","actualXanax","tax","adjustments","budgets"]){const stamp=field+"At";if((b[stamp]??0)>(out[stamp]??0)){out[field]=b[field];out[stamp]=b[stamp];}}
  return out;
 }
 function load(storage,scope,id,aliases=[]){
  let best=null;const ids=related(storage,scope,id,aliases);
  for(const other of ids)best=combine(best,decode(storage.getItem(key(scope,other))));
  if(best){
   const k=key(scope,id),raw=storage.getItem(k),encoded=JSON.stringify(best);
   if(raw!==encoded)storage.setItem(k,encoded);
  }
  return best;
 }
 function savePatch(storage,scope,id,patch,aliases=[],at=Date.now()){
  if(!valid(at))throw Error("Invalid save timestamp.");
  const old=load(storage,scope,id,aliases),stamp=Math.max(at,(old?.at??0)+1),x={...old,version:2,at:stamp};
  if(Object.hasOwn(patch,"gross")){if(!Number.isSafeInteger(patch.gross)||patch.gross<0)throw Error("Invalid sale value.");x.gross=patch.gross;x.grossAt=stamp;}
  if(Object.hasOwn(patch,"commission")){if(patch.commission!==null&&(!Number.isSafeInteger(patch.commission)||patch.commission<0))throw Error("Invalid trader commission.");x.commission=patch.commission;x.commissionAt=stamp;}
  if(Object.hasOwn(patch,"marketEnd")){x.marketEnd=marketEnd(patch.marketEnd);x.marketEndAt=stamp;}
  if(Object.hasOwn(patch,"xanaxBasis")){if(!x.xanaxBasis){x.xanaxBasis=xanaxBasis(patch.xanaxBasis);x.xanaxBasisAt=stamp;}}
  if(Object.hasOwn(patch,"actualXanax")){x.actualXanax=actualCost(patch.actualXanax);x.actualXanaxAt=stamp;}
  if(Object.hasOwn(patch,"tax")){if(!validTax(patch.tax))throw Error("Enter a tax rate from 0 to 100, with at most two decimal places.");x.tax=patch.tax;x.taxAt=stamp;}
  if(Object.hasOwn(patch,"budgets")){x.budgets=cleanBudgets(patch.budgets);x.budgetsAt=stamp;}
  if(Object.hasOwn(patch,"adjustments")){x.adjustments=cleanAdjustments(patch.adjustments);x.adjustmentsAt=stamp;}
  storage.setItem(key(scope,id),JSON.stringify(x));
  // Other aliases remain readable through durable links even if a mirror fails.
  for(const other of related(storage,scope,id,aliases)){if(other===String(id))continue;try{storage.setItem(key(scope,other),JSON.stringify(x));}catch{}}
  return x;
 }
 function save(storage,scope,id,gross,aliases=[],at=Date.now()){return savePatch(storage,scope,id,{gross},aliases,at);}
 const selectionKey=s=>"torn-guide:war-selection:v1:"+JSON.stringify(scopeKey(s));
 function rememberSelection(storage,s,id){storage.setItem(selectionKey(s),idKey(id));}
 function recallSelection(storage,s){const v=storage.getItem(selectionKey(s));if(v===null)return null;const id=idKey(v);return mappings(storage,s).find(x=>x[0]===id)?.[1]??id;}
 return {key,decode,load,save,savePatch,validTax,link,rememberSelection,recallSelection};
})();
if(typeof module!=="undefined")module.exports=tornWarSaleStore;
