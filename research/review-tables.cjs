/** Export the precise gaps on partial days and the retrospective extreme-value flags.
 * node research/review-tables.cjs [--check]
 * Whole missing days are reported separately in web/data/audit.json.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const M = require('../web/metrics.js');
const data = M.ingest(require('../web/data/flows.json'));
const audit = require('../web/data/audit.json');
const names = '南京市 无锡市 徐州市 常州市 苏州市 南通市 连云港市 淮安市 盐城市 扬州市 镇江市 泰州市 宿迁市'
  .split(' ').concat(require('../web/data/names.json').map(x=>x[0]));
const source = 'Xu, Zheng, Xu & Ma (2026) · DIMNet-CPC v3 · https://doi.org/10.6084/m9.figshare.33154163.v3 · CC BY 4.0 · checks by Heyu11125';
function link(day,a,b) {
  const inbound = a>=13;
  const p = new URLSearchParams({
    view:'map',city:inbound?b:a,dir:inbound?'in':'out',
    scope:Math.max(a,b)<13?'province':'outside',day
  });
  if (Math.max(a,b)>=13) p.set('selected',inbound?a:b);
  return 'https://jiangsu-flow-atlas.russetshore512.chatgpt.site/#'+p;
}
function exportTable(name,rows) {
  const quote = v => {
    assert(v!==undefined && !/^\s*[=+@-]/.test(String(v)));
    return '"'+String(v).replaceAll('"','""')+'"';
  };
  const body = '\ufeff'+rows.map(row=>row.map(quote).join(',')).join('\n')+'\n';
  const target = path.resolve(__dirname,'../docs',name+'.csv');
  if (process.argv.includes('--check')) assert.equal(fs.readFileSync(target,'utf8'),body);
  else fs.writeFileSync(target,body);
  console.log(name,rows.length-1,'rows');
}

const gaps = [['日期','出发地','目的地','省内有记录方向数','出发地缺少的流出方向数','目的地缺少的流入方向数','记录状态','查看出发地当日地图','来源']];
let grouped = 0, single = 0;
for (const day of data.dates) {
  const count = data.count[day];
  if (count===156) continue;
  assert.equal(count,audit.partial[day]);
  const missing = [];
  const out = Array(13).fill(0), inbound = Array(13).fill(0);
  data.flows[day].forEach((v,k)=>{
    const a=Math.floor(k/13), b=k%13;
    if (v!==null || a===b) return;
    out[a]++;inbound[b]++;missing.push([a,b]);
  });
  assert.equal(missing.length,156-count);
  const absent = [];
  for (let i=0;i<13;i++) {
    if (out[i]===12) absent.push(names[i]+'全部流出');
    if (inbound[i]===12) absent.push(names[i]+'全部流入');
  }
  if (absent.length) {
    grouped++;
    if (absent.length===1 && count===144) single++;
    console.log(day, absent.join('、'));
  }
  for (const [a,b] of missing) {
    gaps.push([M.iso(day),names[a],names[b],count,out[a],inbound[b],'缺失，估算人次未知',link(day,a,b),source]);
  }
}
assert.equal(grouped,11);
assert.equal(single,10);
assert.equal(gaps.length,278);
exportTable('missing-directions',gaps);

const flags = [['日期','出发地','目的地','估算人次','该方向有记录日中位数','相对中位数倍数','有记录天数','记录状态','查看当日地图','来源']];
for (const [day,a,b,v,med,n] of audit.extremes) {
  assert((a<13)!==(b<13) && med>0 && n>=30 && v>=1000 && v>=100*med);
  flags.push([M.iso(day),names[a],names[b],v,med,(v/med).toFixed(2),n,'待复核，保留原值',link(day,a,b),source]);
}
assert.equal(flags.length,22);
exportTable('review-flags',flags);
