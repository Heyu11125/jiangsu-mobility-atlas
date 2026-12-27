/* Run with node tests/shanghai.cjs. All data are in the public checkout.
   No network, package install, desktop state or prior test run is required. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {gunzipSync}=require('node:zlib');
const assert=require('node:assert/strict');
const M=require('../web/metrics.js');
const read=file=>fs.readFileSync(path.resolve(__dirname,'../web',file));
const json=k=>JSON.parse(read('data/'+k+'.json'));
const j=M.ingest(json('flows')),sh=json('shanghai'),a=M.expand(j,sh);
const names=json('names'),ctx=json('context'),stats=json('municipality'),qa=json('audit');
const approx=(x,y,tol=1e-7)=>assert(Math.abs(x-y)<tol,`${x} differs from ${y}`);
assert.equal(names[72][0],'上海市');
assert.equal(M.uiId(85),13);assert.equal(M.uiId(13),85);
for(let i=0;i<366;i++)assert.equal(M.uiId(M.uiId(i)),i);
assert.equal(a.edges,182);assert.equal(a.n,14);
assert.deepEqual(a.dates,j.dates);
assert.equal(a.full.length,2027);
assert.equal(a.dates.length-a.full.length,16);
assert.equal(M.span('20200101','20251231')-a.dates.length,149);
assert.deepEqual(j.full.filter(d=>a.count[d]!==182),['20200306','20240527']);
assert.deepEqual(Object.values(a.annual).map(y=>y.n),[220,360,363,364,364,356]);
assert.equal(M.sum(Object.values(a.count)),371490);
assert.equal(a.dates.length*182-371490,336);
assert.equal(M.sum(Object.values(sh.links),row=>row.filter(Number.isFinite).length),53059);
assert.equal(Object.values(sh.links).filter(row=>row.every(Number.isFinite)).length,2030);
assert.equal(sh.omitted.length,2043);
assert.equal(M.sum(sh.omitted.flat().filter(Boolean),v=>v[0]),44789);
assert.equal(M.sum(sh.omitted.flat().filter(Boolean),v=>v[1]),23949571);
assert.equal(sh.extremes.length,0);
assert.equal(sh.counts.raw,sh.counts.jiangsu+sh.counts.other+sh.counts.unlisted+sh.counts.self);
assert.equal(sh.counts.self,4);
assert.throws(()=>M.expand(j,{...sh,links:{}}));
assert.throws(()=>M.expand(j,{...sh,lookupId:13}));
assert.throws(()=>M.mapDaily(j,a,'20251001',13,'out','province'));
assert.throws(()=>M.daily(a,'20251001',4,'out','all',new Int32Array(1)));
assert.throws(()=>M.pair(a,13,13,'20250501','20250501'));
for(const d of a.dates){
  for(let i=0;i<14;i++)for(let k=0;k<14;k++){
    const expected=i===k?null:i===13?sh.links[d][2*k+1]:k===13?sh.links[d][2*i]:j.flows[d][13*i+k];
    assert.equal(a.flows[d][14*i+k],expected);
  }
  assert.equal(M.sum(a.flows[d],v=>v??0),M.sum(j.flows[d],v=>v??0)+M.sum(sh.links[d],v=>v??0));
}
let matched=0,missing=0,nonJs=0,fromJs=0,combinations=0,allVolume=0;
for(let b=0;b<28;b++){
  const i=b>>1,dir=b%2?'in':'out';
  const raw=M.decode(gunzipSync(read('data/outside/'+String(b).padStart(2,'0')+'.bin')),a.dates.length);
  for(const [k,d] of a.dates.entries()){
    const shSlot=raw[353*k+72];
    if(i<13){
      // The earlier public files came from a separate endpoint-first extraction.
      assert.equal(shSlot<0?null:shSlot,sh.links[d][b]);
      if(shSlot<0)missing++;else matched++;
    }else assert.equal(shSlot,-1);
    const regional=M.mapDaily(j,a,d,i,dir,'delta'),all=M.mapDaily(j,a,d,i,dir,'all',raw);
    const listed=new Map(all.list.map(x=>[x.j,x.v]));
    assert.equal(listed.size,all.known);
    assert(!listed.has(i));
    const local=M.daily(i<13?j:a,d,i,dir);
    const stripe=raw.subarray(k*353,(k+1)*353);
    const count=stripe.filter(v=>v>=0).length;
    assert.equal(count+local.known,all.known);
    assert.equal((local.total??0)+M.sum(stripe,v=>Math.max(v,0)),all.total??0);
    for(const item of regional.list)assert.equal(item.v,listed.get(item.j));
    if(all.total>0)approx(M.sum(all.list,r=>r.share),1);
    if(i<13) {
      const outside=M.mapDaily(j,a,d,i,dir,'outside',raw);
      assert.equal(outside.known,count);
      assert.equal(outside.list.find(x=>x.j===13)?.v??-1,shSlot);
      assert.equal(listed.get(85)??-1,stripe[0]); // Beijing preserved
      if(dir==='out')fromJs+=all.known;
    }else {
      assert(all.list.every(r=>r.j!==13));
      assert.equal(all.known,regional.known+count);
      assert.equal(listed.get(85)??-1,stripe[0]);
      nonJs+=count;
    }
    allVolume+=all.total??0;combinations++;
  }
}
assert.equal(matched,53059);assert.equal(missing,59);assert.equal(nonJs,1350912);
assert.equal(qa.counts.internal.rows+qa.counts.external.rows+nonJs,11432471);
assert.equal(combinations,57204);
assert(fromJs>0&&allVolume>0);
const flag=d=>M.quality(qa,d,a.count[d],13,'out','delta');
for(const d of ['20200306','20240527']){
  assert.equal(flag(d),'partial');
  assert.equal(M.mapDaily(j,a,d,13,'out','delta').total,null);
  assert.equal(M.mapDaily(j,a,d,13,'in','delta').known,13);
  assert.equal(M.pair(a,4,13,d,d).rank,null);
  assert.equal(M.pair(j,4,0,d,d).rows.length,1);
}
assert.equal(flag('20200426'),'missing');assert.equal(flag('20250206'),'scale');
assert.equal(flag('20250522'),'thin');assert.equal(flag('20251001'),'');
assert.equal(M.quality(qa,'20210619',182,3,'in','delta'),'');
const p=M.pair(a,13,4,'20251001','20251008');
assert.deepEqual([p.rows.length,p.x,p.y,p.total,p.rank,p.pairs.length],[8,5269670,4858339,10128009,1,91]);
assert.equal(p.rows.find(r=>r.gap<0).d,'20251006');
assert.equal(M.sum(p.pairs,x=>x.v),p.all);
for(const {i,j:k,v} of p.pairs) {
  const rev=M.pair(a,k,i,'20251001','20251008');
  assert.equal(rev.total,v);
  assert.equal(rev.rank,1+p.pairs.filter(x=>x.v>v).length);
}
for(const [y,result] of Object.entries(a.annual)){
  const data={[y]:{cities:[...ctx[y].cities,stats[y].city]}};
  const x=M.compare(a,data,y,'population');
  assert.equal(x.days,result.n);
  assert.equal(x.rows.length,14);
  assert.equal(M.sum(result.out),M.sum(result.in));
  assert.equal(x.rows[13].mean,result.out[13]/result.n);
  assert.equal(stats[y].city.passengers,null);
  assert.equal(M.compare(a,data,y,'passengers').rows[13].rank,undefined);
}

const {baseline,extension,sensitivity}=json('delta');
const test=M.testRows(baseline,extension);
const score=M.scores(test);
assert.equal(test.length,300);assert.equal(score.n,4200);
assert.equal(baseline.nTrain,709);assert.equal(baseline.nValidation,352);
for(const r of test)for(const c of r.cells){
  assert.equal(c.actual,M.daily(a,r.d,c.i,'out').total);
  assert([0,...baseline.lags].every(l=>a.count[M.offset(r.d,-l)]===182));
}
const clean=test.filter(r=>[0,...baseline.lags].every(l=>!flag(M.offset(r.d,-l))));
assert.equal(clean.length,285);assert.equal(clean.length,sensitivity.n);
for(const k of M.methods){
  approx(score.metrics[k].wape*100,extension.metrics[k].wape,.000001);
  approx(score.metrics[k].mae,extension.metrics[k].mae,.0001);
  approx(M.scores(clean).metrics[k].wape,sensitivity[k]);
}
approx(M.scores(M.testRows(baseline,extension,13)).metrics.holiday.wape,.06385075);
const v=vm.createContext({AtlasMath:M,URLSearchParams,location:{hash:''}});
for(const file of ['common','regional','quality','charts','views'])vm.runInContext(read(file+'.js').toString(),v);
const run=code=>vm.runInContext(code,v);
v.dbNames=names;v.sh=sh;v.jd=j;v.ad=a;v.qa=qa;
run('Object.assign(db,{names:dbNames,shanghai:sh,data:jd,delta:ad,audit:qa})');
// Match the exported fields to the independently generated ledger, including blank days.
const [cols,...coverage]=JSON.parse(run('JSON.stringify(coverageRows())'));
const ledger=read('../docs/network-coverage.csv').toString('utf8').trim().split(/\r?\n/).slice(1);
assert.equal(coverage.length,2192);
assert.equal(ledger.length,coverage.length);
const fields=['date','status','shanghai_jiangsu_status','js_sh_status',
  'local_routes_recorded','shanghai_jiangsu_routes','js_sh_routes_recorded'];
for(const [i,row] of coverage.entries()){
  assert.equal(row.length,cols.length);
  const item=Object.fromEntries(cols.map((key,n)=>[key,row[n]]));
  // The first seven fields are quoted ISO dates, statuses and integer counts only.
  const expected=ledger[i].split(',',7).map(s=>s.slice(1,-1));
  assert.deepEqual(fields.map(k=>String(item[k]??'')),expected,item.date);
  assert.deepEqual([item.local_routes_possible,item.shanghai_jiangsu_routes_possible,item.js_sh_routes_possible],[156,26,182]);
  for(const k of ['national_scale_alert','national_sparse_alert','extreme_external_rows']){
    assert.equal(item[k]===null,item.status==='absent',item.date+' '+k);
  }
}
const rail=run('shanghaiYear(sh.links)');
assert.deepEqual([rail.n,rail.sum,rail.out,rail.inbound,rail.totals[0].j],[364,778651268,389398972,389252296,4]);
assert.equal(run("city(85)"),'北京');
assert.equal(run("city(13)"),'上海');
assert.equal(run("matrixHTML(M.pair(ad,13,4,'20251001','20251008'))").match(/data-cell=/g).length,182);
assert.equal(run("matrixHTML(M.pair(jd,0,4,'20251001','20251008'))").match(/data-cell=/g).length,156);
function state(hash){
  v.location.hash=hash;run('readHash()');
  const value=JSON.parse(run('JSON.stringify(S)'));
  v.location.hash=run('hashFor()');run('readHash()');
  const reloaded=JSON.parse(run('JSON.stringify(S)'));
  const keys={map:['city','selected','scope','day','dir'],pair:['a','b','from','to'],
    local:['series','sample'],cities:['city','year','metric'],forecast:['forecastCity','month','group','method']};
  for(const k of ['net','view','lang','theme',...keys[value.view]])assert.equal(reloaded[k],value[k],hash+' '+k);
  return value;
}
assert.equal(state('').city,13);
assert.equal(state('#view=map&city=0&dir=out&scope=province&day=20251001').net,'province');
assert.equal(state('#view=map&city=0&scope=outside&selected=13').selected,85);
assert.equal(state('#view=map&city=4&scope=all&selected=85').selected,13);
assert.equal(state('#view=map&city=13&scope=outside').scope,'all');
assert.equal(state('#view=map&city=4&scope=delta&selected=13').selected,13);
assert.equal(state('#view=map&city=13&scope=delta&selected=13').selected,-1);
assert.equal(state('#view=pair&a=1&b=4&from=20250301&to=20250331').net,'province');
assert.equal(state('#view=pair&a=13&b=4&from=20251001&to=20251008').net,'delta');
assert.equal(state('#view=forecast&forecastCity=13&lang=en').net,'delta');
assert.equal(state('#view=cities&city=13&year=2023').net,'delta');
assert.equal(state('#view=local&series=shanghai').net,'delta');
assert.equal(state('#view=local&series=jiangsu&sample=matched').series,'jiangsu');
assert.equal(state('#view=map&city=14&selected=999&day=20210229').city,0);
const geo=json('region');
assert.equal(geo.points.length,14);assert.equal(geo.layers.shanghai.length,4);
console.log(`PASS · ${matched} Shanghai links and ${missing} gaps agree in both archives. ${combinations} city / date / direction queries, 91 pairs, 4,200 city-days and legacy URL checks passed.`);
