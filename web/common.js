'use strict';
const M=AtlasMath, $=id=>document.getElementById(id), $$=s=>[...document.querySelectorAll(s)];
const GITHUB='https://github.com/Heyu11125/jiangsu-mobility-atlas';
const DOI='https://doi.org/10.6084/m9.figshare.33154163.v3';
const CREDIT='Xu, Zheng, Xu & Ma (2026) · DIMNet-CPC v3 · '+DOI+' · CC BY 4.0 · filtered and aggregated by Heyu11125';
const CN='南京 无锡 徐州 常州 苏州 南通 连云港 淮安 盐城 扬州 镇江 泰州 宿迁 上海'.split(' ');
const EN="Nanjing Wuxi Xuzhou Changzhou Suzhou Nantong Lianyungang Huai'an Yancheng Yangzhou Zhenjiang Taizhou Suqian Shanghai".split(' ');
const years=['2025','2024','2023','2022','2021','2020'];
const palette=['#4ce2d2','#ffb46d','#a59cff','#64b8ff','#ff8d96'];
const defaults={view:'map',lang:'zh',theme:'dark',city:0,dir:'out',scope:'province',net:'province',day:'20251001',
  area:'delta',target:'2027',lens:'network',fit:'damped',origin:13,dest:4,flow:'both',
  selected:-1,speed:1,a:4,b:8,from:'20250125',to:'20250203',year:'2024',metric:'population',
  forecastCity:-1,month:'all',group:'all',method:'holiday',series:'suzhou',sample:'all'};
const home={...defaults,net:'delta',scope:'delta',series:'shanghai',city:13,a:13,b:4,from:'20251001',to:'20251008'};
const S={...home};
const db={};
let chartJobs=[],exportRows=null,mapTimer=null,paintId=0;
const t=(zh,en)=>S.lang==='en'?en:zh;
const cap=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const fmt=(v,d=0)=> v==null||!Number.isFinite(v)?'—':v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(v,d=1)=>v==null||!Number.isFinite(v)?'—':fmt(v*100,d)+'%';
const scale=v=>v==null?'—':fmt(v/(S.lang==='en'?1000:10000),S.lang==='en'?1:2);
const unit=()=>t('万人次','k trips');
const trips=v=>scale(v)+' '+unit();
const way=()=>S.dir==='out'?t('流出','Outbound'):t('流入','Inbound');
const city=i=>i<14?t(CN[i],EN[i]):(db.names?.[M.uiId(i)-13]?.[S.lang==='en'?1:0]??'').replace(/市$/,'');
const pad=n=>String(n).padStart(2,'0');
const week=d=>t('周'+'日一二三四五六'[M.weekday(d)],['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][M.weekday(d)]);
const tinyDate=d=>d.slice(4,6)+'/'+d.slice(6);
const dateText=d=>t(+d.slice(4,6)+' 月 '+ +d.slice(6)+' 日',new Date(M.time(d)).toLocaleDateString('en',{month:'short',day:'numeric',timeZone:'UTC'}));
const clean=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const symbols={
 info:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0M12 11v6M12 7h.01',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 share:'M8.3 10.6l7.5-4.1m-7.5 6.9 7.5 4.1M9 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',close:'M5 5l14 14M19 5 5 19',
 fit:'M12 2v4m0 12v4M2 12h4m12 0h4M20 12A8 8 0 1 1 4 12a8 8 0 0 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 location:'M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 play:'M7 4v16l13-8z', pause:'M7 5v14M17 5v14',
 prev:'M16 5 8 12l8 7M5 5v14',next:'M8 5l8 7-8 7M19 5v14',down:'M6 9l6 6 6-6',
 sun:'M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
 moon:'M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10Z',
 calendar:'M3 6h18v15H3zM7 3v5M17 3v5M3 11h18M8 15h.5M12 15h.5M16 15h.5',
 swap:'M3 8h17l-4-4M21 16H4l4 4',
 line:'M3 5v15h18M6 14l5-5 3.5 3.5L21 6',
 pair:'M9 7h12M3 7h1M4 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M3 17h12M20 17h1M15 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
 expand:'M4 9V4h5m6 0h5v5M4 15v5h5m11-5v5h-5',
 shrink:'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
 map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
 layers:'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
 link:'M10 13a4 4 0 0 0 6 0l4-4a4.25 4.25 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4.25 4.25 0 0 0 6 6l2-2',
 grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 book:'M12 6c-3-2-5-2-10-2v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-5 0-7 0-10 2Zm0 0v14',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0m-2 5.5 5 5',
 bolt:'M13 2 4 14h7l-1 8 10-12h-8z',
};
function icon(k,n=19) {
  const attr=`class="ico" width="${n}" height="${n}" viewBox="0 0 24 24" aria-hidden="true"`;
  if(k==='github')return `<svg ${attr} fill="currentColor"><path d="M12 .9a11.3 11.3 0 0 0-3.58 22.02c.56.1.77-.24.77-.55v-2.1c-3.14.68-3.8-1.33-3.8-1.33-.51-1.3-1.25-1.65-1.25-1.65-1.03-.7.07-.69.07-.69 1.13.08 1.73 1.17 1.73 1.17 1 1.72 2.64 1.22 3.28.93.1-.73.4-1.22.71-1.5-2.5-.28-5.14-1.25-5.14-5.59 0-1.23.44-2.24 1.17-3.03-.12-.29-.5-1.43.11-2.99 0 0 .95-.3 3.1 1.16A10.8 10.8 0 0 1 12 6.38c.96 0 1.93.13 2.83.38 2.15-1.46 3.1-1.16 3.1-1.16.61 1.56.23 2.7.11 2.99.73.79 1.17 1.8 1.17 3.03 0 4.35-2.64 5.3-5.16 5.58.4.35.76 1.04.76 2.1v3.07c0 .31.2.66.78.55A11.3 11.3 0 0 0 12 .9Z"/></svg>`;
  return `<svg ${attr} fill="${k==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${k==='pause'?3.6:1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[k]}"/></svg>`;
}
function control(id,k,label,cls='quiet',n=19) {
  return `<button type="button" id="${id}" class="${cls}" title="${clean(label)}" aria-label="${clean(label)}">${icon(k,n)}</button>`;
}
function select(id,label,options,current,cls='') {
  return `<label class="pick ${cls}"><span class="sr">${label}</span><select id="${id}" aria-label="${label}">${options.map(([k,v])=>`<option value="${k}" ${String(k)===String(current)?'selected':''}>${clean(v)}</option>`).join('')}</select>${icon('down',16)}</label>`;
}
const cities=(n=14)=>CN.slice(0,n).map((_,i)=>[i,city(i)]);
const isRegional=(scope=S.scope)=>scope==='delta'||scope==='province';
const combined=()=>S.net==='delta';
const active=()=>combined()?db.delta:db.data;
const networkName=(net=S.net)=>net==='delta'?t('苏沪 14 市','Jiangsu + Shanghai'):t('江苏 13 市','Jiangsu only');
const networkOptions=()=>[['delta',networkName('delta')],['province',networkName('province')]];
const networkToggle=()=>buttons('network',networkOptions(),S.net);
function setNetwork(net) {
  S.net=net;S.scope=net;S.selected=-1;
  if(net==='delta')S.series='shanghai';
  else if(S.series==='shanghai')S.series='suzhou';
  if(net==='province'){
    if(S.city===13)S.city=4;
    if(S.a===13)S.a=S.b===4?0:4;
    if(S.b===13)S.b=S.a===4?0:4;
    if(S.forecastCity===13)S.forecastCity=-1;
  }
}
function wireNetwork(){
  if(!$('network'))return;
  $('network').onclick=e=>{
    const net=e.target.closest('button')?.dataset.value;
    if(!net||net===S.net)return;
    setNetwork(net);render();remember(true);
    $('network')?.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  };
}
const byYear=(y,id='year')=>select(id,t('年份','Year'),years.map(v=>[v,v+t(' 年','')]),y);
function buttons(key,options,chosen) {
  return `<div class="seg" id="${key}">${options.map(([v,label])=>`<button type="button" data-value="${v}" aria-pressed="${v===chosen}">${label}</button>`).join('')}</div>`;
}
function connect(id,fn){$(id).onchange=e=>fn(e.currentTarget.value);}
function link(href,label) {
  return `<a href="${clean(href)}" target="_blank" rel="noreferrer noopener">${clean(label)}</a>`;
}
function notify(message) {
  const el=$('notice');
  clearTimeout(notify.timer); el.textContent=message;el.hidden=false;
  notify.timer=setTimeout(()=>{el.hidden=true;},3200);
}
function tip(e,html) {
  const el=$('tooltip');
  el.innerHTML=html;el.hidden=false;
  const tr=el.getBoundingClientRect();
  el.style.left=cap(e.clientX+15,8,innerWidth-tr.width-9)+'px';
  el.style.top=(e.clientY<tr.height+22?e.clientY+15:e.clientY-tr.height-14)+'px';
}
const noTip=()=>{$('tooltip').hidden=true;};
function dialog(title,html) {
  stopPlayer();noTip();
  $('dialogtitle').textContent=title;
  $('dismiss').ariaLabel=t('关闭','Close');
  $('dialogbody').innerHTML=html;
  $('dialogbody').scrollTop=0;
  $('modal').showModal();
}
function download(name,rows){
  const value=v=>{
    let s=v==null?'':String(v);
    if(typeof v==='string'&&/^[=+@\-\t\r]/.test(s))s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  };
  const csv=rows.map(r=>r.map(value).join(',')).join('\r\n')+'\r\n';
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  a.download=name+'.csv';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),15000);
}
async function asset(path,binary=false) {
  const packed=window.ATLAS_FILES?.[path];
  if(packed!=null){
    const data=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));
    return binary?data:JSON.parse(new TextDecoder().decode(data));
  }
  const r=await fetch('./data/'+path);
  if(!r.ok) throw Error('Data request failed: '+path+', '+r.status);
  return binary?new Uint8Array(await r.arrayBuffer()):r.json();
}
function readHash(){
  const start=typeof document!=='undefined'&&document.documentElement.dataset.start==='outlook';
  const params=new URLSearchParams(location.hash.slice(1)||(start?'view=outlook&area=delta&target=2027':''));
  const state={...([...params.keys()].every(k=>['lang','theme'].includes(k))?home:defaults)};
  const allowed={
    view:['map','pair','cities','forecast','outlook','local','about'],series:['suzhou','jiangsu','shanghai'],sample:['all','matched'],lang:['zh','en'],theme:['dark','light'],
    area:['delta','province','cross'],target:['2026','2027'],lens:['network','city','pair'],
    fit:['damped','calendar','recent','repeat','flat'],flow:['out','in','both'],
    dir:['out','in'],scope:['delta','province','outside','all'],net:['delta','province'], year:years,
    metric:['population','gdp','passengers','roadKm','expresswayKm'],method:M.methods,
    month:['all',...Array.from({length:12},(_,i)=>pad(i+1))],
    group:['all','regular','holiday','work','shoulder']
  };
  for(const [k,list] of Object.entries(allowed)) if(list.includes(params.get(k))) state[k]=params.get(k);
  for(const [k,min,max] of [['city',0,13],['a',0,13],['b',0,13],['selected',-1,365],['forecastCity',-1,13],['origin',0,13],['dest',0,13]]) {
    if(!params.has(k))continue;
    const n=+params.get(k);if(Number.isInteger(n)&&n>=min&&n<=max)state[k]=n;
  }
  for(const k of ['day','from','to'])if(params.has(k)&&M.isDay(params.get(k))) state[k]=params.get(k);
  if(state.from>state.to) [state.from,state.to]=[state.to,state.from];
  // Earlier shared URLs use source IDs 13 for Beijing and 85 for Shanghai.
  if(!isRegional(state.scope))state.selected=M.uiId(state.selected);
  if(state.scope==='delta'||state.series==='shanghai'||[state.city,state.a,state.b,state.forecastCity].includes(13))state.net='delta';
  if(state.city===13&&state.scope==='outside')state.scope='all';
  if(isRegional(state.scope))state.scope=state.net;
  if(state.net==='delta'&&!params.has('series'))state.series='shanghai';
  if(state.net==='delta'&&!params.has('a')&&!params.has('b')){
    state.a=13;state.b=4;
    if(!params.has('from')&&!params.has('to')){state.from=home.from;state.to=home.to;}
  }
  if(state.a===state.b)state.b=(state.a+1)%(state.net==='delta'?14:13);
  if(isRegional(state.scope)&&state.selected>=(state.net==='delta'?14:13))state.selected=-1;
  if(state.selected===state.city)state.selected=-1;
  if(state.view==='outlook'){
    if(!params.has('area')&&params.get('net')==='province')state.area='province';
    state.net=state.area==='province'?'province':'delta';
    state.scope=state.net;
    if(state.net==='delta')state.series='shanghai';
    normalizeOutlook(state);
  }
  Object.assign(S,state);
}
function normalizeOutlook(s){
  if(s.area==='province'){
    if(s.origin===13)s.origin=4;
    if(s.dest===13)s.dest=1;
  }
  if(s.area==='cross'&&s.lens==='pair'){
    if(s.origin!==13&&s.dest===13){
      s.dest=s.origin;
      s.flow=s.flow==='in'?'out':s.flow==='out'?'in':'both';
    }
    s.origin=13;
  }
  if(s.dest===s.origin)s.dest=s.origin===4?1:4;
  if(s.lens==='city'&&s.flow==='both')s.flow='out';
}
function hashFor(){
  if(S.view==='outlook'){
    const p=new URLSearchParams({view:S.view,area:S.area,target:S.target});
    if(S.lens!=='network'){
      p.set('lens',S.lens);p.set('origin',S.origin);
      if(S.lens==='pair')p.set('dest',S.dest);
      p.set('flow',S.flow);
    }
    for(const k of ['fit','lang','theme'])if(S[k]!==defaults[k])p.set(k,S[k]);
    return '#'+p;
  }
  const keys={
    map:['city','dir','scope','day','selected'],pair:['a','b','from','to'],
    cities:['city','year','metric'],forecast:['forecastCity','month','group','method'],local:['series','sample'],about:[]
  };
  const p=new URLSearchParams({view:S.view});
  for(const k of ['lang','theme','net',...keys[S.view]]) {
    if(S[k]!==defaults[k]||keys[S.view].includes(k)&&k!=='selected') p.set(k,k==='selected'&&!isRegional()?M.uiId(S[k]):S[k]);
  }
  return '#'+p;
}
function remember(push=false){
  const dest=hashFor();
  if(dest!==location.hash) {
    try{ history[push?'pushState':'replaceState']({},'',dest); }
    catch { /* Some local file viewers restrict history writes. */ }
  }
}
async function share(){
  stopPlayer();
  const root=location.protocol==='file:'?(window.ATLAS_PUBLIC_URL||''):location.href.split('#')[0];
  const url=root+hashFor();
  if(!root) {notify(t('离线版可通过 GitHub 进入线上图谱','Open the online atlas from GitHub to share a view.'));return;}
  try {
    await navigator.clipboard.writeText(url);
    notify(t('当前视图链接已复制','View link copied'));
  }catch{
    dialog(t('分享当前视图','Share this view'),`<input type="text" id="copyview" readonly value="${clean(url)}" aria-label="URL">`);
    $('copyview').select();
  }
}
function whenReady(fn) {
  const current=paintId;
  requestAnimationFrame(()=>{if(current===paintId)fn();});
}
