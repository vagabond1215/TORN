"use strict";
/* Staged host/panel controller. Not loaded by production Guide.
 * No interval, API calls, implicit consent, or automatic archive reads.
 * Host calls lifecycle on every connection/visibility change and tick on
 * its existing schedule. Local release is not durable consent revocation.
 */
const tornLogOwnedUi=(()=>{
  const copy=x=>JSON.parse(JSON.stringify(x));
  function create({worker,viewer,deliver=null,onChange=()=>{}}){
    let pending=null,review=null,status="idle",serial=0,releasing=false,wasOwned=false;
    let filters={query:"",date:"",source:"all",page:0};
    const resetFilters=()=>{filters={query:"",date:"",source:"all",page:0};};
    const owned=()=>worker.ownershipStatus()==="owned";
    const clear=()=>{review=null;viewer.close();resetFilters();};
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
        inspectExport:available&&selected&&typeof deliver==="function",
        pause:available&&selected,
        confirm:available&&!!review,
        cancelReview:!busy&&!!review
      };
      const archive=viewer.view(filters);
      if(archive.status==="snapshot")filters.page=archive.page;
      return {ownership,mode,active:worker.active(),busy,status,filters:{...filters},
        review:review?copy(review):null,archive,controls};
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
    async function action(name,credentials){
      const s=snapshot();
      if(!s.controls[name])return {status:"unavailable"};
      if(name==="release")return release();
      if(name==="confirm"&&review?.kind==="inspectExport"&&(!credentials||typeof credentials.secret!=="string"||credentials.secret.length<12||credentials.secret.length>1024||credentials.secret!==credentials.repeat))return {status:"passphrase-required"};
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
          case "inspectLoad":r=await viewer.inspect("load");break;
          case "inspectExport":r=await viewer.inspect("export");break;
          case "pause":r=await worker.pause();break;
          case "confirm":
            if(selected?.kind==="inspectStart")r=await worker.start(selected.state,true);
            else if(selected?.kind==="inspectPurge"){viewer.close();r=await worker.purge(selected.state,true);}
            else if(selected?.kind==="inspectLoad"){r=await viewer.refresh(true,selected.state);if(r.status==="loaded")resetFilters();}
            else if(selected?.kind==="inspectExport")r=await viewer.exportReviewed(selected.state,true,credentials.secret,deliver,()=>token===serial&&owned());
            else r={status:"review-required"};
            break;
          default:r={status:"unavailable"};
        }
        lifecycle();
        if(token!==serial)return {status:"cancelled"};
        if(name==="acquire")wasOwned=owned();
        if(r.status==="ready"&&["inspectStart","inspectPurge","inspectLoad","inspectExport"].includes(name)&&owned()){
          review={kind:name,state:copy(["inspectLoad","inspectExport"].includes(name)?r.review:r.state)};
        }
        status=r.status;return r;
      }catch{if(token===serial)status="operation-error";return {status:token===serial?"operation-error":"cancelled"};}
      finally{if(pending===op)pending=null;emit();}
    }
    async function tick(now){
      lifecycle();
      // A revoked lock can finish draining after the lifecycle event and
      // after the old operation emits. Refresh the controls once it settles.
      if(!owned()){emit();return {status:"idle"};}
      // Reviews are snapshots; don't change their archive with our own tick.
      if(pending||releasing||review)return {status:"idle"};
      const token=serial,op={action:"tick"};pending=op;
      try{
        const r=await worker.tick(now);
        lifecycle();if(token!==serial)return {status:"cancelled"};
        if(r?.status&&!["idle","busy","waiting"].includes(r.status))status=r.status;
        return r??{status:"idle"};
      }catch{if(token===serial)status="worker-error";return {status:"worker-error"};}
      finally{if(pending===op)pending=null;emit();}
    }
    function filter(patch){
      if(snapshot().archive.status!=="snapshot")return;
      if(Object.hasOwn(patch,"query"))filters.query=String(patch.query).slice(0,200);
      if(Object.hasOwn(patch,"date"))filters.date=/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(patch.date)?patch.date:"";
      if(Object.hasOwn(patch,"source"))filters.source=["all","api","companion"].includes(patch.source)?patch.source:"all";
      filters.page=Object.hasOwn(patch,"page")&&Number.isSafeInteger(patch.page)?Math.max(0,patch.page):0;
      emit();
    }
    return Object.freeze({action,tick,filter,leave:release,lifecycle:()=>{lifecycle();emit();},snapshot});
  }
  const names={acquire:"Acquire Log ownership",release:"Release this tab (stop locally)",select:"Retire session collector / select durable",inspectStart:"Review collection consent",inspectPurge:"Review API-only deletion",inspectLoad:"Review saved archive",inspectExport:"Review encrypted export",pause:"Pause account collection",confirm:"Confirm reviewed action",cancelReview:"Cancel review"};
  function mount(root,model){
    root.innerHTML='<section aria-label="Staged durable Log controls"><p class="fine-print">Ownership is local to this tab. Selecting durable does not authorize collection. Release stops this tab without revoking saved consent; account pause invalidates consent. Legacy rows are not imported.</p><p data-owned-status role="status"></p><div class="log-actions">'+Object.entries(names).map(([key,label])=>'<button type="button" data-owned-action="'+key+'">'+label+'</button>').join("")+'</div><p data-owned-review></p><pre data-owned-detail hidden></pre><div data-owned-secret hidden><p>Separate recovery passphrase (12–1024 characters). Exports the entire reviewed archive, not filtered rows. No restore or eviction authorized.</p><label>Recovery passphrase <input type="password" autocomplete="new-password" maxlength="1024" data-owned-password></label><label>Repeat passphrase <input type="password" autocomplete="new-password" maxlength="1024" data-owned-repeat></label></div><p data-owned-export-error role="status"></p><p data-owned-archive></p><div class="log-filters" data-owned-filters hidden><label>Search <input type="search" maxlength="200" data-owned-query></label><label>UTC date <input type="date" data-owned-date></label><label>Source <select data-owned-source><option value="all">All sources</option><option value="api">API</option><option value="companion">Companion</option></select></label></div><div class="log-table-scroll"><table class="log-table"><thead><tr><th>Date (UTC)</th><th>Source</th><th>Activity</th></tr></thead><tbody data-owned-rows></tbody></table></div><div class="log-pagination" data-owned-pages hidden><button type="button" data-owned-prev>Previous</button><small data-owned-page></small><button type="button" data-owned-next>Next</button></div></section>';
    const find=s=>root.querySelector(s);
    function render(){
      const s=model.snapshot();
      find("[data-owned-status]").textContent="Ownership: "+s.ownership+" | Worker: "+s.mode+" | Collection: "+(s.active?"active":"inactive")+" | "+s.status;
      for(const el of root.querySelectorAll("[data-owned-action]"))el.disabled=!s.controls[el.dataset.ownedAction];
      const rev=s.review,detail=find("[data-owned-detail]");
      find("[data-owned-review]").textContent=!rev?"No pending review.":rev.kind==="inspectStart"?"Review exact API archive state before authorizing collection.":rev.kind==="inspectPurge"?"Delete ONLY reviewed API rows for this account; Companion rows are retained. This cannot be undone.": rev.kind==="inspectExport"?"Encrypt the exact reviewed archive; no deletion or verified disk receipt.":"Load the exact reviewed saved archive without collection or deletion.";
      detail.hidden=!rev;detail.textContent=rev?JSON.stringify(rev.state,null,2):"";
      const confirm=root.querySelector('[data-owned-action="confirm"]');
      confirm.textContent=rev?.kind==="inspectPurge"?"Confirm irreversible API-only deletion":rev?.kind==="inspectStart"?"Authorize durable collection":rev?.kind==="inspectLoad"?"Load reviewed archive":rev?.kind==="inspectExport"?"Encrypt and request download":names.confirm;
      const exporting=rev?.kind==="inspectExport";find("[data-owned-secret]").hidden=!exporting;
      if(!exporting){find("[data-owned-password]").value="";find("[data-owned-repeat]").value="";find("[data-owned-export-error]").textContent="";}
      const a=s.archive;
      find("[data-owned-archive]").textContent=a.status==="snapshot"?"Reviewed snapshot (not live): "+a.total+" records | API "+a.sourceCounts.api+" | Companion "+a.sourceCounts.companion+" | Older coverage: "+a.olderState+(a.blocked?" | Review required":"")+" | "+a.matching+" matching | Loaded "+(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(a.loadedAt,true)+" | "+a.coverage:"No reviewed archive loaded.";
      const loaded=a.status==="snapshot";find("[data-owned-filters]").hidden=!loaded;find("[data-owned-pages]").hidden=!loaded;
      for(const key of ["query","date","source"]){const el=find("[data-owned-"+key+"]");if(el.value!==s.filters[key])el.value=s.filters[key];}
      find("[data-owned-prev]").disabled=!loaded||a.page===0;find("[data-owned-next]").disabled=!loaded||a.page+1>=a.pages;find("[data-owned-page]").textContent=loaded?"Page "+(a.page+1)+" / "+a.pages:"";
      const body=find("[data-owned-rows]");body.replaceChildren();
      for(const row of a.rows??[]){const tr=root.ownerDocument.createElement("tr");for(const value of [(typeof tornDateFormat!=="undefined"?tornDateFormat:require("./date-format.js")).utc(row.at,true),row.source,row.text]){const td=root.ownerDocument.createElement("td");td.textContent=String(value);tr.append(td);}body.append(tr);}
    }
    const click=async e=>{
      if(e.target.closest("[data-owned-prev],[data-owned-next]")){const a=model.snapshot().archive;model.filter({page:a.page+(e.target.closest("[data-owned-prev]")?-1:1)});render();return;}
      const b=e.target.closest("[data-owned-action]");if(!b||!root.contains(b)||b.disabled)return;
      let credentials;
      if(b.dataset.ownedAction==="confirm"&&model.snapshot().review?.kind==="inspectExport"){
        credentials={secret:find("[data-owned-password]").value,repeat:find("[data-owned-repeat]").value};
        find("[data-owned-password]").value="";find("[data-owned-repeat]").value="";
      }
      const p=model.action(b.dataset.ownedAction,credentials);render();const result=await p;render();
      if(result.status==="passphrase-required")find("[data-owned-export-error]").textContent="Enter matching recovery passphrases of 12–1024 characters.";
    };
    const input=e=>{for(const key of ["query","date","source"])if(e.target===find("[data-owned-"+key+"]")){model.filter({[key]:e.target.value});render();}};
    root.addEventListener("click",click);root.addEventListener("input",input);root.addEventListener("change",input);render();
    return Object.freeze({render,dispose:()=>{find("[data-owned-password]").value="";find("[data-owned-repeat]").value="";root.removeEventListener("click",click);root.removeEventListener("input",input);root.removeEventListener("change",input);}});
  }
  return Object.freeze({create,mount});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornLogOwnedUi;
