"use strict";
const assert=require("node:assert/strict"),{webcrypto}=require("node:crypto"),B=require("../faction-financial-backup.js");
if(!globalThis.crypto?.subtle)Object.defineProperty(globalThis,"crypto",{value:webcrypto,configurable:true});
const s={owner:11,faction:22},now=Date.now(),pass="a dedicated backup recovery phrase",a=B.archive(s,[{type:"sale",id:"42",value:{version:1,at:now-1,gross:123456789}}],{},now);
async function run(){
 const one=await B.encrypt(s,a,pass),two=await B.encrypt(s,a,pass),e=JSON.parse(one),f=JSON.parse(two);
 assert.equal(e.format,"torn-guide-faction-financial-backup");assert.equal(e.iterations,600000);
 assert.ok(!one.includes("123456789"));assert.ok(!one.includes(pass));assert.notEqual(e.salt,f.salt);assert.notEqual(e.iv,f.iv);
 assert.deepEqual(await B.decrypt(s,one,pass),a);
 await assert.rejects(()=>B.decrypt(s,one,"incorrect recovery password"),/Incorrect passphrase/);
 await assert.rejects(()=>B.decrypt({...s,faction:23},one,pass),/different owner\/faction/);
 await assert.rejects(()=>B.decrypt(s,JSON.stringify({...e,createdAt:e.createdAt-1}),pass),/damaged backup/);
 const changed=(e.ciphertext[0]==="A"?"B":"A")+e.ciphertext.slice(1);
 await assert.rejects(()=>B.decrypt(s,JSON.stringify({...e,ciphertext:changed}),pass),/damaged backup/);
 await assert.rejects(()=>B.encrypt(s,a,"short"),/at least 12/);
 await assert.rejects(()=>B.encrypt(s,B.archive(s,[],{},now),pass),/No financial records/);
 console.log("Native Web Crypto financial backup round-trip, randomized encryption, metadata and ciphertext tamper refusal passed.");
}
run().catch(e=>{console.error(e);process.exitCode=1;});
