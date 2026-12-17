"use strict";
// Run from retained-training-browser.cjs --backup. Only intercepted owners,
// synthetic plans and isolated contexts. The download stays inside Playwright.
const assert=require("node:assert/strict");
const {randomUUID}=require("node:crypto");
const secret=randomUUID();
const key="torn-city-guide:training-session:1",spend="torn-city-guide:training-spend:1";
const journal="torn-city-guide:restore-journal:v1:1",hold="torn-city-guide:training-session-review:v1:1";
const calendar="torn-city-guide:activity-events:1",ledger="torn-city-guide:activity-spend-ledger:1";
async function open(p){
  await p.locator("#settings-toggle").click();
  await p.locator("#backup-open").click();
  await p.locator("#backup-dialog").waitFor();
}
async function run(p,login,file,base){
  const read=k=>p.evaluate(k=>localStorage.getItem(k),k);
  const reconnect=async()=>{await login();await open(p);};
  const navigate=async id=>Promise.all([p.waitForEvent("domcontentloaded"),p.locator("#"+id).click()]);
  const select=async()=>{
    await p.locator("#backup-file").setInputFiles({name:"synthetic.tornbackup",mimeType:"application/json",buffer:file.buffer});
    await p.locator("#backup-passphrase").fill(secret);
  };
  if(!file){
    const at=base.started;
    const event={id:"pending",kind:"rehab",title:"Reservation",start:at+86400000,end:at+90000000,
      blocking:true,source:"manual",rehabBaseline:{count:5,cost:250000,at}};
    const expense={id:"manual-old",kind:"war",cost:300,at:at-100*86400000,source:"Manual confirmation"};
    await p.evaluate(({calendar,ledger,event,expense})=>{
      localStorage.setItem(calendar,JSON.stringify([event]));
      localStorage.setItem(ledger,JSON.stringify([expense]));
    },{calendar,ledger,event,expense});
    await open(p);
    await p.locator("#backup-passphrase").fill(secret);
    await p.locator("#backup-confirm").fill(secret);
    const [download]=await Promise.all([p.waitForEvent("download"),p.locator("#backup-export").click()]);
    const parts=[];
    for await(const chunk of await download.createReadStream())parts.push(chunk);
    const buffer=Buffer.concat(parts);
    assert.equal(JSON.parse(buffer.toString()).version,2);
    assert.equal(await p.locator("#backup-passphrase").inputValue(),"");
    assert.equal(await read(key),JSON.stringify(base));
    assert.equal(await read(ledger),JSON.stringify([expense]));
    return {buffer,base,expense,event,spend:await read(spend)};
  }
  const questions=[];
  p.on("dialog",async d=>{
    questions.push(d.message());
    if(/^(Restore \d+ supported records|Roll back the interrupted operation)/.test(d.message()))await d.accept();
    else await d.dismiss();
  });
  await open(p);
  await select();
  await p.evaluate(spend=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k===spend){Storage.prototype.setItem=write;throw Error("Injected spend interruption");}
      return write.call(this,k,v);
    };
  },spend);
  await p.locator("#backup-import").click();
  await p.locator("#backup-status").filter({hasText:"Injected spend interruption"}).waitFor();
  const interrupted=await read(journal);
  assert.ok(interrupted);
  assert.equal(await read(spend),null);
  assert.equal(await read(key),null);
  assert.deepEqual(JSON.parse(await read(hold)).session,file.base);
  await p.reload({waitUntil:"domcontentloaded"});
  await reconnect();
  assert.equal(await read(journal),interrupted);
  assert.equal(await p.locator("#backup-journal-finish").isDisabled(),true);
  assert.equal(await p.locator("#backup-import").isDisabled(),true);
  await navigate("backup-journal-rollback");
  for(const k of [journal,key,hold,calendar,ledger,spend])assert.equal(await read(k),null);
  await reconnect();
  await select();
  await navigate("backup-import");
  await reconnect();
  assert.equal(questions.length,3);
  assert.equal(await read(journal),null);
  assert.equal(await read(key),null);
  assert.deepEqual(JSON.parse(await read(hold)).session,file.base);
  assert.equal(await read(spend),file.spend);
  assert.equal(await read(ledger),JSON.stringify([file.expense]));
  assert.deepEqual(JSON.parse(await read(calendar)),[{...file.event,recoveryReview:true}]);
  assert.equal(await p.locator("#backup-recovery-review").isVisible(),true);
  assert.equal(await p.locator('[data-growth-session="replan"]').count(),0);
  console.log("PASS Settings V2 download, interrupted import, reload, rollback, retry, held prefix, pending rehab review and complete ledgers");
  return file;
}
module.exports=run;
