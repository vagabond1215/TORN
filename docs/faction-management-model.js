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
    const ranked=[...result].sort((a,b)=>a.remainder>b.remainder?-1:a.remainder<b.remainder?1:a.id<b.id?-1:a.id>b.id?1:0);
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
  return {allocate,payoutPreview,capabilities};
})();
if(typeof module!=="undefined")module.exports=tornFactionManagementModel;
