"use strict";
// Manual, local constraint helper. No interaction with the game.
// Community guides describe distinct digits 1–9; alternate domain allows 0.
const tornChristmasTools=(()=>{
 function domain(zero=false){const d=zero?"0123456789":"123456789";let out=[];for(const a of d)for(const b of d)for(const c of d)if(a!==b&&a!==c&&b!==c)out.push(a+b+c);return out;}
 function valid(g,zero=false){return typeof g==="string"&&g.length===3&&new Set(g).size===3&&[...g].every(d=>(zero?"0123456789":"123456789").includes(d));}
 function feedback(code,guess){return [...guess].map((d,i)=>code[i]===d?"g":code.includes(d)?"o":"x").join("");}
 function solve(rows,zero=false){
 const all=domain(zero);if(!Array.isArray(rows)||rows.length>4||rows.some(r=>!valid(r.guess,zero)||!(/^[gox]{3}$/).test(r.result)))return {error:"Enter three distinct digits and three feedback colors for each completed attempt.",candidates:[],guess:null};
 const candidates=all.filter(c=>rows.every(r=>feedback(c,r.guess)===r.result));if(!candidates.length)return {error:"No possible code. Check your digits, colors and selected digit range.",candidates,guess:null};
 if(rows.length>=4)return {candidates,guess:null,error:null};
 if(rows.some(r=>r.result==="ggg"))return {candidates,guess:null,error:null};
 if(candidates.length===1||rows.length===3)return {candidates,guess:candidates[0],error:null};
 if(!rows.length)return {candidates,guess:"123",error:null};
 let best=null,score=Infinity,worst=Infinity;const set=new Set(candidates);
 for(const guess of all){const bins={};for(const c of candidates){const f=feedback(c,guess);bins[f]=(bins[f]??0)+1;}const counts=Object.values(bins),s=counts.reduce((n,k)=>n+k*k,0),w=Math.max(...counts);if(s<score||s===score&&(w<worst||w===worst&&set.has(guess)&&!set.has(best))){score=s;worst=w;best=guess;}}
 return {candidates,guess:best,error:null};
 }
 let rows=[],zero=false,message="",draft="",previousOwner=null;
 function reset(){rows=[];zero=false;message="";draft="";}
 function render(){const owner=String(tornGuideApi.state.identity?.id??"guest");if(owner!==previousOwner){previousOwner=owner;reset();}const e=tornWorkspace.esc,p=tornWorkspace.panel,result=solve(rows,zero),solved=rows.some(r=>r.result==="ggg"),remaining=4-rows.length;
 const options='<option value="x">Absent / gray-red</option><option value="o">Present / orange</option><option value="g">Correct position / green</option>';
 return p("Combination chest helper",'<p>Enter each guess and its observed colors manually. Green is correct placement; orange is present elsewhere; gray/red is absent. Four attempts total. Nothing is sent to Torn.</p><label><input type="checkbox" data-ct-zero '+(zero?"checked":"")+'> Include zero (only if your game shows it; resets helper)</label><p class="fine-print">Assumes distinct digits, normally 1–9 per community examples; current launch rules take precedence. Suggestions minimize expected remaining possibilities, not guaranteed success.</p>'+
 '<div class="workspace-metrics"><div><small>Attempts left</small><strong>'+remaining+'</strong></div><div><small>Possible codes</small><strong>'+result.candidates.length+'</strong></div><div><small>Suggested guess</small><strong>'+e(solved?"Solved":result.guess??"—")+'</strong></div></div>'+
 (message||result.error?'<p role="status">'+e(message||result.error)+'</p>':"")+
 (rows.length?'<ol>'+rows.map(r=>'<li>'+e(r.guess)+' · '+[...r.result].map(c=>({g:"Green",o:"Orange",x:"Absent"})[c]).join(" / ")+'</li>').join("")+'</ol>':"")+
 (!solved&&remaining>0?'<form data-ct-guess><div class="event-fields"><label>Actual guess<input name="guess" inputmode="numeric" minlength="3" maxlength="3" pattern="[0-9]{3}" value="'+e(draft||result.guess||"")+'" required></label>'+[1,2,3].map(i=>'<label>Digit '+i+' feedback<select name="f'+i+'">'+options+'</select></label>').join("")+'</div><button type="submit" class="button secondary">Record result</button></form>':"")+
 '<div class="attack-actions"><button type="button" data-ct-undo '+(!rows.length?"disabled":"")+'>Undo last guess</button><button type="button" data-ct-reset>New chest</button></div>'+
 (rows.length===3&&result.candidates.length>1?'<p class="fine-print">Last attempt: multiple possible codes remain. No guaranteed solution; choose one of the candidates.</p>':"")+
 (result.candidates.length&&result.candidates.length<=30?'<p>Possible codes: '+e(result.candidates.join(", "))+'</p>':"")+
 '<p><a href="https://www.torn.com/forums.php?p=threads&amp;t=16439855" target="_blank" rel="noopener noreferrer">Community strategy reference</a></p>')+
 p("Loot value estimator",'<p>Estimate gross item value using quantities and your own observed prices. Not actual proceeds or a market feed.</p><form data-ct-value><div class="event-fields"><label>Quantity<input name="quantity" type="number" min="0" max="1000000" step="1" required value="1"></label><label>Unit price (Torn $)<input name="price" type="number" min="0" max="1000000000" step="1" required value="0"></label><label>Estimated sale fee (%)<input name="fee" type="number" min="0" max="100" step="0.01" required value="0"></label></div><button class="button secondary" type="submit">Calculate</button><p data-ct-value-result role="status">Enter your own price and fee.</p></form><p><a href="https://www.torn.com/page.php?sid=ItemMarket" target="_blank" rel="noopener noreferrer">Open Item Market</a></p>');
 }
 function estimate(quantity,price,fee){if(!Number.isSafeInteger(quantity)||quantity<0||quantity>1000000||!Number.isSafeInteger(price)||price<0||price>1000000000||!Number.isFinite(fee)||fee<0||fee>100)return null;const gross=quantity*price;return {gross,net:Math.round(gross*(1-fee/100))};}
 function wire(view,draw){if(view.dataset.ctToolsBound)return;view.dataset.ctToolsBound="1";const active=()=>location.hash==="#events"&&!!view.querySelector("[data-ct-zero]");
 view.addEventListener("change",ev=>{if(!active()||!ev.target.matches("[data-ct-zero]"))return;reset();zero=ev.target.checked;draw("[data-ct-zero]");});
 view.addEventListener("click",ev=>{if(!active())return;const b=ev.target.closest("[data-ct-undo],[data-ct-reset]");if(!b||b.disabled)return;if(b.hasAttribute("data-ct-reset")){rows=[];draft="";}else{draft=rows.pop()?.guess??"";}message="";draw();});
 view.addEventListener("submit",ev=>{if(!active())return;const f=ev.target;if(f.matches("[data-ct-guess]")){ev.preventDefault();const data=new FormData(f),guess=String(data.get("guess")),result=[1,2,3].map(i=>data.get("f"+i)).join("");draft=guess;if(!valid(guess,zero)||!(/^[gox]{3}$/).test(result)){message="Use three distinct digits in the selected range.";draw();return;}const next=[...rows,{guess,result}];if(rows.length>=4)return;const s=solve(next,zero);if(s.error){message=s.error;draw();return;}rows=next;draft="";message="";draw();}else if(f.matches("[data-ct-value]")){ev.preventDefault();const d=new FormData(f),keys=["quantity","price","fee"],v=keys.map(k=>String(d.get(k)??"").trim()),result=v.some(x=>!x)?null:estimate(...v.map(Number));f.querySelector("[data-ct-value-result]").textContent=result?"Gross: $"+result.gross.toLocaleString("en-US")+" · Estimated net: $"+result.net.toLocaleString("en-US"):"Enter valid amounts.";}});}
 return {domain,valid,feedback,solve,estimate,render,wire};
})();
if(typeof module!=="undefined")module.exports=tornChristmasTools;
