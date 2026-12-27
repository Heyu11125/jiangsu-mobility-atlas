// Recalculate three cases from the published integer DIMNet-CPC estimates.
// Run with Node.js 18+ and optionally supply a path to flows.json.
// Source: Xu et al. (2026), https://doi.org/10.6084/m9.figshare.33154163.v3
// Unit: estimated person-trips. The same person can contribute multiple trips.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const file = process.argv[2] || path.join(__dirname, '../web/data/flows.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const cities = '南京 无锡 徐州 常州 苏州 南通 连云港 淮安 盐城 扬州 镇江 泰州 宿迁'.split(' ');
const size = cities.length;
const pairs = cities.flatMap((city,i) => cities.slice(i+1).map((other,j) => [i, i+j+1]));
const whole = d => data[d]?.length === 169 &&
  data[d].every((x,j) => j%14 === 0 ? x === null : Number.isFinite(x) && x>=0);
const weekday = d => new Date(Date.UTC(+d.slice(0,4), +d.slice(4,6)-1, +d.slice(6))).getUTCDay();
const sum = (a,f) => a.reduce((s,e) => s+f(e),0);
const pairName = ([i,j]) => cities[i]+'↔'+cities[j];
function stats(days, [i,j]) {
  assert(days.length && days.every(whole));
  const forward = sum(days, d => data[d][i*size+j]);
  const reverse = sum(days, d => data[d][j*size+i]);
  const both = forward+reverse;
  return {name:pairName([i,j]), days:days.length, forward, reverse, both, daily:both/days.length,
    gap:forward-reverse, forwardShare:forward/both};
}
function leadingPair(days) {
  const sort = pairs.map(p => stats(days,p)).sort((x,y)=>y.both-x.both);
  const total = sum(sort, r=>r.both);
  assert.equal(total,sum(days,d=>sum(data[d],x=>x??0)));
  return {...sort[0], total, provinceShare:sort[0].both/total, second:sort[1]};
}
function dailyRows(ds,p) {
  return ds.map(d=>({date:d,...stats([d],p)}));
}
const first = ['20250125','20250126','20250127'];
const second = ['20250201','20250202','20250203'];
assert.deepEqual(first.map(weekday),second.map(weekday));
const turns = pairs.map(p=>{
  const before=stats(first,p), after=stats(second,p);
  return {before,after,deltaAbs:Math.abs(before.gap-after.gap),
    percentagePointChange:100*(after.forwardShare-before.forwardShare)};
}).sort((a,b)=>b.deltaAbs-a.deltaAbs);
assert.equal(turns[0].before.name,'苏州↔盐城');
const march=Array.from({length:31},(_,i)=>'202503'+String(i+1).padStart(2,'0'));
const wk=march.filter(d=>[0,6].includes(weekday(d)));
const other=march.filter(d=>![0,6].includes(weekday(d)));
assert.equal(wk.length,10);assert.equal(other.length,21);
const lifts=pairs.map(p=>{
  const weekend=stats(wk,p), mondayToFriday=stats(other,p);
  return {weekend,mondayToFriday,delta:weekend.daily-mondayToFriday.daily,
    relative:weekend.daily/mondayToFriday.daily-1};
}).sort((a,b)=>b.delta-a.delta);
assert.equal(lifts[0].weekend.name,'南京↔扬州');
const annual = Object.keys(data).filter(d=>d.startsWith('2025')&&whole(d));
assert.equal(annual.length,356);
const leading=leadingPair(march);
assert.equal(leading.name,'无锡↔苏州');
// A positive common multiplier per date cancels within that date.
// Use daily shares, then give each day equal weight. This cannot correct
// direction-specific error, population selection or missing links.
function summary(values) {
  assert(values.length && values.every(Number.isFinite));
  return {min:Math.min(...values),mean:sum(values,x=>x)/values.length,max:Math.max(...values)};
}
const dailyDirection=ds=>summary(dailyRows(ds,[4,8]).map(r=>r.forwardShare));
const dailyProvinceShare=ds=>summary(ds.map(d=>stats([d],[0,9]).both/sum(data[d],x=>x??0)));
const before=dailyDirection(first), after=dailyDirection(second);
assert(before.min>0.5 && after.max<0.5);
const weekend=dailyProvinceShare(wk), weekdays=dailyProvinceShare(other);
const leads=march.map(d=>{
  const row=leadingPair([d]);
  assert.equal(row.name,leading.name);
  return row.both-row.second.both;
});
assert(Math.min(...leads)>0);
const scaleSensitivity={
  suzhouToYancheng:{before,after},
  nanjingYangzhouDailyProvinceShare:{weekend,weekdays,relative:weekend.mean/weekdays.mean-1},
  wuxiSuzhou:{daysStrictlyFirst:leads.length,smallestDailyLead:Math.min(...leads)}
};
console.log(JSON.stringify({
  scaleSensitivity,
  pairedDates: {first,second,...turns[0],daily:dailyRows([...first,...second],[4,8])},
  marchWeekends: {...lifts[0],peak:dailyRows(march,[0,9]).sort((a,b)=>b.both-a.both)[0]},
  marchTopPair: {...leading,peak:dailyRows(march,[1,4]).sort((a,b)=>b.both-a.both)[0]},
  topPairOnCompleteDaysIn2025: leadingPair(annual)
},null,2));
