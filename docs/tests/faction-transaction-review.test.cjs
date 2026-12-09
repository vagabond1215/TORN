"use strict";
const assert=require("node:assert/strict"),M=require("../faction-ledger-model.js");
const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)},s={owner:1,faction:2},q={warId:50,end:100,rulesAt:200,pool:1000,rows:[{name:"Armory",amount:500}]};
M.saveWarEarmark(store,s,q,[],1000);
const review={key:'["giveFunds","a"]',text:"Observed withdrawal",at:1000,category:"Fund withdrawal",note:"Armory supply purchase",account:"Armory",amount:100,reviewedAt:2000,release:100};
assert.equal(M.saveReview(store,s,review,[],900),"reviewed");
assert.equal(M.warAmounts(M.readWarEarmarks(store,s),M.readReviews(store,s))[0].amount,400);
assert.equal(M.earmarks(900,M.warAmounts(M.readWarEarmarks(store,s),M.readReviews(store,s))).general,500);
assert.equal(M.saveReview(store,s,{...review,reviewedAt:3000},[],900),"reviewed");
assert.equal(M.readReviews(store,s).length,1);
assert.throws(()=>M.saveReview(store,s,{...review,note:"changed"},[],900),/already reviewed/);
assert.throws(()=>M.saveReview(store,s,{...review,key:'["giveFunds","b"]',amount:401,release:401},[],900),/exceeds/);
assert.equal(M.readReviews(store,{...s,owner:3}).length,0);
M.saveWarEarmark(store,s,{...q,warId:51,rows:[{name:"Armory",amount:50}]},[],900);
assert.equal(M.readReviews(store,s).length,1);
assert.equal(M.warAmounts(M.readWarEarmarks(store,s),M.readReviews(store,s))[0].amount,450);
const general={...review,key:'["giveFunds","c"]',account:"General",release:0,category:"War payout"};
M.saveReview(store,s,general,[],800);
assert.equal(M.earmarks(800,M.warAmounts(M.readWarEarmarks(store,s),M.readReviews(store,s))).general,350);
assert.throws(()=>M.saveReview(store,s,{...review,key:'["giveFunds","d"]',note:""},[],800),/Invalid/);
assert.throws(()=>M.saveReview(store,s,{...review,key:'["giveFunds","d"]',category:"War payout"},[],800),/Invalid/);
assert.throws(()=>M.saveReview(store,s,{...review,key:'["giveFunds","d"]'},[],null),/Complete/);
console.log("Categorized reviews release named earmarks once; observed cash is never booked again.");

assert.equal(M.saveReview(store,s,{...review,key:'["depositFunds","a"]'},[],800),"reviewed");assert.equal(M.readReviews(store,s).length,2);

const deposit={...general,key:'["depositFunds","person"]',category:"Player deposit",account:"Player account",release:0};
assert.equal(M.saveReview(store,s,deposit,[],800),"reviewed");assert.throws(()=>M.saveReview(store,s,{...deposit,key:'["depositFunds","bad"]',account:"General"},[],800),/Invalid/);
assert.equal(M.saveReview(store,s,{...deposit,key:'["depositFunds","donation"]',category:"Donation",account:"General"},[],800),"reviewed");
