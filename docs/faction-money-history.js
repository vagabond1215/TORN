"use strict";
// Read-only classification; unresolved effects remain visible rather than booked.
const tornFactionMoneyHistory=(()=>{
 const dollars=s=>{const n=Number(s.replaceAll(",",""));return Number.isSafeInteger(n)?n:null;};
 function transaction(row){
  const t=String(row.text??"").replace(/\s+/g," ").trim();
  let x=t.match(/^(.+?) (increased|decreased) (.+?)['’]s(?: (.+?))? money balance by \$([\d,]+) from (-?\$[\d,]+|\$-?[\d,]+) to (-?\$[\d,]+|\$-?[\d,]+)(?: as (.+?))?\.?$/i);
  if(x){
   const amount=dollars(x[5]),before=dollars(x[6].replace("$","")),after=dollars(x[7].replace("$","")),sign=x[2].toLowerCase()==="increased"?1:-1;
   if(amount!==null&&before!==null&&after!==null&&BigInt(after)-BigInt(before)===BigInt(sign)*BigInt(amount)){
    const detail=x[8]??"";
    // Only explicit crime-share wording identifies an OC payout; bare adjustments
    // can be transfers, corrections or other management actions.
    const oc=sign===1&&/^their \d+(?:\.\d+)?% cut for their role as .+? in the faction['’]s .+? scenario(?:\s*\[view\])?\.?$/i.test(detail);
    return {...row,kind:oc?"OC payout":"Balance adjustment",member:x[3],actor:x[1],amount,memberDelta:sign*amount,factionDelta:-sign*amount,before,after,detail};
   }
  }
  x=t.match(/^(.+?) was given \$([\d,]+) by (.+?)[.!]?$/i);
  if(x&&dollars(x[2])!==null)return {...row,kind:"Money given / withdrawal",member:x[1],actor:x[3],amount:dollars(x[2]),memberDelta:null,cashDelta:-dollars(x[2]),factionDelta:null,before:null,after:null};
  x=t.match(/^(.+?) deposited \$([\d,]+)(.*?)$/i);
  if(x&&dollars(x[2])!==null){
   const donation=/\b(?:as a donation|as donation)\b/i.test(x[3]);
   return {...row,kind:donation?"Donation":"Deposit",member:x[1],actor:x[1],amount:dollars(x[2]),memberDelta:!donation&&!x[3].trim()?dollars(x[2]):null,cashDelta:dollars(x[2]),memberDeltaSource:!donation&&!x[3].trim()?"deposit rule":null,factionDelta:donation?dollars(x[2]):null,before:null,after:null};
  }
  x=t.match(/^(.+?) successfully completed .+? receiving \$([\d,]+) which has been deposited into the faction vault\b/i);
  if(x&&dollars(x[2])!==null)return {...row,kind:"OC income",member:"",actor:x[1],amount:dollars(x[2]),memberDelta:null,factionDelta:dollars(x[2]),before:null,after:null};
  return {...row,kind:"Unclassified / review",member:"",actor:"",amount:null,memberDelta:null,factionDelta:null,before:null,after:null};
 }
 return {transaction};
})();
if(typeof module!=="undefined")module.exports=tornFactionMoneyHistory;
