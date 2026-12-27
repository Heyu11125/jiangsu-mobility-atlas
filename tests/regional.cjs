/* Check holdout separation, metric arithmetic and the public CSV writer.
   Pass --write to refresh docs/rail-check.csv after a deliberate rebuild. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const assert = require('node:assert/strict');
const {build,fit,score} = require('../research/regional.cjs');
const archive = require('../web/data/regional.json');
const root = path.resolve(__dirname,'..');
const regenerated = build();
assert.deepEqual(regenerated,archive);
assert.equal(archive.days,79);
assert.deepEqual([archive.suzhou.train,archive.suzhou.test,archive.jiangsu.train,archive.jiangsu.test],[5,3,4,2]);
const close = (x,y,eps=1e-8) => assert(Math.abs(x-y)<eps,`${x} != ${y}`);
const records = [];
for(const key of ['suzhou','jiangsu']){
  const z=archive[key];
  assert.equal(z.rows.length+z.excluded.length,15);
  const training=z.rows.filter(r=>r.year!==2025);
  const test=z.rows.filter(r=>r.year===2025);
  const sum=(a,k)=>a.reduce((s,x)=>s+x[k],0);
  const scale=sum(training,'obs')/sum(training,'atlas');
  const daily=sum(training,'obs')/sum(training,'days');
  close(z.k,scale);
  const pseudo=z.rows.map(r=>r.year!==2025?r:{...r,obs:r.obs*3.5});
  assert.deepEqual(fit(pseudo).pred,fit(z.rows).pred,'Held-out values must not affect fit');
  assert.equal(training.some(r=>r.scaled!=null),false);
  for(const v of test) {
    close(v.scaled,scale*v.atlas,.501); close(v.mean,daily*v.days,.501);
    const last=training.find(r=>r.holiday===v.holiday&&r.year===2024);
    if(!last)assert.equal(v.previous,null);
    else close(v.previous,last.obs*v.days/last.days,.501);
    assert(v.alerts.length===0&&v.externalCells<v.possibleCells);
  }
  const common=test.filter(r=>r.previous!=null);
  assert.equal(common.length,2);
  for(const [rows,metrics] of [[test,z.all],[common,z.matched]]){
    for(const m of ['scaled','mean','previous']){
      if(!metrics[m])continue;
      const dif=rows.map(r=>r[m]-r.obs);
      const err=dif.reduce((s,d)=>s+Math.abs(d),0);
      close(err/sum(rows,'obs'),metrics[m].wape,1e-6);
      close(err/rows.length,metrics[m].mae,1.01);
      close(sum(rows,m)/sum(rows,'obs')-1,metrics[m].bias,1e-6);
    }
  }
}
assert.equal(score([],'scaled'),null);
close(archive.suzhou.all.scaled.wape,.12671903);
close(archive.jiangsu.all.scaled.wape,.173593804);
assert.equal(archive.suzhou.matched.winsPrevious,1);
assert.equal(archive.jiangsu.matched.winsPrevious,0);
assert.equal(archive.suzhou.rows.find(r=>r.key==='2025-spring').previous,null);
assert.equal(archive.suzhou.variants.length,7);
assert.equal(archive.jiangsu.variants.length,4);
assert(archive.jiangsu.variants.find(v=>v.id==='noRounded').wape<archive.jiangsu.matched.previous.wape);
const scripts = ['metrics','common','regional'].map(k=>fs.readFileSync(path.join(root,'web',k+'.js'),'utf8')).join('\n');
let blob,clicked=false;
const clickTarget={click(){clicked=true;},remove(){}};
const context=vm.createContext({
  region:archive,Blob,URLSearchParams,
  URL:{createObjectURL(b){blob=b;return 'blob:test';},revokeObjectURL(){}},
  document:{createElement(k){assert.equal(k,'a');return clickTarget;},body:{append(){}}},
  setTimeout(){}
});
vm.runInContext(scripts,context);
async function exportCheck(){
  for(const lang of ['zh','en'])for(const key of ['suzhou','jiangsu']){
    context.lang=lang;context.key=key;clicked=false;
    const rows=vm.runInContext(`S.lang=lang;S.series=key;railCSV(region[key])`,context);
    context.rows=rows;
    vm.runInContext("download('rail-check',rows)",context);
    assert(clicked&&clickTarget.download==='rail-check.csv');
    assert.equal(blob.type,'text/csv;charset=utf-8');
    assert.equal(rows.length,archive[key].rows.length+1);
    assert(rows.every(r=>r.length===rows[0].length));
    assert(rows.slice(1).every(r=>r[25].startsWith('https://')));
    for(const r of rows.slice(1)) {
      assert.equal(r[28]+(r[29]??0),r[7]);
      if(r[30]!=null)close(r[30],r[15]/(r[15]+r[16]));
      if(r[31]!=null)close(r[31],r[28]/r[7]);
    }
    const lines=(await blob.text()).trimEnd().split('\r\n');
    assert.equal(lines.length,rows.length);
    assert(!lines.some(s=>s.includes('undefined')||s.includes('NaN')||s.includes('null')));
    if(lang==='zh')records.push(...lines.slice(records.length?1:0));
  }
  assert.equal(records.length,15);
  const summary='\ufeff'+records.join('\n')+'\n';
  const dest=path.join(root,'docs/rail-check.csv');
  if(process.argv.includes('--write'))fs.writeFileSync(dest,summary);
  assert.equal(fs.readFileSync(dest,'utf8'),summary);
  console.log('PASS · 14 rail observations, 16 exclusions, separate denominators, no test leakage, bilingual CSV.');
}
exportCheck().catch(e=>{console.error(e);process.exitCode=1;});
