"use strict";
/* Staged host/panel controller. Not loaded by production Guide.
 * No interval, API calls, implicit consent, or automatic archive reads.
 * Host calls lifecycle on every connection/visibility change and tick on
 * its existing schedule. Local release is not durable consent revocation.
 */
const tornLogOwnedUi=(()=>{
  const copy=x=>JSON.parse(JSON.stringify(x));
  function create({worker,viewer,onChange=()=>{}}){
    let pending=null,review=null,status="idle",serial=0,releasing=false,wasOwned=false;
    const owned=()=>worker.ownershipStatus()==="owned";
    const clear=()=>{review=null;viewer.close();};
    function lifecycle(){
      worker.lifecycle();viewer.lifecycle();
      const current=owned();
      if(wasOwned&&!current){serial++;clear();status="ownership-lost";}
      wasOwned=current;
    }
    function snapshot(){
      lifecycle();
      const ownership=worker.ownershipStatus(),mode=worker.mode(),busy=!!pending||releasing,selected=ownership==="owned"&&mode==="durable";
      const available=!busy&&ownership==="owned";
      const controls={
        acquire:!busy&&ownership==="idle",release:!releasing&&["owned","acquiring","draining"].includes(ownership)||(!releasing&&pending?.action==="acquire"),
        select:available&&mode!=="durable",
        inspectStart:available&&selected&&!worker.active(),
        inspectPurge:available&&selected&&!worker.active(),
        inspectLoad:available&&selected,
        pause:available&&selected,
        confirm:available&&!!review,
        cancelReview:!busy&&!!review
      };
      return {ownership,mode,active:worker.active(),busy,status,
        review:review?copy(review):null,archive:viewer.view(),controls};
    }
    function emit(){onChange(snapshot());}
    async function release(){
      if(releasing)return {status:"busy"};
      serial++;clear();releasing=true;status="draining";
      // Invoke the fence before emitting UI state. Do not wait for pending work.
      const work=worker.release();emit();
      try{const r=await work;status=r.status;return r;}
      catch{status="release-error";return {status};}
      finally{releasing=false;wasOwned=false;emit();}
    }
    async function action(name){
      const s=snapshot();
      if(!s.controls[name])return {status:"unavailable"};
      if(name==="release")return release();
      if(name==="cancelReview"){review=null;status="review-cancelled";emit();return {status};}
      const token=serial,op={action:name};pending=op;
      const selected=review;
      review=null;status="working";emit();
      let r;
      try{
        switch(name){
          case "acquire":r=await worker.acquire(true);break;
          case "select":r=await worker.selectDurable(true);break;
          case "inspectStart":r=await worker.inspect();break;
          case "inspectPurge":r=await worker.inspectPurge();break;
          case "inspectLoad":r=await viewer.inspect();break;
          case "pause":r=await worker.pause();break;
          case "confirm":
            if(selected?.kind==="inspectStart")r=await worker.start(selected.state,true);
            else if(selected?.kind==="inspectPurge"){viewer.close();r=await worker.purge(selected.state,true);}
            else if(selected?.kind==="inspectLoad")r=await viewer.refresh(true,selected.state);
            else r={status:"review-required"};
            break;
          default:r={status:"unavailable"};
        }
        lifecycle();
        if(token!==serial)return {status:"cancelled"};
        if(name==="acquire")wasOwned=owned();
        if(r.status==="ready"&&["inspectStart","inspectPurge","inspectLoad"].includes(name)&&owned()){
          review={kind:name,state:copy(name==="inspectLoad"?r.review:r.state)};
        }
        status=r.status;return r;
      }catch{if(token===serial)status="operation-error";return {status:token===serial?"operation-error":"cancelled"};}
      finally{if(pending===op)pending=null;emit();}
    }
    async function tick(now){
      lifecycle();
      // Reviews are snapshots; don't change their archive with our own tick.
      if(pending||releasing||review||!owned())return {status:"idle"};
      const token=serial,op={action:"tick"};pending=op;
      try{
        const r=await worker.tick(now);
        lifecycle();if(token!==serial)return {status:"cancelled"};
        if(r?.status&&!["idle","busy","waiting"].includes(r.status))status=r.status;
        return r??{status:"idle"};
      }catch{if(token===serial)status="worker-error";return {status:"worker-error"};}
      finally{if(pending===op)pending=null;emit();}
    }
    return Object.freeze({action,tick,lifecycle:()=>{lifecycle();emit();},snapshot});
  }
  const names={acquire:"Acquire Log ownership",release:"Release this tab (stop locally)",select:"Retire session collector / select durable",inspectStart:"Review collection consent",inspectPurge:"Review API-only deletion",inspectLoad:"Review saved archive",pause:"Pause account collection",confirm:"Confirm reviewed action",cancelReview:"Cancel review"};
  function mount(root,model){
    root.innerHTML='<section aria-label="Staged durable Log controls"><p class="fine-print">Ownership is local to this tab. Selecting durable does not authorize collection. Release stops this tab without revoking saved consent; account pause invalidates consent. Legacy rows are not imported.</p><p data-owned-status role="status"></p><div class="log-actions">'+Object.entries(names).map(([key,label])=>'<button type="button" data-owned-action="'+key+'">'+label+'</button>').join("")+'</div><p data-owned-review></p><pre data-owned-detail hidden></pre><p data-owned-archive></p><div class="log-table-scroll"><table class="log-table"><thead><tr><th>Date (UTC)</th><th>Source</th><th>Activity</th></tr></thead><tbody data-owned-rows></tbody></table></div></section>';
    const find=s=>root.querySelector(s);
    function render(){
      const s=model.snapshot();
      find("[data-owned-status]").textContent="Ownership: "+s.ownership+" | Worker: "+s.mode+" | Collection: "+(s.active?"active":"inactive")+" | "+s.status;
      for(const el of root.querySelectorAll("[data-owned-action]"))el.disabled=!s.controls[el.dataset.ownedAction];
      const rev=s.review,detail=find("[data-owned-detail]");
      find("[data-owned-review]").textContent=!rev?"No pending review.":rev.kind==="inspectStart"?"Review exact API archive state before authorizing collection.":rev.kind==="inspectPurge"?"Delete ONLY reviewed API rows for this account; Companion rows are retained. This cannot be undone.": "Load the exact reviewed saved archive without collection or deletion.";
      detail.hidden=!rev;detail.textContent=rev?JSON.stringify(rev.state,null,2):"";
      const confirm=root.querySelector('[data-owned-action="confirm"]');
      confirm.textContent=rev?.kind==="inspectPurge"?"Confirm irreversible API-only deletion":rev?.kind==="inspectStart"?"Authorize durable collection":rev?.kind==="inspectLoad"?"Load reviewed archive":names.confirm;
      const a=s.archive;
      find("[data-owned-archive]").textContent=a.status==="snapshot"?"Reviewed snapshot (not live): "+a.total+" records | API "+a.sourceCounts.api+" | Companion "+a.sourceCounts.companion+" | Older coverage: "+a.olderState+(a.blocked?" | Review required":"")+" | Showing up to 50 rows.":"No reviewed archive loaded.";
      const body=find("[data-owned-rows]");body.replaceChildren();
      for(const row of a.rows??[]){const tr=root.ownerDocument.createElement("tr");for(const value of [new Date(row.at).toISOString(),row.source,row.text]){const td=root.ownerDocument.createElement("td");td.textContent=String(value);tr.append(td);}body.append(tr);}
    }
    const click=async e=>{const b=e.target.closest("[data-owned-action]");if(!b||!root.contains(b)||b.disabled)return;const p=model.action(b.dataset.ownedAction);render();await p;render();};
    root.addEventListener("click",click);render();
    return Object.freeze({render,dispose:()=>root.removeEventListener("click",click)});
  }
  return Object.freeze({create,mount});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornLogOwnedUi;
