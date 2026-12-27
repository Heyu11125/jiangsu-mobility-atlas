/** Run with node tests/atlas.cjs. Tests use the same pure functions as the site. */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const M=require('../web/metrics.js');
const base=path.resolve(__dirname,'../web');
const read=name=>fs.readFileSync(path.join(base,name));
const json=file=>JSON.parse(read('data/'+file+'.json'));
const data=M.ingest(json('flows'));
const b=json('hindcast'),e=json('calendar'),context=json('context');
const approx=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} does not match ${b}`);

assert.equal(data.dates.length,2043);
assert.equal(data.full.length,2029);
assert.equal(M.sum(Object.values(data.count)),318431);
assert.equal(M.span('20200101','20251231'),2192);
assert.equal(M.isDay('20240229'),true);
assert.equal(M.isDay('20250229'),false);
assert.equal(data.count['20250522'],28);
assert.equal(M.daily(data,'20250522',0,'out').local,3);
assert.equal(M.daily(data,'20200715',0,'out').total,null);
assert.equal(M.daily(data,'20251001',0,'out').total,1897552);
assert.equal(M.daily(data,'20251001',0,'out').list[0].j,10);
assert.equal(M.pair(data,0,1,'20250522','20250522').rank,null);
assert.equal(M.pair(data,0,1,'20200101','20251231').absent,149);
assert.equal(M.pair(data,0,1,'20200101','20251231').partial,14);
for(const [year,annual] of Object.entries(data.annual)){
  assert.equal(M.sum(annual.in),M.sum(annual.out));
  assert.equal(M.sum(annual.in),M.pair(data,1,4,year+'0101',year+'1231').all);
  assert.deepEqual(context[year].cities.map(c=>c.code),Array.from({length:13},(_,i)=>String(320100+i*100)));
}
const before=M.pair(data,4,8,'20250125','20250127'),after=M.pair(data,4,8,'20250201','20250203');
assert.deepEqual([before.x,before.y,after.x,after.y],[984356,96610,132961,849036]);
assert.equal(before.rows.map(r=>M.weekday(r.d)).join(),after.rows.map(r=>M.weekday(r.d)).join());
assert(e.schedule['2025'].work.includes('2025-01-26'));
assert(!e.schedule['2025'].work.includes('2025-02-02'));
const weekend=M.pair(data,0,9,'20250301','20250331');
const lift=(M.sum(weekend.rows.filter(r=>r.weekend),r=>r.total)/10)/(M.sum(weekend.rows.filter(r=>!r.weekend),r=>r.total)/21)-1;
approx(lift,.4312717399);
const top=M.pair(data,1,4,'20250301','20250331');
assert.equal(top.rank,1);assert.equal(top.total,16947056);
assert.equal(M.sum(top.pairs,x=>x.v),161515067);
assert.equal(M.compare(data,context,'2025','population').n,12);
assert.equal(M.compare(data,context,'2025','passengers').rho,null);
approx(M.compare(data,context,'2024','population').rho,.401098901);
assert.equal(M.compare(data,context,'2024','population').rows[2].flowRank,12);
const sample=M.testRows(b,e);
assert.equal(sample.length,300);
assert.equal(M.scores(sample).n,3900);
assert.equal(Object.keys(b.excluded).length,65);
assert.equal(M.testRows(b,e,-1,'03','holiday').length,0);
for(const [k,group] of Object.entries(e.breakdown)) {
  const sub=M.testRows(b,e,-1,'all',k);
  assert.equal(sub.length,group.days);
  for(const name of M.methods)approx(M.scores(sub).metrics[name].wape*100,group.metrics[name].wape);
}
for(const k of M.methods){
  const s=M.scores(sample).metrics[k],ref=e.metrics[k];
  approx(s.wape*100,ref.wape);approx(s.mae,ref.mae,.000051);
  if(b.metrics[k])approx(s.wape*100,b.metrics[k].wape);
}
for(let i=0;i<13;i++){
  const s=M.scores(M.testRows(b,e,i));
  for(const k of ['week','median','ridge'])approx(s.metrics[k].wape*100,b.byCity[i][k].wape);
}
assert.equal(sample.filter(r=>r.error.holiday<r.error.ridge).length,e.winsAgainstOriginal);
assert.equal(sample.reduce((a,b)=>a.error.ridge>b.error.ridge?a:b).d,'20250403');
assert.equal(sample.reduce((a,b)=>a.error.ridge/a.actual>b.error.ridge/b.actual?a:b).d,'20250206');
assert.equal(json('names').length,353);
let outside=0;
let totalExternal=0;
const audit=json('audit'),omitted=json('omitted');
for(let k=0;k<26;k++){
  const name='data/outside/'+String(k).padStart(2,'0')+'.bin';
  const decoded=M.decode(zlib.gunzipSync(read(name)),2043);
  for(const v of decoded) if(v>=0){outside++;totalExternal+=v;}
  for(const [d,a,b,v,med,n] of audit.extremes){
    if(k!==(a<13?2*a:2*b+1))continue;
    assert.equal(decoded[data.index.get(d)*353+Math.max(a,b)-13],v);
    assert(v>=100*med&&n>=30&&v>=1000);
  }
  const i=Math.floor(k/2), dir=k%2?'in':'out';
  for(const d of ['20200101','20240229','20250522','20251001','20251231']){
    const local=M.daily(data,d,i,dir);
    const extra=M.daily(data,d,i,dir,'outside',decoded);
    const all=M.daily(data,d,i,dir,'all',decoded);
    assert.equal(all.known,local.known+extra.known);
    assert.equal(all.total??0,(local.total??0)+(extra.total??0));
    for(const s of [local,extra,all])if(s.total)approx(M.sum(s.list,j=>j.share),1);
  }
}
assert.equal(outside,9763128);
assert.equal(totalExternal,15154997374);
assert.equal(totalExternal,audit.counts.external.volume);
assert.equal(audit.extremes.length,21);
assert.equal(omitted.length,2043);
assert(omitted.every(row=>row.length===26));
assert.equal(M.sum(omitted.flat(),x=>x?.[0]??0),113269);
assert.equal(M.sum(omitted.flat(),x=>x?.[1]??0),14529950);
assert.equal(M.sum(Object.values(data.flows),row=>M.sum(row)),audit.counts.internal.volume);
const missing=audit.gaps.flatMap(([a,b])=>M.days(a,b));
assert.equal(missing.length,149);
assert.deepEqual(missing,M.days('20200101','20251231').filter(d=>!data.index.has(d)));
assert.equal(Object.keys(audit.partial).length,14);
assert.equal(M.sum(Object.values(audit.partial),n=>156-n),277);
assert.deepEqual(Object.keys(audit.partial),data.dates.filter(d=>data.count[d]!==156));
for(const [y,annual] of Object.entries(audit.annual)){
  assert.equal(annual.full,data.annual[y].n);
  assert.equal(annual.fullVolume,M.sum(data.annual[y].out));
  assert.equal(annual.days,annual.full+annual.partial+annual.missing);
}
const flag=(d,i=0,dir='out',scope='province')=>M.quality(audit,d,data.count[d],i,dir,scope);
assert.equal(flag('20200426'),'missing');
assert.equal(flag('20250124'),'partial');
assert.equal(flag('20250206'),'scale');
assert.equal(flag('20250403'),'thin');
assert.equal(flag('20250522'),'thin');
assert.equal(flag('20210619',3,'in','outside'),'extreme');
assert.equal(flag('20210619',3,'in','province'),'');
assert.equal(flag('20251001'),'');
const stress=sample.filter(r=>[0,...b.lags].every(l=>!flag(M.offset(r.d,-l))));
assert.equal(stress.length,audit.sensitivity.n);
assert.equal(stress.length,285);
for(const k of M.methods)approx(M.scores(stress).metrics[k].wape,audit.sensitivity[k]);
assert.throws(()=>M.decode(new Uint8Array([128]),1,1));
assert.throws(()=>M.decode(new Uint8Array([1,2,3]),1,1));
const html=read('index.html').toString();
const files=Array.from(html.matchAll(/(?:href|src)="\.\/([^"]+)"/g),m=>m[1]);
for(const f of files)assert.ok(read(f).length);
new Function(files.filter(f=>f.endsWith('.js')).map(f=>read(f).toString()).join('\n'));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
assert.equal(sha(read('data/flows.json')),'1aac86e3bcbf65f055cd7a87da10e8577b41807544e8d9c1d594bd08a2c2f25a');
console.log('PASS · 2,043 dates, 318,431 internal and '+outside+' external records, 78 pairs, 5 methods and all static imports.');
