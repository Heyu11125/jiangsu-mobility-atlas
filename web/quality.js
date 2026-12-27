'use strict';
function dailyFlag(d,scope=S.scope){
  return M.quality(db.audit,d,db.data.count[d],S.city,S.dir,scope);
}
function flagText(d,code) {
  return {
    missing:t('整日缺失','Day missing'),
    partial:t('省内仅 '+db.data.count[d]+'/156 条',db.data.count[d]+'/156 in Jiangsu'),
    thin:db.data.count[d]<156&&S.scope!=='outside'?t('省内仅 '+db.data.count[d]+'/156 条',db.data.count[d]+'/156 in Jiangsu'):t('全国记录偏少','Sparse network'),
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
  const d=S.day, r=mapRecord, isOut=S.dir==='out', ext=S.scope!=='province';
  if(!r)return;
  const k=S.city*2+(isOut?0:1);
  const count=db.data.count[d]??0, aux=db.omitted[db.data.index.get(d)]?.[k];
  const flagged=ext?db.audit.extremes.filter(([day,a,b])=>day===d&&(isOut?a:b)===S.city):[];
  const unlisted=aux?t('另有 '+aux[0]+' 条名录外记录，合计 '+fmt(aux[1])+' 估算人次，已单列，不计入上方总数。',aux[0]+' out-of-lookup records totalling '+fmt(aux[1])+' estimated trips are excluded.'):
    t('同日同方向未发现名录外记录。','No out-of-lookup records for this selection.');
  const issue=alertDetail(d);
  const entries=[
    [t('该市省内方向','Local directions'),r.local+' / 12',way()],
    [t('全省有向线路','Jiangsu network'),count+' / 156',t('有记录','Recorded')],
    ...(ext?[[t('该市省外方向','External routes'),r.external+' / 353',way()]]:[])
  ];
  dialog(M.iso(d)+' · '+city(S.city)+' '+way(),`<div class="prose check-detail">
    ${count?stats(entries):`<p class="warn">${t('原始文件无此日期，无法估算。','No source data for this date.')}</p>`}
    ${issue?`<p class="warn">${issue}</p>`:''}
    ${count>0&&count<156?`<p class="warn">${t('省内有 '+(156-count)+' 条方向缺失。该日已从双城、城市年度对照和模型样本中排除。',(156-count)+' local directions are unavailable. This date is excluded from pair, annual and model samples.')}</p>`:''}
    ${flagged.map(([,a,b,v,mid,n])=>`<p class="warn">${clean(city(a))} → ${clean(city(b))}　${fmt(v)} ${t('估算人次，历史 '+n+' 个有值日中位数为 ','estimated trips. Median across '+n+' recorded dates is ')}${fmt(mid,Number.isInteger(mid)?0:1)}${t('。保留原值，需谨慎解读。','. Original value retained. Interpret with caution.')}</p>`).join('')}
    ${count&&ext?`<p>${unlisted}</p>`:''}
    <p>${t('仅计算地区名录内有记录的线路。原始信号受迁入与迁出榜单前 100 名限制。两端都未披露的方向无法判断人次，也没有在图谱中补零。','Totals use recorded routes within the lookup. Only links disclosed in at least one top-100 list are available. Other flows remain unknown.')}</p>
    <p>${t('人次来自全国尺度校准后的模型估计。未找到可直接套用的江苏逐市修正系数。','Trip estimates use national calibration. No independently validated Jiangsu city multiplier is available in the source.')}</p>
    <button class="secondary" id="toAudit">${t('核对六年覆盖与校准','Review coverage and calibration')}</button>
  </div>`);
  $('toAudit').onclick=()=>{navigate('about');$('coverage').scrollIntoView({block:'start'});};
}
function sensitivityNote(){
  const q=db.audit.sensitivity;
  return `<p class="fine">${t('敏感性检查 · 从全部 300 个回测日中，排除目标或滞后窗口涉及全国异常日的样本后，剩 '+q.n+' 天。原模型和节假日模型的 WAPE 分别为 '+pct(q.ridge,2)+' 和 '+pct(q.holiday,2)+'。这是事后检查，未修改原始数据或重调模型。','Sensitivity check · Across all cities, removing targets or lags touching a national alert leaves '+q.n+' of 300 dates. WAPE is '+pct(q.ridge,2)+' for the original ridge model and '+pct(q.holiday,2)+' with holidays. This retrospective check leaves all values and fitted models unchanged.')}</p>`;
}
function scaleNotes(){
  const a=db.audit, n=a.national, cnt=a.counts;
  const share=cnt.unlisted.volume/(cnt.internal.volume+cnt.external.volume+cnt.unlisted.volume);
  const refs=a.validation.map(v=>pct(v.wape,2));
  const btn=(d,label=M.iso(d))=>`<button data-audit-day="${d}" class="linkbtn">${label}</button>`;
  const ranges=a.gaps.map(([d,e])=>btn(d,d===e?M.iso(d):M.iso(d)+' – '+M.iso(e))).join('');
  const flags=[...new Set([...Object.keys(n.low),...Object.keys(n.thin),...Object.keys(a.partial)])].sort();
  const mask=flags.map(d=>`<tr><td>${btn(d)}</td><td>${db.data.count[d]} / 156</td>
    <td>${n.low[d]?t('全国合计偏低','Low national sum'):n.thin[d]?t('全国记录偏少','Sparse network'):t('省内方向缺失','Partial network')}</td></tr>`).join('');
  const source=link('https://github.com/xzbang-oliver/DIMNet-CPC','MAC-Mobility');
  const audit=link(GITHUB+'/blob/main/docs/COVERAGE.md',t('核对报告与筛查规则','Audit report and rules'));
  return `<section class="sheet prose" id="coverage">
    ${heading(t('数据覆盖到哪里？','What is covered?'),audit)}
    ${stats([[t('省内完整日','Full Jiangsu days'),'2,029 / 2,192',t('占全部自然日 92.56%','92.56% of calendar days')],
      [t('部分方向缺失','Partial dates'),t('14 天','14 days'),t('共少 277 条方向','277 directions missing')],
      [t('整日无记录','Absent dates'),t('149 天','149 days'),t('2020 年 145 天，2021 年 4 天','145 in 2020 and 4 in 2021')]])}
    <p>${t('完整日要求 13 市之间的 156 个方向都有估计值。即使线路齐全，平台仍可能漏掉部分人群和出行。原始信号只覆盖迁入或迁出前 100 名，缺行代表未知。跨省方向在有数据日的记录格中只占 ','A full day has estimates for all 156 directions among 13 cities. Travel may still go undetected. A link must appear in at least one top-100 list. Other values are unknown. Cross-province records occupy ')}<b>${pct(cnt.external.rows/(2043*13*2*353),2)}</b>${t('，这个比例只描述线路记录格，不能推算漏掉多少人。',' of possible route-days on dates with data. This measures cells, not people.')}</p>
    <p>${t('跨省和名录合计均按 366 个地区计算。另有 22 个地区超出名录，涉及江苏的估算量共 ','Cross-province and combined totals use the 366-unit lookup. A further 22 unlisted units contribute ')}${fmt(cnt.unlisted.volume)}${t(' 人次，占源表涉苏异地估算量的 ',' estimated trips, or ')}<b>${pct(share,3)}</b>${t('。地图可查看当日单列值。',' of the source’s Jiangsu intercity volume. Their daily figures appear separately on the map.')}</p>
    <details class="refs"><summary>${t('查看 149 个缺失日和 16 个需留意的日期','Explore 149 absent and 16 caution dates')}</summary>
      <p>${t('点选日期或区间起点可回到地图。实际缺口最早始于 2020 年 4 月 26 日。','Select a date or the beginning of a range to open the map. Gaps start on 26 April 2020.')}</p>
      <div class="gaps">${ranges}</div>
      ${table([t('日期','Date'),t('省内方向','Local routes'),t('检查结果','Flag')],mask)}
      <p>${t('2025 年 2 月 6 日的全国线路加总仅为当日对照值的 37.24%。4 月 3 日和 5 月 22 日全国记录条数不足日中位数的 60%。这些提示只用于复核，原值保留。','On 6 Feb 2025 the national sum was 37.24% of the anchor. On 3 Apr and 22 May 2025 national rows fell below 60% of the median. These are review flags. Values are retained.')}</p>
      <p>${t('另有 21 条跨省记录达到同方向历史中位数的 100 倍且至少 1,000 人次。筛查要求至少 30 个有记录日，无法据此判定数据错误。','On routes with at least 30 recorded days, 21 cross-province entries are at least 1,000 trips and 100 times their historical median. A flag alone does not establish error.')}</p>
    </details>
    <button id="coverageCsv" class="secondary">${icon('download',16)} ${t('导出逐日覆盖表','Export daily coverage')}</button>
  </section>
  <div class="aboutgrid">
    <article class="sheet prose">
      <h2>${t('有修正因子吗？','How are estimates calibrated?')}</h2>
      <p>${t('有。作者根据互联网和移动互联网普及率调整指数，用交通运输部 110 个日总量和 9 个月总量做全国校准。','Yes. The authors adjust the index using internet and mobile internet penetration, then calibrate it with 110 daily and nine monthly transport ministry totals. ')}${source} ${t('每天使用一个全国换算系数。若同一方向两端都有估计值，保留较小值。作者未给未披露线路分摊余量。','uses a common national factor per day. For two estimates of the same direction the smaller is kept. Unreported routes receive no redistribution.')}</p>
      <p class="formula">${t('当日换算系数 = 模型估计的全国人次 ÷ 调整后的全国指数','Daily factor = modelled national trips ÷ adjusted national index')}</p>
      <p>${t('将源文件全国线路按这 110 天加总，仅相当于对应全国统计合计的 ','Across these 110 dates, the released nationwide route sum is ')}<b>${pct(n.ratio,2)}</b>${t('。全国统计还包含城乡间等跨区域出行。这个比值无法推算江苏漏报率，因此图谱未再次放大数值。',' of the ministry aggregate. Official totals also cover movements such as urban–rural trips. This ratio cannot measure undercount in Jiangsu. The atlas applies no further scaling.')}</p>
    </article>
    <aside class="sheet prose">
      <h2>${t('能精确到一条线路吗？','How reliable is one route?')}</h2>
      <p>${t('作者的 55 项外部对照中没有江苏样本。按表中参考值重新计算的加权绝对百分比误差如下。','None of the 55 external comparisons cover Jiangsu. Recomputing weighted absolute percentage error from the source workbook gives the following results.')}</p>
      ${table([t('比较范围','Scale'),t('条数','Records'),'WAPE'],[t('省级','Province'),t('地级市','City'),t('城市对','City pair')].map((x,i)=>`<tr><td>${x}</td><td>${a.validation[i].n}</td><td>${refs[i]}</td></tr>`).join(''))}
      <p>${t('误差衡量对照样本的整体偏离。不能当作江苏某条线路的误差区间或统一补偿系数。','These are aggregate discrepancies. They cannot supply uncertainty bounds or correction factors for Jiangsu routes.')}</p>
    </aside></div>`;
}
function wireQuality(){
  for(const b of $$('[data-audit-day]')) b.onclick=()=>mapDay(b.dataset.auditDay,S.city);
  $('coverageCsv').onclick=()=>download('Jiangsu_daily_coverage_2020_2025',[
    ['date','status','local_routes_recorded','local_routes_possible','national_scale_alert','national_sparse_alert','extreme_external_rows','source'],
    ...M.days('20200101','20251231').map(d=>[M.iso(d),!db.data.count[d]?'absent':db.data.count[d]<156?'partial':'complete',
      db.data.count[d]??0,156,+!!db.audit.national.low[d],+!!db.audit.national.thin[d],
      db.data.count[d]?db.audit.extremes.filter(x=>x[0]===d).length:null,CREDIT])
  ]);
}
function includedAlerts(rows){
  const picked=rows.filter(r=>alertDetail(r.d)).map(r=>M.iso(r.d));
  if(!picked.length)return '';
  return `<p class="fine">${t('下列日期省内方向齐全，但全国数据有异常提示，已保留原值。','National data alerts on included dates. Original estimates retained.')} ${picked.join(' · ')}</p>`;
}
