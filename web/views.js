'use strict';
const studies=()=>[
  [4,8,'20250125','20250203',t('春节前后，主方向反转','Spring Festival reversal')],
  [0,9,'20250301','20250331',t('周末多了多少人次？','How busy are weekends?')],
  [1,4,'20250301','20250331',t('江苏三月最繁忙的城市对','Jiangsu’s busiest pair in March')],
  [13,4,'20251001','20251008',t('国庆假期，哪天转向？','When did the flow reverse?')]
];
function storyText(m,k) {
  const {rows,all,total,x}=m, a=city(S.a), b=city(S.b);
  if(k===0) {
    const share=r=>pct(M.sum(r,v=>v.x)/M.sum(r,v=>v.total));
    const before=share(rows.slice(0,3)),after=share(rows.slice(-3));
    return t(`1 月 25–27 日，苏州去往盐城的估算人次占两地双向合计的 <b>${before}</b>。2 月 1–3 日，这个比例降至 <b>${after}</b>。两段都是周六至周一，但 1 月 26 日调休上班，后一段仍在春节假期内。`,
      `Suzhou to Yancheng accounted for <b>${before}</b> of two-way trips on Jan 25–27 and <b>${after}</b> on Feb 1–3. Both windows run Saturday to Monday. Jan 26 was a make-up workday, while the second window fell within the holiday.`);
  }
  if(k===1){
    const avg=r=>M.sum(r,v=>v.total)/r.length;
    const we=avg(rows.filter(v=>v.weekend)),wd=avg(rows.filter(v=>!v.weekend));
    return t(`2025 年 3 月，南京与扬州在 10 个周末日的双向日均流量为 <b>${trips(we)}</b>。其余 21 天日均 ${trips(wd)}，周末高出 <b>${pct(we/wd-1)}</b>。`,
      `In March 2025, Nanjing and Yangzhou averaged <b>${trips(we)}</b> per weekend day (10 days), <b>${pct(we/wd-1)}</b> above the ${trips(wd)} average on the 21 weekdays.`);
  }
  if(k===2)return t(`2025 年 3 月，无锡与苏州双向共 <b>${trips(total)}</b>，占江苏省内跨市估算量的 <b>${pct(total/all,2)}</b>，在 78 对城市中排第 ${m.rank}。`,
    `Wuxi and Suzhou ranked first among 78 pairs in March 2025. Their <b>${trips(total)}</b> represented <b>${pct(total/all,2)}</b> of recorded trips within Jiangsu.`);
  if(k===3){
    const turn=rows.find(r=>r.x<r.y);
    return t(`2025 年 10 月 1–8 日，上海与苏州之间估算有 <b>${trips(total)}</b>，占苏沪 14 市跨市出行的 <b>${pct(total/all,2)}</b>。前五天上海去苏州更多，<b>${dateText(turn.d)}</b>起连续三天苏州去上海更多。两城每天都排在 91 对城市的首位。`,
      `Shanghai and Suzhou recorded an estimated <b>${trips(total)}</b> on Oct 1–8, 2025, or <b>${pct(total/all,2)}</b> of all trips in the 14-city network. The larger flow switched from Suzhou-bound to Shanghai-bound on <b>${dateText(turn.d)}</b> and stayed that way for three days. The pair led all 91 pairs every day.`);
  }
  return t(`${a}至${b}占两地双向流量的 <b>${pct(M.ratio(x,total))}</b>。两地往来占${networkName()}跨市流量的 <b>${pct(M.ratio(total,all),2)}</b>。`,
    `${a} to ${b} accounted for <b>${pct(M.ratio(x,total))}</b> of the pair’s trips. Both directions represented <b>${pct(M.ratio(total,all),2)}</b> of trips in the selected network.`);
}
function pairView() {
  const {a,b,from,to}=S;
  const net=active(),m=M.pair(net,a,b,from,to),pairs=net.edges/2;
  const aa=city(a),bb=city(b),n=m.rows.length, labels=studies();
  const index=labels.findIndex(([x,y,s,e],k)=>(k===3)===combined()&&x===a&&y===b&&from===s&&to===e);
  const name=aa+t('与',' & ')+bb;
  const filters=`<div class="filterset">${select('first',t('第一座城市','First city'),cities(),a)}
    ${control('swap','swap',t('互换城市','Swap cities'))}${select('second',t('第二座城市','Second city'),cities(),b)}</div>
    <div class="filterset">${['from','to'].map(k=>`<input type="date" id="${k}" value="${M.iso(S[k])}" min="2020-01-01" max="2025-12-31" aria-label="${k==='from'?t('开始日期','Start date'):t('结束日期','End date')}">`).join(' <span>–</span> ')}</div>`;
  let html=titleBlock(t('双城分析','City pairs'),t('按双向合计比较 '+pairs+' 对城市。点选专题或矩阵中的方向。','Compare '+pairs+' pairs by two-way trips. Choose a case or a matrix cell.'),networkToggle()+filters);
  html+=`<div class="stories">${[3,0,1,2].map(k=>{
    const [i,j,,,title]=labels[k];
    return `<button data-story="${k}" aria-pressed="${k===index}">
      <span>${city(i)} · ${city(j)}${t(k===3?'　苏沪':'　省内','')}</span><b>${title}</b></button>`;
  }).join('')}</div>`;
  if(n)html+=note(storyText(m,index),'line');
  html+=`<p class="fine">${t(`纳入 ${n} 天　·　整日缺失 ${m.absent} 天　·　线路不齐 ${m.partial} 天　·　仅比较 ${net.edges} 个方向全部有记录的日期`,`${n} days included · ${m.absent} missing · ${m.partial} partial · All ${net.edges} directions required`)}</p>`;
  if(index===3)html+=`<p class="fine">${t('若每天所有方向都乘同一正数，逐日排名和反转日期保持不变，累计人次和占比可能改变。','A positive scale shared by all routes each day preserves daily ranks and the reversal date. Period totals and shares can change.')} ${link(GITHUB+'/blob/main/docs/shanghai-holiday.csv',t('逐日排名与第二名人次','Daily ranks and runner-up totals'))}</p>`;
  html+=includedAlerts(m.rows);
  const keys=[['x',aa+t('至',' to ')+bb,ink()],['y',bb+t('至',' to ')+aa,ink(1)]];
  if(n){
    html+=`<div class="twocol pairgrid"><section class="sheet">
        ${heading(name,unit())}
        ${stats([[t('双向合计','Both ways'),scale(m.total),t('区域占比 ','Share ')+pct(m.total/m.all,2)],
          [t('日均双向','Daily mean'),scale(m.total/n),fmt(n)+t(' 天',' days')],
          [t('双城排名','Pair rank'),m.rank+' / '+pairs,t('按双向合计','Total trips')]])}
        <div class="balance"><i style="width:${100*m.x/(m.total||1)}%"></i></div>
        ${legendTags(keys)}${chartBox('pairplot',t('两座城市的逐日双向流量，精确数值见下方明细','Daily trips in both directions. Data table below.'))}
        <p class="fine">${t('点选日期可回到流向地图。空白处为未纳入日期。','Select a date to open the flow map. Gaps indicate excluded days.')}</p>
        <button id="pairTrend" class="secondary">${icon('line',17)}${t('查看两城年度趋势','Explore annual pair trends')}</button>
      </section>
      <section class="sheet matrixSheet">${heading(t('流向矩阵','Origin–destination matrix'),t('行出发 · 列到达','Rows depart · columns arrive'))}
        ${matrixHTML(m)}<p class="fine" id="cellInfo">${t('金色框为所选方向，白色框为反向。选择方格可切换城市。','Gold selects the forward direction. A second outline marks its reverse. Select any cell.')}</p>
      </section></div>
      <section class="sheet">${heading(t('逐日明细','Daily records'),t('估算人次','Est. trips'))}
        ${dailyTable(m.rows,[...keys,['total',t('双向合计','Both ways')],['gap',t('正向减反向','Difference')]])}
        <p class="fine">${t('同一人多次出行可重复计入。仅凭这些数据，无法识别个人是否返乡或迁居。','People can travel repeatedly. These estimates cannot identify homecomings, moves or individual travellers.')}</p></section>`;
  }else html+=`<div class="sheet empty">${t('所选时段没有线路齐全的日期，请换一段时间。','No complete days in this period. Select another date range.')}</div>`;
  viewContent(html+caveat(),n?()=>download('Pair_'+S.net+'_'+EN[a]+'_'+EN[b]+'_'+from+'_'+to,[
    ['date','origin','destination','outbound_estimate','reverse_estimate','total','difference','national_review_flag','network','source'],
    ...m.rows.map(r=>[M.iso(r.d),aa,bb,r.x,r.y,r.total,r.gap,dailyFlag(r.d,S.net),S.net,CREDIT])
  ]):null);
  if($('pairTrend'))$('pairTrend').onclick=()=>Outlook.openLens('pair',a,b);
  function adjust(o,focus){
    if(o.a===13||o.b===13)setNetwork('delta');
    Object.assign(S,o);rerender(pairView,focus);
  }
  connect('first',v=>adjust({a:+v,b:+v===b?a:b},'first'));
  connect('second',v=>adjust({b:+v,a:+v===a?b:a},'second'));
  $('swap').onclick=()=>adjust({a:b,b:a},'swap');
  for(const k of ['from','to'])connect(k,v=>{
    const d=v.replaceAll('-','');
    if(!M.isDay(d)){$(k).value=M.iso(S[k]);notify(t('可选 2020 至 2025 年','Use 2020–2025'));return;}
    const range={from,to,[k]:d};
    if(range.from>range.to)range[k==='from'?'to':'from']=d;
    adjust(range,k);
  });
  for(const el of $$('[data-story]'))el.onclick=()=>{
    const [a,b,from,to]=labels[+el.dataset.story];
    setNetwork(+el.dataset.story===3?'delta':'province');
    Object.assign(S,{a,b,from,to});remember(true);pairView();
    document.querySelector('[data-story="'+el.dataset.story+'"]').focus({preventScroll:true});
  };
  for(const el of $$('[data-cell]')){
    el.onpointermove=e=>tip(e,el.getAttribute('aria-label'));
    el.onpointerleave=noTip;
    el.onfocus=()=>$('cellInfo').textContent=el.getAttribute('aria-label');
    el.onclick=()=>{
      const k=+el.dataset.cell, focused=el.matches(':focus-visible');
      const scroll=el.closest('.matrixwrap').scrollLeft;
      adjust({a:Math.floor(k/m.n),b:k%m.n});
      document.querySelector('.matrixwrap').scrollLeft=scroll;
      if(focused)document.querySelector('[data-cell="'+k+'"]').focus({preventScroll:true});
    };
  }
  if(n)linePlot('pairplot',m.rows,keys,from,to,r=>mapDay(r.d,a,b));
  wireDates(d=>mapDay(d,a,b));wireCaveat();
}
function indicators(){
  return {
    population:[t('年末常住人口','Year-end residents'),t('万人','10k people')],
    gdp:[t('地区生产总值','GDP'),t('亿元','CNY 100m')],
    passengers:[t('公路客运量','Road passengers'),t('万人次','10k trips')],
    roadKm:[t('公路里程','Road length'),t('公里','km')],
    expresswayKm:[t('高速公路里程','Expressway length'),t('公里','km')]
  };
}
function sourceList(year){
  const ctx=db.context[year],sh=db.municipality[year],sources=combined()?[...ctx.sources,...sh.sources]:ctx.sources;
  return `<details class="refs"><summary>${t('年度指标来源与统计口径','Sources & definitions')} · ${year}</summary>
    ${combined()?`<p>${t('上海为直辖市，统计范围与地级市有差异。2020–2024 年人口和 GDP 采用《上海统计年鉴 2025》历史序列，2025 年取市统计局年度发布。各地核算修订时间可能不同。上海公路旅客发送量仅供单列查看，不参与江苏公路客运量排名。','Shanghai is a municipality. Population and GDP use the 2025 Shanghai Statistical Yearbook through 2024 and the municipal releases for 2025. Revision dates may differ. Shanghai’s interprovincial road departures are reported separately and excluded from road passenger ranks.')}</p>`:''}
    ${S.lang==='zh'?ctx.notes.map(x=>`<p>${clean(x)}</p>`).join(''):`<p>Permanent residents at year-end and GDP at current prices. Road passenger coverage expanded in 2024. Use within-year comparisons only. Gaps remain for unconfirmed entries, including 2025 Nantong population. The original publications are in Chinese.</p>`}
    <ul>${sources.map(s=>`<li>${link(s.url,s.label)}</li>`).join('')}</ul>
    </details>`;
}
function citiesView() {
  const {city:i,year:y,metric:key}=S;
  const fields=indicators(),[label,u]=fields[key];
  const net=active(),ctx=combined()?db.context14:db.context;
  const cmp=M.compare(net,ctx,y,key),sh=db.municipality[y];
  const cs=cmp.rows[i],yearData=ctx[y],others=(net.n-1)+t(' 个其他城市',' other cities');
  const series=net.byYear[y].filter(d=>net.count[d]===net.edges).map(d=>({
    d,x:M.daily(net,d,i,'out').total,y:M.daily(net,d,i,'in').total
  }));
  const keys=[['x',t('流出','Departures'),ink()],['y',t('流入','Arrivals'),ink(1)]];
  const rest=cmp.rows.slice().sort((a,b)=>b.mean-a.mean);
  const display=n=>n==null?'—':fmt(n,Number.isInteger(n)?0:2);
  const range=t('只统计当年 '+net.edges+' 个方向齐全的日期。点选城市名称可切换趋势。','Only dates with all '+net.edges+' directions. Select a city to switch the trend.');
  let html=titleBlock(t('城市对照','City comparisons'),range,
    networkToggle()+select('cityStats',t('选择城市','City'),cities(),i)+byYear(y));
  const rankText=cs.rank!=null?`${display(cs.rank)} / ${cmp.n}`:'—';
  html+=includedAlerts(series);
  html+=`<div class="twocol citiesgrid">
    <section class="sheet">${heading(city(i)+t(' · 逐日出行',' · daily trips'),unit())}
      ${stats([[t('日均流出','Mean outbound'),scale(cs.mean),others],
        [t('日均流入','Mean inbound'),scale(cs.incoming),others],
        [t('完整日期','Complete days'),fmt(cmp.days),pct(cmp.days/M.span(y+'0101',y+'1231'))]])}
      ${legendTags(keys)}${chartBox('cityplot',t('逐日流入和流出估算人次','Daily estimates for arrivals and departures'))}
      <p class="fine">${t('点选日期查看当日线路。缺失日期在曲线上留空。','Select a date for the flow map. Missing dates are left blank.')}</p>
      <button class="secondary" id="cityTrend">${icon('line',17)}${t('查看该市年度趋势','View annual city trends')}</button>
    </section>
    <section class="sheet citydata">${heading(city(i)+t(' · 年度指标',' · indicators'),y)}
      <dl>${Object.entries(fields).map(([k,[name,unit]])=>`<div><dt>${name}</dt><dd>${display(yearData.cities[i][k])} <small>${unit}</small></dd></div>`).join('')}</dl>
      <p class="fine">${i===13?(sh.roadDepartures==null?
       t('暂未核实上海这一年的同口径交通指标，留空。','Comparable Shanghai transport figures for this year are unverified.'):
       t('上海跨省市公路旅客发送量为 '+fmt(sh.roadDepartures)+' 万人次，口径不同，单列且不计入客运量排名。','Shanghai reported '+fmt(sh.roadDepartures)+' × 10k road passenger departures across provincial borders. This separate measure is excluded from the ranking.')):
       t('横线表示本项目未核实该值。江苏公路客运量自 2024 年起统计范围有变。','Dashes denote unverified values. Coverage of Jiangsu road passenger counts changed in 2024.')}</p>
      <button class="secondary" id="citydaily">${icon('download',16)}${t('导出逐日趋势','Download trend')}</button>
    </section></div>`;
  html+=`<section class="sheet">
    <div class="sheet-head"><h2>${t('城市指标与日均流出','Indicators vs mean departures')}</h2>
    ${select('indicator',t('对照指标','Indicator'),Object.entries(fields).map(([k,[n]])=>[k,n]),key)}</div>
    ${cmp.rho!==null?note(t(`${cmp.n} 个可比城市中，${label}与日均流出的斯皮尔曼秩相关系数为 <b>${fmt(cmp.rho,2)}</b>。`+
       (cs.rank==null?`${city(i)}的该项指标缺失或口径不一致。`:`${city(i)}的指标排名为 <b>${rankText}</b>，流出量排名为 <b>${display(cs.flowRank)} / ${cmp.n}</b>。`),
       `Spearman’s ρ is <b>${fmt(cmp.rho,2)}</b> across ${cmp.n} cities. `+
       (cs.rank==null?`No comparable value for ${city(i)}.`:`${city(i)} ranks <b>${rankText}</b> on this indicator and <b>${display(cs.flowRank)} / ${cmp.n}</b> on departures.`))) :
       note(t('有数据的城市 '+cmp.n+' / '+net.n+'。少于 3 个或数值无变化时不计算相关系数。','Values available for '+cmp.n+' of '+net.n+' cities. Correlation requires at least three cities and variation in both measures.'))}
    ${table([t('城市','City'),label+' ('+u+')',t('指标排名','Indicator rank'),t('日均流出 · 人次','Mean departures'),t('流出排名','Flow rank')],
      rest.map(c=>`<tr class="${c.i===i?'chosen':''}"><td><button class="linkbtn" data-stat="${c.i}">${city(c.i)}</button></td>
      <td>${display(c.value)}</td><td>${display(c.rank)}</td><td class="withbar"><span style="width:${c.mean/rest[0].mean*100}%"></span>${fmt(c.mean)}</td>
      <td>${display(c.flowRank)}</td></tr>`).join(''))}
    <p class="fine">${t('两列排名只使用该指标可比的城市，并列取平均名次。流量仅含所选范围内的跨市出行。相关性无法说明因果。','Ranks use cities with comparable indicators and average tied ranks. Flows cover the selected network only. Correlation does not establish causation.')}
      ${combined()?t('上海按直辖市整体统计，公路旅客发送量只统计跨省市运输，未与江苏公路客运量混排。','Shanghai is treated as one municipality. Its cross-province road departures are excluded from road passenger ranks.'):''}</p>
    ${sourceList(y)}</section>`;
  html+=`<details class="sheet"><summary>${city(i)} · ${t('查看逐日明细（人次）','Daily records (trips)')}</summary>${dailyTable(series,keys)}</details>`;
  viewContent(html+caveat(),()=>download('Cities_'+S.net+'_'+y+'_'+key,[
    ['year','city','indicator','unit','value','indicator_rank','mean_departures','departure_rank','eligible_cities','complete_days','spearman','indicator_sources','network','flow_source'],
    ...cmp.rows.map(r=>[y,city(r.i),key,u,r.value,r.rank,+r.mean.toFixed(4),r.flowRank,cmp.n,cmp.days,cmp.rho,(r.i===13?sh:yearData).sources.map(s=>s.url).join(' | '),S.net,CREDIT])
  ]));
  $('cityTrend').onclick=()=>Outlook.openLens('city',i);
  connect('cityStats',v=>{if(+v===13)setNetwork('delta');S.city=+v;S.selected=-1;rerender(citiesView,'cityStats');});
  connect('year',v=>{S.year=v;rerender(citiesView,'year');});
  connect('indicator',v=>{S.metric=v;rerender(citiesView,'indicator');});
  for(const el of $$('[data-stat]'))el.onclick=()=>{S.city=+el.dataset.stat;S.selected=-1;rerender(citiesView,'cityStats');window.scrollTo(0,0);};
  $('citydaily').onclick=()=>download('Daily_'+S.net+'_'+EN[i]+'_'+y,[
    ['date','city','regional_out','regional_in','national_review_flag','network','source'],
    ...series.map(r=>[M.iso(r.d),city(i),r.x,r.y,dailyFlag(r.d,S.net),S.net,CREDIT])
  ]);
  linePlot('cityplot',series,keys,y+'0101',y+'1231',r=>mapDay(r.d,i));
  wireDates(d=>mapDay(d,i));wireCaveat();
}
const modelNames=()=>({
  yesterday:t('前一日','Previous day'),week:t('上周同日','Previous week'),median:t('四周同日中位数','4-week median'),
  ridge:t('原始岭回归','Original ridge'),holiday:t('节假日岭回归','Holiday ridge')
});
const groups=()=>({
  all:t('全部日期','All day types'),regular:t('其他日期','Other dates'),holiday:t('假期内','Holiday break'),
  work:t('调休上班','Make-up workdays'),shoulder:t('假期前后各一天','Adjacent days')
});
function excludedTable(){
  const excluded=Object.entries((combined()?db.model:db).baseline.excluded);
  const body=excluded.map(([date,reason])=>`<tr><td>${M.iso(date)}　${week(date)}</td>
    <td>${reason==='target'?t('目标日线路不齐','Incomplete target network'):t('历史输入不齐','Missing history')}</td></tr>`).join('');
  return `<details class="sheet"><summary>${t('2025 年排除的 65 个日期','65 excluded dates in 2025')}</summary>
    <p>${t('9 天因目标日线路不齐被排除，另有 56 天因所需历史输入不齐被排除。排除日期可能集中在出行异常的时段。','9 dates lacked a complete target and 56 lacked one or more required earlier dates. Exclusions may cluster during unusual travel periods.')}</p>
    ${table([t('日期','Date'),t('原因','Reason')],body,'daily')}</details>`;
}
function forecastView(){
  const {forecastCity:i,month,group,method}=S;
  const labels=modelNames(),types=groups();
  const {baseline,extension}=combined()?db.model:db;
  const rows=M.testRows(baseline,extension,i,month,group);
  const {n,metrics}=M.scores(rows);
  const where=i===-1?networkName():city(i);
  const months=[['all',t('全年','All months')],...Array.from({length:12},(_,k)=>[pad(k+1),
    t(k+1+' 月','Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[k])])];
  const filters=networkToggle()+select('modelCity',t('回测城市','Test city'),[[-1,t('全部城市','All cities')],...cities()],i)
    +select('month',t('月份','Month'),months,month)+select('group',t('日期类型','Day type'),Object.entries(types),group);
  let html=titleBlock(t('次日流出预测回测','Next-day backtest'),t('2025 年 · 预测各市去往其余 '+(active().n-1)+' 市的估算人次。两个范围分别训练，各方法使用相同日期。','2025 · Predictions to the other '+(active().n-1)+' cities. Each network is fitted separately, with common dates across methods.'),filters);
  html+=note(t('节假日模型是在查看原始回测后增加的探索性对照。参考值来自事后校准的估算数据，结果不能直接外推到实时预测。','The holiday model was added after inspecting the first backtest. Results are exploratory. Retrospectively calibrated estimates cannot establish live performance.'),'info');
  if(!n) {
    viewContent(html+`<div class="sheet empty"><p>${t('这个月份没有符合所选条件的回测日期。','No eligible dates for this combination.')}</p>
      <button id="resetFilters" class="secondary">${t('显示全年','Show full year')}</button></div>`+excludedTable()+caveat());
    $('resetFilters').onclick=()=>{S.month=S.group='all';rerender(forecastView,'group');};
  } else {
    const bound=Math.max(...M.methods.map(k=>metrics[k].wape));
    const wins=rows.filter(r=>r.error.holiday<r.error.ridge).length;
    const diff=100*(metrics.ridge.wape-metrics.holiday.wape);
    const worst=rows.reduce((a,b)=>a.error[method]>b.error[method]?a:b);
    const relative=rows.reduce((a,b)=>a.error[method]/a.actual>b.error[method]/b.actual?a:b);
    const keys=[['actual',t('估算参考值','Reference estimate'),ink()],[method,labels[method],ink(1)]];
    html+=`<div class="twocol forecastgrid">
      <section class="sheet">${heading(t('模型比较','Model comparison'),t('误差越低越好','Lower is better'))}
      <div class="models">
      <div class="modelrow labels"><span>${t('点选模型','Select model')}</span><span>WAPE</span><span>MAE</span></div>
      ${M.methods.map(k=>`<button class="modelrow" data-model="${k}" aria-pressed="${method===k}">
        <span>${labels[k]}</span><span>${pct(metrics[k].wape,2)}</span><span>${fmt(metrics[k].mae)}</span>
        <i style="width:${metrics[k].wape/(bound||1)*100}%"></i></button>`).join('')}</div>
      <p class="fine">${t('WAPE 为城市日绝对误差之和除以参考人次之和。MAE 为每个城市日平均相差的人次。','WAPE divides total absolute error by total estimated trips. MAE is the mean absolute error in trips per city-day.')}</p>
      </section><section class="sheet">
      ${heading(where,t('估算与预测 · ','Estimates vs prediction · ')+unit())}
      ${stats([[t('评估天数','Test days'),rows.length,fmt(n)+t(' 个城市日',' city-days')],
        [t('节假日模型胜出','Holiday model wins'),wins+' / '+rows.length,t('按每日绝对误差','vs original, by day')],
        [t('WAPE 降幅','WAPE reduction'),(diff<0?'−':'')+fmt(Math.abs(diff),2)+' '+t('百分点','pp'),t('原模型减节假日模型','Original minus holiday')]])}
      ${legendTags(keys)}${chartBox('forecastplot',t('选中模型预测与参考人次的逐日比较','Selected method versus daily reference'))}
      <p class="fine">${t('选择全部城市时，曲线为各市合计。评分先逐市取绝对误差，再加总，避免高估与低估相互抵消。','All-city curves sum across cities. Errors are absolute before aggregation to prevent cancellation.')}</p>
      </section></div>`;
    html+=`<section class="sheet">${heading(t('哪些日期最难预测？','Which days were hardest?'),labels[method])}
      <div class="misses">${[[worst,t('绝对误差最大','Largest absolute error')],[relative,t('当日 WAPE 最高','Highest daily WAPE')]].map(([r,l])=>`
        <div><span>${l}</span><button class="linkbtn" data-miss="${r.d}">${M.iso(r.d)} ${week(r.d)}</button>
        <b>${pct(r.error[method]/r.actual,2)}</b>${alertDetail(r.d)?`<p class="warn">${alertDetail(r.d)}</p>`:''}
        <p>${t('参考 ','Estimate ')}${fmt(r.actual)}　·　${t('预测 ','Forecast ')}${fmt(r[method],Number.isInteger(r[method])?0:1)}</p></div>`).join('')}</div>
      <p class="fine">${t('以上极端日期从当前选区事后筛选。点选日期可查看当日流向。','Extremes are selected retrospectively within the current filter. Select a date to inspect flows.')}</p>${sensitivityNote(rows,baseline)}</section>`;
    html+=`<section class="sheet">${heading(t('逐日回测','Daily predictions'),t('人次 · * 全国数据需复核','Trips · * National data alert'))}
      ${table([t('日期','Date'),t('类型','Group'),t('参考值','Reference'),labels[method],t('绝对误差和','Absolute error sum'),'WAPE'],
        rows.map(r=>`<tr><td><button class="linkbtn" data-day="${r.d}">${M.iso(r.d)}${alertDetail(r.d)?' *':''}</button></td><td>${types[r.group]}</td>
          <td>${fmt(r.actual)}</td><td>${fmt(r[method],Number.isInteger(r[method])?0:1)}</td>
          <td>${fmt(r.error[method],Number.isInteger(r.error[method])?0:1)}</td><td>${pct(r.error[method]/r.actual,2)}</td></tr>`).join(''),'daily')}</section>`;
    viewContent(html+excludedTable()+caveat(),()=>download('Backtest_2025_'+S.net+'_'+month+'_'+group+'_'+(i<0?'all':EN[i]),[
      ['date','city','day_group','estimated_trips',...M.methods,'selected_model','absolute_error','national_review_flag','network','source'],
      ...rows.flatMap(r=>r.cells.map(c=>[M.iso(r.d),city(c.i),r.group,c.actual,...M.methods.map(m=>c[m]),method,Math.abs(c[method]-c.actual),dailyFlag(r.d,S.net),S.net,CREDIT]))
    ]));
    const first=month==='all'?'20250101':'2025'+month+'01';
    const last=month==='all'?'20251231':M.key(Date.UTC(2025,+month,0));
    const open=d=>mapDay(d,i<0?S.city:i);
    linePlot('forecastplot',rows,keys,first,last,r=>open(r.d));
    for(const b of $$('[data-model]'))b.onclick=()=>{
      S.method=b.dataset.model;rerender(forecastView);
      document.querySelector('[data-model="'+S.method+'"]').focus({preventScroll:true});
    };
    for(const b of $$('[data-miss]'))b.onclick=()=>open(b.dataset.miss);
    wireDates(open);
  }
  connect('modelCity',v=>{if(+v===13)setNetwork('delta');S.forecastCity=+v;rerender(forecastView,'modelCity');});
  connect('month',v=>{S.month=v;rerender(forecastView,'month');});
  connect('group',v=>{S.group=v;rerender(forecastView,'group');});
  wireCaveat();
}
function aboutView() {
  const links=Object.entries(db.extension.schedule).map(([y,item])=>link(item.source,y)).join(' · ');
  const readme=link('https://ndownloader.figshare.com/files/68107294','README');
  const dataSource=link(DOI,'DIMNet-CPC v3');
  const paper=link('https://www.nature.com/articles/s41597-026-08296-8','Scientific Data');
  const license=link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0');
  const natural=link('https://www.naturalearthdata.com/about/terms-of-use/','Natural Earth');
  const coverage=years.map(y=>{
    const n=M.span(y+'0101',y+'1231'), dated=db.data.byYear[y].length, full=db.data.annual[y].n;
    const both=db.delta.annual[y].n;
    return `<tr><td>${y}</td><td>${n}</td><td>${full}</td><td>${both}</td><td>${dated-both}</td><td>${n-dated}</td><td>${pct(both/n,2)}</td></tr>`;
  }).join('');
  viewContent(titleBlock(t('数据与方法','Data & methods'),
    t('江苏人口流动图谱 · 2020–2025 · 历史出行研究','Jiangsu Mobility Atlas · 2020–2025 · Retrospective travel study'),
    `<button id="showlocal" class="secondary">${icon('line')} ${t('本地客流核验','Local rail check')}</button><a class="secondary" href="${GITHUB}" target="_blank" rel="noopener noreferrer">${icon('github')} ${t('代码与复现','Code & replication')}</a>`)+`
    ${scaleNotes()}
    <div class="aboutgrid">
    <article class="sheet prose">
      <h2>${t('这条线代表什么？','What does a line represent?')}</h2>
      <p>${t('每条线连接出发城市和到达城市，表示一天内该方向的估算出行人次。一个人多次出行可以重复计入。弧线和动画表示方向，不描述行驶路线、速度或个体轨迹。线宽随人次的平方根增加。','A line connects two cities and represents estimated trips in one direction on a given day. A traveller may contribute multiple trips. Arcs show direction, not routes, speeds or personal trajectories. Line width increases with the square root of trip volume.')}</p>
      <p>${t('图谱无法判断人口定居、出行目的或个人返乡情况。原数据用全国总量校准相对流动强度，细到单条线路时存在较大不确定性。2020–2023 年使用后期校准关系回推，跨年比较需谨慎。','Trips do not identify migration, travel motives or homecomings. A national calibration converts relative mobility signals to estimated trips, with more uncertainty at route level. Estimates for 2020–2023 extrapolate a later calibration backwards.')}</p>
      <h2>${t('三种分母','Which denominator?')}</h2>
      <ul>
        <li>${t('流向地图按所选城市、日期、方向和范围内的已收录人次计算占比。跨省往来只包含作者名录内的省外地区。','The flow map uses recorded trips for the selected day, city, direction and scope. Cross-province routes use destinations or origins in the published lookup.')}</li>
        <li>${t('双城占比按两市双向合计除以所选网络的有向流量总和。苏沪 14 市共 182 个方向，江苏省内共 156 个方向，每个方向只计一次。','A pair’s two-way trips are divided by all directed trips in the selected network, counting each direction once. There are 182 directions with Shanghai and 156 within Jiangsu.')}</li>
        <li>${t('城市对照仅按该年完整日期日均值排名。人口、GDP 和交通指标用于描述，未作为次日预测输入。','City ranks use means over complete dates in the selected year. Annual population, GDP and road indicators are descriptive only.')}</li>
      </ul>
    </article>
    <aside class="sheet prose">
      <h2>${t('项目与署名','Project credits')}</h2>
      <p>${t('数据处理、交互设计与模型复现','Analysis, visualisation and modelling')} · ${link('https://github.com/Heyu11125','Heyu11125')}</p>
      <p>Zhibang Xu, Hua Zheng, Gang Xu &amp; Jinfeng Ma (2026). ${dataSource}. Figshare. ${paper} · ${readme} · ${license}.</p>
      <p>${t('本项目筛选江苏相关线路，整理缺测，计算汇总和占比，并开展回测。原作者许可仅适用于其原创模型输出等内容。未随站分发原始平台指数。','Adaptations include geographic filtering, missingness flags, aggregation, shares and hindcasts. The dataset licence covers the authors’ original work. No raw platform indices are distributed here.')}</p>
      <p>${t('示意图使用经裁剪和简化的 ','Regional sketch adapted from ')}${natural}${t(' 公有领域矢量。年度指标来源见城市对照页。',' public domain vectors. City statistics are sourced on the Cities page.')}</p>
      <p>${t('国务院办公厅放假安排','State Council holiday notices')} · ${links}</p>
      <p>${link(GITHUB+'/blob/main/docs/METHODS.md',t('阅读完整方法与复现实验','Methods & checks'))}</p>
    </aside></div>
    <section class="sheet prose">
      ${heading(t('各年纳入天数','Eligible days by year'),t('苏沪有向记录 371,490 条','371,490 records across 14 cities'))}
      <p>${t('2,192 个自然日中，苏沪 14 市有 2,027 个完整日，江苏 13 市有 2,029 个完整日。两种范围均有 149 天整日缺失。未收录的线路不能当作零流量。回放跳过没有记录的日期，日期框和时间轴可定位缺失日。','Of 2,192 days, 2,027 are complete for the 14 cities and 2,029 for Jiangsu only. Both networks lack 149 entire days. Missing flows are unknown. Playback skips absent dates, which can be selected manually.')}</p>
      ${table([t('年份','Year'),t('自然日','Days'),t('江苏完整','JS full'),t('苏沪完整','JS + SH full'),t('苏沪不齐','JS + SH partial'),t('整日缺失','Missing'),t('苏沪完整率','JS + SH coverage')],coverage)}
      <p>${t('原表中至少一端为江苏 13 市的记录有 10,194,836 条。按作者的 366 个地区对照表匹配两端，排除 113,269 条无法匹配的记录和 8 条同城记录，留下 10,081,559 条。','10,194,836 records had a Jiangsu endpoint. Requiring both ends in the 366-unit lookup excludes 113,269 records. Removing eight same-city records leaves 10,081,559.')}</p>
      <p>${t('上海与江苏的 53,059 条双向记录已经包含在上面的涉苏记录内。新增上海与其他名录地区间的 1,350,912 条记录后，苏沪图谱共 11,432,471 条不同的跨市记录。','The Jiangsu subset already contains 53,059 links with Shanghai. The 1,350,912 additional Shanghai links with other listed areas bring the atlas to 11,432,471 distinct intercity records.')}</p>
    </section>
    <section class="sheet prose">
      <h2>${t('年度趋势能看多远？','How far ahead does the outlook go?')}</h2>
      <p>${t('2021–2025 年的完整日用于学习季节变化。2020 年仅供回看。2026 和 2027 年从同一个出行数据截止点推算，分别检验相隔一年与两年的误差。铁路统计从 2015 年起单列。','Complete days in 2021–2025 inform the seasonal model. We display 2020 for context. The 2026 and 2027 scenarios share a travel cutoff and use separate validation horizons. Rail history starts in 2015.')}</p>
      <p>${link(GITHUB+'/blob/main/docs/OUTLOOK.md',t('年度模型、预测限制与数据来源','Forecast design, limitations and sources'))}</p>
      <button id="showOutlook" class="secondary">${t('比较年度情景','Compare annual scenarios')}</button>
    </section>
    <section class="sheet prose">
      <h2>${t('次日预测如何检验？','How are next-day estimates evaluated?')}</h2>
      <p>${t('分别对两个范围的各市拟合对数岭回归。2023 年各用 357 天训练，2024 年苏沪用 352 天、江苏用 358 天选择正则化强度。合并后分别用 709 天和 715 天重拟合，2025 年固定参数，按已知历史逐日预测。','Separate log-ridge models use 357 training days in 2023. Penalty selection in 2024 uses 352 dates with Shanghai and 358 for Jiangsu alone. Fits use 709 and 715 days respectively, with parameters frozen for 2025.')}</p>
      <p>${t('基础特征为过去 1、2、3、7、14、21、28 个自然日流量、四周同日中位数、星期、年周期和固定日期标记。扩展模型使用官方假期、调休与前后时段。共同样本为 300 天，苏沪 4,200 个城市日，江苏 3,900 个城市日。','The original features include 1, 2, 3, 7, 14, 21 and 28 calendar-day lags, a four-week same-weekday median, weekday, seasonality and fixed dates. The extension adds official breaks, schedule adjustments and adjacent dates. All methods use 300 dates, covering 4,200 city-days with Shanghai or 3,900 in Jiangsu alone.')}</p>
      <p>${t('假设前一天的估算数据已可用，未模拟真实发布延迟。节假日扩展是在检查原 2025 年回测后设计，不能当作另一轮独立验证。按天分组时，先判定假期，再判定调休上班日、假期前后各一天，其余归为其他日期。','The study assumes estimates are available by the end of the previous day, without reporting delays. The holiday extension was designed after reviewing 2025 results. It shares the same test dates and requires independent validation. Group priority is holiday, make-up workday, day before or after a break, then other dates.')}</p>
      <button id="showtest" class="secondary">${t('查看回测明细','Explore backtest')}</button>
    </section>`);
  wireQuality();
  $('showlocal').onclick=()=>navigate('local');
  $('showOutlook').onclick=()=>Outlook.openLens();
  $('showtest').onclick=()=>navigate('forecast');
}
