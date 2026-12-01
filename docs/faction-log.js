"use strict";
const tornFactionLog=(()=>{
 const channels=[["main","Main News",["main"]],["attacking","Attacking",["attacking"]],["funds","Funds",["funds"]],["armory","Armory",["armoryAction","armoryDeposit"]],["crimes","Crimes",["crimes"]],["membership","Membership",["membership"]]];
 const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let scope=null,selected="main",records=new Map(),checked=new Map(),errors=new Map(),enabled=true,busy=false,next=0,query="";
 function normalize(payload,source,now=Date.now()){
  if(!Array.isArray(payload?.news)||payload.news.length>100)throw Error("Unexpected faction news response");
  return payload.news.map(x=>{const at=x?.timestamp*1000;if(typeof x?.id!=="string"||!x.id||x.id.length>120||!Number.isSafeInteger(at)||at<Date.UTC(2004,0,1)||at>now+300000||typeof x.text!=="string"||!x.text.trim()||x.text.length>4000)throw Error("Invalid news row");return {id:x.id,at,text:x.text,source};});
 }
 function current(){
  const snap=tornGuideApi.factionAccess().snapshot,k=snap?JSON.stringify([snap.owner,snap.faction,snap.connection]):null;
  if(k!==scope){scope=k;records=new Map();checked=new Map();errors=new Map();selected="main";query="";enabled=true;next=0;}
  return snap;
 }
 function rowsFor(channel,map,q=""){
  const sources=channels.find(x=>x[0]===channel)?.[2]??[];
  return sources.flatMap(s=>map.get(s)??[]).filter(x=>!q||x.text.toLowerCase().includes(q.toLowerCase())).sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id));
 }
 function paint(){const node=document.querySelector("[data-faction-log-content]");if(node&&location.hash==="#faction")node.innerHTML=content();}
 async function tick(now=Date.now()){
  const snap=current();if(!snap||!enabled||busy||now<next||document.visibilityState!=="visible"||location.hash!=="#faction")return;
  const sources=channels.find(x=>x[0]===selected)[2];const source=[...sources].filter(x=>!errors.has(x)&&now-(checked.get(x)??0)>=300000).sort((a,b)=>(checked.get(a)??0)-(checked.get(b)??0))[0];if(!source)return;
  const key=scope;busy=true;next=now+10000;
  try{const result=await tornGuideApi.idleLogPage(null,null,{faction:snap.faction,category:source});if(!current()||scope!==key||!enabled)return;
   if(result.status==="ok"){const incoming=normalize(result.payload,source),map=new Map((records.get(source)??[]).map(x=>[x.id,x]));for(const x of incoming)map.set(x.id,x);records.set(source,[...map.values()].sort((a,b)=>b.at-a.at).slice(0,2000));checked.set(source,Date.now());}
   else if(result.status==="stopped")errors.set(source,result.reason??"Unavailable");
   else if(result.status==="backoff")next=now+600000;
   paint();
  }catch{if(scope===key){errors.set(source,"Unexpected news response");paint();}}finally{busy=false;}
 }
 function content(){
  const snap=current(),rows=rowsFor(selected,records,query),sources=channels.find(x=>x[0]===selected)[2];
  return '<div class="faction-news-status"><small>'+esc(!snap?"Verify faction API access above to load restricted news.":sources.map(s=>errors.get(s)??(checked.has(s)?s+" checked "+new Date(checked.get(s)).toISOString().slice(11,19)+" TCT":"Waiting for idle API slot")).join(" · "))+'</small><button type="button" data-faction-news-toggle '+(!snap?"disabled":"")+'>'+(enabled?"Pause sync":"Resume sync")+'</button></div><div class="faction-news-scroll">'+(rows.length?'<table class="faction-news-table"><tbody>'+rows.slice(0,200).map(x=>'<tr><td>'+esc(x.text)+'</td><td><time datetime="'+new Date(x.at).toISOString()+'">'+new Date(x.at).toISOString().slice(11,19)+'<br>'+new Date(x.at).toISOString().slice(0,10)+'</time></td></tr>').join("")+'</tbody></table>':'<p class="fine-print">No captured records for this channel yet.</p>')+'</div><small class="fine-print">'+rows.length+' matching records · newest 200 displayed · session only; no server upload or verified complete history.</small>';
 }
 function render(){current();return '<section class="panel faction-news"><div class="panel-heading"><h2>Faction logs</h2></div><div class="faction-news-tabs" role="group" aria-label="Faction news channels">'+channels.map(([id,label])=>'<button type="button" data-faction-channel="'+id+'" aria-pressed="'+(id===selected)+'">'+label+'</button>').join("")+'</div><div class="panel-content"><label>Search <input type="search" data-faction-news-query value="'+esc(query)+'" placeholder="Search this channel"></label><div data-faction-log-content>'+content()+'</div></div></section>';}
 function wire(view){if(view.dataset.factionNewsBound)return;view.dataset.factionNewsBound="1";view.addEventListener("click",e=>{if(location.hash!=="#faction")return;const tab=e.target.closest("[data-faction-channel]");if(tab&&channels.some(x=>x[0]===tab.dataset.factionChannel)){selected=tab.dataset.factionChannel;query="";view.querySelector("[data-faction-news-query]").value="";for(const b of view.querySelectorAll("[data-faction-channel]"))b.setAttribute("aria-pressed",String(b===tab));paint();tick();}else if(e.target.closest("[data-faction-news-toggle]")){enabled=!enabled;if(enabled){errors.clear();next=0;}paint();if(enabled)tick();}});view.addEventListener("input",e=>{if(location.hash==="#faction"&&e.target.matches("[data-faction-news-query]")){query=e.target.value;paint();}});}
 return {render,wire,tick,normalize,rowsFor,channels};
})();
