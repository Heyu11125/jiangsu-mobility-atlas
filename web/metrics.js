/* Functions shared by the browser and the offline checks. Dates use civil days in UTC. */
'use strict';
const AtlasMath = (() => {
  const DAY = 86400000;
  const iso = d => d.slice(0,4)+'-'+d.slice(4,6)+'-'+d.slice(6);
  const time = d => Date.parse(iso(d)+'T00:00:00Z');
  const key = t => new Date(t).toISOString().slice(0,10).replaceAll('-','');
  const offset = (d,n) => key(time(d)+DAY*n);
  const isDay = d => /^\d{8}$/.test(d) && d >= '20200101' && d <= '20251231' &&
    Number.isFinite(time(d)) && key(time(d)) === d;
  const span = (a,b) => Math.round((time(b)-time(a))/DAY)+1;
  const days = (a,b) => Array.from({length:span(a,b)},(_,i)=>offset(a,i));
  const weekday = d => new Date(time(d)).getUTCDay();
  const sum = (xs,get=v=>v) => xs.reduce((s,x)=>s+get(x),0);
  const ratio = (a,b) => b > 0 ? a/b : null;
  function ingest(flows,n=13) {
    if(n!==13&&n!==14)throw Error('Unsupported network');
    const edges=n*(n-1);
    const dates = Object.keys(flows).sort();
    const count = {}, byYear = {}, index = new Map();
    dates.forEach((d,k) => {
      const row = flows[d];
      if(!isDay(d) || row.length!==n*n || !row.every((v,i)=>i%(n+1)===0 ?
        v===null : v===null || Number.isSafeInteger(v)&&v>=0)) throw new Error('Invalid OD matrix '+d);
      count[d] = row.filter(v=>v!==null).length;
      index.set(d,k);
      (byYear[d.slice(0,4)] ??= []).push(d);
    });
    const full = dates.filter(d=>count[d]===edges);
    const annual = {};
    for(const d of full) {
      const y = d.slice(0,4);
      const year=annual[y] ??= {n:0, out:Array(n).fill(0), in:Array(n).fill(0), peak:0};
      year.n++;
      flows[d].forEach((v,i)=>{
        if(v===null) return;
        year.out[Math.floor(i/n)] += v;
        year.in[i%n] += v;
      });
    }
    return {flows,dates,index,count,byYear,full,annual,n,edges};
  }
  // The original lookup uses #13 for Beijing and #85 for Shanghai. Preserve the
  // published bin layout and old external links. Only UI IDs swap these two slots.
  const uiId = j => j===13?85:j===85?13:j;
  function expand(jiangsu,sh){
    if(jiangsu.n!==13||sh.lookupId!==85||Object.keys(sh.links).length!==jiangsu.dates.length)
      throw Error('Incompatible Shanghai archive');
    const combined={};
    for(const d of jiangsu.dates){
      const row=jiangsu.flows[d], cross=sh.links[d];
      if(!cross||cross.length!==26)throw Error('Incomplete Shanghai stripe '+d);
      const m=Array(196).fill(null);
      for(let i=0;i<13;i++){
        for(let j=0;j<13;j++)m[14*i+j]=row[13*i+j];
        m[14*i+13]=cross[2*i];
        m[182+i]=cross[2*i+1];
      }
      combined[d]=m;
    }
    return ingest(combined,14);
  }
  // Each .bin expands to int32 entries in day-major order. -1 always means unobserved.
  function decode(bytes, n, width=353) {
    const a=new Int32Array(n*width);
    let p=0;
    for(let j=0;j<width;j++){
      let value=-1;
      for(let i=0;i<n;i++){
        let z=0, shift=0, b;
        do {
          if(p>=bytes.length || shift>21) throw Error('Truncated or invalid OD stream');
          b=bytes[p++];
          z|=(b&127)<<shift;
          shift+=7;
        }while(b&128);
        value+=(z>>>1)^-(z&1);
        if(value< -1 || value>0x7fffffff) throw Error('Invalid flow');
        a[i*width+j]=value;
      }
    }
    if(p!==bytes.length) throw Error('Unexpected trailing bytes');
    return a;
  }
  function daily(data,d,city,dir,scope='province',outside=null) {
    const matrix=data.flows[d], list=[],n=data.n;
    if(!Number.isInteger(city)||city<0||city>=n)throw Error('Unknown focus city');
    if(!matrix) return {list,total:null,known:0,local:0,external:0};
    const inbound=dir==='in';
    let local=0,external=0;
    for(let j=0;j<n;j++) {
      const v=matrix[inbound?j*n+city:city*n+j];
      if(v!==null) {
        local++;
        if(scope!=='outside') list.push({j,v});
      }
    }
    if(scope==='outside'||scope==='all') {
      if(n!==13&&city!==13)throw Error('Do not combine a Shanghai stripe with an existing Jiangsu external bin');
      if(!outside) throw Error('Cross-province data unavailable');
      const pos=data.index.get(d)*353;
      for(let j=0;j<353;j++){
        const v=outside[pos+j];
        if(v>=0){external++;list.push({j:n===14?uiId(j+13):j+13,v});}
      }
    }
    const total=list.length?sum(list,x=>x.v):null;
    list.sort((a,b)=>b.v-a.v||a.j-b.j);
    for(const x of list) x.share=ratio(x.v,total);
    return {list,total,known:list.length,local,external};
  }
  function mapDaily(jiangsu,delta,d,city,dir,scope,extra=null){
    if(city===13&&scope==='province')throw Error('Shanghai is outside Jiangsu');
    const useDelta=scope==='delta'||city===13;
    const r=daily(useDelta?delta:jiangsu,d,city,dir,city===13&&scope==='outside'?'all':scope,extra);
    if(!useDelta&&(scope==='outside'||scope==='all')){
      for(const item of r.list)item.j=uiId(item.j);
    }
    return r;
  }
  function quality(audit,d,count,city,dir,scope) {
    if(!count) return 'missing';
    if(audit.national.low[d])return 'scale';
    if(audit.national.thin[d])return 'thin';
    if(count<(scope==='delta'?182:156)&&scope!=='outside')return 'partial';
    if((scope==='outside'||scope==='all')&&audit.extremes.some(([day,a,b])=>day===d&&(dir==='in'?b:a)===city))
      return 'extreme';
    return '';
  }
  function pair(data,a,b,start,end) {
    const n=data.n,mx=n*n;
    if(a===b||![a,b].every(v=>Number.isInteger(v)&&v>=0&&v<n))throw Error('Invalid pair');
    const matrix=new Float64Array(mx), rows=[];
    let partial=0;
    for(const d of data.dates){
      if(d<start || d>end) continue;
      if(data.count[d]!==data.edges){partial++;continue;}
      const m=data.flows[d];
      for(let k=0;k<mx;k++) if(m[k]!==null) matrix[k]+=m[k];
      const x=m[a*n+b], y=m[b*n+a];
      rows.push({d,x,y,total:x+y,gap:x-y,weekend:[0,6].includes(weekday(d))});
    }
    const x=matrix[a*n+b], y=matrix[b*n+a], total=x+y, all=sum(matrix);
    const pairs=[];
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)
      pairs.push({i,j,v:matrix[i*n+j]+matrix[j*n+i]});
    pairs.sort((i,j)=>j.v-i.v||i.i-j.i||i.j-j.j);
    const rank=rows.length?1+pairs.filter(p=>p.v>total).length:null;
    return {n,rows,matrix,partial,absent:span(start,end)-rows.length-partial,rank,all,x,y,total,pairs};
  }
  const rank = (xs,x) => 1+xs.filter(y=>y>x).length+(xs.filter(y=>y===x).length-1)/2;
  function compare(data,context,year,field) {
    const a=data.annual[year],rows=context[year].cities.map((c,i)=>({
      i, value:c[field], mean:a.out[i]/a.n, incoming:a.in[i]/a.n
    }));
    const valid=rows.filter(x=>Number.isFinite(x.value));
    const n=valid.length, mid=(n+1)/2;
    for(const item of valid){
      item.rank=rank(valid.map(r=>r.value),item.value);
      item.flowRank=rank(valid.map(r=>r.mean),item.mean);
    }
    const cov=sum(valid,r=>(r.rank-mid)*(r.flowRank-mid));
    const scale=Math.sqrt(sum(valid,r=>(r.rank-mid)**2)*sum(valid,r=>(r.flowRank-mid)**2));
    return {rows,n,days:a.n,rho:n>=3&&scale>0?cov/scale:null};
  }
  const methods=['yesterday','week','median','ridge','holiday'];
  function testRows(base,extension,city=-1,month='all',group='all') {
    const rows=[];
    base.dates.forEach((d,k)=>{
      if(month!=='all'&&month!==d.slice(4,6)||group!=='all'&&group!==extension.groups[k]) return;
      const cells=(city<0?Array.from({length:base.actual[k].length},(_,i)=>i):[city]).map(i=>{
        const c={i,actual:base.actual[k][i]};
        for(const name of methods) c[name]=(base[name]??extension[name])[k][i];
        return c;
      });
      const row={d,cells,group:extension.groups[k],actual:sum(cells,c=>c.actual),error:{}};
      for(const name of methods) {
        row[name]=sum(cells,c=>c[name]);
        row.error[name]=sum(cells,c=>Math.abs(c.actual-c[name]));
      }
      rows.push(row);
    });
    return rows;
  }
  function scores(rows) {
    const total=sum(rows,r=>r.actual), n=sum(rows,r=>r.cells.length);
    const metrics={};
    for(const m of methods){
      const e=sum(rows,r=>r.error[m]);
      metrics[m]={wape:ratio(e,total),mae:ratio(e,n)};
    }
    return {total,n,metrics};
  }
  return {DAY,iso,time,key,offset,isDay,span,days,weekday,sum,ratio,ingest,expand,uiId,decode,daily,mapDaily,quality,pair,
          rank,compare,methods,testRows,scores};
})();
if(typeof module!=='undefined'&&module.exports) module.exports=AtlasMath;
