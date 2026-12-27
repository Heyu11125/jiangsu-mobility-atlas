'use strict';
// Local releases describe rail passengers. No scale here is used on the map.
function railEvent(key){
  const [y,id]=key.split('-');
  const names={
    spring:t('春节','Spring Festival'),qingming:t('清明','Qingming'),labour:t('五一','Labour Day'),
    dragon:t('端午','Dragon Boat'),autumn:t('中秋','Mid-Autumn'),national:t('国庆','National Day'),
    combined:t('国庆中秋','National Day + Mid-Autumn')
  };
  return y+' '+names[id];
}
function railCSV(z){
  const label=S.series==='suzhou'?'Suzhou rail arrivals + departures':'Jiangsu rail departures';
  return [[
    'rail_scope','holiday','start','end','days','split','in_shared_test','atlas_recorded_trips',
    'intraprovincial_trips','external_direction_days','possible_external_direction_days',
    'unlisted_rows_excluded','unlisted_trips_excluded','stable_panel_trips','rail_published_trips',
    'rail_departures_if_given','rail_arrivals_if_given','source_flag','rail_fit_ratio_only',
    'estimated_rail_trips','training_daily_mean_x_days','last_year_daily_mean_x_days',
    'error_estimate_minus_published','source','published','url','note','atlas_credit','atlas_out_trips','atlas_in_trips','rail_out_share','atlas_out_share'
  ],...z.rows.map(r=>[label,railEvent(r.key),r.start,r.end,r.days,r.year<2025?'train':'test',
    r.previous!=null,r.atlas,r.local,r.externalCells,r.possibleCells,r.unlisted,r.extra,r.fixed,
    r.obs,r.railOut??(S.series==='jiangsu'?r.obs:null),r.railIn,r.kind,z.k,r.scaled,r.mean,
    r.previous,r.scaled==null?null:r.scaled-r.obs,r.source,r.published,r.url,t(r.note,r.en),CREDIT,r.out,S.series==='suzhou'?r.in:null,
    r.railOut?r.railOut/(r.railOut+r.railIn):null,S.series==='suzhou'?r.out/r.atlas:null])];
}
function railBars(rows){
  const largest=Math.max(...rows.flatMap(r=>[r.obs,r.scaled]));
  const pair=(value,name,kind)=>`<div class="railbar ${kind}"><span class="sr">${name}</span><i style="width:${100*value/largest}%"></i><b>${scale(value)}</b></div>`;
  const ref=t('铁路公布量','Reported rail'),calc=t('图谱换算量','Scaled estimate');
  return `<div class="rail-key"><span>${ref}</span><span>${calc}</span><em>${unit()}</em></div>
    <div class="rail-stack">${rows.map(r=>{
      const delta=r.scaled-r.obs;
      return `<div class="rail-window">
        <div class="rail-day"><b>${railEvent(r.key).slice(5)}</b><small>${r.start.slice(5).replace('-','/')} – ${r.end.slice(5).replace('-','/')}</small></div>
        <div class="rail-pair">${pair(r.obs,ref,'ref')}${pair(r.scaled,calc,'calc')}</div>
        <div class="rail-delta"><b>${delta>0?'+':''}${pct(delta/r.obs,1)}</b><small>${delta>0?t('高估','Over'):t('低估','Under')} ${scale(Math.abs(delta))}</small></div>
      </div>`;
    }).join('')}</div>`;
}
function railMethods(z,shared){
  const g=shared?z.matched:z.all;
  const names=[['scaled',t('图谱换算','Scaled atlas')],['mean',t('训练期日均','Training mean')]];
  if(shared)names.push(['previous',t('上年同节日均','Prior holiday')]);
  return `<div class="rail-methods">${names.map(([k,label])=>`<div><span>${label}</span><b>${pct(g[k].wape,2)}</b>
    <small>${t('每假期平均绝对误差','Mean abs. error')} ${trips(g[k].mae)}</small></div>`).join('')}</div>`;
}
function railNotes(z,su){
  const notes={
    plus:t('加回名录外已有记录','Include released off-list records'),
    fixed:t('仅保留全程有记录的方向','Only links recorded on all 79 dates'),
    provinceOnly:t('只用省内线路','Within Jiangsu only'),
    components:t('国庆按分项折算','Rebuild 2024 National Day from parts'),
    noConflict:t('剔除 2024 国庆','Omit 2024 National Day'),
    includeSpring:t('加入范围存疑的 2024 春节','Include the ambiguous 2024 spring report'),
    noRepostTrain:t('训练时剔除两条搜狐转载','Remove two Sohu training reports'),
    noRounded:t('剔除日均近似的 2024 春节','Omit the rounded 2024 spring estimate')
  };
  const a=z.rows.map(r=>r.externalCells/r.possibleCells);
  const e=z.leaveOneOut.map(r=>r.wape);
  const row=(name,k,err,n)=>`<tr><td>${name}</td><td>${n}</td><td>${fmt(k,5)}</td><td>${pct(err,2)}</td></tr>`;
  return `<details class="rail-fold">
    <summary>${t('改变统计范围，误差会变多少？','How sensitive is the result?')}</summary>
    <p>${t(`每个假期，省外各方向按天计，有值的比例介于 ${pct(Math.min(...a))} 和 ${pct(Math.max(...a))}。这些比例只衡量表格中有记录的位置。使用全部 79 天筛选稳定线路时，省外 ${fmt(z.possible)} 个方向中保留 ${fmt(z.kept)} 个。`,
      `Across included holidays, ${pct(Math.min(...a))}–${pct(Math.max(...a))} of external direction-days have values. This measures cell availability only. The stable panel keeps ${fmt(z.kept)} of ${fmt(z.possible)} external directions recorded on all 79 dates.`)}</p>
    ${table([t('假设','Input'),t('训练假期','Fit windows'),t('铁路换算比','Rail scale'),'WAPE'],
      row(t('主分析','Main analysis'),z.k,z.all.scaled.wape,z.train)+z.variants.map(v=>row(notes[v.id],v.k,v.wape,v.train)).join(''),'rail-table')}
    <p>${t(`上表均用全部 ${z.test} 个测试假期。逐个删去一个训练假期再拟合，误差范围为 ${pct(Math.min(...e),2)}–${pct(Math.max(...e),2)}。这是对样本选择的敏感性检查，不能作置信区间。`,
      `Each row uses all ${z.test} test holidays. Removing one training holiday at a time gives ${pct(Math.min(...e),2)}–${pct(Math.max(...e),2)} WAPE. This sensitivity check does not provide a confidence interval.`)}</p>
    <p>${su?t('2024 年国庆报道总量为 346.14 万，分项日均乘 7 天得到 343.56 万，主分析采用报道总量。2024 年春节报道的站点范围存疑，另作比较。','The 2024 National Day total of 3,461,400 differs from the 3,435,600 implied by daily components. The main model uses the total and excludes the ambiguous Spring Festival report.'):
      t('2024 年春节采用日均 78 万乘 8 天的近似值。删掉这一个假期后，换算与上年同节两种方法的排名就会互换。','The spring 2024 total uses the rounded daily average of 780,000 times eight. Dropping this single window reverses the ranking against the prior-holiday benchmark.')}</p>
  </details>`;
}
function railDirections(z){
  const rows=z.rows.filter(r=>r.railOut!=null).reverse();
  return `<details class="rail-fold">
    <summary>${t('哪一边更多？比较发送占比','Which direction is larger?')}</summary>
    <p>${t('只看分列发送与到达的通报。两列都用出发量除以双向合计，超过 50% 表示出发更多。','Only reports with both directions are included. A share over 50% means departures exceed arrivals.')}</p>
    ${table([t('假期','Holiday'),t('铁路发送占比','Rail out'),t('图谱出发占比','Atlas out'),t('是否同向','Same side of 50%')],
      rows.map(r=>{
        const a=r.railOut/(r.railOut+r.railIn),b=r.out/r.atlas;
        const ok=(a-.5)*(b-.5)>0;
        return `<tr><td>${railEvent(r.key)}</td><td>${pct(a,2)}</td><td>${pct(b,2)}</td><td>${ok?t('是','Yes'):t('否','No')}</td></tr>`;
      }).join(''),'rail-table')}
    <p>${t('2025 年国庆中秋，两列只差约 1.25 个百分点，却落在 50% 两侧。接近平衡时要谨慎判断主方向。铁路和跨市总出行的结构可能不同。','In the combined 2025 holiday the shares differ by only 1.25 percentage points yet fall on opposite sides of 50%. Near-balance can reverse the label. Rail and general travel can have different directional patterns.')}</p>
  </details>`;
}
function railEvidence(z,su){
  const reasons={
    'unverified':t('未核到同范围的假期总量','No matching total verified'),
    'ambiguous':t('口径不明确','Unclear scope'),
    'one-way':t('只有单向','One direction only'),
    'single-station':t('单站数据','Single station'),
    'lower-bound':t('只有下限','Lower bound only')
  };
  return `<section class="sheet rail-sources">
    <div class="sheet-head"><h2>${t('每个数字从哪里来？','Trace each observation')}</h2>
    <span>${t(`15 个假期中收录 ${z.rows.length} 个`,`${z.rows.length} of 15 holidays included`)}</span></div>
    <p>${t('逐行点开报道，查看日期、统计范围与分项。右上角可导出本组全部训练和检验记录，单位为人次。','Open a row to inspect the date, source and counting rules. Export includes the full series in individual trips.')}</p>
    ${z.rows.slice().reverse().map(r=>`<details class="rail-source">
      <summary><span>${railEvent(r.key)}</span><span>${r.year===2025?t('检验','Test'):t('训练','Fit')}</span><strong>${trips(r.obs)}</strong></summary>
      <p>${r.start} – ${r.end} · ${r.days} ${t('天','days')}<br>${t('图谱已披露的跨市估算合计','Atlas total for reported intercity links')} ${fmt(r.atlas)}
      <br>${su&&r.railOut?`${t('铁路发送','Rail out')} ${fmt(r.railOut)} · ${t('到达','in')} ${fmt(r.railIn)}<br>`:''}${clean(t(r.note,r.en))}</p>
      <p>${r.published} · ${link(r.url,t(r.source+' ↗','Read Chinese source ↗'))}</p>
    </details>`).join('')}
    <details class="rail-fold"><summary>${t('未纳入的假期','Excluded holidays')} · ${z.excluded.length}</summary>
      ${z.excluded.map(r=>`<p><b>${railEvent(r.key)}</b>　${r.url?link(r.url,reasons[r.reason]+' ↗'):reasons[r.reason]}${r.note&&S.lang==='zh'?' · '+clean(r.note):''}</p>`).join('')}
    </details>
  </section>`;
}
function regionalView(){
  const z=db.regional[S.series],su=S.series==='suzhou',shared=S.sample==='matched';
  const test=z.rows.filter(r=>r.year===2025&&(!shared||r.previous!=null));
  const scope=su?t('苏州全市铁路发送与到达合计','Suzhou rail arrivals and departures'):t('江苏全省铁路发送量','Rail departures across Jiangsu');
  const story=su?(shared?t('只比较端午和国庆。图谱换算在国庆更接近公布量，上年同节日均在端午更接近。','Only Dragon Boat and National Day have prior-year data. Scaling wins on National Day and loses on Dragon Boat.'):
    t('春节高估 83.71 万人次，占三个假期绝对误差的约 83%。春节缺少范围明确的上年数据。','Spring Festival accounts for about 83% of total absolute error. A comparable prior-year value is unavailable.')):
    t('清明和五一都出现低估。两个假期用上年的日均铁路客流推算，误差都更小。','Both holidays are underestimated. The previous year’s daily average is closer in both cases.');
  const choose=buttons('rail-series',[['suzhou',t('苏州到发','Suzhou')],['jiangsu',t('全省发送','Jiangsu')]],S.series);
  const mode=buttons('rail-sample',[['all',t('所有检验假期','All tests')],['matched',t('有上年对照','Matched')]],S.sample);
  const h=t('图谱能解释假期铁路客流吗？','How well does the atlas track holiday rail traffic?');
  const outline=t('用 2023–2024 年的假期数据估计铁路客流，再和 2025 年的实际通报比较。','We fit a scale on 2023–24 holiday totals and check it against 2025 rail reports.');
  const explain=su?t('全市进出两向相加，含省内及省外已收录线路。','Arrivals and departures on all recorded intercity links for Suzhou.'):t('从江苏 13 市出发，含省内与跨省线路，每个有向行程计一次。','All reported trips starting in any of the 13 cities, including trips within Jiangsu. Each direction is counted once.');
  viewContent(titleBlock(h,outline,choose)+`
    <div class="rail-grid">
      <section class="sheet rail-graphic">
        <div class="sheet-head"><h2>${scope}</h2>${mode}</div>
        <p>${t(`2025 年 · ${test.length} 个假期`,`2025 · ${test.length} holidays`)}</p>
        ${railBars(test)}
        <p class="rail-story">${story}</p>
      </section>
      <section class="sheet rail-side">
        <div class="sheet-head"><h2>${t('哪种方法误差更小？','Which method is closer?')}</h2></div>
        <p>${t('绝对误差合计 ÷ 铁路公布量合计，越低越好。','Absolute errors divided by total reported rail trips. Lower is better.')}</p>
        ${railMethods(z,shared)}
        <p>${shared?t('各方法在同一批假期上比较，按当年假期天数换算。','All methods use the same holidays, adjusted for duration.'):t('切到“有上年对照”，可加入上年同节日均法。','Select Matched to include the same holiday last year.')}</p>
      </section>
    </div>
    <section class="sheet rail-info">
      <h2>${t('能用它修正地图上的人次吗？','Can this adjust the map?')}</h2>
      <p>${t('不能。铁路不含自驾等方式，铁路到发还可能计入同市乘车和中转。苏州与全省两组样本有重叠，少量假期也不能代表全年。图谱保留原始估算。','No. Rail excludes driving and may count transfers or trips inside a city. The two series overlap and a few holidays cannot represent a full year. The map retains the original estimates.')}</p>
      <p>${explain} ${t(`训练期 ${z.train} 个假期的铁路总量除以图谱总量，得到 ${fmt(z.k,5)}。只把它乘在同范围的图谱合计上，用于事后估计铁路量级。`,
        `Rail totals divided by atlas totals over ${z.train} training holidays give ${fmt(z.k,5)}. This converts aggregates to the rail scale for a retrospective check only.`)}</p>
      ${railNotes(z,su)}
      ${su?railDirections(z):''}
    </section>
    ${railEvidence(z,su)}
    <div class="filters"><a href="${GITHUB}/blob/main/docs/REGIONAL.md" target="_blank" rel="noopener noreferrer" class="secondary">${icon('book')} ${t('方法、局限与复现','Methods and limitations')}</a>
      <a href="${GITHUB}/blob/main/docs/rail-check.csv" target="_blank" rel="noopener noreferrer" class="secondary">${icon('download')} ${t('两组完整数据 CSV','Both series in CSV')}</a>
      <button class="secondary" id="rail-about">${t('查看全图覆盖','Atlas coverage')}</button></div>`,
      ()=>download('jiangsu-rail-check-'+S.series,railCSV(z)));
  for(const [id,key] of [['rail-series','series'],['rail-sample','sample']]){
    for(const b of $$('#'+id+' button')) b.onclick=()=>{
      S[key]=b.dataset.value; rerender(regionalView);
      $(id).querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
  }
  $('rail-about').onclick=()=>navigate('about');
}
