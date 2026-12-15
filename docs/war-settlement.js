"use strict";
// Draft only. All timestamps UTC seconds; money integer Torn dollars.
const tornWarSettlement=(()=>{
 const int=(x,label)=>{if(!Number.isSafeInteger(x)||x<0)throw Error("Invalid "+label);return x;};
 const positive=(x,label)=>{if(!int(x,label))throw Error("Missing "+label);return x;};
 const add=(a,b,label)=>int(a+b,label);
 const mul=(a,b,label)=>int(a*b,label);
 function history(payload,faction,now=Date.now()/1000,includeCurrent=false){
  positive(faction,"faction ID");
  if(!Array.isArray(payload?.rankedwars)||payload.rankedwars.length>20)throw Error("Unexpected ranked war history.");
  const rows=new Map();
  for(const w of payload.rankedwars){
   const id=w?.id??w?.war_id;
   positive(id,"war ID");
   if(!Number.isSafeInteger(w.start)||w.start<=0||!(w.end===null||Number.isSafeInteger(w.end)&&w.end>=0)||!Array.isArray(w.factions)||w.factions.length!==2)throw Error("Invalid ranked war history row.");
   const ours=w.factions.filter(x=>x.id===faction),enemy=w.factions.filter(x=>x.id!==faction);
   if(ours.length!==1||enemy.length!==1)throw Error("History contains another faction.");
   positive(enemy[0].id,"opponent ID");
   const open=w.end===0||w.end===null;
   if(open&&!includeCurrent)continue;
   if(!open&&(w.end<w.start||w.end>now+300))throw Error("Invalid completed war dates.");
   const row={id,start:w.start,end:open?null:w.end,opponent:enemy[0].id,opponentName:String(enemy[0].name??enemy[0].id),result:open?(w.start>now?"Scheduled":"Active"):w.winner===faction?"Victory":w.winner===enemy[0].id?"Defeat":"Unknown"};
   if(rows.has(id)&&JSON.stringify(rows.get(id))!==JSON.stringify(row))throw Error("Conflicting ranked war history.");
   rows.set(id,row);
  }
  return [...rows.values()].sort((a,b)=>(b.end===null)-(a.end===null)||(b.end??b.start)-(a.end??a.start)||b.id-a.id);
 }
 // Main News carries event timestamps, not authoritative war IDs or exact report dates.
 function logHistory(rows,ownNames=new Set(),now=Date.now()/1000){
  const starts=[],ends=[],scheduled=[],unique=new Set();
  const norm=x=>x.trim().toLowerCase(),pair=(a,b)=>[norm(a),norm(b)].sort().join("\u0000");
  const describe=(a,b)=>ownNames.has(norm(a))&&!ownNames.has(norm(b))?b:ownNames.has(norm(b))&&!ownNames.has(norm(a))?a:a+" vs "+b;
  for(const r of rows??[]){
   if(!Number.isSafeInteger(r.at)||typeof r.text!=="string")continue;
   const at=Math.floor(r.at/1000),t=r.text.replace(/\s+/g," ").trim(),k=JSON.stringify([at,t]);if(at<=0||at>now+300||unique.has(k))continue;unique.add(k);
   let x=t.match(/^The ranked war between (.+?) and (.+?) has begun[.!]?$/i);
   if(x){starts.push({at,a:x[1],b:x[2],key:pair(x[1],x[2])});continue;}
   x=t.match(/^(.+?) defeated (.+?) in a ranked war(?:\s+\[view\])?[.!]?$/i);
   if(x){ends.push({at,a:x[1],b:x[2],key:pair(x[1],x[2])});continue;}
   x=t.match(/^The ranked war between (.+?) and (.+?) will begin in .+? on \w{3} (\d{2}):(\d{2}):(\d{2}) - (\d{2})\/(\d{2})\/(\d{2}|\d{4})$/i);
   if(x){const y=Number(x[8])+(x[8].length===2?2000:0),mo=Number(x[7]),d=Number(x[6]),h=Number(x[3]),min=Number(x[4]),sec=Number(x[5]),ms=Date.UTC(y,mo-1,d,h,min,sec),check=new Date(ms);
    if(check.getUTCFullYear()===y&&check.getUTCMonth()===mo-1&&check.getUTCDate()===d&&h<24&&min<60&&sec<60&&ms/1000>now&&at<=ms/1000)scheduled.push({at:ms/1000,a:x[1],b:x[2],key:pair(x[1],x[2])});
   }
  }
  const out=[],used=new Set(),make=(s,end,result)=>({id:"log:"+s.at+":"+(end??"open"),start:s.at,end,opponent:null,opponentName:describe(s.a,s.b),sides:[s.a,s.b],result,local:true});
  for(const e of ends.sort((a,b)=>a.at-b.at)){
   const candidates=starts.filter(s=>s.key===e.key&&s.at<=e.at&&e.at-s.at<=31*86400&&!used.has(s));
   // Do not silently pair an ambiguous start with a completion.
   if(candidates.length!==1)continue;
   const s=candidates[0];used.add(s);const win=ownNames.has(norm(e.a)),lose=ownNames.has(norm(e.b));
   out.push(make(s,e.at,win!==lose?(win?"Victory":"Defeat"):"Completed"));
  }
  for(const s of starts.filter(s=>!used.has(s)&&now-s.at<=31*86400)){
   if(!ends.some(e=>e.key===s.key&&e.at>=s.at))out.push(make(s,null,"Active (observed)"));
  }
  for(const s of scheduled.sort((a,b)=>b.at-a.at)){
   if(!out.some(w=>w.end===null&&(w.start===s.at||pair(...w.sides)===s.key)))out.push(make(s,null,"Scheduled"));
  }
  return out.sort((a,b)=>(b.end===null)-(a.end===null)||(b.end??b.start)-(a.end??a.start));
 }
 function matchHistory(local,api){
  const matches=api.filter(w=>local.sides.some(n=>n.toLowerCase()===w.opponentName.toLowerCase())&&Math.abs(w.start-local.start)<=300&&(w.end===null&&local.end===null||w.end!==null&&local.end!==null&&Math.abs(w.end-local.end)<=300));
  return matches.length===1?matches[0]:null;
 }
 function logChains(war,rows){
  const seen=new Set();let count=0,max=0;
  for(const x of rows??[]){
   if(x.at<war.start*1000||x.at>war.end*1000)continue;
   const m=String(x.text??"").match(/^Achieved a chain of ([\d,]+) and [\d,.]+ respect(?:\s+\[view\])?[.!]?$/i);if(!m)continue;
   const k=JSON.stringify([x.at,x.text]);if(seen.has(k))continue;seen.add(k);
   const n=Number(m[1].replace(/,/g,""));if(!Number.isSafeInteger(n)||n<=0)continue;count++;max=Math.max(max,n);
  }
  return {count,max};
 }
 function report(payload,faction,warId){
  const r=payload?.rankedwarreport;
  if(!r||!Array.isArray(r.factions)||r.factions.length!==2||!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<=0||r.end<r.start||r.end>Date.now()/1000+300)throw Error("Select a completed ranked war.");
  if(r.id!==undefined&&r.id!==warId||r.war_id!==undefined&&r.war_id!==warId)throw Error("War ID mismatch");
  const ours=r.factions.find(x=>x.id===faction),enemy=r.factions.find(x=>x.id!==faction);
  if(!ours||!enemy||!Array.isArray(ours.members))throw Error("Own faction not present in report.");
  positive(enemy.id,"opponent");const ids=new Set();
  const members=ours.members.map(x=>{positive(x.id,"member ID");if(ids.has(x.id)||typeof x.name!=="string"||!x.name.trim())throw Error("Invalid report participant");ids.add(x.id);return {id:x.id,name:x.name,reportedHits:int(x.attacks,"report attacks"),reportedScore:Number.isFinite(x.score)?x.score:null};});
  return {warId,faction,opponent:enemy.id,opponentName:String(enemy.name??enemy.id),start:r.start,end:r.end,members,rewards:Array.isArray(ours.rewards?.items)&&ours.rewards.items.every(x=>Number.isSafeInteger(x.id)&&x.id>0&&Number.isSafeInteger(x.quantity)&&x.quantity>0&&typeof x.name==="string")?ours.rewards.items:null};
 }
 function windows(war){
  const jobs=[];
  for(const [kind,from,to] of [["attacks",war.start,war.end],["armory",war.start-172800,war.end]])for(let t=from;t<=to;t+=86400)jobs.push({kind,from:t,to:Math.min(t+86399,to)});
  return jobs;
 }
 function coverage(war,completed){
  const out={};
  for(const [kind,from,to] of [["attacks",war.start,war.end],["armory",war.start-172800,war.end]]){
   const rows=completed.filter(x=>x.kind===kind).sort((a,b)=>a.from-b.from);
   let cursor=from,valid=true;
   for(const r of rows){if(r.from!==cursor||r.to<r.from||r.to>to){valid=false;break;}cursor=r.to+1;}
   out[kind]={covered:cursor-from,total:Math.max(0,to-from+1),complete:valid&&cursor===to+1};
  }
  return out;
 }
 function stockSnapshot(payload,now=Date.now()/1000){
  const rows=payload?.inventory,meta=payload?._metadata;
  if(!Array.isArray(rows)||rows.length>100||meta?.links?.next!==null||meta?.total!==undefined&&meta.total!==rows.length||!Number.isSafeInteger(payload.inventory_timestamp)||payload.inventory_timestamp<=0||payload.inventory_timestamp>now+300||payload.inventory_timestamp<now-600)throw Error("Incomplete or stale drug inventory; enter stock manually.");
  const xanax=rows.filter(x=>x.id===206||String(x.name??"").toLowerCase()==="xanax");
  if(xanax.length!==1||xanax[0].id!==206||String(xanax[0].name).toLowerCase()!=="xanax"||xanax[0].loaned!==null)throw Error("Xanax stock is not unambiguous; enter stock manually.");
  return {stock:int(xanax[0].amount,"Xanax stock"),at:payload.inventory_timestamp};
 }
 function localXanax(war,packet){
  const from=(war.start-172800)*1000,to=war.end*1000;
  if(!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from>to||!Array.isArray(packet?.rows))throw Error("Invalid local war evidence.");
  const rows=packet.rows,byName=new Map(),unresolved=[],native=new Map();
  let oldest=null,newest=null,total=0,prep=0,active=0,windowRows=0;
  for(const r of rows){
   if(!Number.isSafeInteger(r.at)||typeof r.text!=="string")continue;
   oldest=oldest===null?r.at:Math.min(oldest,r.at);newest=newest===null?r.at:Math.max(newest,r.at);
   if(r.at<from||r.at>to)continue;
   if(r.id){if(native.has(r.id)){if(native.get(r.id)!==JSON.stringify([r.at,r.text]))unresolved.push("Conflicting native news ID "+r.id);continue;}native.set(r.id,JSON.stringify([r.at,r.text]));}
   windowRows++;
   const text=r.text.replace(/\s+/g," ").trim(),match=text.match(/^(.+?) used one of the faction['’]s Xanax items[.!]?$/i);
   if(!match){if(/\bXanax\b/i.test(text)&&/\bused\b/i.test(text))unresolved.push(text.slice(0,200));continue;}
   const name=match[1].trim(),k=name.toLowerCase(),row=byName.get(k)??{name,prep:0,active:0,total:0};
   row.total++;total++;if(r.at<war.start*1000){row.prep++;prep++;}else{row.active++;active++;}byName.set(k,row);
  }
  return {from,to,oldest,newest,archiveRows:rows.length,windowRows,atCap:rows.length>=2000,spans:oldest!==null&&oldest<=from&&newest>=to,total,prep,active,byName:[...byName.values()].sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name)),unresolved};
 }
 function reportDiscrepancies(summary){
  return summary.members.filter(m=>(m.reportedHits??0)!==m.hits).map(m=>({id:m.id,name:m.name,report:m.reportedHits??0,calculated:m.hits,unlisted:m.reportedHits===null}));
 }
 // Only a validated completed ranked-war report is authoritative for payouts.
 // Retain the independent attack-derived counts for reconciliation.
 function settlementRows(rows,official){
  return rows.map(m=>({...m,detailHits:m.hits,hits:official?(m.reportedHits??0):m.hits}));
 }
 function page(job,payload){
  const rows=payload?.[job.kind==="attacks"?"attacks":job.kind==="chains"?"chains":"news"];
  if(!Array.isArray(rows)||rows.length>100||!payload._metadata||!payload._metadata.links||!Object.hasOwn(payload._metadata.links,"next"))throw Error("Unexpected "+job.kind+" page/metadata");
  const next=payload._metadata.links.next;if(next!==null&&typeof next!=="string")throw Error("Invalid pagination metadata");
  if(rows.length===100||next){
   if(job.from===job.to)throw Error("Saturated one-second window; coverage incomplete.");
   const mid=Math.floor((job.from+job.to)/2);
   return {rows:[],split:[{...job,to:mid},{...job,from:mid+1}]};
  }
  for(const x of rows){const time=job.kind==="attacks"?x?.ended:job.kind==="chains"?x?.end:x?.timestamp;if(!Number.isSafeInteger(time)||time<job.from||time>job.to||x?.id===null||x?.id===undefined||!String(x.id).trim())throw Error("Unexpected record identity or time window.");}
  return {rows,split:[]};
 }
 const wins=new Set(["Attacked","Mugged","Hospitalized","Arrested","Looted","Special","Bounty"]);
 const outcomes=new Set([...wins,"Stalemate","Escape","Timeout","Assist","Interrupted","None","Lost"]);
 function summarize(war,attacks,news,roster=[]){
  const members=new Map(war.members.map(x=>[x.id,{...x,hits:0,assists:0,respect:0,xanax:0,losses:0,attempts:0}]));
  const names=new Map(),issues=[],seen=new Map(),unassigned=new Map();let maxChain=0;
  const putName=(id,name)=>{const k=String(name).trim().toLowerCase();if(!names.has(k))names.set(k,new Set());names.get(k).add(id);};
  for(const x of [...war.members,...roster])if(Number.isSafeInteger(x.id)&&x.id>0&&x.name)putName(x.id,x.name);
  const get=(id,name)=>{if(!members.has(id))members.set(id,{id,name,reportedHits:null,reportedScore:null,hits:0,assists:0,respect:0,xanax:0,losses:0,attempts:0});return members.get(id);};
  for(const x of attacks){
   const k=String(x.id),signature=JSON.stringify(x);if(seen.has(k)){if(seen.get(k)!==signature)issues.push("Conflicting attack ID "+k);continue;}seen.set(k,signature);
   if(!Number.isSafeInteger(x.ended)){issues.push("Missing attack end time "+k);continue;}
   if(x.ended<war.start||x.ended>war.end||x.is_ranked_war!==true)continue;
   if(x.defender?.faction?.id!==war.opponent){if(!x.defender?.faction?.id)issues.push("Unidentified war defender "+k);continue;}
   if(x.attacker?.faction?.id!==war.faction){if(!x.attacker)issues.push("Unidentified outgoing war attack "+k);continue;}
   const id=x.attacker.id;if(!Number.isSafeInteger(id)||id<=0||!outcomes.has(x.result)||!Number.isFinite(x.respect_gain)||x.respect_gain<0){issues.push("Unresolved war attack "+k);continue;}
   const m=get(id,String(x.attacker.name??id));putName(id,m.name);
   m.attempts++;if(Number.isSafeInteger(x.chain)&&x.chain>0)maxChain=Math.max(maxChain,x.chain);
   if(x.result==="Lost"){m.losses++;continue;}
   if(x.result==="Assist"&&x.is_interrupted!==true){m.assists++;m.respect+=x.respect_gain;continue;}
   // Ranked-war flag also covers unsuccessful attempts; only wins are hits.
   if(["Assist","Interrupted","None"].includes(x.result)||x.is_interrupted===true){issues.push("Review non-finished attack "+k+" ("+x.result+")");continue;}
   if(!wins.has(x.result))continue;
   m.hits++;m.respect+=x.respect_gain;
  }
  seen.clear();let totalXanax=0,unassignedXanax=0;
  for(const x of news){
   const k=String(x.id),signature=JSON.stringify(x);if(seen.has(k)){if(seen.get(k)!==signature)issues.push("Conflicting armory ID "+k);continue;}seen.set(k,signature);
   if(x.timestamp<war.start-172800||x.timestamp>war.end)continue;
   const text=String(x.text??"").replace(/\s+/g," ").trim();
   const match=text.match(/^(.+?) used one of the faction['’]s Xanax items[.!]?$/i);
   if(!match){if(/\bXanax\b/i.test(text)&&/\bused\b/i.test(text))issues.push("Review Xanax wording: "+text.slice(0,200));continue;}
   totalXanax++;
   const ids=names.get(match[1].trim().toLowerCase());
   if(ids?.size!==1){unassignedXanax++;issues.push("Unassigned Xanax: "+match[1]);const name=match[1].trim(),k=name.toLowerCase(),row=unassigned.get(k)??{id:null,name,hits:0,assists:0,losses:0,attempts:0,respect:0,xanax:0,reportedHits:null};row.xanax++;unassigned.set(k,row);continue;}
   const id=[...ids][0];get(id,match[1]).xanax++;
  }
  return {members:[...members.values()].sort((a,b)=>b.hits-a.hits||a.id-b.id),unassigned:[...unassigned.values()],totalXanax,unassignedXanax,issues,maxChain};
 }
 // Resolve adjustment recipients against a current, verified own-faction roster.
 function combatSummary(war,attacks=[],chains=[],done=[],mainNews=[],official=false){
  const summary=summarize(war,attacks,[]);
  const rows=settlementRows(summary.members,official),attacksComplete=coverage(war,done).attacks.complete;
  const knownAttacks=attacksComplete||attacks.length>0;
  const unique=new Map(chains.map(x=>[String(x.id),x]));
  const chainComplete=coverage(war,done.map(x=>({...x,kind:x.kind==="chains"?"attacks":"ignore"}))).attacks.complete;
  const logged=logChains(war,mainNews);
  // News and API may describe the same chains. Never add their counts.
  const count=chainComplete?unique.size:Math.max(unique.size,logged.count)||null;
  const max=Math.max(summary.maxChain,logged.max,...[...unique.values()].map(x=>Number.isSafeInteger(x.chain)?x.chain:0));
  const sum=k=>rows.reduce((n,x)=>n+(x[k]??0),0);
  return {hits:official||knownAttacks?sum("hits"):null,participants:official||knownAttacks?rows.filter(x=>x.attempts>0||x.reportedHits>0).length:null,chains:count,maxChain:chainComplete||max>0?max:null,respect:knownAttacks?sum("respect"):null,assists:knownAttacks?sum("assists"):null,energy:knownAttacks?sum("attempts")*25:null,official,attacksComplete,chainComplete,knownAttacks};
 }
 // Observed milestone candidates only. A completed chain list is not a bonus report.
 const milestones=new Set([10,25,50,100,250,500,1000,2500,5000,10000,25000,50000,100000]);
 function milestoneEvidence(war,attacks=[],chains=[],done=[]){
  const validId=v=>Number.isSafeInteger(v)&&v>0||typeof v==="string"&&/^[1-9][0-9]{0,19}$/.test(v);
  const validTime=v=>Number.isSafeInteger(v)&&v>0;
  if(!war||!validTime(war.start)||!validTime(war.end)||war.end<war.start||!validId(war.faction))return null;
  const unique=(rows,project)=>{
   const map=new Map(),conflicts=new Set();
   for(const raw of rows){if(!validId(raw?.id))continue;const k=String(raw.id),r=project(raw),sig=JSON.stringify(r);if(map.has(k)&&map.get(k).sig!==sig)conflicts.add(k);else map.set(k,{r,sig});}
   return {rows:[...map].filter(([k])=>!conflicts.has(k)).map(([,v])=>v.r),conflicts:conflicts.size};
  };
  const a=unique(attacks,x=>({id:String(x.id),at:x.ended,chain:x.chain,result:x.result,interrupted:x.is_interrupted,ranked:x.is_ranked_war,attacker:x.attacker?.id,name:x.attacker?.name,faction:x.attacker?.faction?.id,defenderFaction:x.defender?.faction?.id,respect:x.respect_gain}));
  const c=unique(chains,x=>({id:String(x.id),start:x.start,end:x.end,length:x.chain}));
  const validChains=c.rows.filter(x=>validTime(x.start)&&validTime(x.end)&&x.end>=x.start&&Number.isSafeInteger(x.length)&&x.length>0&&x.end>=war.start&&x.start<=war.end);
  const rows=[];
  for(const x of a.rows){
   if(!validTime(x.at)||x.at<war.start||x.at>war.end||x.faction!==war.faction||!validId(x.attacker)||!milestones.has(x.chain)||!["Attacked","Mugged","Hospitalized"].includes(x.result)||x.interrupted===true)continue;
   const matches=validChains.filter(q=>q.start<=x.at&&q.end>=x.at&&q.length>=x.chain);
   const kind=x.ranked===true&&x.defenderFaction===war.opponent?"Ranked matchup":x.ranked===false?"Non-ranked":"Unclassified";
   rows.push({...x,kind,chainId:matches.length===1?matches[0].id:null,match:matches.length===1?"Matched window":matches.length?"Overlapping windows":"No matching window",bonusVerified:false});
  }
  const keys=new Map();for(const x of rows)if(x.chainId!==null){const k=x.chainId+":"+x.chain;keys.set(k,(keys.get(k)??0)+1);}
  for(const x of rows)if(x.chainId!==null&&keys.get(x.chainId+":"+x.chain)>1){x.match="Competing milestone attacks";x.chainId=null;}
  rows.sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id));
  const cv=coverage(war,done),chainCoverage=coverage(war,done.map(x=>({...x,kind:x.kind==="chains"?"attacks":"ignore"}))).attacks;
  return {rows,matched:rows.filter(x=>x.chainId!==null).length,unmatched:rows.filter(x=>x.chainId===null).length,attackConflicts:a.conflicts,chainConflicts:c.conflicts,invalidChains:c.rows.length-validChains.length,attacksComplete:cv.attacks.complete,chainsComplete:chainCoverage.complete,verifiedBonuses:null,chainRows:validChains.sort((a,b)=>b.end-a.end||a.id.localeCompare(b.id))};
 }
 // Compare the selected completed report to observed detailed hits only.
 function historicalContributions(war,attacks=[],done=[]){
  if(!war||war.provisional||!Array.isArray(war.members)||!war.members.every(x=>Number.isSafeInteger(x.reportedHits)&&x.reportedHits>=0))return null;
  const s=summarize(war,attacks,[]),complete=coverage(war,done).attacks.complete,known=complete||attacks.length>0;
  const rows=s.members.map(m=>({id:m.id,name:m.name,officialHits:m.reportedHits??null,score:m.reportedScore??null,observedHits:known&&(complete||m.attempts>0)?m.hits:null,attempts:known&&(complete||m.attempts>0)?m.attempts:null,assists:known&&(complete||m.attempts>0)?m.assists:null,observedRespect:known&&(complete||m.attempts>0)?m.respect:null})).map(m=>({...m,difference:complete&&s.issues.length===0&&m.officialHits!==null&&m.observedHits!==null?m.observedHits-m.officialHits:null})).sort((a,b)=>(b.officialHits??-1)-(a.officialHits??-1)||a.id-b.id);
  return {rows,complete,known,issues:s.issues.length,reportedParticipants:war.members.filter(m=>m.reportedHits>0).length,observedParticipants:known?s.members.filter(m=>m.attempts>0).length:null};
 }
 function adjustmentRecipients(rows){
  const ids=new Map(),duplicates=new Set();
  for(const x of Array.isArray(rows)?rows:[]){
   if(!Number.isSafeInteger(x?.id)||x.id<=0||typeof x.name!=="string"||!x.name.trim())continue;
   if(ids.has(x.id)){duplicates.add(x.id);continue;}ids.set(x.id,{id:x.id,name:x.name});
  }
  for(const id of duplicates)ids.delete(id);
  return [...ids.values()].sort((a,b)=>a.name.localeCompare(b.name)||a.id-b.id);
 }
 function validateAdjustments(adjustments,roster){
  const valid=new Map(adjustmentRecipients(roster).map(x=>[x.id,x]));
  return adjustments.map(a=>{
   const amount=int(Number(a.amount),"adjustment amount"),id=typeof a.to==="number"?a.to:/^[1-9]\d*$/.test(String(a.to??""))?Number(a.to):null;
   const recipient=valid.get(id);
   if((amount>0||a.to)&&!recipient)throw Error("Select a verified faction member for each adjustment.");
   if(amount>0&&!String(a.why??"").trim())throw Error("Enter an adjustment reason.");
   return {...a,amount,to:recipient?String(recipient.id):"",recipientId:recipient?.id??null,recipientName:recipient?.name??null};
  });
 }
 function pay({gross,taxBps,adjustments,members}){
  int(gross,"gross");int(taxBps,"tax");if(taxBps>10000)throw Error("Tax exceeds 100%");
  let deductions=0;for(const a of adjustments){const amount=int(a.amount,"adjustment amount");if(amount&&(!String(a.to??"").trim()||!String(a.why??"").trim()))throw Error("Adjustment needs recipient and reason.");deductions=add(deductions,amount,"adjustments");}
  if(deductions>gross)throw Error("Adjustments exceed gross.");
  const net=gross-deductions,cut=Number(BigInt(net)*BigInt(taxBps)/10000n),pool=net-cut;
  const weights=members.map(x=>({id:String(positive(x.id,"member ID")),weight:int(x.hits,"eligible hits")}));
  const totalHits=weights.reduce((n,x)=>add(n,x.weight,"hits"),0);
  const amounts=tornFactionManagementModel.allocate(pool,weights);
  const factionAmounts=tornFactionManagementModel.allocate(cut,weights);
  return {net,cut,pool,deductions,totalHits,perHit:totalHits?pool/totalHits:null,members:members.map((x,i)=>({...x,payout:amounts[i].amount,factionEarned:factionAmounts[i].amount}))};
 }
 // Usage valuation is separate from actual stock replenishment and player payout.
 // Draft economics from existing payout result; usage is a valuation, not a cash debit.
 function profitabilityReview(gross,payout,used,price,{official=false,armoryComplete=false}={}){
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  if(!valid(gross)||!payout||![payout.cut,payout.pool,payout.deductions,payout.totalHits].every(valid)||BigInt(payout.cut)+BigInt(payout.pool)+BigInt(payout.deductions)!==BigInt(gross))return null;
  const u=usageProfit(payout.cut,used,price);
  return {gross,deductions:payout.deductions,factionCut:payout.cut,playerPool:payout.pool,hits:payout.totalHits,usage:u?.usage??null,netAfterUsage:u?.profit??null,margin:gross>0&&u?100*u.profit/gross:null,grossPerHit:payout.totalHits>0?gross/payout.totalHits:null,usagePerHit:payout.totalHits>0&&u?u.usage/payout.totalHits:null,netPerHit:payout.totalHits>0&&u?u.profit/payout.totalHits:null,official:official===true,armoryComplete:armoryComplete===true};
 }
 function memberEconomics(member,settled,knownArmory,price){
  const xanax=knownArmory?int(member.xanax,"member Xanax count"):null;
  const xanaxValue=xanax===null||price===null||price===undefined?null:mul(xanax,int(price,"Xanax price"),"Xanax value");
  const factionEarned=settled===null||settled===undefined?null:int(settled,"member faction earnings");
  return {xanax,xanaxValue,factionEarned,factionProfit:factionEarned===null||xanaxValue===null?null:factionEarned-xanaxValue};
 }
 function marketPrice(payload,id){
  const raw=payload?.items??payload?.data?.items??payload?.payload?.items;
  const rows=Array.isArray(raw)?raw:Object.entries(raw??{}).map(([id,x])=>({...x,id:x.id??id}));
  const item=rows.find(x=>Number(x.id)===id),v=item?.market_value??item?.value?.market_price??item?.value?.market_value??item?.market_price;
  return Number.isSafeInteger(v)&&v>0?v:null;
 }
 function cacheValue(rewards,catalog){
  if(!Array.isArray(rewards))return null;let sum=0;
  for(const x of rewards.filter(x=>/\bCache$/i.test(x.name))){const price=marketPrice(catalog,x.id);if(price===null)return null;sum=add(sum,mul(x.quantity,price,"cache value"),"cache total");}return sum;
 }
 function usageProfit(cut,used,price){
  if(!Number.isSafeInteger(cut)||cut<0||!Number.isSafeInteger(used)||used<0)return null;
  if(used===0)return {usage:0,profit:cut};
  if(!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(used*price))return null;
  return {usage:used*price,profit:cut-used*price};
 }
 function allocateProfit(profit,budgets){
  if(!Number.isSafeInteger(profit)||profit<0)throw Error("Faction profit does not cover allocations.");
  const ids=new Set();let allocated=0;
  const allocations=budgets.map(b=>{
   if(!b.id||ids.has(b.id)||!String(b.name??"").trim())throw Error("Invalid budget account");ids.add(b.id);
   const value=int(b.value,"budget allocation");
   if(b.mode==="percent"&&value>10000||!["percent","flat"].includes(b.mode))throw Error("Invalid allocation mode or percentage");
   const amount=b.mode==="flat"?value:Number(BigInt(profit)*BigInt(value)/10000n);
   allocated=add(allocated,amount,"budget total");return {...b,amount};
  });
  if(allocated>profit)throw Error("Budget allocations exceed net faction profit.");
  return {available:profit,allocations,reserve:profit-allocated};
 }
 // Earmarks are based on the estimated cost. The full remaining faction cut
 // belongs to General; actual spending and cost variance affect only General.
 function allocateWithGeneral(cut,estimated,budgets,actual=null){
  int(cut,"faction cut");int(estimated,"estimated Xanax cost");
  if(actual!==null)int(actual,"actual Xanax cost");
  if(budgets.some(b=>/^(?:general(?: funds)?|xanax)$/i.test(String(b.name??"").trim())))throw Error("General Funds and Xanax are reserved; Xanax is funded by General.");
  const a=allocateProfit(cut-estimated,budgets);
  const generalCredit=add(a.reserve,estimated,"General Funds credit");
  return {...a,estimated,allocated:a.available-a.reserve,generalCredit,actual,variance:actual===null?null:estimated-actual,generalNet:actual===null?a.reserve:generalCredit-actual};
 }
 function endMarketSample(war,catalog,at,now=Date.now()){
  if(!war||war.provisional||!Number.isSafeInteger(war.end)||war.end<=0||!Number.isSafeInteger(at)||at<=0||at>now||war.end*1000>now||at>war.end*1000||war.end*1000-at>900000)return null;
  const value=cacheValue(war.rewards,catalog);
  return Number.isSafeInteger(value)&&value>=0?{value,end:war.end,at,source:"near-end catalog"}:null;
 }
 function saleComparison(gross,sample){
  const total=Number.isSafeInteger(sample?.value)&&sample.value>=0?sample.value:null;
  return {total,commission:total!==null&&Number.isSafeInteger(gross)&&gross>=0?total-gross:null};
 }
 function calculate({gross,taxBps,adjustments,members,stock,unitPrice,budgets}){
  int(gross,"gross");int(taxBps,"tax");if(taxBps>10000)throw Error("Tax exceeds 100%");
  let deductions=0;
  for(const a of adjustments){if(!String(a.to??"").trim()||!String(a.why??"").trim())throw Error("Each adjustment needs recipient and reason.");deductions=add(deductions,int(a.amount,"adjustment amount"),"adjustments");}
  if(deductions>gross)throw Error("Adjustments exceed gross.");
  const net=gross-deductions,cut=Number(BigInt(net)*BigInt(taxBps)/10000n),pool=net-cut;
  int(stock,"current Xanax stock");int(unitPrice,"Xanax unit price");const needed=Math.max(0,250-stock),restock=mul(needed,unitPrice,"restock cost");
  if(needed&&unitPrice===0)throw Error("Enter Xanax replacement price.");
  if(restock>cut)throw Error("Faction share does not cover Xanax restock (short "+(restock-cut)+").");
  const available=cut-restock;
  const weights=members.map(m=>({id:String(positive(m.id,"member ID")),weight:int(m.hits,"eligible hits")}));
  const totalHits=weights.reduce((n,x)=>add(n,x.weight,"total hits"),0);
  const amounts=tornFactionManagementModel.allocate(pool,weights);
  const paid=members.map((m,i)=>({...m,payout:amounts[i].amount}));
  const ids=new Set();let allocated=0;
  const allocations=budgets.map(b=>{
   if(!b.id||ids.has(b.id)||!String(b.name??"").trim())throw Error("Invalid budget account");ids.add(b.id);
   const value=int(b.value,"budget allocation");
   if(b.mode==="percent"&&value>10000||!["percent","flat"].includes(b.mode))throw Error("Invalid allocation mode or percentage");
   const amount=b.mode==="flat"?value:Number(BigInt(available)*BigInt(value)/10000n);
   allocated=add(allocated,amount,"budget total");
   return {...b,amount};
  });
  if(allocated>available)throw Error("Budget allocations exceed remaining faction funds.");
  return {gross,deductions,net,cut,pool,totalHits,perHit:totalHits?pool/totalHits:0,needed,restock,available,allocations,reserve:available-allocated,members:paid};
 }
 return {history,logHistory,matchHistory,logChains,combatSummary,milestoneEvidence,historicalContributions,report,windows,coverage,stockSnapshot,localXanax,reportDiscrepancies,settlementRows,page,summarize,calculate,pay,profitabilityReview,memberEconomics,marketPrice,cacheValue,usageProfit,allocateProfit,allocateWithGeneral,endMarketSample,saleComparison,adjustmentRecipients,validateAdjustments};
})();
if(typeof module!=="undefined")module.exports=tornWarSettlement;
