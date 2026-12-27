'use strict';
const camera={x:0,y:0,z:1};
let mapRecord=null, mapSeries=[], mapHover=-1, mapLock=0, background=null;
let mapExpanded=false;
const cache=new Map();
const forecastNames=()=>({new:t('元旦','New Year'),spring:t('春节','Spring Festival'),
  qingming:t('清明节','Qingming'),labour:t('劳动节','Labour Day'),dragon:t('端午节','Dragon Boat'),
  autumn:t('中秋节','Mid-Autumn'),national:t('国庆节','National Day'),combined:t('国庆 · 中秋','National Day & Mid-Autumn')});
function eventLabel(d) {
  const y=d.slice(0,4);
  if(+y<2023||!db.extension) return '';
  for(const plan of Object.values(db.extension.schedule)){
    if(plan.work.includes(M.iso(d)))return t('调休上班','Work weekend');
    for(const [a,b,name] of plan.breaks) if(M.iso(d)>=a&&M.iso(d)<=b) return forecastNames()[name];
  }
  return '';
}
function stopPlayer(){
  if(mapTimer) clearInterval(mapTimer);
  mapTimer=null;
  if($('play')){
    $('play').innerHTML=icon('play',19);
    $('play').ariaLabel=$('play').title=t('播放逐日流向','Play daily flows');
  }
}
function togglePlay(){
  if(mapTimer){stopPlayer();return;}
  if(!mapSeries.length)return;
  $('play').innerHTML=icon('pause',18);
  $('play').ariaLabel=$('play').title=t('暂停','Pause');
  mapTimer=setInterval(()=>{
    const i=mapSeries.findIndex(r=>r.d>S.day);
    const next=mapSeries[i===-1?0:i];
    setDay(next.d,true);
  },1300/S.speed);
}
const mobileMap=()=>matchMedia('(max-width: 850px)').matches;
const mapColor=()=>S.theme==='dark'?(S.dir==='out'?'#5bf5df':'#ffba78'):(S.dir==='out'?'#007e7a':'#bf510c');
function mapView(){
  mapExpanded=false; mapHover=-1; background=null;
  const y=S.day.slice(0,4);
  $('content').innerHTML=`
  <section id="atlas" aria-label="${t('逐日流向','Daily flow atlas')}">
    <div id="plane" tabindex="0" role="region" aria-label="${t('城际流向示意图。加减键缩放，方向键平移，Home 复位','Flow map. Use plus and minus to zoom, arrow keys to pan, Home to reset.')}">
      <canvas id="base" aria-hidden="true"></canvas>
      <svg id="routes" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="${t('城市与出行方向','Cities and trip directions')}"></svg>
      <div id="loading" hidden role="status"></div>
      <div id="legend"></div>
      <div id="attribution">Natural Earth <span>·</span> ${t('线路示意','Schematic')}</div>
    </div>
    <div id="scopebar">
      ${buttons('scope',[['delta',t('苏沪 14 市','JS + SH')],['province',t('江苏 13 市','Jiangsu')],['outside',t('跨省','External')],['all',t('名录合计','All listed')]],S.scope)}
    </div>
    <div id="maptools">
      ${control('expand','expand',t('全屏地图','Expand map'))}
      <div>${control('plus','plus',t('放大','Zoom in'))}${control('minus','minus',t('缩小','Zoom out'))}</div>
      ${control('fit','fit',t('重置视野','Reset map'))}
      ${control('theme',S.theme==='dark'?'sun':'moon',t('切换明暗配色','Switch colour theme'))}
    </div>
    <aside id="panel" class="panel">
      <div id="selection">
        <div class="row between">
          <div class="citypick">${icon('location',22)}${select('city',t('中心城市','Focus city'),cities(),S.city)}</div>
          ${buttons('direction',[['out',t('流出','Out')],['in',t('流入','In')]],S.dir)}
        </div>
        <div id="metric"></div>
      </div>
      <div id="ranking">
        <div class="rhead row between"><h2 id="ranktitle"></h2><button id="seeall" class="linkbtn"></button></div>
        <div id="ranklist"></div>
        <div id="rfoot">
          <button id="pairlink" class="action"></button>
          <button id="trendlink" class="linkbtn">${icon('line',17)} ${t('历史趋势','City trends')}</button>
        </div>
      </div>
    </aside>
    <div id="player" class="panel">
      <div class="playrow row">
        ${control('play','play',t('播放逐日流向','Play daily flows'),'playbtn',19)}
        ${control('prev','prev',t('上一个有记录的日期','Previous recorded day'),'quiet',17)}
        <label id="choice">${icon('calendar',18)}<span id="date"></span>${icon('down',15)}
          <input type="date" id="day" min="2020-01-01" max="2025-12-31" aria-label="${t('选择日期','Select date')}" value="${M.iso(S.day)}"></label>
        ${control('next','next',t('下一个有记录的日期','Next recorded day'),'quiet',17)}
        <button id="speed" title="${t('播放速度','Playback speed')}">${S.speed}×</button>
        <span id="festival"></span>
        <div class="playmeta">${byYear(y,'mapyear')}<span id="tracklabel"></span></div>
      </div>
      <div id="track"><svg aria-hidden="true" preserveAspectRatio="none" id="spark"></svg>
        <div id="months"></div><input id="seek" type="range" min="0" max="364" aria-label="${t('按自然日浏览','Browse calendar days')}">
      </div>
    </div>
  </section>`;
  $('atlas').dataset.direction=S.dir;
  $('scope').querySelector('[data-value="outside"]').hidden=S.city===13;
  connect('city',v=>changeMap({city:+v}));
  $('direction').onclick=e=>{const b=e.target.closest('button');if(b)changeMap({dir:b.dataset.value});};
  $('scope').onclick=e=>{const b=e.target.closest('button');if(b)changeMap({scope:b.dataset.value});};
  $('pairlink').onclick=()=>{
    const r=mapRecord?.list.find(x=>x.j===S.selected)??mapRecord?.list[0];
    if(!r)return;
    if(r.j>=14){allRanks();return;}
    if(r.j===13||S.city===13)setNetwork('delta');
    const ymd=S.day.slice(0,6);
    Object.assign(S,{a:S.dir==='out'?S.city:r.j,b:S.dir==='out'?r.j:S.city,
      from:ymd+'01',to:M.key(Date.UTC(+ymd.slice(0,4),+ymd.slice(4),0))});
    navigate('pair');
  };
  $('trendlink').onclick=()=>{S.year=S.day.slice(0,4);navigate('cities');};
  $('seeall').onclick=allRanks;
  $('play').onclick=togglePlay;
  $('speed').onclick=()=>{
    S.speed=S.speed===1?2:S.speed===2?4:1;$('speed').textContent=S.speed+'×';
    if(mapTimer){stopPlayer();togglePlay();}
  };
  $('prev').onclick=()=>step(-1);
  $('next').onclick=()=>step(1);
  connect('day',v=>{
    const d=v.replaceAll('-','');
    if(M.isDay(d))setDay(d);else{$('day').value=M.iso(S.day);notify(t('可选 2020 至 2025 年','Choose a date in 2020–2025'));}
  });
  connect('mapyear',v=>{
    let d=v+S.day.slice(4); if(!M.isDay(d))d=v+'0228';
    setDay(d);
  });
  $('seek').oninput=e=>setDay(M.offset(S.day.slice(0,4)+'0101',+e.target.value));
  $('seek').onpointermove=e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    const pos=cap(Math.round((e.clientX-rect.left)/rect.width*+e.currentTarget.max),0,+e.currentTarget.max);
    const d=M.offset(S.day.slice(0,4)+'0101',pos);
    const total=mapSeries.find(r=>r.d===d)?.total;
    const label=flagText(d,dailyFlag(d));
    tip(e,`${M.iso(d)} · ${week(d)}<b>${total==null?t('无记录','No record'):fmt(total)+' '+t('人次','trips')}</b>${label?`<small>${label}</small>`:''}`);
  };
  $('seek').onpointerleave=noTip;
  $('theme').onclick=()=>{S.theme=S.theme==='dark'?'light':'dark';skin();$('theme').innerHTML=icon(S.theme==='dark'?'sun':'moon');background=null;redrawMap();remember();};
  $('expand').onclick=expandMap;
  $('plus').onclick=()=>zoom(1.26);$('minus').onclick=()=>zoom(1/1.26);
  $('fit').onclick=()=>resetMap();
  bindPlane();
  resetMap(false);
  loadMap();
}
function expandMap(){
  stopPlayer();mapExpanded=!mapExpanded;
  $('atlas').classList.toggle('expanded',mapExpanded);
  $('expand').innerHTML=icon(mapExpanded?'shrink':'expand');
  $('expand').ariaLabel=$('expand').title=mapExpanded?t('退出全屏','Exit expanded map'):t('全屏地图','Expand map');
  document.body.classList.toggle('expanded',mapExpanded);
  resetMap();
}
function resetMap(paint=true){
  Object.assign(camera,{x:0,y:0,z:1});mapHover=-1;background=null;
  if(paint)redrawMap();
}
function changeMap(update) {
  stopPlayer();noTip();S.selected=-1;Object.assign(S,update);
  if(update.scope==='province')setNetwork('province');
  else if(S.city===13){
    S.net='delta';
    if(S.scope==='province')S.scope='delta';
    if(S.scope==='outside')S.scope='all';
  }else if(isRegional())S.net=S.scope;
  if(S.net==='delta'&&(update.scope==='delta'||S.city===13))S.series='shanghai';
  $('scope').querySelector('[data-value="outside"]').hidden=S.city===13;
  remember();
  $('city').value=S.city;
  $('atlas').dataset.direction=S.dir;
  for(const [id,k] of [['direction','dir'],['scope','scope']]){
    for(const b of $(id).children)b.setAttribute('aria-pressed',String(b.dataset.value===S[k]));
  }
  resetMap(false); loadMap();
}
function step(delta){
  const list=db.data.dates;
  const d=delta>0?list.find(d=>d>S.day):list.findLast(d=>d<S.day);
  if(d)setDay(d);
}
function setDay(d,playing=false) {
  if(!playing)stopPlayer();
  if(!M.isDay(d))return;
  mapHover=-1;
  const newYear=d.slice(0,4)!==S.day.slice(0,4);
  S.day=d;
  if(newYear){$('mapyear').value=d.slice(0,4);loadMap();}
  else {updateMap();remember();}
}
async function outsideFor(cityIndex,dir){
  const id=cityIndex*2+(dir==='in'?1:0);
  if(cache.has(id))return cache.get(id);
  const packed=await asset('outside/'+pad(id)+'.bin',true);
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
  const arr=M.decode(bytes,db.data.dates.length);
  if(cache.size>=4)cache.delete(cache.keys().next().value);
  cache.set(id,arr);return arr;
}
async function loadMap(){
  const req=++mapLock;
  const {city:i,dir,scope}=S;
  const year=S.day.slice(0,4);
  const external=!isRegional(scope);
  $('atlas').classList.toggle('external',external);
  $('atlas').classList.toggle('waiting',external);
  $('loading').hidden=!external;
  $('loading').textContent=t('正在读取跨省线路…','Loading cross-province routes…');
  $('legend').hidden=external;$('attribution').hidden=external;
  for(const id of ['plus','minus','fit']) $(id).hidden=external;
  if(external&&mapExpanded)expandMap();
  $('expand').hidden=external;
  $('export').disabled=true;$('play').disabled=true;
  mapSeries=[]; mapRecord=null;exportRows=null;
  const valid=()=>req===mapLock&&S.view==='map';
  try{
    const extra=external?await outsideFor(i,dir):null;
    if(!valid())return;
    const priorDay=M.offset(year+'0101',-1);
    mapSeries=db.data.byYear[year].map(d=>({d,flag:dailyFlag(d),...M.mapDaily(db.data,db.delta,d,i,dir,scope,extra)}));
    mapSeries.prior=db.data.count[priorDay]?{d:priorDay,flag:dailyFlag(priorDay),...M.mapDaily(db.data,db.delta,priorDay,i,dir,scope,extra)}:null;
    $('loading').hidden=true;$('atlas').classList.remove('waiting');
    $('play').disabled=false;
    updateMap();remember();
  }catch(err){
    if(!valid())return;
    console.error(err);
    $('loading').hidden=false;
    $('loading').innerHTML=`<span>${t('线路未能载入，请检查网络或更新浏览器。','Routes unavailable. Check the connection or update your browser.')}</span>
      <button class="action" id="retry">${t('重试','Retry')}</button>`;
    $('retry').onclick=loadMap;
  }
}
function updateMap(){
  const d=S.day, year=d.slice(0,4), y0=year+'0101', y1=year+'1231';
  const r=mapRecord=mapSeries.find(x=>x.d===d)??{d,list:[],total:null,known:0,local:0,external:0};
  const priorDate=M.offset(d,-1);
  const prev=d===y0?mapSeries.prior:mapSeries.find(x=>x.d===priorDate);
  const flag=dailyFlag(d);
  const ex=!isRegional(), out=S.dir==='out', scope=t({delta:'苏沪跨市',province:'省内跨市',all:'名录内',outside:'跨省'}[S.scope],
    {delta:'JS + SH',province:'In Jiangsu',outside:'External',all:'All listed'}[S.scope]);
  const expected=S.scope==='delta'||S.city===13?13:12;
  const incomplete=r.total!=null && S.scope!=='outside' && r.local<expected;
  if(!r.list.some(x=>x.j===S.selected))S.selected=-1;
  const delta=prev?.total>0&&!prev.flag&&!flag&&r.total!==null&&!incomplete&&(S.scope==='outside'||prev.local===expected)?r.total/prev.total-1:null;
  const warn=!r.list.length&&flag!=='missing'?t(city(S.city)+way()+'缺失',city(S.city)+' · '+way()+' missing'):
    flag?flagText(d,flag):
    incomplete?t('区域内仅收录 '+r.local+' / '+expected+' 条线路','Only '+r.local+' of '+expected+' regional routes recorded'):'';
  const note=warn?`<strong class="warn">${warn}</strong>`:
    delta===null?t('前一日无可比数据','Prior day unavailable'):
    `${t('较前一日','vs prior day')} <b class="${delta<0?'negative':'positive'}">${delta>0?'+':''}${pct(delta)}</b>`;
  $('metric').innerHTML=`<div class="metric-label"><span>${scope}${t('',' · ')}${way()}${t('估算',' est.')}</span>
      <button id="quality" class="linkbtn" aria-label="${t('查看当日数据覆盖与估算口径','Check date coverage and calibration')}">${t('查覆盖','Coverage')} ${icon('info',15)}</button></div>
    <div class="metric-value" title="${r.total==null?'':fmt(r.total)+' '+t('估算人次','estimated trips')}">${scale(r.total)} <small>${unit()}</small></div>
    <div class="comparison">${note}</div>`;
  $('quality').onclick=dailyDetails;
  $('ranktitle').textContent=out?t('目的地排行','Destinations'):t('来源地排行','Origins');
  $('seeall').textContent=t('已收录 '+r.known+' 个','View '+r.known);
  $('seeall').disabled=!r.known;
  $('ranklist').innerHTML=r.list.length?r.list.slice(0,ex?20:expected).map((x,k)=>`
    <button class="rank" data-city="${x.j}" aria-pressed="${S.selected===x.j}" title="${clean(city(x.j))} · ${fmt(x.v)} ${t('人次','trips')}">
      <span class="rankno">${pad(k+1)}</span><span class="rankname">${clean(city(x.j))}</span>
      <span class="rankbar"><i style="width:${100*x.v/(r.list[0].v||1)}%"></i></span><b>${pct(x.share)}</b>
    </button>`).join(''):`<p class="empty">${t('请选择其他日期或方向。','Try another date or direction.')}</p>`;
  for(const el of $$('.rank')){
    const j=+el.dataset.city;
    el.onpointerenter=e=>{if(e.pointerType!=='touch')hoverRoute(j);};
    el.onpointerleave=()=>hoverRoute(-1);
    el.onfocus=()=>hoverRoute(j);
    el.onblur=()=>hoverRoute(-1);
    el.onclick=()=>pin(j);
  }
  pairLink(); 
  $('prev').disabled=d<=db.data.dates[0];$('next').disabled=d>=db.data.dates.at(-1);
  $('day').value=M.iso(d);
  $('date').innerHTML=M.iso(d).replaceAll('-','.')+`<span>${week(d)}</span>`;
  $('festival').textContent=eventLabel(d);
  $('tracklabel').textContent=t(city(S.city)+' · 逐日'+way(),city(S.city)+' · '+way());
  $('seek').max=M.span(y0,y1)-1;
  $('seek').value=M.span(y0,d)-1;
  $('seek').setAttribute('aria-valuetext',M.iso(d)+' '+(r.total===null?t('缺失','Missing'):trips(r.total)));
  $('export').disabled=!r.list.length;
  exportRows=()=>download('Jiangsu_'+EN[S.city]+'_'+d+'_'+S.dir+'_'+S.scope,[
    ['date','origin','destination','estimated_trips','share_of_selected_scope','scope','observed_routes','jiangsu_directions','jiangsu_shanghai_directions','date_flag','route_extreme','source'],
    ...r.list.map(x=>[M.iso(d),city(out?S.city:x.j),city(out?x.j:S.city),x.v,x.share==null?null:+x.share.toFixed(8),S.scope==='all'?'combined_lookup':S.scope,r.known,db.data.count[d],db.delta.count[d],flag,
      +isExtremeRoute(d,out?S.city:x.j,out?x.j:S.city),CREDIT])
  ]);
  redrawMap();
}
function pairLink(){
  const r=mapRecord?.list.find(x=>x.j===S.selected)??mapRecord?.list[0];
  $('pairlink').disabled=!r;
  $('pairlink').innerHTML=r&&r.j<14?
    icon('pair',18)+t(city(S.city)+'与'+city(r.j)+' · 双城分析','Compare with '+city(r.j)):
    icon('grid',17)+t('查看线路明细','View all routes');
}
function pin(j){
  stopPlayer();mapHover=-1;S.selected=S.selected===j?-1:j;
  for(const el of $$('.rank'))el.setAttribute('aria-pressed',String(+el.dataset.city===S.selected));
  pairLink();drawRoutes();remember();noTip();
}
function hoverRoute(j){
  if(mapHover===j)return;
  mapHover=j;drawRoutes();
}
function allRanks(){
  if(!mapRecord?.list.length)return;
  const title=city(S.city)+' · '+way()+' · '+M.iso(S.day);
  dialog(title,`<p>${t('占比按当前范围内已收录的该市当日同方向总量计算。','Shares use recorded trips in the selected direction, scope and day.')}</p>
    <label class="searchbox">${icon('search')}<input id="searchcity" type="search" placeholder="${t('搜索城市','Find a city')}" aria-label="${t('搜索城市','Find a city')}"></label>
    <div class="scroll"><table><thead><tr><th>${t('城市','City')}</th><th>${t('估算人次','Est. trips')}</th><th>${t('占比','Share')}</th></tr></thead>
    <tbody id="allroutes"></tbody></table></div>`);
  function showRows(){
    const q=$('searchcity').value.toLowerCase().trim();
    const rows=mapRecord.list.filter(x=>city(x.j).toLowerCase().includes(q));
    $('allroutes').innerHTML=rows.map(x=>`<tr><td><button class="linkbtn" data-pin="${x.j}">${clean(city(x.j))}</button></td><td>${fmt(x.v)}</td><td>${pct(x.share,2)}</td></tr>`).join('')||
      `<tr><td colspan="3">${t('没有匹配城市','No cities match')}</td></tr>`;
    for(const el of $$('[data-pin]'))el.onclick=()=>{$('modal').close();S.selected=-1;pin(+el.dataset.pin);};
  }
  $('searchcity').oninput=showRows;showRows();
}
function drawBands(f,key) {
  const {left,safeW,top,bottom,compact}=f;
  const out=S.dir==='out', color=mapColor(), dark=S.theme==='dark',text=dark?'#f2fbff':'#132f40';
  const count=cap(Math.floor((bottom-top-74)/36),4,11);
  const rows=mapRecord.list.slice(0,count);
  const locked=mapRecord.list.find(r=>r.j===key);
  if(locked&&!rows.includes(locked))rows[rows.length-1]=locked;
  const col=left+safeW*(out?.22:.78), edge=left+safeW*(out?(compact?.55:.63):(compact?.45:.37));
  const mid=(col+edge)/2, dir=out?1:-1;
  const h=bottom-top-77, slot=h/Math.max(rows.length,1);
  const sum=M.sum(rows,x=>x.v);
  const height=cap(h*.42,60,180), center=(top+bottom)*.5;
  let source=center-height/2;
  let svg=`<g fill="${text}" text-anchor="middle"><text x="${left+safeW/2}" y="${top+29}" font-size="${compact?13:15}" opacity=".85">${t('所示 '+rows.length+' 条线路占当前范围的 '+pct(M.ratio(sum,mapRecord.total)),rows.length+' routes · '+pct(M.ratio(sum,mapRecord.total))+' of selected trips')}</text>
      <text x="${col-dir*13}" y="${center-5}" font-size="${compact?14:20}" font-weight="700" text-anchor="${out?'end':'start'}">${city(S.city)}</text>
      <text x="${col-dir*13}" y="${center+17}" text-anchor="${out?'end':'start'}" font-size="13">${way()}</text></g>`;
  rows.forEach((r,i)=>{
    const y=top+48+slot*(i+.5), band=Math.max(.6,height*r.v/(sum||1)), active=key===r.j;
    const z=source+band/2;source+=band;
    const a=out?col:edge,b=out?edge:col,p=out?z:y,q=out?y:z;
    const path=`M${a} ${p} C${mid} ${p},${mid} ${q},${b} ${q}`;
    const weight=Math.max(1,Math.min(band,slot*.62));
    const name=city(r.j),limit=compact?(S.lang==='en'?10:6):(S.lang==='en'?22:11);
    svg+=`<g data-line="${r.j}" class="flowband" role="button" aria-label="${clean(name)} ${fmt(r.v)}" tabindex="0">
      <path d="${path}" stroke="${color}" stroke-width="${weight}" fill="none" opacity="${active?.94:locked?.28:.64}"/>
      <path d="${path}" stroke="transparent" fill="none" stroke-width="${Math.max(weight,20)}"/>
      <rect x="${edge-3}" y="${y-weight/2-1}" width="6" height="${weight+2}" rx="2" fill="${color}"/>
      <text x="${edge+dir*14}" y="${y+(compact?-3:5)}" fill="${text}" text-anchor="${out?'start':'end'}" font-size="${compact?13:16}" font-weight="600">${clean(name.length>limit?name.slice(0,limit)+'…':name)}
      <tspan x="${compact?edge+dir*14:left+safeW*(out?.912:.088)}" y="${y+(compact?13:5)}" text-anchor="${out!==compact?'end':'start'}" font-size="${compact?12:14}" fill="${color}">${pct(r.share)}</tspan></text></g>`;
  });
  if(rows.length)svg+=`<rect x="${col-4}" y="${center-height/2}" width="8" height="${height}" rx="4" fill="${color}"/>`;
  else svg+=`<text x="${left+safeW*.5}" y="${center}" fill="${text}" text-anchor="middle">${t('无记录','No records')}</text>`;
  const focused=document.activeElement?.closest?.('#routes [data-line]')?.dataset.line;
  $('routes').innerHTML=svg;
  if(focused!=null)$('routes').querySelector('[data-line="'+focused+'"]')?.focus({preventScroll:true});
}
function drawSpark(){
  const el=$('spark');
  const w=el.clientWidth,h=el.clientHeight;
  if(!w||!h)return;
  const y=S.day.slice(0,4), first=y+'0101', n=M.span(first,y+'1231')-1;
  const max=Math.max(1,...mapSeries.map(r=>r.total??0));
  const x=d=>(M.span(first,d)-1)*w/n;
  const v=a=>h-2-a*(h-7)/max;
  const accent=mapColor();
  let line='',area='',prior=null,labels='',guides='',alone='';
  for(let i=0;i<mapSeries.length;i++){
    const r=mapSeries[i];
    if(r.total===null)continue;
    const k=x(r.d).toFixed(2),z=v(r.total).toFixed(2);
    if(r.flag){
      guides+=`<circle cx="${k}" cy="${z}" r="2.1" fill="var(--gold)"/>`;
      continue;
    }
    const gap=!prior||M.span(prior,r.d)>2;
    if(gap){
      if(prior)area+='L'+x(prior)+' '+h+'Z';
      area+='M'+k+' '+h;
      alone+=`<circle cx="${k}" cy="${z}" r="1.2"/>`;
    }
    line+=(gap?'M':'L')+k+' '+z;area+='L'+k+' '+z;
    prior=r.d;
  }
  if(prior)area+='L'+x(prior)+' '+h+'Z';
  for(let i=1;i<=12;i++){
    const dx=x(y+pad(i)+'01');
    if(i>1)guides+=`<path d="M${dx} 4V${h}" stroke="currentColor" stroke-width=".6" opacity=".27"/>`;
    if(w<505&&i%2===0)continue;
    const name=t(i+'月','Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[i-1]);
    labels+=`<span style="left:${dx/w*100}%">${name}</span>`;
  }
  $('months').innerHTML=labels;
  const knobX=cap(x(S.day),2,w-2),knobY=mapRecord.total===null?h-3:v(mapRecord.total);
  el.innerHTML=`<defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${accent}" stop-opacity=".48"/><stop offset="1" stop-color="${accent}" stop-opacity=".035"/></linearGradient></defs>
    ${guides}<path d="${area}" fill="url(#fill)"/><g fill="${accent}">${alone}</g><path d="${line}" fill="none" stroke="${accent}" stroke-width="1.55" stroke-linejoin="round"/>
    <path d="M${knobX} 0V${h}" stroke="var(--marker)" stroke-width="1.8"/><circle cx="${knobX}" cy="${knobY}" r="4.6" stroke="var(--surface)" stroke-width="1.8" fill="var(--marker)"/>`;
}
function zoom(factor,x,y){
  if(!isRegional())return;
  const f=frame(),newZ=cap(camera.z*factor,.8,3.65),ratio=newZ/camera.z;
  camera.x=camera.x*ratio+((x??f.cx)-f.cx)*(1-ratio);
  camera.y=camera.y*ratio+((y??f.cy)-f.cy)*(1-ratio);
  camera.z=newZ;limitCamera();
}
function limitCamera(){
  const f=frame();
  const lim=f.k*1840;
  camera.x=cap(camera.x,-lim,lim);
  camera.y=cap(camera.y,-lim,lim);
  const now=frame();drawTerrain(now);drawRoutes(now);
}
function bindPlane(){
  const plane=$('plane');
  const pointers=new Map();
  let drag=null,pinch=null;
  const which=el=>el.closest?.('[data-node],[data-line]')?.dataset;
  function distance(){
    const [a,b]=pointers.values(), rect=plane.getBoundingClientRect();
    return {x:(a.x+b.x)/2-rect.left,y:(a.y+b.y)/2-rect.top,len:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
  }
  function choose(target){
    if(target?.node!==undefined&&+target.node!==S.city)changeMap({city:+target.node});
    else if(target?.line!==undefined)pin(+target.line);
    else if(S.selected!==-1)pin(S.selected);
  }
  plane.onpointerdown=e=>{
    if(e.button!==0||pointers.size>=2||e.target.closest('#loading'))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});plane.setPointerCapture(e.pointerId);
    noTip();
    if(pointers.size===2){
      pinch=distance();drag=null;return;
    }
    drag={x:e.clientX,y:e.clientY,a:camera.x,b:camera.y,target:which(e.target),moved:false};
  };
  plane.onpointermove=e=>{
    if(pointers.has(e.pointerId)){
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pinch){
        const n=distance();zoom(n.len/pinch.len,n.x,n.y);pinch=n;return;
      }
      if(!drag)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<5)return;
      drag.moved=true;
      if(isRegional()){
        camera.x=drag.a+dx;camera.y=drag.b+dy;limitCamera();
      }
      return;
    }
    if(e.pointerType==='touch'||!mapRecord)return;
    const target=which(e.target),index=+(target?.node??target?.line);
    const r=mapRecord.list.find(x=>x.j===index);
    if(!r){noTip();return;}
    const pair=S.dir==='out'?[S.city,r.j]:[r.j,S.city];
    const name=city(pair[0])+t(' 至 ',' to ')+city(pair[1]);
    tip(e,`${clean(name)}<b>${fmt(r.v)} ${t('人次','trips')} · ${pct(r.share)}</b><small>${target.node!=null?t('点选切换中心城市','Select to refocus'):t('点选突出线路','Select to pin')}</small>`);
  };
  function end(e){
    if(!pointers.delete(e.pointerId))return;
    const tap=e.type==='pointerup'&&drag&&!drag.moved&&!pinch;
    const target=drag?.target;
    drag=pinch=null;
    if(tap){noTip();choose(target);}
  }
  plane.onpointerup=plane.onpointercancel=plane.onlostpointercapture=end;
  plane.onpointerleave=noTip;
  plane.onwheel=e=>{
    if(!isRegional()||e.ctrlKey||mobileMap()&&!mapExpanded)return;
    e.preventDefault(); const r=plane.getBoundingClientRect();
    zoom(Math.exp(-e.deltaY*.0014),e.clientX-r.left,e.clientY-r.top);
  };
  plane.onkeydown=e=>{
    if(e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.target!==plane){
      if(['Enter',' '].includes(e.key)&&which(e.target)){e.preventDefault();choose(which(e.target));}
      return;
    }
    if(!isRegional())return;
    const delta={ArrowUp:[0,42],ArrowDown:[0,-42],ArrowLeft:[42,0],ArrowRight:[-42,0]}[e.key];
    if(delta){camera.x+=delta[0];camera.y+=delta[1];limitCamera();}
    else if(e.key==='Home')resetMap();
    else if(['+','=','-','_'].includes(e.key))zoom(['+','='].includes(e.key)?1.2:1/1.2);
    else return;
    e.preventDefault();
  };
}
