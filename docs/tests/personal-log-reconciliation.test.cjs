"use strict";
const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const source=fs.readFileSync(path.join(__dirname,"..","log-guide.js"),"utf8");
const mod=new Function("window","document",source+"\nreturn tornLogGuide;")({addEventListener:()=>{}},{addEventListener:()=>{}});
const now=Date.UTC(2026,11,1,23,4),at=Date.UTC(2026,11,1,22,47,41);
const make=(id,category,title,data={},stamp=at)=>({id,timestamp:stamp/1000,details:{category,title},data});
const api=mod.decodeApiPage({log:[
make("1","Gym","Gym train defense",{gym:18}),
make("2","Drugs","Item use xanax",{item:206},at-7000),
make("3","Gym","Gym train strength",{gym:18},at-1002000),
make("4","Crimes","Crime success",{nerve:2},at-1000000),
make("5","Crimes","Crime success burglary scout target",{nerve:3},at-1001000),
make("6","Crimes","Crime fail (new)",{nerve:2},at-1003000)
]},now).rows;
const dom=[
{at,text:"You used 250 energy and 125 happiness training your defense 25 times in Gun Shop increasing it by 10,888.05 to 841,270.83"},
{at:at-7000,text:"You used some Xanax gaining 250 energy and 75 happiness"},
{at:at-1002000,text:"You used 90 energy and 45 happiness training your strength 9 times in Gun Shop increasing it by 1,215.54 to 209,289.39"},
{at:at-1000000,text:"You used 2 nerve successfully casing a dentists office"},
{at:at-1001000,text:"You used 3 nerve successfully scouting for a commercial burglary target finding a Dentists Office"},
{at:at-1003000,text:"You used 2 nerve and failed casing a barbershop"}];
const rows=mod.unifiedRows(dom,api);
assert.equal(rows.length,6);assert.equal(rows.every(x=>x.source==="both"),true);assert.equal(rows[0].text,dom[0].text);assert.equal(rows[0].apiId,"1");
assert.equal(api[0].text,"You trained defense at gym #18.");assert.equal(api[1].text,"You used Xanax.");assert.equal(api[3].text,"You successfully completed a crime using 2 nerve.");
assert.equal(mod.unifiedRows([dom[0]],[{...api[0],data:{energy:150}}]).length,2);
assert.equal(mod.unifiedRows([{...dom[0],at:at-1000}],[api[0]]).length,2);
assert.equal(mod.unifiedRows([dom[0],dom[0]],[api[0]]).length,3);
assert.equal(mod.unifiedRows([dom[0]],[api[0],{...api[0],id:"other"}]).length,3);
assert.equal(mod.unifiedRows([dom[0],dom[0]],[api[0],{...api[0],id:"other"}]).every(x=>x.possibleOverlap),true);
assert.equal(mod.unifiedRows([{...dom[3],at}],[api[0]]).length,2);
assert.equal(mod.unifiedRows([{...dom[5],at:api[3].at}],[api[3]]).length,2);
assert.equal(mod.unifiedRows([{...dom[4],at:api[3].at}],[api[3]]).length,2);
assert.equal(mod.unifiedRows([],api).length,6);assert.equal(mod.unifiedRows(dom,[]).length,6);
assert.equal(mod.unifiedRows([{at,text:"Unknown same text"}],[{id:"x",at,title:"Unknown",category:"Unknown",data:{},text:"Unknown same text"}]).length,2);
assert.equal(mod.decodeApiPage({log:[make("a","Other","Unknown action",{item:4,password:"secret",item_name:"API key secret"})]},now).rows[0].text,"Unknown action (Item: 4)");
console.log("Personal log reconciliation: screenshot gym/Xanax/crime pairs, readable API summaries, conflicting values, ambiguity, distinct events, missing data and sensitive fields passed.");
