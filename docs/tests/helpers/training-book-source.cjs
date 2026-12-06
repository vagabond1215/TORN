"use strict";
// Reuse the actual shared resolver in isolated Planner/sequencer fixtures.
// Do not install fake always-active book evidence or load the API coordinator.
module.exports=function trainingBookSource(read){
 const source=read("guide-features.js"),start=source.indexOf("function tornBookTileStatus("),end=source.indexOf("function tornBarProjection(",start);
 if(start<0||end<=start)throw Error("Shared training book resolver boundary missing");
 const books=source.slice(start,end);
 for(const name of ["const tornTrainingBooks","function tornActiveBookEvidence","function tornHappinessBook"])if(!books.includes(name))throw Error("Incomplete training book resolver: "+name);
 return books;
};
