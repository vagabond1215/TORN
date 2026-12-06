"use strict";
/* Production host boundary. The caller's compile-time disabled flag is not
 * a preference, query parameter or remote switch. No timers or auto-start.
 * Enabled path requires a separately reviewed complete asset manifest.
 */
const tornLogHost=(()=>{
  const result=status=>Promise.resolve({status});
  function create({enabled=false,legacy,api,build,visible=()=>true}){
    if(enabled!==true)return Object.freeze({
      tick:now=>legacy.tick(now),beforeRoute:()=>{},mount:()=>{},lifecycle:()=>{},pageHide:()=>{},state:()=>"disabled"
    });
    let bundle=null,panel=null,root=null,route=null,serial=0,verification=null,verificationStatus="",verificationLease=null,signature=null;
    // Never fall back to legacy after starting managed attachment.
    try{bundle=build(change);}catch{
      try{void Promise.resolve(legacy.manageApiWorker()).catch(()=>{});}catch{}
    }
    function lease(){try{return api.idleLogSession();}catch{return null;}}
    function valid(l){return !!l&&l.isCurrent()===true&&visible()===true;}
    function change(snapshot){
      if(!root||route!=="log"||!panel)return;
      const next=JSON.stringify(snapshot);
      if(next!==signature){signature=next;panel.render();}
      renderVerification();
    }
    function renderVerification(){
      if(!root||route!=="log")return;
      const button=root.querySelector("[data-log-host-verify]"),status=root.querySelector("[data-log-host-verification]");
      if(!button||!status)return;
      const l=lease(),verified=valid(l)&&l.isVerified()===true;
      if(verificationLease&&!valid(verificationLease)){verificationStatus="";verificationLease=null;}
      button.disabled=!!verification||!valid(l)||verified;
      status.textContent=verificationStatus||(verified?"Account verified.":!valid(l)?"Connect a visible account first.":"Verify the restored account before acquiring ownership.");
    }
    async function verify(){
      if(!bundle||route!=="log"||verification)return {status:"unavailable"};
      const l=lease();if(!valid(l))return {status:"verification-required"};
      if(l.isVerified())return {status:"verified"};
      const token=serial,op={};verification=op;verificationLease=l;verificationStatus="Verifying account…";renderVerification();
      const current=()=>serial===token&&route==="log"&&valid(l);
      try{
        // Verification-only uses existing idle request slot and cooldown.
        const response=await api.idleLogPage(null,{isCurrent:current,verifyOnly:true});
        if(!current())return {status:"cancelled"};
        const verified=response?.status==="verified"&&l.isVerified()===true;
        verificationStatus=verified?"Account verified.":response?.status==="busy"?"Shared API slot busy. Retry manually.":response?.status==="backoff"?"API cooling down. Retry later.":"Account verification did not complete.";
        bundle.model.lifecycle();
        return {status:verified?"verified":response?.status??"verification-error"};
      }catch{if(current())verificationStatus="Account verification failed.";return {status:current()?"verification-error":"cancelled"};}
      finally{if(verification===op)verification=null;renderVerification();}
    }
    function unmount(){
      panel?.dispose();panel=null;signature=null;
      // Remove credential inputs and previously displayed private rows even
      // when the route's parent is retained (e.g. profile route).
      if(root)root.replaceChildren();
      root=null;
    }
    function leave(){
      serial++;verificationStatus="";
      unmount();
      // release() fences immediately; drain continues asynchronously.
      if(bundle)void bundle.model.leave();
    }
    function beforeRoute(next){
      if(route==="log"&&next!=="log")leave();
      else if(route==="log"&&next==="log")unmount();
      route=next;
    }
    function mount(view){
      if(route!=="log")return;
      root=view.ownerDocument.createElement("section");
      root.className="panel";view.append(root);
      if(!bundle){root.textContent="Durable Log integration unavailable; collection is stopped.";return;}
      const heading=view.ownerDocument.createElement("div");heading.className="panel-heading";
      heading.textContent="Durable activity archive (staged)";
      const content=view.ownerDocument.createElement("div");content.className="panel-content";
      const verificationBox=view.ownerDocument.createElement("div");verificationBox.className="log-actions";
      verificationBox.innerHTML='<button type="button" data-log-host-verify>Verify account</button><small data-log-host-verification role="status"></small>';
      verificationBox.querySelector("button").addEventListener("click",()=>{void verify();});
      const controls=view.ownerDocument.createElement("div");content.append(verificationBox,controls);root.append(heading,content);
      panel=bundle.mount(controls,bundle.model);signature=null;renderVerification();
    }
    function lifecycle(){
      if(!visible()){serial++;verificationStatus="";}
      bundle?.model.lifecycle();renderVerification();
    }
    function pageHide(){
      // BFCache may restore the same DOM without a route render. Release and
      // clear private state but retain the mounted controls for pageshow.
      serial++;verificationStatus="";verificationLease=null;
      if(bundle)void bundle.model.leave();
      renderVerification();
    }
    function tick(now){
      if(!bundle||route!=="log")return result("idle");
      return bundle.model.tick(now);
    }
    return Object.freeze({beforeRoute,mount,lifecycle,pageHide,tick,verify,state:()=>bundle?"staged":"blocked"});
  }
  return Object.freeze({create});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=tornLogHost;
