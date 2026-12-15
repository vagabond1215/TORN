"use strict";
// Display only: do not use formatted dates as storage keys or input values.
const tornDateFormat=(()=>{
 const months=["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
 const pad=n=>String(n).padStart(2,"0");
 function asDate(value){if(value==null||value==="")return null;const d=value instanceof Date?value:new Date(value);return Number.isFinite(d.getTime())?d:null;}
 function day(value,zone="UTC"){
  const d=asDate(value);if(!d)return "Unknown";
  if(zone==="UTC")return pad(d.getUTCDate())+months[d.getUTCMonth()]+String(d.getUTCFullYear()).padStart(4,"0");
  const opts={day:"2-digit",month:"2-digit",year:"numeric",calendar:"gregory",numberingSystem:"latn"};if(zone!=="local")opts.timeZone=zone;
  try{const p=Object.fromEntries(new Intl.DateTimeFormat("en-GB",opts).formatToParts(d).map(x=>[x.type,x.value]));return p.day+months[Number(p.month)-1]+p.year.padStart(4,"0");}catch{return day(d);}
 }
 function utcTime(value,seconds=false,milliseconds=false){const d=asDate(value);return d?pad(d.getUTCHours())+":"+pad(d.getUTCMinutes())+(seconds?":"+pad(d.getUTCSeconds())+(milliseconds?"."+String(d.getUTCMilliseconds()).padStart(3,"0"):""):""):"Unknown";}
 function utc(value,seconds=false,suffix=true,milliseconds=false){const d=asDate(value);return d?day(d)+" "+utcTime(d,seconds,milliseconds)+(suffix?" TCT":""):"Unknown";}
 function zoned(value,zone="local"){const d=asDate(value);if(!d)return "Unknown";const opts={timeStyle:"short"};if(zone!=="local")opts.timeZone=zone;try{return day(d,zone)+" "+new Intl.DateTimeFormat(undefined,opts).format(d);}catch{return utc(d);}}
 return {day,utc,utcTime,zoned};
})();
if(typeof module!=="undefined")module.exports=tornDateFormat;
