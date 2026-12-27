/* Rebuild the local railway scale tests entirely from the released atlas.
   node research/regional.cjs [--write]   No network or npm packages required. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
const M = require('../web/metrics.js');
const rules = require('./holidays.json');
const refs = require('./regional-sources.json');
const root = path.join(__dirname,'../web/data');
const targets = {
  suzhou:[[4,'out'],[4,'in']],
  jiangsu:Array.from({length:13},(_,i)=>[i,'out'])
};
const total = (xs,key) => M.sum(xs,x=>x[key]);
const trips = x => Math.round(10000*x);
const rounded = x => Math.round(x*1e9)/1e9;
const commonKey = h => h==='combined' ? 'national' : h;
function breaks(){
  const result=[];
  for (const [y,r] of Object.entries(rules)) {
    for(const [a,b,h] of r.breaks) {
      const dates = M.days(a.replaceAll('-',''),b.replaceAll('-',''));
      if(h==='new'||dates.length<3) continue;
      result.push({key:y+'-'+h,year:+y,start:a,end:b,days:dates.length,dates,holiday:commonKey(h)});
    }
  }
  assert.equal(result.length,15);
  const dates=result.flatMap(x=>x.dates);
  assert.equal(new Set(dates).size,dates.length);
  return result;
}
function validate(windows){
  const all = new Set(Object.keys(targets).flatMap(t=>windows.map(w=>t+':'+w.key)));
  const urls = new Set();
  for(const r of [...refs.windows,...refs.excluded]){
    assert.ok(all.delete(r.series+':'+r.key),'Duplicate or unknown event '+r.key);
    if(r.url)assert.equal(new URL(r.url).protocol,'https:');
    if(r.reason)continue;
    const w=windows.find(x=>x.key===r.key);
    assert(r.source&&r.url&&!urls.has(r.url)); urls.add(r.url);
    assert(r.published>=w.end&&r.published.slice(0,4)===w.start.slice(0,4));
    assert(r.w>0&&trips(r.w)>0);
    if(r.out!=null)assert.equal(trips(r.out+r.arr)-trips(r.w),r.kind==='round'?100:0);
    if(r.daily)assert.equal(trips(r.w),trips(w.days*r.daily));
    if(r.altDaily)assert.equal(trips(M.sum(r.altDaily)*w.days),3435600);
  }
  assert.equal(all.size,0,'Missing inclusion or exclusion reason');
}
// Keep release flags and missingness visible. A missing value never becomes
// an observed zero. A cross-day intersection is a sensitivity test only.
function readAtlas(windows){
  const data = M.ingest(require('../web/data/flows.json'));
  const audit = require('../web/data/audit.json');
  const omitted = require('../web/data/omitted.json');
  const dates = windows.flatMap(w=>w.dates);
  const bins = new Map();
  return function aggregate(series) {
    const fields=targets[series].map(([i,dir])=>{
      const k=2*i+(dir==='in'?1:0);
      if(!bins.has(k)){
        const bytes = fs.readFileSync(path.join(root,'outside',String(k).padStart(2,'0')+'.bin'));
        bins.set(k,M.decode(zlib.gunzipSync(bytes),data.dates.length));
      }
      const ext = bins.get(k);
      const fixed = Array.from({length:353},(_,j)=>j).filter(j=>
        dates.every(d=>ext[data.index.get(d)*353+j]>=0));
      return {i,dir,k,ext,fixed};
    });
    const kept = M.sum(fields,f=>f.fixed.length);
    const possible = fields.length*353;
    const table = windows.map(({dates,...meta})=>{
      const a={...meta,atlas:0,local:0,in:0,out:0,fixed:0,extra:0,unlisted:0,
        externalCells:0,possibleCells:possible*dates.length,alerts:[]};
      for(const d of dates){
        assert.equal(data.count[d],156,'Incomplete intraprovincial network '+d);
        for(const {i,dir,k,ext,fixed} of fields) {
          const flag=M.quality(audit,d,data.count[d],i,dir,'all');
          if(flag)a.alerts.push([d,i,dir,flag]);
          const r=M.daily(data,d,i,dir,'all',ext);
          assert.equal(r.local,12);
          const local=M.sum(r.list.filter(t=>t.j<13),t=>t.v);
          const idx=data.index.get(d);
          const [n,v]=omitted[idx][k]??[0,0];
          a.externalCells+=r.external; a.unlisted+=n; a.extra+=v;
          a.atlas+=r.total; a[dir]+=r.total; a.local+=local;
          a.fixed+=local+M.sum(fixed,j=>ext[idx*353+j]);
        }
      }
      assert(a.atlas>0&&a.atlas>=a.fixed&&a.fixed>=a.local);
      assert.equal(a.in+a.out,a.atlas);
      assert.equal(a.alerts.length,0,'Review new quality flags before release');
      return a;
    });
    return {kept,possible,table};
  };
}
function score(rows,method){
  const z=rows.filter(x=>x[method]!=null);
  const den=total(z,'obs');
  if(!z.length||!den)return null;
  const ae=M.sum(z,x=>Math.abs(x[method]-x.obs));
  return {n:z.length,wape:rounded(ae/den),mae:Math.round(ae/z.length),
    bias:rounded(total(z,method)/den-1)};
}
function fit(rows,source=r=>r.atlas){
  const train=rows.filter(r=>r.year<2025);
  const test=rows.filter(r=>r.year===2025);
  assert(train.length>=3&&test.length>=2);
  assert(train.every(x=>x.published<'2025-01-01'));
  const k=total(train,'obs')/M.sum(train,source);
  const daily=total(train,'obs')/total(train,'days');
  const pred=test.map(r=>{
    const old=train.find(v=>v.year===2024&&v.holiday===r.holiday);
    return {...r,scaled:source(r)*k,mean:daily*r.days,previous:old?old.obs*r.days/old.days:null};
  });
  const grade=z=>({scaled:score(z,'scaled'),mean:score(z,'mean'),previous:score(z,'previous'),
    winsMean:z.filter(r=>Math.abs(r.scaled-r.obs)<Math.abs(r.mean-r.obs)).length,
    winsPrevious:z.filter(r=>r.previous!=null&&Math.abs(r.scaled-r.obs)<Math.abs(r.previous-r.obs)).length});
  const matched=pred.filter(r=>r.previous!=null);
  const all=grade(pred);
  delete all.previous; delete all.winsPrevious;
  return {k:rounded(k),daily:Math.round(daily),train:train.length,test:pred.length,all,
    matched:grade(matched),pred:pred.map(r=>({key:r.key,scaled:Math.round(r.scaled),
      mean:Math.round(r.mean),previous:r.previous==null?null:Math.round(r.previous)}))};
}
function analyse(series,aggregate){
  const {kept,possible,table}=aggregate(series);
  const rows=table.flatMap(t=>{
    const r=refs.windows.find(x=>x.series===series&&x.key===t.key);
    if(!r)return [];
    const {series:_,w,out,arr,...meta}=r;
    return [{...t,...meta,obs:trips(w),...(out!=null?{railOut:trips(out),railIn:trips(arr)}:{})}];
  });
  const main=fit(rows);
  const variants=[];
  function variant(id,z=rows,f){
    const run=fit(z,f);
    variants.push({id,k:run.k,train:run.train,wape:run.all.scaled.wape,mean:run.all.mean.wape});
  }
  variant('plus',rows,x=>x.atlas+x.extra);
  variant('fixed',rows,x=>x.fixed);
  variant('provinceOnly',rows,x=>x.local);
  if(series==='suzhou'){
    variant('components',rows.map(x=>x.altDaily?{...x,obs:trips(M.sum(x.altDaily)*x.days)}:x));
    variant('noConflict',rows.filter(r=>r.kind!=='conflict'));
    const alt=refs.excluded.find(r=>r.series===series&&r.trial);
    variant('includeSpring',[...rows,{...table.find(x=>x.key===alt.key),obs:trips(alt.trial),published:'2024-02-20'}]);
    variant('noRepostTrain',rows.filter(x=>x.year===2025||x.kind!=='repost'));
  }else{
    variant('noRounded',rows.filter(r=>!r.daily));
  }
  const leaveOneOut=rows.filter(x=>x.year<2025).map(x=>{
    const m=fit(rows.filter(r=>r!==x));
    return {drop:x.key,k:m.k,wape:m.all.scaled.wape};
  });
  const excluded=refs.excluded.filter(r=>r.series===series).map(({series:_,...r})=>r);
  return {kept,possible,rows:rows.map(r=>({...r,...main.pred.find(x=>x.key===r.key)})),
    excluded,k:main.k,daily:main.daily,train:main.train,test:main.test,
    all:main.all,matched:main.matched,variants,leaveOneOut};
}
function build(){
  const w=breaks();validate(w);
  const agg=readAtlas(w);
  return {windows:w.length,days:M.sum(w,x=>x.days),scopeChecks:refs.scopeChecks,
    ...Object.fromEntries(Object.keys(targets).map(k=>[k,analyse(k,agg)]))};
}
if(require.main===module){
  const obj=build();
  const output=path.join(root,'regional.json');
  const raw=JSON.stringify(obj)+'\n';
  if(process.argv.includes('--write'))fs.writeFileSync(output,raw);
  else assert.equal(raw,fs.readFileSync(output,'utf8'),'Rebuild with --write');
  for(const t of Object.keys(targets)){
    const r=obj[t];
    console.log(t,r.train,'fit',r.test,'held out',r.k,JSON.stringify(r.all),JSON.stringify(r.matched));
  }
}
module.exports={build,score,fit,breaks};
