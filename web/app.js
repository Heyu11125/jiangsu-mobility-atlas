'use strict';
const branding=()=>t('江苏人口流动图谱','Jiangsu Mobility Atlas');
function skin(){
  document.documentElement.dataset.theme=S.theme;
  document.querySelector('meta[name=theme-color]').content=S.theme==='dark'?'#081724':'#f6fbfb';
}
function header(){
  document.documentElement.lang=t('zh-CN','en');
  const nav=[
    ['map',t('流向地图','Flow map')],
    ['pair',t('双城分析','City pairs')],
    ['cities',t('城市对照','Cities')],
    ['outlook',t('年度趋势','Outlook')],
    ['forecast',t('次日回测','Backtest')],
    ['local',t('本地核验','Rail check')],
    ['about',t('数据与方法','Methods')]
  ];
  const shortNav=t(['地图','双城','城市','趋势','回测','核验','方法'],['Map','Pairs','Cities','Trend','Test','Rail','About']);
  document.title=branding()+' · '+nav.find(x=>x[0]===S.view)[1];
  $('skip').textContent=t('跳至内容','Skip to content');
  $('top').innerHTML=`<button id="brand" title="${t('返回图谱首页','Atlas home')}">
      <svg width="42" height="42" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <g stroke="var(--aqua)" stroke-width="4.3" stroke-linecap="round">
          <path d="M4 18C20 18 19 6 32 6"/><path d="M4 28C20 28 23 14 43 14"/><path d="M5 38C23 38 25 24 43 24"/>
        </g><circle cx="37" cy="37" r="4.7" fill="var(--gold)"/>
      </svg>
      <span><b>${branding()}</b><small>${t('Jiangsu + Shanghai','江苏 13 市与上海')}</small></span>
    </button>
    <nav aria-label="${t('主要视图','Main views')}">${nav.map(([view,label],i)=>`<button data-view="${view}" aria-label="${label}" ${S.view===view?'aria-current="page"':''}><span class="nav-wide">${label}</span><span class="nav-small">${shortNav[i]}</span></button>`).join('')}</nav>
    <div id="tools">
      <a id="code" class="quiet" href="${GITHUB}" target="_blank" rel="noopener noreferrer" title="GitHub" aria-label="GitHub">${icon('github',21)}</a>
      <button id="lang" class="quiet" lang="${t('en','zh-CN')}" aria-label="${t('Switch to English','切换为中文')}">${t('EN','中文')}</button>
      ${control('share','share',t('复制当前视图链接','Copy link to view'))}
      <button id="export" class="action" title="${t('导出当前数据 CSV','Export current data as CSV')}" aria-label="${t('导出当前数据 CSV','Export current data as CSV')}" disabled ${S.view==='about'?'hidden':''}>${icon('download',17)}<span>${t('导出数据','Export')}</span></button>
    </div>`;
  $('brand').onclick=()=>{
    const {lang,theme}=S;Object.assign(S,home,{lang,theme});navigate('map');
  };
  $('lang').onclick=()=>{S.lang=S.lang==='zh'?'en':'zh';render();remember();$('lang').focus({preventScroll:true});};
  $('share').onclick=share;
  $('export').onclick=()=>{stopPlayer();exportRows?.();};
  for(const b of $$('[data-view]'))b.onclick=()=>{
    if(b.dataset.view==='outlook'&&S.view!=='outlook'){
      if(S.area!=='cross'||S.net==='province')S.area=S.net;
      S.lens='network';normalizeOutlook(S);
    }
    navigate(b.dataset.view);
  };
}
function navigate(view) {
  S.view=view;remember(true);render();window.scrollTo(0,0);
  $('content').focus({preventScroll:true});
}
function mapDay(day,cityIndex,other=-1,dir='out') {
  if(cityIndex===13||other===13)setNetwork('delta');
  Object.assign(S,{day,city:cityIndex,selected:other,dir,scope:S.net});
  navigate('map');
}
function render(){
  stopPlayer();noTip();paintId++;mapLock++;
  document.body.classList.remove('expanded');
  mapExpanded=false;chartJobs=[];exportRows=null;
  if($('modal').open)$('modal').close();
  skin();header();
  $('content').className=S.view==='map'?'mapview':'pages';
  if(S.view==='map')mapView();
  if(S.view==='pair')pairView();
  if(S.view==='cities')citiesView();
  if(S.view==='forecast')forecastView();
  if(S.view==='outlook')outlookView();
  if(S.view==='local')regionalView();
  if(S.view==='about')aboutView();
}
async function init() {
  readHash();skin();
  const [flows,geo,names,context,baseline,extension,audit,omitted,regional,shanghai,model,municipality]=await Promise.all(
    ['flows','region','names','context','hindcast','calendar','audit','omitted','regional','shanghai','delta','municipality'].map(n=>asset(n+'.json')));
  Object.assign(db,{data:M.ingest(flows),geo,names,context,baseline,extension,audit,omitted,regional,shanghai,model,municipality});
  db.delta=M.expand(db.data,shanghai);
  db.context14=Object.fromEntries(years.map(y=>[y,{...context[y],cities:[...context[y].cities,municipality[y].city]}]));
  if(db.delta.full.length!==2027||model.baseline.cities.length!==14||model.extension.holiday.length!==300||
    shanghai.omitted.length!==2043||db.names[72][0]!=='上海市')throw Error('Shanghai archive incomplete');
  if(regional.windows!==15||regional.suzhou.rows.length!==8||regional.jiangsu.rows.length!==6||omitted.length!==2043||audit.counts.internal.rows!==318431||db.data.full.length!==2029||db.data.dates.length!==2043||db.names.length!==353||
    db.baseline.dates.length!==300||db.extension.holiday.length!==300)throw Error('Archive incomplete');
  $('skip').onclick=e=>{e.preventDefault();$('content').focus();};
  $('dismiss').onclick=()=>$('modal').close();
  $('modal').onclick=e=>{if(e.target===$('modal'))$('modal').close();};
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!$('modal').open&&S.view==='map'){
      if(mapExpanded)expandMap();
      else if(S.selected!==-1)pin(S.selected);
      else resetMap();
    }
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPlayer();});
  window.addEventListener('popstate',()=>{readHash();render();});
  window.addEventListener('resize',()=>{
    if(init.resize)cancelAnimationFrame(init.resize);
    init.resize=requestAnimationFrame(()=>{
      noTip();
      if(S.view==='map')redrawMap();else chartJobs.forEach(fn=>fn());
    });
  });
  window.addEventListener('scroll',noTip,{passive:true});
  render();
}
init().catch(error=>{
  console.error(error);
  $('content').innerHTML=`<div class="empty" role="alert"><h1>Jiangsu Mobility Atlas</h1>
    <p>${t('图谱加载未完成，请检查网络并重试。','The atlas could not load. Check your connection and retry.')}</p>
    ${location.protocol==='file:'?t('请打开单文件离线版，或从本地 HTTP 服务器运行。','Use the offline HTML or a local HTTP server.'):''}
    <button id="reload" class="action">${t('重新载入','Retry')}</button></div>`;
  $('reload').onclick=()=>location.reload();
});
