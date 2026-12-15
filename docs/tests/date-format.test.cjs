"use strict";
const a=require("node:assert/strict"),D=require("../date-format.js");
const at=Date.parse("2026-12-19T10:15:32Z");
a.equal(D.day(at),"19DEC2026");a.equal(D.utc(at),"19DEC2026 10:15 TCT");a.equal(D.utc(at,true,false),"19DEC2026 10:15:32");
a.equal(D.day("2026-01-02"),"02JAN2026");a.equal(D.day("2027-01-01T01:00:00Z","America/New_York"),"31DEC2026");
a.equal(D.day("2026-12-31T23:30:00Z","Asia/Tokyo"),"01JAN2027");
a.equal(D.day(null),"Unknown");a.equal(D.utc("bad"),"Unknown");a.ok(D.zoned(at,"UTC").startsWith("19DEC2026 "));
a.equal(D.utc(at+234,true,true,true),"19DEC2026 10:15:32.234 TCT");
console.log("Date display format, UTC/local boundaries and invalid inputs passed.");
