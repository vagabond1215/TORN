"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {webcrypto}=require("node:crypto"),{fixture}=require("./account-transaction-backup.test.cjs");
const read=n=>fs.readFileSync(path.join(__dirname,"..",n+".js"),"utf8");
const {b,l}=new Function("globalThis",["training-recovery","account-storage","account-revisions","account-calendar-lineage","account-transaction-store","account-backup"].map(read).join("\n")+"\nreturn {b:tornAccountBackup,l:tornCalendarLineage};")({crypto:webcrypto});
const id="123",pass="independent fixture recovery phrase",copy=x=>JSON.parse(JSON.stringify(x));
async function run(){
 const c=b.createTransactionalCodec(),legacy=b.createLineageCodec(l);
 for(const kind of ["idle","active","held"]){
  const record=await fixture({},kind),now=Date.now(),raw=await c.encrypt(id,record,pass,now),outer=JSON.parse(raw);
  assert.equal(outer.version,4);assert.ok(!raw.includes("manifestRaw")&&!raw.includes("stageRaw")&&!raw.includes(pass));
  assert.deepEqual(await c.decrypt(raw,id,pass),{playerId:id,createdAt:now,record});
  await assert.rejects(()=>b.decrypt(raw,id,pass),/format/);
  await assert.rejects(()=>legacy.decrypt(raw,id,pass),/format/);
  await assert.rejects(()=>c.decrypt(raw,"456",pass),/different Torn account/);
  await assert.rejects(()=>c.decrypt(raw,id,"wrong independent passphrase"),/Incorrect/);
  await assert.rejects(()=>c.decrypt(JSON.stringify({...outer,createdAt:now-1}),id,pass),/Incorrect/);
  await assert.rejects(()=>c.decrypt(JSON.stringify({...outer,version:3}),id,pass),/format/);
  await assert.rejects(()=>c.decrypt(JSON.stringify({...outer,ciphertext:(outer.ciphertext[0]==="A"?"B":"A")+outer.ciphertext.slice(1)}),id,pass),/Incorrect/);
  const bad=copy(record);bad.bundle.manifestRaw="{}";await assert.rejects(()=>c.encrypt(id,bad,pass));
 }
 const record=await fixture(),v1=await b.encrypt(id,record.bundle.records,pass);
 await assert.rejects(()=>c.decrypt(v1,id,pass),/format/);
 console.log("PASS native V4 encrypted round trips, identity, metadata, wrong passphrase, tamper, downgrade and legacy separation.");
}
module.exports=run;
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
