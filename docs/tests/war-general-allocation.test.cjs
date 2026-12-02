"use strict";
const assert=require("node:assert/strict");
global.tornFactionManagementModel=require("../faction-management-model.js");
const M=require("../war-settlement.js");
const budgets=[{id:"a",name:"Events",mode:"percent",value:5000},{id:"b",name:"Medical",mode:"flat",value:20000000}];
const cut=348000000,estimate=162310148;
const a=M.allocateWithGeneral(cut,estimate,budgets);
assert.equal(a.available,185689852);
assert.equal(a.allocated,112844926);
assert.equal(a.reserve,72844926);
assert.equal(a.generalCredit,235155074);
assert.equal(a.generalNet,72844926);
assert.equal(a.variance,null);
for(const actual of [150000000,180000000,0,300000000]){
 const b=M.allocateWithGeneral(cut,estimate,budgets,actual);
 assert.equal(b.allocated,a.allocated);
 assert.equal(b.allocations[0].amount,a.allocations[0].amount);
 assert.equal(b.allocations[1].amount,a.allocations[1].amount);
 assert.equal(b.variance,estimate-actual);
 assert.equal(b.generalNet,a.reserve+b.variance);
 assert.equal(b.generalNet+b.allocated+actual,cut);
}
assert.throws(()=>M.allocateWithGeneral(100,101,[]),/profit/);
assert.throws(()=>M.allocateWithGeneral(100,10,[{id:"a",name:"General Funds",mode:"flat",value:1}]),/reserved/);
assert.throws(()=>M.allocateWithGeneral(100,10,[{id:"a",name:"Xanax",mode:"flat",value:1}]),/reserved/);
assert.throws(()=>M.allocateWithGeneral(100,10,[{id:"a",name:"Events",mode:"flat",value:91}]),/exceed/);
assert.equal(M.allocateWithGeneral(100,10,[]).generalCredit,100);
console.log("General Funds absorbs Xanax cost variance without changing earmarks.");
