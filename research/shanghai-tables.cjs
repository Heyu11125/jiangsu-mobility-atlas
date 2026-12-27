/** Reproduce the Shanghai appendix from the two public input arrays.
 * node research/shanghai-tables.cjs [--check]
 * The pair rankings below are recomputed directly, outside the web ranker.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const M=require('../web/metrics.js');
const local=require('../web/data/flows.json');
const {links}=require('../web/data/shanghai.json');
const cities='南京市 无锡市 徐州市 常州市 苏州市 南通市 连云港市 淮安市 盐城市 扬州市 镇江市 泰州市 宿迁市'.split(' ');
const source='Xu, Zheng, Xu & Ma (2026) · DIMNet-CPC v3 · https://doi.org/10.6084/m9.figshare.33154163.v3 · CC BY 4.0 · analysis by Heyu11125';
const url='https://jiangsu-flow-atlas.russetshore512.chatgpt.site/';
function write(file,rows,n) {
  assert.equal(rows.length-1,n);
  const csv='\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\n')+'\n';
  const f=path.join(__dirname,'../docs',file+'.csv');
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(f,'utf8'),csv,file);
  else fs.writeFileSync(f,csv);
  console.log(file,n);
}
const gaps=[['date','origin','destination','reason','view','credit']];
const coverage=[['date','status_js','status_sh_js','status_combined','js_directions_of_156','sh_js_directions_of_26','combined_directions_of_182','credit']];
const holiday=[['date','shanghai_to_suzhou','suzhou_to_shanghai','both_directions','share_from_shanghai','all_182_directions','pair_share','rank_of_91','second_pair_volume','credit']];
const status=(n,full)=>n===full?'complete':'partial';
for(const day of M.days('20200101','20251231')){
  const d=M.iso(day),a=local[day],s=links[day];
  if(!a){assert(!s);coverage.push([d,'absent','absent','absent',null,null,null,source]);continue;}
  const x=a.filter(Number.isFinite).length,y=s.filter(Number.isFinite).length;
  coverage.push([d,status(x,156),status(y,26),status(x+y,182),x,y,x+y,source]);
  for(const [k,value] of s.entries())if(value===null) {
    const city=cities[k>>1],out=k%2===1;
    gaps.push([d,out?'上海市':city,out?city:'上海市','undisclosed',
      url+'#view=map&net=delta&city=13&scope=delta&dir='+(out?'out':'in')+'&day='+day,source]);
  }
  if(day<'20251001'||day>'20251008')continue;
  assert.equal(x+y,182);
  const pair=[];
  for(let i=0;i<13;i++){
    pair.push(s[2*i]+s[2*i+1]);
    for(let j=i+1;j<13;j++)pair.push(a[i*13+j]+a[j*13+i]);
  }
  pair.sort((i,j)=>j-i);
  assert.equal(pair.length,91);
  const all=M.sum(pair),both=s[9]+s[8],rank=1+pair.filter(v=>v>both).length;
  assert.equal(all,M.sum(a)+M.sum(s));
  assert(both>pair[1]&&rank===1);
  assert.equal(s[9]>s[8],day<='20251005');
  holiday.push([d,s[9],s[8],both,(s[9]/both).toFixed(9),all,(both/all).toFixed(9),rank,pair[1],source]);
}
const h=holiday.slice(1);
assert.equal(M.sum(h,r=>r[3]),10128009);assert.equal(M.sum(h,r=>r[5]),99055511);
const dates=Object.keys(links).filter(d=>d.startsWith('2024')&&links[d].every(Number.isFinite));
assert.equal(dates.length,364);
const rows=cities.map((city,i)=>{
  const out=M.sum(dates,d=>links[d][i*2+1]),inbound=M.sum(dates,d=>links[d][i*2]);
  return {city,out,inbound,both:out+inbound};
}).sort((a,b)=>b.both-a.both);
const sum=M.sum(rows,r=>r.both);
assert.equal(sum,778651268);assert.equal(rows[0].both,410363125);
write('shanghai-missing',gaps,59);
write('network-coverage',coverage,2192);
write('shanghai-holiday',holiday,8);
write('shanghai-2024',[['jiangsu_city','days','from_shanghai','to_shanghai','both_directions','mean_per_day','share','credit'],
  ...rows.map(r=>[r.city,dates.length,r.out,r.inbound,r.both,(r.both/dates.length).toFixed(4),(r.both/sum).toFixed(9),source])],13);
