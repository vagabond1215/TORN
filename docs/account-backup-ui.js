"use strict";
// Browser-only UI. Identity verification is provided by the API coordinator.
// No automatic recovery or password storage in this first portable release.
const tornBackupUI=(()=>{
  let busy=false;
  const get=id=>document.getElementById(id);
  function sync(){
    const button=get("backup-open");if(button)button.disabled=busy||!tornGuideApi.isConnected();
  }
  function wire(){
    const open=get("backup-open"),dialog=get("backup-dialog"),form=get("backup-form");
    const comparison=get("backup-comparison"),mergeButton=get("backup-merge");
    let pendingMerge=null,pendingCalendar=null,calendarView=null;
    const calendarPanel=get("backup-calendar-review"),calendarRows=get("backup-calendar-rows"),calendarStatus=get("backup-calendar-status"),baseFile=get("backup-calendar-base-file"),baseSecret=get("backup-calendar-base-secret"),baseButton=get("backup-calendar-base"),calendarPreview=get("backup-calendar-preview");
    const status=get("backup-status"),secret=get("backup-passphrase"),confirmation=get("backup-confirm"),file=get("backup-file");
    const exportButton=get("backup-export"),importButton=get("backup-import"),close=get("backup-close");
    if(!open||!dialog||!form)return;
    const message=x=>{status.textContent=x;};
    const controls=()=>{const pending=!journalPanel.hidden;mergeButton.hidden=!pendingMerge;mergeButton.disabled=busy||pending||!pendingMerge||!comparison.querySelector("input:checked");for(const input of comparison.querySelectorAll("input"))input.disabled=busy||pending;exportButton.disabled=busy||pending;importButton.disabled=busy||pending;journalFinish.disabled=busy||!journal?.complete||journal.conflict;journalRollback.disabled=busy||!journal||journal.conflict;close.disabled=busy;inspect.disabled=busy||pending||!presented?.session;discard.disabled=busy||pending||!presented?.session;preview.disabled=busy||pending||!presented?.session||!attest.checked;count.disabled=busy||!presented?.session;attest.disabled=busy||!presented?.session;
      const calendarDisabled=busy||pending||!pendingCalendar;
      baseFile.disabled=baseSecret.disabled=baseButton.disabled=calendarDisabled;
      calendarView?.disable(calendarDisabled);
      calendarPreview.disabled=calendarDisabled||!calendarView?.decisions().length;
      sync();};
    const review=get("backup-recovery-review"),summary=get("backup-review-summary"),evidence=get("backup-review-evidence"),inspect=get("backup-review-inspect"),discard=get("backup-review-discard");
    const count=get("backup-review-count"),attest=get("backup-review-attest"),preview=get("backup-review-preview"),actionList=get("backup-review-action-list"),previewList=get("backup-review-preview-list");
    const journalPanel=get("backup-journal"),journalStatus=get("backup-journal-status"),journalFinish=get("backup-journal-finish"),journalRollback=get("backup-journal-rollback");
    let presented=null,journal=null;
    function showJournal(){
      journal=null;
      const id=tornGuideApi.state.identity?.id;
      try{
        journal=tornAccountStorage.readJournal(localStorage,id);
        journalPanel.hidden=!journal;
        journalStatus.textContent=journal?journal.rows.filter(x=>x.state==="matched").length+" of "+journal.rows.length+" destinations match the interrupted restore. "+(journal.conflict?"Conflicting changes detected; preserve the original backup and journal.":journal.complete?"All values match; you can finalize or roll back.":"Restore incomplete; roll back before trying again."):"";
      }catch(error){journalPanel.hidden=false;journalStatus.textContent=String(error?.message??error);}
    }
    async function resolveJournal(mode){
      if(busy||!journal||journal.conflict)return;
      const initial=journal;busy=true;controls();
      try{
        const verified=await tornGuideApi.verifyBackupOwner();
        if(!window.confirm(mode==="finish"?"Finalize this fully matched restore?":"Roll back the interrupted operation? Previous matching values will be restored; conflicting changes will not be overwritten. Keep your original backup."))return;
        await tornAccountStorage.withRecoveryLock(verified.playerId,navigator.locks,()=>{
          if(mode==="finish")tornAccountStorage.finishJournal(localStorage,verified.playerId,initial.raw,verified.isCurrent);
          else tornAccountStorage.rollbackJournal(localStorage,verified.playerId,initial.raw,verified.isCurrent);
        });
        location.reload();
      }catch(error){journalStatus.textContent=String(error?.message??error);}
      finally{busy=false;controls();}
    }
    journalFinish.addEventListener("click",()=>void resolveJournal("finish"));
    journalRollback.addEventListener("click",()=>void resolveJournal("rollback"));
    function clearPreview(){previewList.replaceChildren();evidence.textContent="";}
    function actionText(x){const name={xanax:"Xanax",ecstasy:"Ecstasy",candy:"Candy",dvd:"Erotic DVD",train:"Train",refill:"Energy refill",externalHappy:"External Happiness boost"}[x.type]??x.type;return name+(x.type==="train"?" "+x.energy+" E":x.quantity>1?" × "+x.quantity:"");}
    function append(list,text){const li=document.createElement("li");li.textContent=text;list.append(li);}
    count.addEventListener("input",()=>{attest.checked=false;clearPreview();controls();});
    attest.addEventListener("change",()=>{clearPreview();controls();});
    preview.addEventListener("click",()=>void reviewAction("preview"));
    function showReview(){
      presented=tornTrainingRecovery.readStage(localStorage,tornGuideApi.state.identity?.id);
      review.hidden=!presented;evidence.textContent="";
      inspect.disabled=!presented?.session;discard.disabled=!presented?.session;
      const x=presented?.session;
      count.min=String(x?.index??0);count.max=String(x?.actions.length??0);count.value=String(x?.index??0);attest.checked=false;
      actionList.replaceChildren();previewList.replaceChildren();
      for(const [i,a] of (x?.actions??[]).entries())append(actionList,actionText(a)+(i<x.index?" · saved confirmed":" · not confirmed by backup"));
      controls();
      summary.textContent=x?"Player #"+presented.playerId+" · "+x.label+" · "+x.index+"/"+x.actions.length+" confirmed. Backup "+new Date(presented.backupCreatedAt).toLocaleString()+". Last confirmation "+(x.lastConfirmed==null?"unknown":new Date(x.lastConfirmed).toLocaleString())+". Estimated cycle cost "+(x.cycleSpend==null?"unknown":"$"+x.cycleSpend.toLocaleString())+".":presented?.error??"";
    }
    async function reviewAction(mode){
      if(busy||!presented?.session||tornAccountStorage.journalPending(localStorage,presented.playerId))return;
      const stage=presented,reviewed=count.value===""?NaN:Number(count.value),attested=attest.checked;clearPreview();busy=true;controls();
      try{
        const verified=await tornGuideApi.verifyBackupOwner();
        const stillCurrent=()=>verified.isCurrent()&&verified.playerId===stage.playerId&&tornTrainingRecovery.readStage(localStorage,verified.playerId)?.raw===stage.raw;
        if(!stillCurrent())throw Error("Account or recovery record changed");
        if(mode==="discard"){
          if(!window.confirm("Release the hold and discard this staged session without resuming or charging its estimated cycle cost? Keep your backup and manually reconcile any uncertain spending."))return;
          await tornAccountStorage.withRecoveryLock(verified.playerId,navigator.locks,()=>{
            if(tornAccountStorage.journalPending(localStorage,verified.playerId))throw Error("Resolve the restore journal first");
            tornTrainingRecovery.discardStage(localStorage,verified.playerId,stage.raw,stillCurrent);
          });
          location.reload();return;
        }
        const requested=Date.now();await tornGuideApi.loadPage("energy",true);
        if(!stillCurrent())throw Error("Account or recovery record changed");
        const state=tornGuideApi.state,live=tornTrainSequence.liveInputs(state,Date.now(),tornBarProjection);
        const report=tornTrainingRecovery.evidenceReport(stage,live,state,requested);
        if(mode==="preview"){
          const result=tornCrimeGuide.recoveryPreview(stage,reviewed,attested,report,requested);
          if(!stillCurrent())throw Error("Account or recovery record changed");
          evidence.textContent=(result.complete?"All actions reviewed as complete; no remaining preview.":"Projected remaining Energy "+result.used.toLocaleString()+" · stat gain "+result.gain.toLocaleString()+".")+" "+result.note+" Original saved prefix "+result.savedConfirmed+"; manually reviewed prefix "+result.reviewedConfirmed+". Nothing has been saved or resumed.";
          for(const a of result.remaining)append(previewList,(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(result.generatedAt+a.at*1000,false,false)+" TCT · "+actionText(a));
          return;
        }
        evidence.textContent="Fresh API observations: Energy "+report.energy+", Happiness "+report.happy+", "+stage.session.stat+" "+report.stat.toLocaleString()+", drug cooldown "+Math.ceil(report.drug/60)+" min, booster cooldown "+Math.ceil(report.booster/60)+" min, daily refill "+(report.refillUsed?"used":"available")+". Saved observed stat checkpoint "+(report.savedCheckpoint??"unknown")+"; modeled next-action stat "+(report.modeledNextStat??"unknown")+". "+(report.warVerified===false?"Faction war schedule not verified. ":"")+"These observations do not prove which disconnected actions occurred. Session remains held; continuation requires separate reconciliation.";
      }catch(error){evidence.textContent=String(error?.message??"Recovery review failed");}
      finally{busy=false;controls();}
    }
    inspect.addEventListener("click",()=>void reviewAction("inspect"));
    discard.addEventListener("click",()=>void reviewAction("discard"));
    function clearCalendar(){
      pendingCalendar=null;calendarView=null;calendarRows.replaceChildren();calendarPanel.hidden=true;calendarStatus.textContent="";baseFile.value="";baseSecret.value="";
    }
    function calendarCurrent(p){
      if(pendingCalendar!==p||!dialog.open)return false;
      try{if(!p.isCurrent()||tornAccountStorage.journalPending(localStorage,p.id))return false;return localStorage.getItem(tornAccountRevisions.key(p.id))===JSON.stringify(p.local.manifest)&&JSON.stringify(tornAccountStorage.snapshot(localStorage,p.id))===JSON.stringify({records:p.local.records,omitted:p.local.omitted??[]})&&JSON.stringify(tornAccountStorage.deletionMarkers(localStorage,p.id))===p.markers;}catch{return false;}
    }
    function renderCalendar(p,plan){
      if(!calendarCurrent(p))throw Error("Account or saved calendar changed; reopen backup comparison");
      calendarPanel.hidden=false;
      calendarStatus.textContent=plan.commonBase?"Verified common calendar ancestor. Choices are preview-only.":"Calendar revision relationship: "+plan.relation+". A verified common backup can help distinguish divergent edits.";
      calendarView=tornCalendarPreviewUI.render(document,calendarRows,plan,()=>{calendarStatus.textContent="Selection changed. Preview the proposed calendar; nothing is saved.";controls();});
    }
    async function showCalendar(local,data,verified){
      if(!local.manifest.entries.some(x=>x.section==="calendar-events")&&!data.manifest.entries.some(x=>x.section==="calendar-events"))return;
      const p={id:verified.playerId,isCurrent:verified.isCurrent,local,incoming:{records:data.records,manifest:data.manifest,omitted:data.omitted??[]},base:null,markers:JSON.stringify(tornAccountStorage.deletionMarkers(localStorage,verified.playerId))};
      pendingCalendar=p;
      try{const plan=await tornCalendarMerge.preview(p.local,p.incoming,p.id);renderCalendar(p,plan);}
      catch{clearCalendar();calendarPanel.hidden=false;calendarStatus.textContent="Calendar comparison unavailable: account, records or revision history changed or could not be verified. No calendar changes applied.";}
    }
    baseButton.addEventListener("click",async()=>{
      const p=pendingCalendar;if(busy||!p)return;
      let password=baseSecret.value;const chosen=baseFile.files?.[0];baseSecret.value="";baseFile.value="";
      if(!chosen||chosen.size>tornAccountBackup.maxFile||password.length<12||password.length>1024){calendarStatus.textContent="Choose an encrypted common backup and enter its recovery passphrase (12–1024 characters).";return;}
      if(!calendarCurrent(p)){clearCalendar();message("Calendar comparison changed; select the backup again.");controls();return;}
      busy=true;controls();
      try{
        const data=await tornAccountBackup.decrypt(await chosen.text(),p.id,password);
        if(!data.manifest)throw Error("Version 2 common backup required");
        const base={records:data.records,manifest:data.manifest,omitted:data.omitted??[]};
        const plan=await tornCalendarMerge.preview(p.local,p.incoming,p.id,{base});
        if(!calendarCurrent(p))throw Error("Account changed");
        p.base=base;renderCalendar(p,plan);
      }catch{
        if(!calendarCurrent(p)){clearCalendar();message("Calendar comparison changed; select the backup again.");}
        else calendarStatus.textContent="Common backup could not be verified as an ancestor of both calendars. Previous comparison is unchanged.";
      }finally{password="";busy=false;controls();}
    });
    calendarPreview.addEventListener("click",async()=>{
      const p=pendingCalendar,decisions=calendarView?.decisions();if(busy||!p||!decisions?.length)return;
      if(!calendarCurrent(p)){clearCalendar();message("Calendar comparison changed; select the backup again.");controls();return;}
      busy=true;controls();
      try{
        const result=await tornCalendarMerge.resolve(p.local,p.incoming,p.id,decisions,{base:p.base});
        if(!calendarCurrent(p))throw Error("Account changed");
        const total=result.change?JSON.parse(result.change.value).length:JSON.parse(p.local.records.find(x=>x.section==="calendar-events")?.value??"[]").length;
        calendarStatus.textContent="Preview only: "+result.selected.length+" selected incoming records; "+total+" proposed total calendar records. All unselected records remain local. Nothing saved. Protected merge application is not enabled.";
      }catch{
        if(!calendarCurrent(p)){clearCalendar();message("Calendar comparison changed; select the backup again.");}
        else calendarStatus.textContent="Selection could not be validated. Review records and calendar capacity; nothing saved.";
      }finally{busy=false;controls();}
    });
    function invalidateCalendar(){
      if(pendingCalendar&&!calendarCurrent(pendingCalendar)){clearMerge();message("Account comparison changed; select the backup again.");controls();}
    }
    window.addEventListener("torn-guide-sync",invalidateCalendar);
    window.addEventListener("torn-account-write",invalidateCalendar);
    window.addEventListener("storage",invalidateCalendar);
    function clearMerge(){pendingMerge=null;comparison.replaceChildren();mergeButton.hidden=true;clearCalendar();}
    comparison.addEventListener("change",controls);
    mergeButton.addEventListener("click",async()=>{
      if(busy||!pendingMerge)return;
      const selected=[...comparison.querySelectorAll("input:checked")].map(input=>input.value),pending=pendingMerge;
      if(!selected.length)return;
      if(!navigator.locks?.request){message("Preference merge requires browser Web Locks support. Keep the backup for use in a supported browser.");return;}
      if(!window.confirm("Apply "+selected.length+" selected preference revisions? Conflicting, untracked and protected sections remain unchanged. Keep both backup copies. The guide will reload."))return;
      busy=true;controls();
      try{
        const verified=await tornGuideApi.verifyBackupOwner();
        if(verified.playerId!==pending.id||!verified.isCurrent())throw Error("Account changed; preview again");
        const count=await tornAccountStorage.withRecoveryLock(pending.id,navigator.locks,async()=>{
          const current=await tornAccountRevisions.capture(localStorage,pending.id,verified.isCurrent);
          if(JSON.stringify(current)!==JSON.stringify(pending.local))throw Error("Local data changed; preview again");
          return tornAccountRevisions.applyMerge(localStorage,pending.id,current,pending.incoming,selected,verified.isCurrent);
        });
        clearMerge();message("Applied "+count+" preference revisions; reloading guide.");location.reload();
      }catch(error){clearMerge();message(String(error?.message??error));}
      finally{busy=false;showJournal();controls();}
    });
    const clear=()=>{secret.value="";confirmation.value="";file.value="";clearMerge();};
    open.addEventListener("click",()=>{
      if(!tornGuideApi.isConnected()||busy)return;
      clear();message("Verified account required. Version 2 adds section revision tracking to supported settings, notes, checklists, calendar events, expenditure records, validated training sessions and cycle history. Version 1 files remain readable.");
      showJournal();showReview();dialog.showModal();
    });
    close.addEventListener("click",()=>{if(!busy)dialog.close();});
    dialog.addEventListener("cancel",event=>{if(busy)event.preventDefault();});
    dialog.addEventListener("close",clear);
    form.addEventListener("submit",event=>event.preventDefault());
    async function run(mode){
      if(busy)return;
      clearMerge();
      let password=secret.value,repeat=confirmation.value;
      const chosen=file.files?.[0];
      // Clear the DOM fields promptly; keep no persistent passphrase state.
      secret.value="";confirmation.value="";
      if(password.length<12||password.length>1024){message("Enter a recovery passphrase of 12–1024 characters.");return;}
      if(mode==="export"&&password!==repeat){message("Recovery passphrases do not match.");return;}
      repeat="";
      if(mode==="import"&&(!chosen||chosen.size>tornAccountBackup.maxFile)){message("Choose a supported .tornbackup file within the size limit.");return;}
      busy=true;controls();
      try{
        message("Verifying your account with Torn…");
        const verified=await tornGuideApi.verifyBackupOwner(),id=verified.playerId;
        if(!verified.isCurrent())throw Error("Account changed");
        if(mode==="export"){
          const snap=await tornAccountStorage.withRecoveryLock(id,navigator.locks,()=>tornAccountRevisions.capture(localStorage,id,verified.isCurrent));
          const critical=snap.omitted.filter(x=>["calendar-events","training-spend-estimates","activity-spend","training-session-review","training-cycle-history"].includes(x));
          if(critical.length)throw Error("Cannot safely export: invalid calendar, expenditure or training records ("+critical.join(", ")+"). Preserve local data for review.");
          if(!snap.records.length&&!snap.manifest.entries.length)throw Error("No supported saved account records to export");
          message("Encrypting "+snap.records.length+" supported records…");
          const data=await tornAccountBackup.encrypt(id,snap.records,password,Date.now(),snap.manifest);
          if(!verified.isCurrent())throw Error("Account changed before export");
          const url=URL.createObjectURL(new Blob([data],{type:"application/json"}));
          const link=document.createElement("a");
          link.href=url;link.download="torn-"+id+"-"+new Date().toISOString().slice(0,10)+".tornbackup";document.body.append(link);
          try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
          message("Download requested for "+snap.records.length+" records. Save the file outside browser storage and retain the passphrase."+ (snap.omitted.length?" Unsupported saved sections skipped: "+snap.omitted.join(", ")+".":"")+" Validated training sessions restore on hold, not as runnable plans. Personal/market archives and device settings are not included. Restored pending rehab reservations require manual review.");
        }else{
          message("Checking and decrypting selected backup…");
          const data=await tornAccountBackup.decrypt(await chosen.text(),id,password);
          if(!verified.isCurrent())throw Error("Account changed before recovery");
          // On a populated account, compare without applying incoming data.
          const local=tornAccountStorage.snapshot(localStorage,id),hasManifest=localStorage.getItem(tornAccountRevisions.key(id))!==null||tornAccountStorage.deletionMarkers(localStorage,id).length>0;
          if(local.records.length||local.omitted.length||hasManifest){
            if(!data.manifest){message("Version 1 backup has no revision history. Recovery into an existing account is disabled; keep both copies.");return;}
            const current=await tornAccountStorage.withRecoveryLock(id,navigator.locks,()=>tornAccountRevisions.capture(localStorage,id,verified.isCurrent));
            const plan=await tornAccountRevisions.planMerge(current,data,id);
            if(!verified.isCurrent())throw Error("Account changed during comparison");
            const labels={"keep-local":"Keep local","unchanged":"Identical","eligible":"Eligible preference update","review":"Conflict or untracked; review required","protected-review":"Protected section; specialized review required"};
            comparison.replaceChildren();
            const blocked=Boolean(localStorage.getItem("torn-city-guide:training-session:"+id)||tornTrainingRecovery.readStage(localStorage,id)||!navigator.locks?.request);
            for(const row of plan.rows){
              const text=row.section+" · "+labels[row.action]+" ("+row.status+")"+(row.localDeleted?" · local deletion":"")+(row.incomingDeleted?" · backup deletion":"");
              if(row.action==="eligible"&&!blocked){const li=document.createElement("li"),label=document.createElement("label"),input=document.createElement("input");input.type="checkbox";input.value=row.section;label.append(input,document.createTextNode(" "+text));li.append(label);comparison.append(li);}
              else append(comparison,text);
            }
            if(plan.eligible.length&&!blocked)pendingMerge={id,local:current,incoming:{records:data.records,manifest:data.manifest}};
            await showCalendar(current,data,verified);
            if(!verified.isCurrent())throw Error("Account changed during comparison");
            message("Merge preview: "+plan.eligible.length+" eligible preference updates, "+plan.review.length+" sections require review. "+(blocked?"Application blocked by training state or missing Web Locks. ":"Select eligible preferences to apply explicitly. ")+"No incoming records applied yet. Keep the original encrypted backup.");return;
          }
          // Explicit approval, no silent overwrite or partial account merge.
          if(!window.confirm("Restore "+data.records.length+" supported records for Torn player "+id+"? Existing supported account data or session/history will prevent recovery. Restored training sessions will be held for review and cannot resume yet. Restored pending rehab will not auto-confirm; review reservations manually. The guide will reload; session-only API connections must reconnect.")){message("Recovery cancelled; no changes made.");return;}
          if(!navigator.locks?.request&&!window.confirm("This browser does not support cross-tab recovery locking. Close other guide tabs before restoring. Continue in this tab?")){message("Restore cancelled.");return;}
          const count=await tornAccountStorage.withRecoveryLock(id,navigator.locks,()=>data.manifest?tornAccountRevisions.restore(localStorage,id,data.records,data.manifest,verified.isCurrent,{createdAt:data.createdAt}):tornAccountStorage.restoreJournaled(localStorage,id,data.records,verified.isCurrent,{createdAt:data.createdAt}));
          message("Restored "+count+" supported records. Reloading guide…");
          location.reload();
        }
      }catch(error){message(String(error?.message??"Backup operation failed"));}
      finally{password="";file.value="";busy=false;showJournal();controls();}
    }
    exportButton.addEventListener("click",()=>void run("export"));
    importButton.addEventListener("click",()=>void run("import"));
    sync();
  }
  return {wire,sync};
})();
