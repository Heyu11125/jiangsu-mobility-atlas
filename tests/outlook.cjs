/* node tests/outlook.cjs
   Independently reconstruct the three panels from daily flows. Check every
   direction, every forecast vintage and the CSV rows produced by the client. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const M=require('../web/metrics.js');
const read=p=>fs.readFileSync(path.resolve(__dirname,'../web',p),'utf8');
const json=name=>JSON.parse(read('data/'+name+'.json'));
const all=M.expand(M.ingest(json('flows')),json('shanghai'));
const sum=values=>values.reduce((a,b)=>a+b,0);
const avg=values=>sum(values)/values.length;
const close=(x,y,tol=1e-6)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<tol,x+' vs '+y);
let exported;
const c=vm.createContext({AtlasMath:M,URLSearchParams,location:{hash:''},
  capture:(file,rows)=>{exported={file,rows};}});
const run=script=>vm.runInContext(script,c);
for(const file of ['common','outlook'])run(read(file+'.js'));
run('download=capture');
const O=run('Outlook');
const months=Array.from({length:12},(_,m)=>m);
const years=[2020,2021,2022,2023,2024,2025];
const count={delta:[220,360,363,364,364,356],province:[221,360,363,364,365,356],cross:[220,361,364,364,364,357]};
const panels={};
function checkRows(n){
  const [headers,...data]=exported.rows;
  assert.equal(n,data.length);
  assert(data.every(row=>row.length===headers.length));
  assert(!JSON.stringify(exported.rows).includes('NaN'));
  return data.map(row=>Object.fromEntries(headers.map((key,k)=>[key,row[k]])));
}
for(const [area,days] of Object.entries(count)){
  const s={area,lens:'network',origin:13,dest:4,flow:'both',target:'2027',fit:'damped'};
  const panel=panels[area]=json('outlook'+area);
  const edges=[];
  for(let i=0;i<14;i++)for(let j=0;j<14;j++){
    if(i===j)continue;
    const border=i===13||j===13;
    if(area==='delta'||border===(area==='cross'))edges.push([i,j]);
  }
  assert.deepEqual(panel.edges,edges);
  const n=edges.length;
  assert.equal(n,{delta:182,province:156,cross:26}[area]);
  const v=O.compute(panel,s);
  assert.equal(v.ids.length,n);
  for(const [i,y] of years.entries()){
    const ref=panel.years[y];
    const good=all.dates.filter(d=>d.startsWith(String(y))&&edges.every(([a,b])=>Number.isFinite(all.flows[d][14*a+b])));
    assert.equal(good.length,days[i]);
    const totals=dates=>edges.map(([a,b])=>sum(dates.map(d=>all.flows[d][14*a+b])));
    const full=totals(good);
    assert.deepEqual(ref.total,full);
    close(v.raw[y],sum(full)/good.length);
    for(const m of months){
      const dates=good.filter(d=>Number(d.slice(4,6))===m+1);
      const ndays=new Date(Date.UTC(y,m+1,0)).getUTCDate();
      assert.equal(ref.n[m],dates.length);
      const included=dates.length>=ndays*.8,figures=included?totals(dates):null;
      assert.deepEqual(ref.sums[m],figures);
      if(included)close(v.history[y][m],sum(figures)/dates.length);
      else assert.equal(v.history[y][m],null);
    }
    if(y===2020){
      assert.equal(v.rates[y],null);
      assert.deepEqual(Array.from(months.filter(m=>v.history[y][m]==null)),[4,5,6,7,8]);
    }else close(v.rates[y],avg(v.history[y]));
  }
  assert.equal(Object.keys(panel.fits).length,9);
  for(const [key,fit] of Object.entries(panel.fits)){
    const [cut,y]=key.split('-').map(Number);
    assert([1,2].includes(y-cut)&&cut>=2021&&cut<=2025);
    for(const k of ['calendar','damped','recent']){
      assert.equal(fit[k].length,12);
      assert(fit[k].every(row=>row.length===n&&row.every(x=>Number.isSafeInteger(x)&&x>=0)));
      for(const m of months)close(v.fit(cut,y,k)[m],sum(fit[k][m])/1000);
    }
    if(cut===2021)assert.deepEqual(fit.damped,fit.calendar);
    close(avg(v.fit(cut,y,'calendar')),v.rates[cut],n*.00051);
    for(const m of months){
      close(v.fit(cut,y,'flat')[m],v.rates[cut]);
      close(v.fit(cut,y,'repeat')[m],v.history[cut][m]);
    }
  }
  // Aggregating the independently selected directed pairs must reproduce
  // the network and the same route shown in the opposite filter convention.
  const byEdge=edges.map(([i,j],id)=>{
    const state={...s,lens:'pair',origin:i,dest:j,flow:'out'};
    const edge=O.compute(panel,state);
    assert.deepEqual([...edge.ids],[id]);
    assert.deepEqual([...O.mask(panel,{...state,origin:j,dest:i,flow:'in'})],[id]);
    assert.equal(O.mask(panel,{...state,flow:'both'}).length,2);
    assert(edge.main.every(x=>Number.isFinite(x)&&x>=0));
    assert(Number.isFinite(edge.compare.mae));
    return edge;
  });
  for(const flow of ['out','in']){
    const ids=Array.from({length:area==='province'?13:14},(_,origin)=>[...O.mask(panel,{...s,lens:'city',origin,flow})]).flat();
    assert.deepEqual(ids.sort((a,b)=>a-b),edges.map((_,k)=>k));
  }
  for(const k of O.methods){
    for(const y of [2026,2027])for(const m of months)close(sum(byEdge.map(e=>e.est(y,k)[m])),v.est(y,k)[m]);
    for(const h of [1,2]){
      const block=v.backtests[k].byGap[h];
      assert.equal(block.rows.length,5-h);
      let denom=0,num=0;
      for(const row of block.rows){
        assert.equal(row.y-row.c,h);
        assert(row.c>=2021&&row.y<=2025);
        for(const m of months){
          num+=Math.abs(row.actual[m]-row.prediction[m]);
          denom+=row.actual[m];
        }
      }
      close(block.wape,num/denom,1e-12);
      if(k==='flat')assert.equal(block.peakTrials,0);
    }
    assert.equal(v.backtests[k].changes.length,3);
  }
  assert.equal(O.compute(panel,{...s,fit:'flat'}).peak,null);
  assert.throws(()=>O.compute({...panel,scope:'wrong'},s));
  assert.throws(()=>O.compute(panel,{...s,lens:'pair',origin:3,dest:3}));
  O.exportData(v,s);
  const forecasts=checkRows(96);
  assert.equal(forecasts.filter(r=>r.kind==='insufficient_coverage').length,5);
  assert.equal(forecasts.filter(r=>r.kind==='scenario').length,24);
  for(const r of forecasts){
    assert(r.model_source.endsWith('/docs/OUTLOOK.md')&&r.data_source.includes('CC BY 4.0'));
    if(r.year>=2026){
      assert.equal(r.estimated_mean_daily_trips,null);
      assert.equal(r.complete_days,null);
      assert.equal(r.last_flow_year,2025);
      close(r.projected_mean_daily_trips,v.history[r.year][r.month-1]);
      assert(r.min_across_five_methods<=r.projected_mean_daily_trips&&r.max_across_five_methods>=r.projected_mean_daily_trips);
    }else{
      assert.equal(r.projected_mean_daily_trips,null);
      assert.equal(r.estimated_mean_daily_trips,v.history[r.year][r.month-1]);
      if(r.year===2020)assert.equal(r.annual_equal_month_daily,null);
    }
  }
  O.exportTests(v,s);
  const checks=checkRows(420);
  assert.equal(checks.filter(r=>r.method==='flat'&&r.peak_hit!=null).length,0);
  for(const r of checks){
    assert.equal(r.target-r.last_flow_year,r.flow_gap_years);
    close(r.absolute_error,Math.abs(r.estimated_daily-r.projected_daily));
    assert.equal(r.direction_hit!=null,r.flow_gap_years===2);
  }
  if(area==='delta'){
    close(v.rates[2025]/10000,797.12,.005);
    close(avg(v.history[2026])/10000,834.46,.005);
    close(v.level/10000,853.88,.005);
    close(v.growth,.0233,.00005);
    close(v.vs25,.0712,.00005);
    close(v.compare.byGap[2].wape,.14510594,1e-8);
    close(v.backtests.repeat.byGap[2].wape,.1769,.00005);
    assert.equal(v.compare.hits,1);
    assert.equal(v.compare.byGap[2].peakHits,1);
    assert.equal(v.peak,9);
    assert.equal(v.above[9],5);assert.equal(v.lows[6],5);
    assert.equal(months.filter(m=>v.observed[2025][m]>v.observed[2024][m]).length,10);
    close(v.main[9]/10000,957.18,.005);
    close(O.compute(panel,{...s,lens:'pair'}).level/10000,133.15,.005);
  }
  console.log('PASS',area,n,'directions,',sum(days),'complete days,',Object.keys(panel.fits).length,'forecast vintages');
}
const book=json('railhistory'),rail=O.railSeries(book);
assert.equal(rail.years.length,11);
close(rail.sh25,14568.74);close(rail.before,12361.57);close(rail.now,12590.34);
assert.equal(rail.matched,10);
close(rail.change,.0185,.00005);
O.railCsv(book);assert(checkRows(44).every(r=>new URL(r.url).protocol==='https:'&&r.ten_thousand_trips>0));
for(const link of ['#view=outlook&area=delta&target=2027',
  '#view=outlook&area=delta&target=2027&lens=pair&origin=13&dest=4&flow=both',
  '#view=outlook&area=province&target=2026&lens=city&origin=1&flow=in&fit=recent&lang=en',
  '#view=outlook&area=cross&target=2027&lens=pair&origin=13&dest=8&flow=out&fit=flat']){
  c.location.hash=link;run('readHash()');assert.equal(run('hashFor()'),link);
  const s=run('S');assert(O.compute(panels[s.area],s).ids.length>0);
}
c.location.hash='#view=outlook&area=cross&lens=pair&origin=4&dest=13&flow=out';
run('readHash()');assert.equal(run('S.origin'),13);assert.equal(run('S.dest'),4);assert.equal(run('S.flow'),'in');
c.document={documentElement:{dataset:{start:'outlook'}}};
c.location.hash='';run('readHash()');assert.equal(run('hashFor()'),'#view=outlook&area=delta&target=2027');
c.location.hash='#view=map';run('readHash()');assert.equal(run('S.view'),'map');
console.log('PASS · annual comparison, five methods, peak ties, railway sources, shared links and all three CSV exports.');
