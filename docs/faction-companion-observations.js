"use strict";
// Candidate parser for the unified Companion. Pure, local, review-only.
// Call only on rendered own-faction rows after verified opt-in and scope.
// Does not scrape, transmit, store, deduplicate or authorize any event.
const tornFactionCompanionObservations=(()=>{
  const MAX=800;
  const text=x=>String(x??"").replace(/\s+/g," ").trim();
  const id=x=>Number.isSafeInteger(x)&&x>0;
  const stable=x=>typeof x==="string"&&/^[A-Za-z0-9:_-]{1,120}$/.test(x);
  const amount=x=>{
    if(typeof x!=="string"||!/^\d+(?:,\d{3})*$/.test(x))return null;
    const n=Number(x.replace(/,/g,""));return Number.isSafeInteger(n)&&n>=0?n:null;
  };
  // Parsed Torn occurrence time, never browser capture time.
  function splitTime(raw,now){
    if(typeof raw!=="string"||raw.length>MAX||!Number.isSafeInteger(now))return null;
    if(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(raw)||/\b(?:api[ _-]?key|access[ _-]?token|session[ _-]?token|password)\s*[:=]\s*\S+/i.test(raw))return null;
    const clean=text(raw),match=clean.match(/^(.*?)\s*(\d{2}):(\d{2}):(\d{2})\s*(?:-\s*)?(\d{2})\/(\d{2})\/(\d{2}|\d{4})(?:\s*TCT)?$/i);
    if(!match||!match[1].trim())return null;
    const [,body,h,m,s,d,month,y]=match,year=Number(y)+(y.length===2?2000:0);
    const at=Date.UTC(year,Number(month)-1,Number(d),Number(h),Number(m),Number(s)),date=new Date(at);
    if(year<2004||at>now+300000||date.getUTCFullYear()!==year||date.getUTCMonth()!==Number(month)-1||date.getUTCDate()!==Number(d)||date.getUTCHours()!==Number(h)||date.getUTCMinutes()!==Number(m)||date.getUTCSeconds()!==Number(s))return null;
    return {body:text(body),timestamp:at/1000};
  }
  const person=x=>{const n=text(x);return n&&n.length<=80?n:null;};
  const item=x=>{const n=text(x);return n&&n.length<=100?n:null;};
  function classifyNews(category,raw,now){
    if(!["funds","armory","membership","attacking","main_news","crimes"].includes(category))return null;
    const parsed=splitTime(raw,now);if(!parsed)return null;
    const {body,timestamp}=parsed;
    let match,kind="faction_news",details={};
    if(category==="armory"){
      match=body.match(/^(.+?) used one of the faction's (.+?) items$/i);
      if(match){
        const memberName=person(match[1]),itemName=item(match[2]);if(!memberName||!itemName)return null;
        kind="armory_movement";details={memberName,itemName,quantity:1,action:"used"};
      }else if((match=body.match(/^(.+?) (deposited|loaned|returned) ([\d,]+)x (.+)$/i))){
        const memberName=person(match[1]),quantity=amount(match[3]),itemName=item(match[4].replace(/\s+(?:to|into|from)\s+the faction.*$/i,""));
        if(!memberName||!quantity||!itemName)return null;
        kind="armory_movement";details={memberName,itemName,quantity,action:match[2].toLowerCase()};
      }
    }else if(category==="funds"){
      if((match=body.match(/^(.+?) was given \$([\d,]+) by (.+)$/i))){
        const recipientName=person(match[1]),value=amount(match[2]),actorName=person(match[3]);
        if(!recipientName||!actorName||!value)return null;
        kind="faction_payout";details={recipientName,actorName,amount:value};
      }else if((match=body.match(/^(.+?) (increased|decreased) (.+?)'s (.+?) money balance by \$([\d,]+) from \$([\d,]+) to \$([\d,]+) as (.+)$/i))){
        const actorName=person(match[1]),memberName=person(match[3]),factionName=person(match[4]),value=amount(match[5]),oldBalance=amount(match[6]),newBalance=amount(match[7]),direction=match[2].toLowerCase()==="increased"?"increase":"decrease";
        if(!actorName||!memberName||!factionName||!value||oldBalance===null||newBalance===null||(direction==="increase"?BigInt(newBalance)-BigInt(oldBalance):BigInt(oldBalance)-BigInt(newBalance))!==BigInt(value))return null;
        kind="member_balance_change";details={actorName,memberName,factionName,amount:value,oldBalance,newBalance,direction,detail:text(match[8])};
      }else if((match=body.match(/^(.+?) deposited \$([\d,]+)(.*)$/i))){
        const memberName=person(match[1]),value=amount(match[2]);if(!memberName||!value)return null;
        kind="faction_deposit";details={memberName,amount:value,detail:text(match[3])};
      }
    }
    // Unrecognized rows are evidence only; known rows still require server
    // identity binding and review. No assumed armory category or inferred OC.
    return {timestamp,text:body,kind,details};
  }
  function parseNews({faction,observer,category,raw,sourceId=null,now}){
    if(!id(faction)||!id(observer)||sourceId!==null&&!stable(sourceId))return null;
    const parsed=classifyNews(category,raw,now);if(!parsed)return null;
    return {faction,observer,source:"dom",category,sourceId,...parsed,reviewOnly:true,materialize:false};
  }
  // A manual dry run returns classification only, never row content.
  function previewKind(category,raw,now){return classifyNews(category,raw,now)?.kind??null;}
  return {splitTime,parseNews,previewKind};
})();
if(typeof module!=="undefined")module.exports=tornFactionCompanionObservations;
