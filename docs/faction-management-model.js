"use strict";
// Isolated design prototype: no DOM, storage, network, key access or settlement.
const tornFactionManagementModel=(()=>{
  const integer=(x,name)=>{if(!Number.isSafeInteger(x)||x<0)throw Error("Invalid "+name);return BigInt(x);};
  function allocate(amount,rows){
    const total=integer(amount,"amount");
    if(!Array.isArray(rows)||new Set(rows.map(x=>x.id)).size!==rows.length||rows.some(x=>typeof x.id!=="string"||!x.id))throw Error("Invalid allocation IDs");
    const weights=rows.map(x=>({...x,w:integer(x.weight,"weight")}));
    const denominator=weights.reduce((s,x)=>s+x.w,0n);
    if(total>0n&&denominator===0n)throw Error("Unallocated pool");
    const result=weights.map(x=>({id:x.id,amount:denominator?total*x.w/denominator:0n,remainder:denominator?total*x.w%denominator:0n}));
    let left=total-result.reduce((s,x)=>s+x.amount,0n);
    const tie=(a,b)=>/^[1-9]\d*$/.test(a)&&/^[1-9]\d*$/.test(b)?(BigInt(a)<BigInt(b)?-1:BigInt(a)>BigInt(b)?1:0):a<b?-1:a>b?1:0;
    const ranked=[...result].sort((a,b)=>a.remainder>b.remainder?-1:a.remainder<b.remainder?1:tie(a.id,b.id));
    for(const x of ranked){if(left===0n)break;x.amount++;left--;}
    return result.map(x=>({id:x.id,amount:Number(x.amount)}));
  }
  function payoutPreview({gross,expenses,cutBps,cutBase,budgets,members}){
    const G=integer(gross,"gross"),E=integer(expenses,"expenses"),B=integer(cutBps,"cut basis points");
    if(E>G||B>10000n||!["gross","net"].includes(cutBase))throw Error("Invalid policy or expenses");
    if(!Array.isArray(budgets)||budgets.reduce((s,x)=>s+integer(x.weight,"budget weight"),0n)!==10000n)throw Error("Budget split must total 100%");
    const cut=(cutBase==="gross"?G:G-E)*B/10000n,pool=G-E-cut;
    if(pool<0n)throw Error("Expenses and cut exceed proceeds");
    return {gross,expenses,cut:Number(cut),pool:Number(pool),budgets:allocate(Number(cut),budgets),members:allocate(Number(pool),members)};
  }
  // Each granted capability must be a verified restricted selection result,
  // never a role label, membership value or cached prior connection.
  function capabilities(context,grants,now){
    const out={management:false,attacks:false,armory:false,treasury:false};
    if(!context||!Number.isSafeInteger(context.owner)||context.owner<=0||!Number.isSafeInteger(context.faction)||context.faction<=0||typeof context.connection!=="string"||!context.connection||!Number.isFinite(now))return out;
    for(const key of ["management","attacks","armory","treasury"]){
      const g=grants?.[key];
      if(g?.verified===true&&g.owner===context.owner&&g.faction===context.faction&&g.connection===context.connection&&Number.isFinite(g.at)&&g.at<=now&&Number.isFinite(g.expires)&&g.expires>now&&g.expires-g.at<=300000)out[key]=true;
    }
    out.management=Object.values(out).some(Boolean);
    return out;
  }
  // Read-only adapter for the actual GET /api/budget and GET /api/torn
  // response shapes. This is not an authorization boundary: the caller
  // must obtain these from an authenticated, verified Ledger session.
  // Never send this preview to the legacy deposit endpoint as settlement.
  function ledgerWarPreview({factionId,warId,budget,warStatus,gross,taxBpsOverride}){
    const positive=(x,name)=>{if(!Number.isSafeInteger(x)||x<=0)throw Error("Invalid "+name);return x;};
    positive(factionId,"faction ID");positive(warId,"war ID");
    if(budget?.faction?.id!==factionId)throw Error("Ledger faction mismatch");
    if(!Array.isArray(budget.accounts)||!Array.isArray(budget.policies)||!Array.isArray(warStatus?.pendingWars))throw Error("Incomplete Ledger snapshot");
    const matches=warStatus.pendingWars.filter(x=>x?.warId===warId);
    if(matches.length!==1||matches[0].factionId!==factionId||matches[0].status!=="pending")throw Error("War is not a unique pending war in this faction");
    const war=matches[0],policies=budget.policies.filter(x=>x?.sourceKey==="war");
    if(policies.length!==1)throw Error("Missing or ambiguous war policy");
    const policy=policies[0];
    for(const bps of [policy.taxBps,war.reviewedTaxBps]){integer(bps,"Ledger tax basis points");if(bps>10000)throw Error("Invalid Ledger tax");}
    // Existing pending-war review rate overrides the general policy. An
    // explicit override or reviewed amount is a draft, not an approval.
    const cutBps=taxBpsOverride??war.reviewedTaxBps;
    positive(gross,"reviewed gross proceeds");
    if(!Array.isArray(war.members))throw Error("Missing war participants");
    const allMembers=war.members.map(x=>{
      positive(x.id,"member ID");integer(x.attacks,"attacks");
      if(typeof x.name!=="string"||!x.name.trim())throw Error("Missing member name");
      return {id:String(x.id),name:x.name,weight:x.attacks};
    });
    if(new Set(allMembers.map(x=>x.id)).size!==allMembers.length)throw Error("Duplicate war participant");
    const members=allMembers.filter(x=>x.weight>0);
    const budgets=budget.accounts.map(x=>{
      positive(x.id,"account ID");integer(x.balance,"account balance");
      if(typeof x.name!=="string"||!x.name.trim())throw Error("Missing account name");
      return {id:String(x.id),name:x.name,weight:x.allocationBps};
    });
    const preview=payoutPreview({gross,expenses:0,cutBps,cutBase:"gross",budgets,members});
    return {factionId,warId,mode:"legacy-attack-count",cutBase:"gross",cutBps,policyTaxBps:policy.taxBps,reviewOnly:true,...preview,
      budgets:preview.budgets.map((x,i)=>({...x,name:budgets[i].name})),
      members:preview.members.map((x,i)=>({...x,name:members[i].name,attacks:members[i].weight}))};
  }
  // Input is reconciled, mutually exclusive successful-hit buckets, not
  // raw attack rows or official aggregate counts mixed with individual rows.
  // respectMilli = nonnegative earned respect in thousandths; no floats.
  // Assist value is a fraction of one full hit, never counted twice.
  function warPayoutWeights({mode,hitWeightsBps,assists,members}){
    if(!["hits","respect"].includes(mode)||!hitWeightsBps||!assists||typeof assists.enabled!=="boolean"||!Array.isArray(members))throw Error("Invalid war policy");
    const categories=["war","chain","outside"],bps=(v,label)=>{const n=integer(v,label);if(n>10000n)throw Error("Percentage exceeds 100%");return n;};
    const weights=Object.fromEntries(categories.map(k=>[k,bps(hitWeightsBps[k],k+" weight")]));
    const assistBps=bps(assists.valueBps,"assist percentage");
    if(mode==="respect"&&assists.enabled&&assistBps>0n&&!["average-war-hit","fixed"].includes(assists.respectReference))throw Error("Choose respect reference for assists");
    const ids=new Set();
    const rows=members.map(m=>{
      if(!Number.isSafeInteger(m.id)||m.id<=0||ids.has(m.id))throw Error("Invalid or duplicate member ID");
      ids.add(m.id);
      const buckets=Object.fromEntries(categories.map(k=>{
        const v=m[k];if(!v)throw Error("Missing reconciled "+k+" bucket");
        const hits=integer(v.hits,k+" hits");
        const respect=mode==="respect"?integer(v.respectMilli,k+" earned respect"):0n;
        if(hits===0n&&respect>0n)throw Error("Respect without a successful hit");
        return [k,{hits,respect}];
      }));
      return {id:String(m.id),buckets,assists:integer(m.assists,"assists")};
    });
    const paidAssists=assists.enabled&&assistBps>0n&&rows.some(m=>m.assists>0n);
    let denominator=1n,reference=mode==="hits"?1n:0n;
    if(mode==="respect"&&paidAssists){
      if(assists.respectReference==="fixed"){
        reference=integer(assists.fixedRespectMilli,"fixed respect per hit");
        if(reference<=0n)throw Error("Fixed respect reference must be positive");
      }else{
        denominator=rows.reduce((s,m)=>s+m.buckets.war.hits,0n);
        reference=rows.reduce((s,m)=>s+m.buckets.war.respect,0n);
        if(denominator<=0n||reference<=0n||weights.war===0n)throw Error("No eligible war hit respect reference");
      }
    }
    const scored=rows.map(m=>{
      const base=categories.reduce((s,k)=>s+m.buckets[k][mode==="hits"?"hits":"respect"]*weights[k],0n)*denominator;
      const assist=assists.enabled?m.assists*assistBps*reference:0n;
      return {id:m.id,score:base+assist};
    });
    // Reduce rational integer weights by GCD, then verify safe conversion.
    const gcd=(a,b)=>{while(b){const t=a%b;a=b;b=t;}return a;};
    const divisor=scored.reduce((g,m)=>gcd(g,m.score),0n)||1n;
    return scored.map(m=>{
      const w=m.score/divisor;if(w>BigInt(Number.MAX_SAFE_INTEGER))throw Error("Weight exceeds safe integer range");
      return {id:m.id,weight:Number(w)};
    });
  }
  return {allocate,payoutPreview,capabilities,ledgerWarPreview,warPayoutWeights};
})();
if(typeof module!=="undefined")module.exports=tornFactionManagementModel;
