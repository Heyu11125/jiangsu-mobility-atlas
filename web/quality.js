'use strict';
function mapNetwork(scope=S.scope){
  return scope==='delta'||!isRegional(scope)&&S.city===13?db.delta:db.data;
}
function isExtremeRoute(d,i,j){
  return db.audit.extremes.some(([day,a,b])=>day===d&&a===M.uiId(i)&&b===M.uiId(j));
}
function dailyFlag(d,scope=S.scope){
  const net=mapNetwork(scope);
  if(net===db.delta&&scope==='all')scope='delta';
  return M.quality(db.audit,d,net.count[d],S.city,S.dir,scope);
}
function flagText(d,code) {
  const net=mapNetwork(),count=net.count[d],share=count+'/'+net.edges;
  const partial=t((net===db.delta?'苏沪':'省内')+'仅 '+share+' 条',share+' directions');
  return {
    missing:t('整日缺失','Day missing'),
    partial,thin:count<net.edges&&S.scope!=='outside'?partial:t('全国记录偏少','Sparse network'),
    scale:t('全国总量异常','Scale alert'),
    extreme:t('有极端值','Extreme value')
  }[code]||'';
}
const alertDetail=d=>{
  const n=db.audit.national;
  if(n.low[d])return t('全国线路加总仅相当于交通运输部当日对照值的 '+pct(n.low[d],2)+'。各条线路有值也可能出现整体尺度异常。','The national route sum is only '+pct(n.low[d],2)+' of the daily ministry figure. A full set of links can still have an unusual scale.');
  if(n.thin[d])return t('全国仅收录 '+fmt(n.thin[d])+' 条记录，低于六年日记录数中位数的 60%。','Only '+fmt(n.thin[d])+' rows nationally, below 60% of the median daily row count.');
  return '';
};
function dailyDetails(){
  const d=S.day,r=mapRecord,isOut=S.dir==='out',ext=!isRegional(),sh=S.city===13;
  if(!r)return;
  const k=db.data.index.get(d),dir=isOut?0:1,net=mapNetwork(),expanded=net===db.delta;
  const count=net.count[d]??0,aux=sh?db.shanghai.omitted[k]?.[dir]:db.omitted[k]?.[S.city*2+dir];
  const flagged=ext?db.audit.extremes.filter(([day,a,b])=>day===d&&(isOut?a:b)===M.uiId(S.city)):[];
  const unlisted=aux?t('另有 '+aux[0]+' 条名录外记录，合计 '+fmt(aux[1])+' 估算人次，已单列，不计入上方总数。',aux[0]+' out-of-lookup records totalling '+fmt(aux[1])+' estimated trips are excluded.'):
    t('同日同方向未发现名录外记录。','No out-of-lookup records for this selection.');
  const issue=alertDetail(d);
  const entries=[
    [sh?t('与江苏各市','With Jiangsu'):expanded?t('该市苏沪方向','Regional routes'):t('该市省内方向','Local directions'),r.local+' / '+(net.n-1),way()],
    [expanded?t('苏沪有向线路','JS + SH network'):t('全省有向线路','Jiangsu network'),count+' / '+net.edges,t('有记录','Recorded')],
    ...(ext?[[sh?t('其他地区','Other areas'):t('省外含上海','Outside Jiangsu'),r.external+' / '+(sh?352:353),way()]]:[])
  ];
  dialog(M.iso(d)+' · '+city(S.city)+' '+way(),`<div class="prose check-detail">
    ${count?stats(entries):`<p class="warn">${t('原始文件无此日期，无法估算。','No source data for this date.')}</p>`}
    ${issue?`<p class="warn">${issue}</p>`:''}
    ${count>0&&count<net.edges?`<p class="warn">${t(networkName(expanded?'delta':'province')+'有 '+(net.edges-count)+' 个方向缺失。该日不进入这一范围的双城、城市年度对照和回测样本。',(net.edges-count)+' missing directions. This date is excluded from pair, annual and backtest samples for this network.')}</p>`:''}
    ${count&&expanded?`<p>${t('上海与江苏间已收录 '+(count-db.data.count[d])+' / 26 个方向，江苏省内已收录 '+db.data.count[d]+' / 156 个方向。','Recorded directions between Shanghai and Jiangsu: '+(count-db.data.count[d])+' / 26. Within Jiangsu: '+db.data.count[d]+' / 156.')}</p>`:''}
    ${count&&ext?`<p>${sh?t('上海为直辖市，名录合计包括江苏 13 市和其他 352 个地区，已剔除同城记录。','Listed destinations include 13 Jiangsu cities and 352 other areas. Within-city records are excluded.'):t('上海已计入跨省部分。名录合计只计算一次。','Shanghai is counted once, within the cross-province component.')}</p>`:''}
    ${flagged.map(([,a,b,v,mid,n])=>`<p class="warn">${clean(city(M.uiId(a)))} → ${clean(city(M.uiId(b)))}　${fmt(v)} ${t('估算人次，历史 '+n+' 个有值日中位数为 ','estimated trips. Median across '+n+' recorded dates is ')}${fmt(mid,Number.isInteger(mid)?0:1)}${t('。保留原值，需谨慎解读。','. Original value retained. Interpret with caution.')}</p>`).join('')}
    ${count&&ext?`<p>${unlisted}</p>`:''}
    <p>${t('仅计算地区名录内有记录的线路。原始信号受迁入与迁出榜单前 100 名限制。两端都未披露的方向无法判断人次，也没有在图谱中补零。','Totals use recorded routes within the lookup. Only links disclosed in at least one top-100 list are available. Other flows remain unknown.')}</p>
    <p>${t('人次来自全国尺度校准后的模型估计。未找到可直接套用的苏沪逐市修正系数。','Trip estimates use national calibration. No independently validated Jiangsu or Shanghai city multiplier is available in the source.')}</p>
    <button class="secondary" id="toAudit">${t('核对六年覆盖与校准','Review coverage and calibration')}</button>
  </div>`);
  $('toAudit').onclick=()=>{navigate('about');$('coverage').scrollIntoView({block:'start'});};
}
function sensitivityNote(rows,baseline){
  const {low,thin}=db.audit.national;
  const cleanRows=rows.filter(r=>[0,...baseline.lags].every(l=>{
    const d=M.offset(r.d,-l);
    return !low[d]&&!thin[d];
  }));
  if(!cleanRows.length)return `<p class="fine">${t('敏感性检查 · 排除涉及全国异常日的目标和滞后日期后，当前选区无样本。','Sensitivity check · No dates remain in this selection after excluding national alerts in targets and lags.')}</p>`;
  const q=M.scores(cleanRows).metrics,n=cleanRows.length;
  return `<p class="fine">${t('敏感性检查 · 当前选区的 '+rows.length+' 天中，排除目标或滞后日期涉及全国异常日的样本后，剩 '+n+' 天。原模型和节假日模型的 WAPE 分别为 '+pct(q.ridge.wape,2)+' 和 '+pct(q.holiday.wape,2)+'。这是事后检查，未改数或重新拟合。','Sensitivity check · Removing targets or lags touching a national alert leaves '+n+' of '+rows.length+' dates in the selection. WAPE is '+pct(q.ridge.wape,2)+' for the original ridge model and '+pct(q.holiday.wape,2)+' with holidays. Estimates and fits are unchanged.')}</p>`;
}
function scaleNotes(){
  const a=db.audit, n=a.national, cnt=a.counts;
  const share=cnt.unlisted.volume/(cnt.internal.volume+cnt.external.volume+cnt.unlisted.volume);
  const refs=a.validation.map(v=>pct(v.wape,2));
  const btn=(d,label=M.iso(d))=>`<button data-audit-day="${d}" class="linkbtn">${label}</button>`;
  const ranges=a.gaps.map(([d,e])=>btn(d,d===e?M.iso(d):M.iso(d)+' – '+M.iso(e))).join('');
  const flags=db.delta.dates.filter(d=>db.delta.count[d]<182||n.low[d]||n.thin[d]);
  const mask=flags.map(d=>`<tr><td>${btn(d)}</td><td>${db.data.count[d]} / 156</td>
    <td>${db.delta.count[d]-db.data.count[d]} / 26</td><td>${db.delta.count[d]} / 182</td>
    <td>${n.low[d]?t('全国合计偏低','Low national sum'):n.thin[d]?t('全国记录偏少','Sparse network'):db.data.count[d]===156?t('仅苏沪间缺失','Shanghai links only'):t('部分方向缺失','Partial network')}</td></tr>`).join('');
  const source=link('https://github.com/xzbang-oliver/DIMNet-CPC','MAC-Mobility');
  const audit=link(GITHUB+'/blob/main/docs/COVERAGE.md',t('核对报告与筛查规则','Audit report and rules'));
  return `<section class="sheet prose" id="coverage">
    ${heading(t('苏沪 14 市的记录完整吗？','How complete is the 14-city network?'),link(GITHUB+'/blob/main/docs/SHANGHAI.md',t('上海数据说明','Shanghai notes')))}
    ${stats([[t('苏沪完整日','Complete dates'),'2,027 / 2,192',t('每天 182 个方向','182 directions per day')],
      [t('方向不全','Partial dates'),t('16 天','16 days'),t('共缺 336 条方向','336 directions missing')],
      [t('沪苏双向记录','Shanghai–Jiangsu links'),'53,059',t('26 个方向，缺 59 条','26 directions, 59 missing')]])}
    <p>${t('上海按一个直辖市计。苏沪范围有 91 对城市，江苏省内有 78 对。两个范围分别筛选完整日。','Shanghai is a single municipality. The 91-pair and 78-pair networks each use their own complete dates.')} ${btn('20200306')} ${t('和','and')} ${btn('20240527')} ${t('江苏省内 156 个方向都有值，但缺了上海发往江苏的全部 13 个方向。','have all 156 Jiangsu directions but lack all 13 departures from Shanghai to Jiangsu.')}</p>
    <p>${t('上海另有 1,350,912 条通往或来自其他名录地区的记录。与江苏之间的记录在名录合计中只计一次。另行排除 4 条上海同城记录和 44,789 条名录外记录。','Shanghai has 1,350,912 additional records with other listed areas. Links with Jiangsu count once in listed totals. Four within-Shanghai records and 44,789 out-of-lookup records are excluded.')}</p>
    ${heading(t('江苏 13 市原始范围','Jiangsu-only coverage'),audit)}
    ${stats([[t('省内完整日','Full Jiangsu days'),'2,029 / 2,192',t('占全部自然日 92.56%','92.56% of calendar days')],
      [t('部分方向缺失','Partial dates'),t('14 天','14 days'),t('共少 277 条方向','277 directions missing')],
      [t('整日无记录','Absent dates'),t('149 天','149 days'),t('2020 年 145 天，2021 年 4 天','145 in 2020 and 4 in 2021')]])}
    <p>${t('完整日要求 13 市之间的 156 个方向都有估计值。即使线路齐全，平台仍可能漏掉部分人群和出行。原始信号只覆盖迁入或迁出前 100 名，缺行代表未知。跨省方向在有数据日的记录格中只占 ','A full day has estimates for all 156 directions among 13 cities. Travel may still go undetected. A link must appear in at least one top-100 list. Other values are unknown. Cross-province records occupy ')}<b>${pct(cnt.external.rows/(2043*13*2*353),2)}</b>${t('，这个比例只描述线路记录格，不能推算漏掉多少人。',' of possible route-days on dates with data. This measures cells, not people.')}</p>
    <p>${t('跨省和名录合计均按 366 个地区计算。另有 22 个地区超出名录，涉及江苏的估算量共 ','Cross-province and combined totals use the 366-unit lookup. A further 22 unlisted units contribute ')}${fmt(cnt.unlisted.volume)}${t(' 人次，占源表涉苏异地估算量的 ',' estimated trips, or ')}<b>${pct(share,3)}</b>${t('。地图可查看当日单列值。',' of the source’s Jiangsu intercity volume. Their daily figures appear separately on the map.')}</p>
    <details class="refs"><summary>${t('查看 149 个缺失日和 '+flags.length+' 个需留意的日期','Explore 149 missing dates and '+flags.length+' caution dates')}</summary>
      <p>${t('点选日期或区间起点可回到地图。实际缺口最早始于 2020 年 4 月 26 日。','Select a date or the beginning of a range to open the map. Gaps start on 26 April 2020.')}</p>
      <div class="gaps">${ranges}</div>
      ${table([t('日期','Date'),t('省内','Jiangsu'),t('苏沪之间','Cross-border'),t('苏沪合计','Combined'),t('检查结果','Flag')],mask)}
      <p>${t('2025 年 2 月 6 日的全国线路加总仅为当日对照值的 37.24%。4 月 3 日和 5 月 22 日全国记录条数不足日中位数的 60%。这些提示只用于复核，原值保留。','On 6 Feb 2025 the national sum was 37.24% of the anchor. On 3 Apr and 22 May 2025 national rows fell below 60% of the median. These are review flags. Values are retained.')}</p>
      <p>${t('另有 21 条跨省记录达到同方向历史中位数的 100 倍且至少 1,000 人次。筛查要求至少 30 个有记录日，无法据此判定数据错误。','On routes with at least 30 recorded days, 21 cross-province entries are at least 1,000 trips and 100 times their historical median. A flag alone does not establish error.')}</p>
    </details>
    <button id="coverageCsv" class="secondary">${icon('download',16)} ${t('导出逐日覆盖表','Export daily coverage')}</button>
    <p class="fine">${t('表中分别标注江苏省内、上海与江苏之间、苏沪全网的覆盖情况。整日缺失标为 absent，已记录方向数和异常标记留空。','The CSV reports coverage separately for Jiangsu, Shanghai–Jiangsu links and all 14 cities. On dates marked absent, recorded counts and review flags are blank.')}</p>
  </section>
  <div class="aboutgrid">
    <article class="sheet prose">
      <h2>${t('有修正因子吗？','How are estimates calibrated?')}</h2>
      <p>${t('有。作者根据互联网和移动互联网普及率调整指数，用交通运输部 110 个日总量和 9 个月总量做全国校准。','Yes. The authors adjust the index using internet and mobile internet penetration, then calibrate it with 110 daily and nine monthly transport ministry totals. ')}${source} ${t('每天使用一个全国换算系数。若同一方向两端都有估计值，保留较小值。作者未给未披露线路分摊余量。','uses a common national factor per day. For two estimates of the same direction the smaller is kept. Unreported routes receive no redistribution.')}</p>
      <p class="formula">${t('当日换算系数 = 模型估计的全国人次 ÷ 调整后的全国指数','Daily factor = modelled national trips ÷ adjusted national index')}</p>
      <p>${t('将源文件全国线路按这 110 天加总，仅相当于对应全国统计合计的 ','Across these 110 dates, the released nationwide route sum is ')}<b>${pct(n.ratio,2)}</b>${t('。全国统计还包含城乡间等跨区域出行。这个比值无法推算江苏或上海的漏报率，因此图谱未再次放大数值。',' of the ministry aggregate. Official totals also cover movements such as urban–rural trips. This ratio cannot measure undercount in Jiangsu or Shanghai. The atlas applies no further scaling.')}</p>
    </article>
    <aside class="sheet prose">
      <h2>${t('能精确到一条线路吗？','How reliable is one route?')}</h2>
      <p>${t('作者的 55 项外部对照中没有江苏或上海样本。按表中参考值重新计算的加权绝对百分比误差如下。','None of the 55 external comparisons cover Jiangsu or Shanghai. Recomputing weighted absolute percentage error from the source workbook gives the following results.')}</p>
      ${table([t('比较范围','Scale'),t('条数','Records'),'WAPE'],[t('省级','Province'),t('地级市','City'),t('城市对','City pair')].map((x,i)=>`<tr><td>${x}</td><td>${a.validation[i].n}</td><td>${refs[i]}</td></tr>`).join(''))}
      <p>${t('误差衡量对照样本的整体偏离。不能当作苏沪某条线路的误差区间或统一补偿系数。','These are aggregate discrepancies. They cannot supply uncertainty bounds or correction factors for Jiangsu or Shanghai routes.')}</p>
    </aside></div>`;
}
function wireQuality(){
  for(const b of $$('[data-audit-day]')) b.onclick=()=>{
    const d=b.dataset.auditDay;
    if(db.data.count[d]===156&&db.delta.count[d]<182){setNetwork('delta');mapDay(d,13);}
    else mapDay(d,S.city);
  };
  $('coverageCsv').onclick=()=>download('Jiangsu_daily_coverage_2020_2025',coverageRows());
}
function coverageRows(){
  // Preserve a recorded zero. Only a missing observation becomes an empty CSV field.
  const status=(n,total)=>n==null?'absent':n<total?'partial':'complete';
  const rows=[['date','status','local_routes_recorded','local_routes_possible','js_sh_status','js_sh_routes_recorded','js_sh_routes_possible','shanghai_jiangsu_routes','national_scale_alert','national_sparse_alert','extreme_external_rows','source','shanghai_jiangsu_status','shanghai_jiangsu_routes_possible']];
  for(const d of M.days('20200101','20251231')){
    const js=db.data.count[d]??null,all=db.delta.count[d]??null;
    const cross=js==null||all==null?null:all-js;
    const flags=js==null?[null,null,null]:[
      +!!db.audit.national.low[d],+!!db.audit.national.thin[d],
      db.audit.extremes.filter(x=>x[0]===d).length
    ];
    rows.push([M.iso(d),status(js,156),js,156,status(all,182),all,182,cross,
      ...flags,CREDIT,status(cross,26),26]);
  }
  return rows;
}
function includedAlerts(rows){
  const picked=rows.filter(r=>alertDetail(r.d)).map(r=>M.iso(r.d));
  if(!picked.length)return '';
  return `<p class="fine">${t('下列日期所选范围内方向齐全，但全国数据有异常提示，已保留原值。','National data alerts on included dates. Original estimates retained.')} ${picked.join(' · ')}</p>`;
}
