'use strict';
const studies=()=>[
  [4,8,'20250125','20250203',t('春节前后，主方向反转','Spring Festival reversal')],
  [0,9,'20250301','20250331',t('周末多了多少人次？','How busy are weekends?')],
  [1,4,'20250301','20250331',t('三月最繁忙的城市对','The busiest pair in March')]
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
  return t(`${a}至${b}占这两座城市双向流量的 <b>${pct(M.ratio(x,total))}</b>。同一时段，两地往来占全省跨市流量的 <b>${pct(M.ratio(total,all),2)}</b>。`,
    `${a} to ${b} accounted for <b>${pct(M.ratio(x,total))}</b> of this pair’s trips. Both directions together represented <b>${pct(M.ratio(total,all),2)}</b> of travel within Jiangsu.`);
}
function pairView() {
  const {a,b,from,to}=S;
  const m=M.pair(db.data,a,b,from,to);
  const aa=city(a),bb=city(b),n=m.rows.length, labels=studies();
  const index=labels.findIndex(([x,y,s,e])=>x===a&&y===b&&from===s&&to===e);
  const name=aa+t('与',' & ')+bb;
  const filters=`<div class="filterset">${select('first',t('第一座城市','First city'),cities(),a)}
    ${control('swap','swap',t('互换城市','Swap cities'))}${select('second',t('第二座城市','Second city'),cities(),b)}</div>
    <div class="filterset">${['from','to'].map(k=>`<input type="date" id="${k}" value="${M.iso(S[k])}" min="2020-01-01" max="2025-12-31" aria-label="${k==='from'?t('开始日期','Start date'):t('结束日期','End date')}">`).join(' <span>–</span> ')}</div>`;
  let html=titleBlock(t('双城分析','City pairs'),t('比较江苏 78 对城市的双向出行。选择专题，或在矩阵中挑选一对城市。','Compare two-way travel across 78 pairs. Pick a case or a matrix cell.'),filters);
  html+=`<div class="stories">${labels.map(([i,j,s,e,title],k)=>`<button data-story="${k}" aria-pressed="${k===index}">
    <span>${city(i)} · ${city(j)}</span><b>${title}</b></button>`).join('')}</div>`;
  if(n)html+=note(storyText(m,index),'line');
  html+=`<p class="fine">${t(`纳入 ${n} 天　·　整日缺失 ${m.absent} 天　·　线路不齐 ${m.partial} 天　·　仅比较 156 个方向全部有记录的日期`,`${n} days included · ${m.absent} missing · ${m.partial} partial · All 156 directions required`)}</p>`;
  html+=includedAlerts(m.rows);
  const keys=[['x',aa+t('至',' to ')+bb,ink()],['y',bb+t('至',' to ')+aa,ink(1)]];
  if(n){
    html+=`<div class="twocol pairgrid"><section class="sheet">
        ${heading(name,unit())}
        ${stats([[t('双向合计','Both ways'),scale(m.total),t('全省占比 ','Share ')+pct(m.total/m.all,2)],
          [t('日均双向','Daily mean'),scale(m.total/n),fmt(n)+t(' 天',' days')],
          [t('省内排名','Pair rank'),m.rank+' / 78',t('按双向合计','Total trips')]])}
        <div class="balance"><i style="width:${100*m.x/(m.total||1)}%"></i></div>
        ${legendTags(keys)}${chartBox('pairplot',t('两座城市的逐日双向流量，精确数值见下方明细','Daily trips in both directions. Data table below.'))}
        <p class="fine">${t('点选日期可回到流向地图。空白处为未纳入日期。','Select a date to open the flow map. Gaps indicate excluded days.')}</p>
      </section>
      <section class="sheet matrixSheet">${heading(t('省内流量矩阵','Origin–destination matrix'),t('行出发 · 列到达','Rows depart · columns arrive'))}
        ${matrixHTML(m)}<p class="fine" id="cellInfo">${t('金色框为所选方向，白色框为反向。选择方格可切换城市。','Gold selects the forward direction. A second outline marks its reverse. Select any cell.')}</p>
      </section></div>
      <section class="sheet">${heading(t('逐日明细','Daily records'),t('估算人次','Est. trips'))}
        ${dailyTable(m.rows,[...keys,['total',t('双向合计','Both ways')],['gap',t('正向减反向','Difference')]])}
        <p class="fine">${t('同一人多次出行可重复计入。仅凭这些数据，无法识别个人是否返乡或迁居。','People can travel repeatedly. These estimates cannot identify homecomings, moves or individual travellers.')}</p></section>`;
  }else html+=`<div class="sheet empty">${t('所选时段没有线路齐全的日期，请换一段时间。','No complete days in this period. Select another date range.')}</div>`;
  viewContent(html+caveat(),n?()=>download('Pair_'+EN[a]+'_'+EN[b]+'_'+from+'_'+to,[
    ['date','origin','destination','outbound_estimate','reverse_estimate','total','difference','national_review_flag','source'],
    ...m.rows.map(r=>[M.iso(r.d),aa,bb,r.x,r.y,r.total,r.gap,dailyFlag(r.d,'province'),CREDIT])
  ]):null);
  function adjust(o,focus){Object.assign(S,o);rerender(pairView,focus);}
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
      adjust({a:Math.floor(k/13),b:k%13});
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
  const ctx=db.context[year];
  return `<details class="refs"><summary>${t('年度指标来源与统计口径','Sources & definitions')} · ${year}</summary>
    ${S.lang==='zh'?ctx.notes.map(x=>`<p>${clean(x)}</p>`).join(''):`<p>Permanent residents at year-end and GDP at current prices. Road passenger coverage expanded in 2024. Use within-year comparisons only. Gaps remain for unconfirmed entries, including 2025 Nantong population. The original publications are in Chinese.</p>`}
    <ul>${ctx.sources.map(s=>`<li>${link(s.url,s.label)}</li>`).join('')}</ul>
    </details>`;
}
function citiesView() {
  const {city:i,year:y,metric:key}=S;
  const fields=indicators(),[label,u]=fields[key];
  const cmp=M.compare(db.data,db.context,y,key);
  const cs=cmp.rows[i],yearData=db.context[y];
  const series=db.data.byYear[y].filter(d=>db.data.count[d]===156).map(d=>({
    d,x:M.daily(db.data,d,i,'out').total,y:M.daily(db.data,d,i,'in').total
  }));
  const keys=[['x',t('省内流出','Departures'),ink()],['y',t('省内流入','Arrivals'),ink(1)]];
  const rest=cmp.rows.slice().sort((a,b)=>b.mean-a.mean);
  const display=n=>n==null?'—':fmt(n,Number.isInteger(n)?0:2);
  const range=t('只计算当年省内 156 个方向均有记录的日期。选择城市名称可切换趋势。','Only dates with all 156 directions. Select a city in the table to switch the trend.');
  let html=titleBlock(t('城市对照','City comparisons'),range,
    select('cityStats',t('选择城市','City'),cities(),i)+byYear(y));
  const rankText=cs.rank!=null?`${display(cs.rank)} / ${cmp.n}`:'—';
  html+=includedAlerts(series);
  html+=`<div class="twocol citiesgrid">
    <section class="sheet">${heading(city(i)+t(' · 逐日出行',' · daily trips'),unit())}
      ${stats([[t('日均流出','Mean outbound'),scale(cs.mean),t('省内其他 12 市','12 other cities')],
        [t('日均流入','Mean inbound'),scale(cs.incoming),t('省内其他 12 市','12 other cities')],
        [t('完整日期','Complete days'),fmt(cmp.days),pct(cmp.days/M.span(y+'0101',y+'1231'))]])}
      ${legendTags(keys)}${chartBox('cityplot',t('逐日流入和流出估算人次','Daily estimates for arrivals and departures'))}
      <p class="fine">${t('点选日期查看当日线路。缺失日期在曲线上留空。','Select a date for the flow map. Missing dates are left blank.')}</p>
    </section>
    <section class="sheet citydata">${heading(city(i)+t(' · 年度指标',' · indicators'),y)}
      <dl>${Object.entries(fields).map(([k,[name,unit]])=>`<div><dt>${name}</dt><dd>${display(yearData.cities[i][k])} <small>${unit}</small></dd></div>`).join('')}</dl>
      <p class="fine">${t('横线表示本项目未核实该值。公路客运量自 2024 年起统计范围有变。','Dashes denote unverified values. The scope of road passenger counts changed in 2024.')}</p>
      <button class="secondary" id="citydaily">${icon('download',16)}${t('导出逐日趋势','Download trend')}</button>
    </section></div>`;
  html+=`<section class="sheet">
    <div class="sheet-head"><h2>${t('城市规模与省内日均流出','Indicators vs mean departures')}</h2>
    ${select('indicator',t('对照指标','Indicator'),Object.entries(fields).map(([k,[n]])=>[k,n]),key)}</div>
    ${cmp.rho!==null?note(t(`${cmp.n} 个可比城市中，${label}与日均流出的斯皮尔曼秩相关系数为 <b>${fmt(cmp.rho,2)}</b>。`+
       (cs.rank==null?`${city(i)}的该项指标缺失。`:`${city(i)}的指标排名为 <b>${rankText}</b>，流出量排名为 <b>${display(cs.flowRank)} / ${cmp.n}</b>。`),
       `Spearman’s ρ is <b>${fmt(cmp.rho,2)}</b> across ${cmp.n} cities. `+
       (cs.rank==null?`No value for ${city(i)}.`:`${city(i)} ranks <b>${rankText}</b> on this indicator and <b>${display(cs.flowRank)} / ${cmp.n}</b> on departures.`))) :
       note(t('有数据的城市 '+cmp.n+' / 13。少于 3 个或数值无变化时不计算相关系数。','Values available for '+cmp.n+' of 13 cities. Correlation requires at least three cities and variation in both measures.'))}
    ${table([t('城市','City'),label+' ('+u+')',t('指标排名','Indicator rank'),t('日均流出 · 人次','Mean departures'),t('流出排名','Flow rank')],
      rest.map(c=>`<tr class="${c.i===i?'chosen':''}"><td><button class="linkbtn" data-stat="${c.i}">${city(c.i)}</button></td>
      <td>${display(c.value)}</td><td>${display(c.rank)}</td><td class="withbar"><span style="width:${c.mean/rest[0].mean*100}%"></span>${fmt(c.mean)}</td>
      <td>${display(c.flowRank)}</td></tr>`).join(''))}
    <p class="fine">${t('两列排名只在有该项指标的城市中计算，并列取平均名次。各城市的省内流出不含跨省线路。小样本相关性不能解释因果。','Ranks use cities with a known indicator and average tied ranks. Cross-province trips are excluded. Small-sample associations do not establish causation.')}</p>
    ${sourceList(y)}</section>`;
  html+=`<details class="sheet"><summary>${city(i)} · ${t('查看逐日明细（人次）','Daily records (trips)')}</summary>${dailyTable(series,keys)}</details>`;
  viewContent(html+caveat(),()=>download('Cities_'+y+'_'+key,[
    ['year','city','indicator','unit','value','indicator_rank','mean_departures','departure_rank','eligible_cities','complete_days','spearman','indicator_sources','flow_source'],
    ...cmp.rows.map(r=>[y,city(r.i),key,u,r.value,r.rank,+r.mean.toFixed(4),r.flowRank,cmp.n,cmp.days,cmp.rho,yearData.sources.map(s=>s.url).join(' | '),CREDIT])
  ]));
  connect('cityStats',v=>{S.city=+v;rerender(citiesView,'cityStats');});
  connect('year',v=>{S.year=v;rerender(citiesView,'year');});
  connect('indicator',v=>{S.metric=v;rerender(citiesView,'indicator');});
  for(const el of $$('[data-stat]'))el.onclick=()=>{S.city=+el.dataset.stat;rerender(citiesView,'cityStats');window.scrollTo(0,0);};
  $('citydaily').onclick=()=>download('Daily_'+EN[i]+'_'+y,[
    ['date','city','intraprovincial_out','intraprovincial_in','national_review_flag','source'],
    ...series.map(r=>[M.iso(r.d),city(i),r.x,r.y,dailyFlag(r.d,'province'),CREDIT])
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
  const excluded=Object.entries(db.baseline.excluded);
  const body=excluded.map(([date,reason])=>`<tr><td>${M.iso(date)}　${week(date)}</td>
    <td>${reason==='target'?t('目标日线路不齐','Incomplete target network'):t('历史输入不齐','Missing history')}</td></tr>`).join('');
  return `<details class="sheet"><summary>${t('2025 年排除的 65 个日期','65 excluded dates in 2025')}</summary>
    <p>${t('9 天因目标日线路不齐被排除，另有 56 天因所需历史输入不齐被排除。排除日期可能集中在出行异常的时段。','9 dates lacked a complete target and 56 lacked one or more required earlier dates. Exclusions may cluster during unusual travel periods.')}</p>
    ${table([t('日期','Date'),t('原因','Reason')],body,'daily')}</details>`;
}
function forecastView(){
  const {forecastCity:i,month,group,method}=S;
  const labels=modelNames(),types=groups();
  const rows=M.testRows(db.baseline,db.extension,i,month,group);
  const {n,metrics}=M.scores(rows);
  const where=i===-1?t('全省 13 市','All 13 cities'):city(i);
  const months=[['all',t('全年','All months')],...Array.from({length:12},(_,k)=>[pad(k+1),
    t(k+1+' 月','Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[k])])];
  const filters=select('modelCity',t('回测城市','Test city'),[[-1,t('全省 13 市','All 13 cities')],...cities()],i)
    +select('month',t('月份','Month'),months,month)+select('group',t('日期类型','Day type'),Object.entries(types),group);
  let html=titleBlock(t('次日流出预测回测','Next-day backtest'),t('2025 年 · 预测各市去往省内其余 12 市的估算人次。所有方法使用同一批可评估日期。','2025 · Forecasts of trips to the other 12 Jiangsu cities. Every method uses the same eligible dates.'),filters);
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
      ${stats([[t('评估天数','Test days'),rows.length,n+t(' 个城市日',' city-days')],
        [t('节假日模型胜出','Holiday model wins'),wins+' / '+rows.length,t('按每日绝对误差','vs original, by day')],
        [t('WAPE 降幅','WAPE reduction'),(diff<0?'−':'')+fmt(Math.abs(diff),2)+' '+t('百分点','pp'),t('原模型减节假日模型','Original minus holiday')]])}
      ${legendTags(keys)}${chartBox('forecastplot',t('选中模型预测与参考人次的逐日比较','Selected method versus daily reference'))}
      <p class="fine">${t('全省曲线为各市合计。评分先逐市取绝对误差，再加总，避免高估与低估相互抵消。','Province curves sum across cities. Errors are absolute before aggregation to prevent cancellation.')}</p>
      </section></div>`;
    html+=`<section class="sheet">${heading(t('哪些日期最难预测？','Which days were hardest?'),labels[method])}
      <div class="misses">${[[worst,t('绝对误差最大','Largest absolute error')],[relative,t('当日 WAPE 最高','Highest daily WAPE')]].map(([r,l])=>`
        <div><span>${l}</span><button class="linkbtn" data-miss="${r.d}">${M.iso(r.d)} ${week(r.d)}</button>
        <b>${pct(r.error[method]/r.actual,2)}</b>${alertDetail(r.d)?`<p class="warn">${alertDetail(r.d)}</p>`:''}
        <p>${t('参考 ','Estimate ')}${fmt(r.actual)}　·　${t('预测 ','Forecast ')}${fmt(r[method],Number.isInteger(r[method])?0:1)}</p></div>`).join('')}</div>
      <p class="fine">${t('以上极端日期从当前选区事后筛选。点选日期可查看当日流向。','Extremes are selected retrospectively within the current filter. Select a date to inspect flows.')}</p>${sensitivityNote()}</section>`;
    html+=`<section class="sheet">${heading(t('逐日回测','Daily predictions'),t('人次 · * 全国数据需复核','Trips · * National data alert'))}
      ${table([t('日期','Date'),t('类型','Group'),t('参考值','Reference'),labels[method],t('绝对误差和','Absolute error sum'),'WAPE'],
        rows.map(r=>`<tr><td><button class="linkbtn" data-day="${r.d}">${M.iso(r.d)}${alertDetail(r.d)?' *':''}</button></td><td>${types[r.group]}</td>
          <td>${fmt(r.actual)}</td><td>${fmt(r[method],Number.isInteger(r[method])?0:1)}</td>
          <td>${fmt(r.error[method],Number.isInteger(r.error[method])?0:1)}</td><td>${pct(r.error[method]/r.actual,2)}</td></tr>`).join(''),'daily')}</section>`;
    viewContent(html+excludedTable()+caveat(),()=>download('Backtest_2025_'+month+'_'+group+'_'+(i<0?'all':EN[i]),[
      ['date','city','day_group','estimated_trips',...M.methods,'selected_model','absolute_error','national_review_flag','source'],
      ...rows.flatMap(r=>r.cells.map(c=>[M.iso(r.d),city(c.i),r.group,c.actual,...M.methods.map(m=>c[m]),method,Math.abs(c[method]-c.actual),dailyFlag(r.d,'province'),CREDIT]))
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
  connect('modelCity',v=>{S.forecastCity=+v;rerender(forecastView,'modelCity');});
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
    return `<tr><td>${y}</td><td>${n}</td><td>${full}</td><td>${dated-full}</td><td>${n-dated}</td><td>${pct(full/n)}</td></tr>`;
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
        <li>${t('双城比较使用两市双向合计。全省占比按 156 个有向城市对的人次总和计算，单条有向线路只计一次。','Pair shares count both directions of that pair. Provincial shares use all 156 directed routes, each counted once.')}</li>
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
      ${heading(t('各年纳入天数','Eligible days by year'),t('省内有向记录 318,431 条','318,431 within-province records'))}
      <p>${t('2,192 个自然日中，2,029 天的 156 个方向齐全，14 天部分缺失，149 天整日缺失。未收录的线路不能当作零流量。回放跳过没有记录的日期，日期框和时间轴可定位缺失日。','Of 2,192 calendar days, 2,029 have all 156 directions, 14 have partial coverage and 149 are missing. Unrecorded links are unknown. Playback skips absent dates. The date picker and timeline can inspect them.')}</p>
      ${table([t('年份','Year'),t('自然日','Days'),t('完整','Complete'),t('部分缺失','Partial'),t('整日缺失','Missing'),t('完整率','Complete share')],coverage)}
      <p>${t('原表中至少一端为江苏 13 市的记录有 10,194,836 条。按作者的 366 个地区对照表匹配两端，排除 113,269 条无法匹配的记录和 8 条同城记录，留下 10,081,559 条。','10,194,836 records had a Jiangsu endpoint. Requiring both ends in the 366-unit lookup excludes 113,269 records. Removing eight same-city records leaves 10,081,559.')}</p>
    </section>
    <section class="sheet prose">
      <h2>${t('次日预测如何检验？','How are next-day estimates evaluated?')}</h2>
      <p>${t('按城市分别拟合对数岭回归。用 2023 年的 357 天训练、2024 年的 358 天选正则化强度，再合并 715 天重拟合。2025 年参数固定，用截至前一天的已知历史逐日预测。','Separate log-ridge fits use 357 days in 2023 for training and 358 in 2024 for penalty selection. After refitting on 715 days the parameters are frozen. Each simulated 2025 forecast uses historical values through the previous day.')}</p>
      <p>${t('基础特征为过去 1、2、3、7、14、21、28 个自然日流量、四周同日中位数、星期、年周期和固定日期标记。扩展模型使用官方假期、调休与前后时段。共同样本为 300 天、3,900 个城市日。','The original features include 1, 2, 3, 7, 14, 21 and 28 calendar-day lags, a four-week same-weekday median, weekday, seasonality and fixed dates. The extension adds official breaks, schedule adjustments and adjacent dates. All methods use 300 dates and 3,900 city-days.')}</p>
      <p>${t('假设前一天的估算数据已可用，未模拟真实发布延迟。节假日扩展是在检查原 2025 年回测后设计，不能当作另一轮独立验证。按天分组时，先判定假期，再判定调休上班日、假期前后各一天，其余归为其他日期。','The study assumes estimates are available by the end of the previous day, without reporting delays. The holiday extension was designed after reviewing 2025 results. It shares the same test dates and requires independent validation. Group priority is holiday, make-up workday, day before or after a break, then other dates.')}</p>
      <button id="showtest" class="secondary">${t('查看回测明细','Explore backtest')}</button>
    </section>`);
  wireQuality();
  $('showlocal').onclick=()=>navigate('local');
  $('showtest').onclick=()=>navigate('forecast');
}
