'use strict';
// All aggregations are post-fit. No live forecasts are trained in the browser.
const Outlook=(()=>{
  const methods=['damped','calendar','recent','repeat','flat'];
  const years=[2020,2021,2022,2023,2024,2025];
  const months=Array.from({length:12},(_,i)=>i);
  const sum=a=>a.reduce((x,y)=>x+y,0);
  const mean=a=>a.length&&a.every(Number.isFinite)?sum(a)/a.length:null;
  const ratio=(x,b)=>Number.isFinite(x)&&b>0?x/b-1:null;
  // Equal levels (including the flat baseline) do not imply a January peak.
  const maxAt=a=>{
    const top=Math.max(...a);
    return a.indexOf(top)===a.lastIndexOf(top)?a.indexOf(top):null;
  };
  const direction=r=>Math.abs(r)<.0001?0:Math.sign(r);
  const signed=(v,d=2)=>v==null?'—':(v>0&&v>=.005/100?'+':'')+pct(Math.abs(v)<.005/100?0:v,d);
  const areaName=a=>a==='cross'?t('仅沪苏之间','Shanghai links'):networkName(a);
  const monthName=(m,short=false)=>t((m+1)+(short?'':' 月'),('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec').split(' ')[m]);
  const methodName=k=>({
    damped:t('趋势延续','Damped trend'),calendar:t('水平不变','Calendar only'),
    recent:t('下半年水平','Recent level'),repeat:t('沿用同月','Repeat months'),flat:t('全年均值','Flat mean')
  })[k];
  const explanation=k=>({
    damped:t('岭回归学习月份、星期和节假日差异。增速另作假设。取最近 7–12 月各月同比对数变化的中位数，第一年延续一半，第二年再延续四分之一。',
      'Ridge regression learns monthly, weekday and holiday patterns. Apply half the recent median log change in year one and another quarter in year two.'),
    calendar:t('用日历岭回归分配月度高低，维持最后一年的整体日均。','Fit the monthly shape with the calendar and keep the last observed annual level.'),
    recent:t('用最后半年日均校准当年的季节曲线，将这个水平延续到目标年。','Anchor the calendar curve to the last observed six months. Keep that level for the target year.'),
    repeat:t('逐月沿用最后一个有数据年份的日均，忽略未来的调休与节日移位。','Repeat each month of the last observed year, ignoring changes in holidays.'),
    flat:t('所有月份都采用最后一年 12 个月日均的平均值。','Use the mean of the last 12 monthly rates for every future month.')
  })[k];
  function mask(p,s) {
    const ids=[];
    p.edges.forEach(([i,j],k)=>{
      const a=s.origin,b=s.dest;
      if(s.lens==='network' ||
        (s.lens==='city'&&(s.flow==='out'?i===a:j===a)) ||
        (s.lens==='pair'&&((s.flow!=='in'&&i===a&&j===b)||(s.flow!=='out'&&i===b&&j===a))))ids.push(k);
    });
    if(!ids.length)throw Error('No matching routes');
    return ids;
  }
  function seriesName(s) {
    if(s.lens==='network')return areaName(s.area);
    const a=city(s.origin),b=city(s.dest);
    if(s.lens==='city')return a+(s.flow==='out'?t('流出',' outbound'):t('流入',' inbound'));
    return s.flow==='both'?a+t('与',' & ')+b+t('双向',' both ways'):
      (s.flow==='out'?a:b)+t('到',' to ')+(s.flow==='out'?b:a);
  }
  function score(actual,pred) {
    return sum(pred.map((x,m)=>Math.abs(x-actual[m])))/sum(actual);
  }
  function compute(panel,s) {
    if(panel.version!==1||panel.cutoff!==2025||panel.scope!==s.area)throw Error('Forecast version mismatch');
    const ids=mask(panel,s),total=row=>sum(ids.map(k=>row[k]));
    const rates={},raw={},counts={},observed={},fits={};
    for(const y of years){
      const v=panel.years[y];
      counts[y]=v.n;
      observed[y]=v.sums.map((x,m)=>x==null?null:total(x)/v.n[m]);
      raw[y]=total(v.total)/sum(v.n);
      rates[y]=mean(observed[y]);
    }
    for(const [key,block] of Object.entries(panel.fits)){
      const c=+key.slice(0,4),row={repeat:observed[c],flat:months.map(()=>rates[c])};
      for(const k of ['calendar','damped','recent'])row[k]=block[k].map(r=>total(r)/1000);
      fits[key]=row;
    }
    const fit=(c,y,k)=>fits[c+'-'+y][k],est=(y,k=s.fit)=>fit(2025,y,k);
    const target=+s.target,h=target-2025,main=est(target),peak=maxAt(main),level=mean(main);
    const backtests={};
    for(const k of methods){
      const byGap=[null];
      for(const gap of [1,2]){
        const rows=[];
        for(let y=2021+gap;y<=2025;y++){
          const c=y-gap,actual=observed[y],prediction=fit(c,y,k);
          const refPeak=maxAt(actual),modelPeak=maxAt(prediction);
          const peakHit=refPeak==null||modelPeak==null?null:refPeak===modelPeak;
          rows.push({c,y,actual,prediction,wape:score(actual,prediction),bias:ratio(mean(prediction),rates[y]),
            refPeak,modelPeak,peakHit});
        }
        byGap.push({rows,wape:score(rows.flatMap(r=>r.actual),rows.flatMap(r=>r.prediction)),
          peakHits:rows.filter(r=>r.peakHit).length,peakTrials:rows.filter(r=>r.peakHit!=null).length});
      }
      const changes=byGap[2].rows.map(({c,y,prediction})=>{
        const estimate=ratio(mean(prediction),mean(fit(c,y-1,k))),actual=ratio(rates[y],rates[y-1]);
        return {c,y,estimate,actual,hit:direction(actual)===direction(estimate),abs:Math.abs(actual-estimate)};
      });
      backtests[k]={byGap,changes,hits:changes.filter(x=>x.hit).length,mae:mean(changes.map(x=>x.abs))};
    }
    const history={...observed,2026:est(2026),2027:est(2027)};
    const above=months.map(m=>years.slice(1).filter(y=>observed[y][m]>rates[y]).length);
    const lows=months.map(m=>years.slice(1).filter(y=>observed[y][m]<rates[y]).length);
    const range=months.map(m=>{
      const values=methods.map(k=>est(target,k)[m]);
      return [Math.min(...values),Math.max(...values)];
    });
    return {ids,history,raw,rates,counts,observed,est,fit,target,h,main,level,peak,above,lows,range,
      backtests,compare:backtests[s.fit],growth:ratio(level,mean(history[target-1])),
      vs25:ratio(level,rates[2025])};
  }

  function fileKey(s){
    return [s.area,s.lens,...(s.lens!=='network'?[EN[s.origin]]:[]),
      ...(s.lens==='pair'?[EN[s.dest]]:[]),...(s.lens!=='network'?[s.flow]:[]),s.fit,s.target].join('_');
  }
  function exportData(v,s){
    const data=[['network','series','directions','year','month','kind','complete_days','days_in_month',
      'estimated_mean_daily_trips','projected_mean_daily_trips','method','last_flow_year',
      'annual_equal_month_daily','min_across_five_methods','max_across_five_methods','model_source','data_source']];
    for(const y of [...years,2026,2027])for(const m of months){
      const z=v.history[y][m],past=y<2026,models=past?[]:methods.map(k=>v.est(y,k)[m]);
      data.push([s.area,seriesName(s),v.ids.length,y,m+1,past?(z==null?'insufficient_coverage':'historical_estimate'):'scenario',
        past?v.counts[y][m]:null,new Date(Date.UTC(y,m+1,0)).getUTCDate(),past?z:null,past?null:z,past?null:s.fit,
        past?null:2025,mean(v.history[y]),past?null:Math.min(...models),past?null:Math.max(...models),
        GITHUB+'/blob/main/docs/OUTLOOK.md',CREDIT]);
    }
    download('Outlook_'+fileKey(s),data);
  }
  function exportTests(v,s){
    const data=[['network','series','method','flow_gap_years','last_flow_year','target','month',
      'estimated_daily','projected_daily','absolute_error','year_monthly_wape','pooled_monthly_wape',
      'annual_bias','estimated_yoy','projected_yoy_same_cutoff','change_error_pp','direction_hit',
      'estimated_peak_month','projected_peak_month','peak_hit','source']];
    for(const k of methods)for(const h of [1,2]){
      const entry=v.backtests[k],group=entry.byGap[h];
      for(const r of group.rows)for(const m of months){
        const q=h===2?entry.changes.find(a=>a.y===r.y):null;
        data.push([s.area,seriesName(s),k,h,r.c,r.y,m+1,r.actual[m],r.prediction[m],
          Math.abs(r.actual[m]-r.prediction[m]),r.wape,group.wape,r.bias,
          q?.actual,q?.estimate,q?q.abs*100:null,q?+q.hit:null,r.refPeak==null?null:r.refPeak+1,
          r.modelPeak==null?null:r.modelPeak+1,r.peakHit==null?null:+r.peakHit,CREDIT]);
      }
    }
    download('Outlook_tests_'+fileKey(s),data);
  }


  function controls(s) {
    const n=s.area==='province'?13:14;
    const mode=buttons('trLens',[['network',t('全网','All')],['city',t('单城','City')],['pair',t('双城','Pair')]],s.lens);
    const nm=t('研究范围','Network');
    const area=select('trArea',nm,['delta','province','cross'].map(a=>[a,areaName(a)]),s.area);
    const year=buttons('trTarget',[['2026','2026'],['2027','2027']],s.target);
    const origin=s.lens==='network'?'':s.area==='cross'&&s.lens==='pair'?
      `<b>${city(13)}</b>`:select('trOrigin',t('分析城市','Focus city'),cities(n),s.origin);
    const second=s.lens!=='pair'?'':select('trDest',t('另一座城市','Partner city'),cities(n).filter(([i])=>i!==s.origin),s.dest);
    const direction=s.lens==='network'?'':s.lens==='city'?
      buttons('trFlow',[['out',t('流出','Out')],['in',t('流入','In')]],s.flow):
      select('trWay',t('通道方向','Pair direction'),[['both',t('双向合计','Both ways')],
        ['out',t(city(s.origin)+'出发','From '+city(s.origin))],['in',t(city(s.dest)+'出发','From '+city(s.dest))]],s.flow);
    return `<div class="out-controls">
      <div>${area}${mode}${origin}${second}${direction}</div>
      <div>${select('trMethod',t('预测方案','Projection method'),methods.map(k=>[k,methodName(k)]),s.fit)}${year}</div></div>`;
  }
  const dailyLabel=()=>t('万人次 / 日','k trips / day');
  const dailyValue=n=>scale(n)+' '+dailyLabel();
  function callout(v,s){
    const state=v.compare,baseline=v.backtests.flat.byGap[v.h].wape,selected=state.byGap[v.h].wape;
    const y=v.target,prior=y-1;
    const caution=state.hits<2?t('方向证据较弱','Weak directional evidence'):t('历史检验仅 3 次','Only three checks');
    const cmp=s.fit==='flat'||Math.abs(selected-baseline)<.00005?t('全年均值参照','Flat reference'):
      selected<baseline?t('低于均值法','Below flat baseline'):t('高于均值法','Above flat baseline');
    return `<section class="out-summary sheet">
      <div class="out-level">
        <div class="out-caption"><span class="projection-tag">${y} ${t('情景','scenario')}</span> ${seriesName(s)} · ${methodName(s.fit)}</div>
        <div class="big-number"><strong>${scale(v.level)}</strong><span>${dailyLabel()}</span></div>
        <div class="out-diffs"><span>${t('较 2025 估算','vs 2025 estimate')} <b>${signed(v.vs25)}</b></span>
        ${y===2027?`<span>${t('较 2026 推算','vs projected 2026')} <b>${signed(v.growth)}</b></span>`:''}</div>
      </div>
      <div class="out-peak">
        <div class="out-caption">${t('预计最高月','Highest month')}</div>
        <strong>${v.peak==null?t('无唯一峰值','No single peak'):monthName(v.peak)}</strong>
        <span>${dailyValue(Math.max(...v.main))}</span>
      </div>
      <div class="out-score">
        <div class="out-caption">${t('月度回测误差','Monthly WAPE')}</div>
        <strong>${pct(selected,2)}</strong>
        <span>${cmp} · ${pct(baseline,2)}</span>
      </div>
      <div class="out-reliability">
        <div class="out-caption">${y===2027?t('同比方向判对','YoY direction hits'):t('可检验年份','Test years')}</div>
        <strong>${y===2027?state.hits+' / 3':'2022–25'}</strong>
        <span>${y===2027?caution:t('共 48 个月','48 months')}</span>
      </div></section>`;
  }
  function plotInfo(v,m){
    const selected=v.main[m];
    return `<strong>${monthName(m)}</strong><span>2025 <b>${scale(v.observed[2025][m])}</b></span>
      <span class="out-forecast">${v.target} <b>${scale(selected)}</b></span>
      <span>${t('变化','Change')} <b>${signed(ratio(selected,v.observed[2025][m]))}</b></span>
      <span>${t('五种方案','Five methods')} <b>${scale(v.range[m][0])}–${scale(v.range[m][1])}</b></span>`;
  }
  function plot(v){
    const y=v.target;
    return `<section class="sheet out-plot">${heading(t('一年中，哪些月份更忙？','Which months are busiest?'),dailyLabel())}
      <div class="out-key">
        <span><i></i>${t('2025 估算','2025 estimates')}</span>
        <span><i></i>${y} ${t('情景','scenario')}</span>
        <span><i></i>${t('五种方案的范围','Range of five methods')}</span>
      </div>
      <div id="outPlot" class="out-graph"></div>
      <div id="outReadout" class="out-readout" aria-live="polite">${plotInfo(v,v.peak??0)}</div>
      <p class="fine">${t('阴影显示不同算法给出的最高值和最低值，实际出行可能超出这个范围。年日均对 12 个月的日均等权平均。','Shading spans the five methods. Actual mobility may fall outside that range. The annual measure gives each monthly daily rate equal weight.')}</p></section>`;
  }
  function drawPlot(v,box){
    const width=box.clientWidth,height=box.clientHeight;
    if(width<100||height<80)return;
    const prev=v.observed[2025],narrow=width<440;
    const values=v.range.flat().concat(prev);
    const scaleBy=S.lang==='zh'?1e4:1e3;
    const max=Math.max(...values)/scaleBy,min=Math.min(...values)/scaleBy;
    const ideal=Math.max(max-min,max*.1)/4||1,base=10**Math.floor(Math.log10(ideal));
    const tick=[1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*base>=ideal)*base;
    const bottom=Math.max(0,Math.floor(min/tick-.15)*tick),ceil=Math.ceil(max/tick+.15)*tick;
    const steps=Math.round((ceil-bottom)/tick);
    const dp=Math.max(0,Math.min(4,Math.ceil(-Math.log10(tick))+1));
    const label=t=>fmt(t,dp).replace(/(\.\d*?[1-9])0+$|\.0+$/,'$1');
    const left=12+Math.max(label(bottom).length,label(ceil).length)*7.4;
    const right=narrow?13:24,dx=(width-left-right)/11;
    const x=m=>left+m*dx,yp=v=>height-34-(v/scaleBy-bottom)/(ceil-bottom)*(height-52);
    const pt=(m,r)=>x(m).toFixed(2)+','+yp(r).toFixed(2);
    const coords=values=>values.map((z,m)=>pt(m,z)).join(' ');
    const band=v.range.map(([l],m)=>pt(m,l)).concat(v.range.map(([,h],m)=>pt(m,h)).reverse()).join(' ');
    let grid='';
    for(let i=0;i<=steps;i++){
      const num=bottom+i*tick,py=yp(num*scaleBy);
      grid+=`<path d="M${left} ${py}H${width-right}" stroke="var(--rule)" stroke-dasharray="3 5"/>
        <text x="${left-9}" y="${py+4}" text-anchor="end">${label(num)}</text>`;
    }
    const labels=months.map(m=>`<text x="${x(m)}" y="${height-10}" text-anchor="middle">${narrow?m+1:monthName(m,true)}</text>`).join('');
    const dots=(data,color)=>months.map(m=>`<circle cx="${x(m)}" cy="${yp(data[m])}" r="${m===v.peak&&data===v.main?5:narrow?2.7:3.4}" fill="var(--surface)" stroke="${color}" stroke-width="2.2"/>`).join('');
    const targets=months.map(m=>{
      const desc=monthName(m)+' · 2025 '+dailyValue(prev[m])+' · '+v.target+' '+dailyValue(v.main[m]);
      return `<rect tabindex="0" role="button" aria-label="${clean(desc)}" data-om="${m}" x="${x(m)-dx/2}" y="5" width="${dx}" height="${height-8}" fill="transparent"/>`;
    }).join('');
    box.innerHTML=`<svg width="${width}" height="${height}" role="group" aria-label="${t('逐月估算和情景对照','Monthly estimate and projection comparison')}">
      ${grid}${labels}
      <polygon fill="var(--gold)" opacity=".13" points="${band}"/>
      <path id="outGuide" stroke="var(--mid)" stroke-dasharray="2 4" d="M${x(v.peak??0)} 6V${height-33}"/>
      <polyline stroke="var(--aqua)" stroke-width="2.6" fill="none" stroke-linejoin="round" points="${coords(prev)}"/>
      <polyline stroke="var(--gold)" stroke-width="2.6" stroke-dasharray="6 4" fill="none" stroke-linejoin="round" points="${coords(v.main)}"/>
      ${dots(prev,'var(--aqua)')}${dots(v.main,'var(--gold)')}${targets}</svg>`;
    let pos=-1;
    function highlight(i){
      if(i===pos)return;
      pos=i;
      $('outGuide').setAttribute('d','M'+x(i)+' 6V'+(height-33));
      $('outReadout').innerHTML=plotInfo(v,i);
    }
    highlight(v.peak??0);
    for(const rect of box.querySelectorAll('[data-om]')){
      const i=+rect.dataset.om;
      rect.onpointerenter=rect.onclick=rect.onfocus=()=>highlight(i);
      rect.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();highlight(i);}
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
          e.preventDefault();box.querySelector('[data-om="'+cap(i+(e.key==='ArrowRight'?1:-1),0,11)+'"]').focus();
        }
      };
    }
  }


  function annual(v,s){
    const ys=[2021,2022,2023,2024,2025,2026,2027],levels=ys.map(y=>mean(v.history[y]));
    const max=Math.max(...levels);
    const bars=ys.map((y,i)=>{
      const estimate=y>2025;
      return `<div class="out-bar ${estimate?'is-future':''} ${v.target===y?'is-picked':''}">
        <span>${y}${estimate?' *':''}</span>
        <div><i style="width:${100*levels[i]/max}%"></i></div>
        <b>${scale(levels[i])}</b>
        <span>${i?signed(ratio(levels[i],levels[i-1])):'—'}</span>
        </div>`;
    }).join('');
    const base=levels[4],ratio23=ratio(base,levels[2]);
    return `<section class="sheet out-annual">
      ${heading(t('逐年变化','Annual changes'),t('日均 · 同比','Daily mean · YoY'))}
      <div class="out-bars">${bars}</div>
      <p>${t('2023–2025 年日均变化','Change in daily mean, 2023–2025')} <b>${signed(ratio23)}</b></p>
      <p class="fine">${t('若维持 2025 年水平，','With no growth from 2025, ')}${v.target} ${t('年为','would average')} <b>${dailyValue(base)}</b>${t('。','.')}</p>
      <p class="fine">${t('* 为模型推算。2020 年有月份缺口，未列年均。','* Model scenarios. Missing months prevent a 2020 annual comparison.')}</p>
    </section>`;
  }
  function patterns(v){
    const high=Math.max(...v.above),low=Math.max(...v.lows);
    const list=(a,x)=>months.filter(m=>a[m]===x).map(m=>monthName(m)).join(t('、',', '));
    const h=list(v.above,high),l=list(v.lows,low);
    const trend=v.history[2025].map((z,m)=>ratio(z,v.history[2024][m]));
    const rise=trend.filter(x=>x>0).length;
    return `<div class="out-findings">
      <div><small>${t('反复偏高的月份','Frequently high')}</small><b>${h}</b><span>${t(`5 年中有 ${high} 年高于当年日均`,`Above the annual mean in ${high} of 5 years`)}</span></div>
      <div><small>${t('反复偏低的月份','Frequently low')}</small><b>${l}</b><span>${t(`5 年中有 ${low} 年低于当年日均`,`Below the annual mean in ${low} of 5 years`)}</span></div>
      <div><small>${t('2025 对比 2024','2025 vs 2024')}</small><b>${rise} / 12</b><span>${t('日均高于上年同月的月份数','Months above the same month a year earlier')}</span></div>
    </div>`;
  }
  function heatmap(v){
    const yearRows=[...years,2026,2027];
    const body=yearRows.map(y=>{
      const hist=y<=2025,values=v.history[y],level=mean(values);
      return `<tr class="${hist?'':'out-future-row'}"><th scope="row">${y} ${hist?'':'*'}</th>`+
        months.map(m=>{
          const x=values[m],delta=ratio(x,level);
          const n=new Date(Date.UTC(y,m+1,0)).getUTCDate(),days=hist?v.counts[y][m]:null;
          const detail=hist?t(`${days}/${n} 个完整日`,`${days}/${n} complete days`):t('情景推算','Modelled');
          const desc=`${y}-${pad(m+1)} · ${detail} · ${x==null?t('覆盖不足','Low coverage'):dailyValue(x)}`;
          const color=delta==null?'transparent':`color-mix(in srgb,var(--${delta>=0?'aqua':'gold'}) ${Math.min(36,Math.abs(delta)*210).toFixed(1)}%,transparent)`;
          return `<td><button data-ym="${y}-${m}" title="${clean(desc)}" aria-label="${clean(desc)}" class="${x==null?'out-missing':''}" style="background:${color}">${scale(x)}</button></td>`;
        }).join('')+`<td><b>${scale(level)}</b></td></tr>`;
    }).join('');
    const head=[t('年份','Year'),...months.map(m=>monthName(m,true)),t('年日均','Mean')];
    return `<section class="sheet out-hist" id="outHistory">
      ${heading(t('哪些规律一再出现？','What repeats across years?'),t('2021–2025 年 · 逐月比较','2021–2025 · monthly comparisons'))}
      ${patterns(v)}
      <div class="out-heat-caption"><div><span>${t('低于当年日均','Below annual mean')}</span><i></i><span>${t('高于当年日均','Above annual mean')}</span></div>
        <span>${dailyLabel()} · ${t('点选月份查看覆盖','Select a cell for coverage')}</span></div>
      ${table(head,body,'out-heat')}
      <div id="outCell" role="status">${cellText(v,2025,v.peak??0)}</div>
      <p class="fine">${t('每月只汇总所选网络所有方向都有记录的日期。完整日不足当月八成时留空。2020 年不参与年均和建模。带 * 的两行是估算数据截止 2025 年的情景，颜色在每一行内比较。','Each month uses dates with every direction present in the selected network. Months below 80% coverage stay blank. The partial 2020 series is excluded from fitting. Rows marked * are projections from 2025 data. Colours compare months within each year.')}</p>
      </section>`;
  }
  function cellText(v,y,m){
    const z=v.history[y][m],n=new Date(Date.UTC(y,m+1,0)).getUTCDate(),hist=y<=2025;
    const days=hist?v.counts[y][m]:0;
    const detail=hist?t(`${days} / ${n} 个完整日`,`${days} / ${n} complete days`):t('模型情景','Model scenario');
    const value=z==null?t('当月完整日不足八成，未计算','Under 80% coverage. Rate withheld.'):dailyValue(z);
    const d=ratio(z,mean(v.history[y]));
    return `<b>${y}-${pad(m+1)}</b> · ${detail} · ${value}${d==null?'':' · '+t('与当年日均相比 ','vs annual mean ')+signed(d)}`;
  }
  function validation(v,s){
    const stats=v.compare.byGap[v.h];
    const cols=[t('选择方案','Method'),t('2026 日均','2026 mean'),t('2027 日均','2027 mean'),
      t('相隔 1 年','1-year gap'),t('相隔 2 年','2-year gap')];
    const rows=methods.map(k=>{
      const g=v.backtests[k].byGap;
      return `<tr class="${k===s.fit?'chosen':''}"><td><button class="linkbtn" data-choose-fit="${k}" aria-pressed="${k===s.fit}">${methodName(k)}</button></td><td>${scale(mean(v.est(2026,k)))}</td><td>${scale(mean(v.est(2027,k)))}</td>
      <td>${pct(g[1].wape,2)}</td><td>${pct(g[2].wape,2)}</td></tr>`;
    }).join('');
    const testRows=stats.rows.map(r=>`<tr><td>${r.c}</td><td>${r.y}</td><td>${scale(mean(r.actual))}</td>
      <td>${scale(mean(r.prediction))}</td><td>${signed(r.bias)}</td><td>${pct(r.wape,2)}</td>
      <td>${r.refPeak==null?'—':monthName(r.refPeak)}</td><td>${r.modelPeak==null?'—':monthName(r.modelPeak)}</td></tr>`).join('');
    const comp=v.compare,latest=stats.rows.at(-1),gap=v.h;
    const yr=v.target;
    const comment=t(`历史上，从同一截止年连续推算两年，${methodName(s.fit)}判对 ${comp.hits} 次同比方向。增速平均相差 ${fmt(comp.mae*100,2)} 个百分点。`,
      `Using one cutoff per pair, ${methodName(s.fit)} matched the direction in ${comp.hits} of 3 tests. Mean absolute growth error was ${fmt(comp.mae*100,2)} percentage points.`);
    const peakCheck=stats.peakTrials?t(`${stats.peakTrials} 次可比检验中，预测最高月与历史最高月吻合 ${stats.peakHits} 次。`,
      `The projected peak month matched the historical peak in ${stats.peakHits} of ${stats.peakTrials} checks.`):
      t('各月并列时不判断最高月。','Tied peaks are left unscored.');
    const changes=comp.changes.map(r=>`<tr><td>${r.c}</td><td>${r.y-1}–${r.y}</td><td>${signed(r.actual)}</td>
      <td>${signed(r.estimate)}</td><td>${r.hit?t('一致','Match'):t('不一致','Miss')}</td></tr>`).join('');
    const message=t(`${yr} 年与最后的出行数据相隔 ${gap} 年。同样条件下，${stats.rows.length} 次历史检验覆盖 ${stats.rows.length*12} 个月。最近一次预测 2025 年，月度误差为 ${pct(latest.wape,2)}。`,
      `${yr} is ${gap===1?'one year':'two years'} beyond the last flow data. ${stats.rows.length} comparable checks cover ${stats.rows.length*12} months. The latest check, for 2025, had ${pct(latest.wape,2)} WAPE.`);
    return `<section class="sheet out-audit" id="outAudit">
      ${heading(t('模型经得住历史检验吗？','How did the models perform?'),
        `<button id="outTestCsv" class="secondary">${icon('download',16)}${t('导出回测','Export tests')}</button>`)}
      <p class="out-intro">${message} ${peakCheck}</p>
      <div class="out-test-flex"><div>
        <h3>${t('五种方案与月度误差','Five methods and monthly WAPE')}</h3>
        ${table(cols,rows,'out-test-table')}
        <p class="fine">${t('前两列是情景日均，后两列为全部测试月的加权绝对百分比误差（WAPE），越低越好。','The two levels are modelled daily means. The last two columns show pooled monthly weighted absolute percentage error (WAPE). Lower is better.')}</p>
      </div><div>
        <h3>${t('同比方向判对了几次？','Was the annual direction right?')}</h3>
        ${table([t('数据至','Data to'),t('比较年','Years'),t('估算变化','Est. YoY'),t('推算变化','Model YoY'),t('方向','Direction')],changes,'out-test-table')}
        <p>${comment}</p>
        <p class="fine">${t('首轮只有 2021 年可以训练，趋势延续方案按持平处理。三次检验不足以证明未来涨跌。','The first cutoff has only 2021 to train on, so the damped trend defaults to no growth. Three checks cannot establish the future direction.')}</p>
      </div></div>
      <details><summary>${t('逐年误差和模型设定','Annual errors and modelling choices')} · ${methodName(s.fit)}</summary>
      ${table([t('数据至','Cutoff'),t('目标年','Target'),t('参考日均','Reference'),t('预测日均','Projected'),t('年度偏差','Annual bias'),t('月度误差','WAPE'),t('历史最高月','Ref. peak'),t('预测最高月','Model peak')],testRows)}
      <p>${explanation(s.fit)}</p>
      <p>${t('按目标年前一年 12 月已公布的日历模拟。每轮只用截止年份内可见的出行量，不使用目标年的客流、天气或经济结果。原始人次经过事后全国校准，回测只衡量与这些估算的偏差。','The holiday plan available by December before the target year is assumed known. No trips after the cutoff, realized weather or economic outcomes enter the fit. The source was nationally calibrated after the fact. These are internal tests against estimates.')}</p>
      <p>${link(GITHUB+'/blob/main/docs/OUTLOOK.md',t('算法、数据范围与复现','Methods, sources and reproduction'))} · ${link(GITHUB+'/blob/main/docs/outlook-sensitivity.csv',t('敏感性检查','Sensitivity checks'))}</p></details>
    </section>`;
  }


  function railSeries(book){
    const monthly=new Map(book.shanghaiMonthly.map(([key,n])=>[key,n]));
    const recent=book.shanghaiMonthly.filter(([key])=>key.startsWith('2026'));
    const sh25=sum(book.shanghaiMonthly.filter(([key])=>key.startsWith('2025')).map(x=>x[1]));
    const before=sum(recent.map(([k])=>monthly.get('2025'+k.slice(4))));
    const now=sum(recent.map(x=>x[1]));
    if(recent.length!==10||monthly.has('202606')||!Number.isFinite(before+now))throw Error('Reference months changed');
    return {sh25,before,now,matched:recent.length,change:now/before-1,
      years:book.jiangsu.map(([y,n,url],i)=>[y,n,y===2025?sh25:book.shanghaiAnnual[i][1],url])};
  }
  function railCsv(book){
    const rows=[['region','period','measure','ten_thousand_trips','basis','url']];
    for(const [y,n,url] of book.jiangsu)rows.push(['Jiangsu',y,'rail_passengers',n,y===2018?'yearbook':'bulletin',url]);
    for(const [y,n] of book.shanghaiAnnual)rows.push(['Shanghai',y,'rail_departures',n,'yearbook',book.shanghaiYearbook]);
    for(const [period,n,url] of book.shanghaiMonthly)rows.push(['Shanghai',period,'rail_departures',n,'monthly_bulletin',url]);
    const j=book.jiangsu2026;
    rows.push(['Jiangsu','202601-202609','rail_departures',j.tenThousandTrips,'rounded_release',j.url]);
    download('Rail_context_2015_2026',rows);
  }
  function rail(book){
    const r=railSeries(book),peak=Math.max(...r.years.flatMap(a=>a.slice(1,3)));
    const js=t('江苏铁路客运量','Jiangsu rail passengers'),sh=t('上海铁路发送量','Shanghai rail departures');
    const bars=r.years.map(([y,n,z])=>`<div class="rail-column">
      <div><i style="height:${n/peak*100}%"></i><i style="height:${z/peak*100}%"></i></div><span>${y}</span>
      </div>`).join('');
    const annual=r.years.map(([y,n,z,url])=>`<tr><td>${y}</td><td>${fmt(n,1)}</td>
      <td>${fmt(z,y===2025?2:0)}</td><td>${link(url,t('江苏','JS'))} · ${link(y===2025?GITHUB+'/blob/main/docs/rail-history.csv':book.shanghaiYearbook,t('上海','SH'))}</td></tr>`).join('');
    return `<section class="sheet out-rail" id="outRail">
      ${heading(t('把时间拉长到 2015 年','Looking back to 2015'),
        `<button id="outRailCsv" class="secondary">${icon('download',16)}${t('导出铁路数据','Export rail data')}</button>`)}
      <p class="out-intro">${t('铁路统计提供更长的历史参照。它包含去往区域以外的旅客，只覆盖铁路，单独展示，不并入图谱或模型。','Rail statistics extend the historical context. They include journeys outside the region and cover rail alone. They are kept separate from model inputs and atlas totals.')}</p>
      <div class="rail-layout"><div>
        <div class="rail-key"><span>${js}</span><span>${sh}</span><span>${t('万人次','10k trips')}</span></div>
        <div class="rail-chart" style="--railStep:${1000000/peak}%" role="img" aria-label="${t('两地铁路客流在 2022 年回落，2023 年都高于 2019 年。具体数值见下表。','In both series, rail traffic fell in 2022 and exceeded 2019 in 2023. Values below.') }">
          <div class="rail-axis"><span>30,000</span><span>20,000</span><span>10,000</span><span>0</span></div>
          <div class="rail-groups">${bars}</div>
        </div>
        <p class="fine">${t('两地铁路客流都在 2022 年触底，2023 年已超过 2019 年。上海 2025 年由 12 份月报加总。','Both series reached their low in 2022 and exceeded 2019 in 2023. Shanghai’s 2025 total sums 12 monthly bulletins.')}</p>
      </div>
      <div class="rail-latest"><h3>${t('2026 年已公布的铁路数据','2026 rail releases')}</h3>
        <div><b>${signed(book.jiangsu2026.yoy)}</b><span>${link(book.jiangsu2026.url,t('江苏 · 前三季度','Jiangsu · Jan–Sep'))}<small>${t('累计发送约 2.54 亿人次，同比增幅取自通报。','About 254 million departures. Published year-on-year change.')}</small></span></div>
        <div><b>${signed(r.change)}</b><span>${link(GITHUB+'/blob/main/docs/rail-history.csv',t('上海 · 10 个可比月','Shanghai · 10 matched months'))}<small>${t(`1–5 月、7–11 月合计 ${fmt(r.now,2)} 万人次。两年都未计 6 月和 12 月。`,`${fmt(r.now/100,2)} million departures in Jan–May and Jul–Nov. Both years exclude June and December.`)}</small></span></div>
      </div></div>
      <details><summary>${t('查看逐年数据和原始来源','Annual data and sources')}</summary>
        ${table([t('年','Year'),js,sh,t('来源','Sources')],annual)}
        <p class="fine">${t('单位为万人次。年鉴与快报精度不同。上海','Unit is 10,000 trips. Yearbooks and preliminary releases differ in precision. The ')}${link('https://tjj.sh.gov.cn/ydsj37/20260716/b23965e2fd3642ab871decc08487b96a.html',t('2026 年 6 月表','June 2026 Shanghai table'))}${t('的铁路数值尚未核实，12 月未结束。两地时段不同，不能直接比较增速或据此校准城际人次。',' is unverified. December is incomplete. The two windows differ, so their rates cannot be compared directly or used to rescale intercity estimates.')}</p>
      </details>
    </section>`;
  }
  const cache={};
  let runId=0;
  async function get(name){
    if(!cache[name])cache[name]=asset(name+'.json').catch(e=>{delete cache[name];throw e;});
    return cache[name];
  }
  function openLens(lens='network',i=S.city,j=S.b){
    Object.assign(S,{lens,area:S.net,origin:i,dest:j,flow:lens==='city'?'out':'both'});
    normalizeOutlook(S);
    navigate('outlook');
  }
  function redraw(focusId){
    normalizeOutlook(S);noTip();remember();view(focusId);
  }
  function wire(v,book){
    const controlMap={trOrigin:'origin',trDest:'dest',trWay:'flow',trMethod:'fit',trArea:'area'};
    for(const [id,k] of Object.entries(controlMap))if($(id)){
      connect(id,val=>{
        S[k]=['origin','dest'].includes(k)?+val:val;
        if(k==='area'){
          setNetwork(val==='province'?'province':'delta');
          if(S.lens==='city'&&val==='cross')S.origin=13;
        }
        redraw(id);
      });
    }
    for(const [id,k] of [['trTarget','target'],['trLens','lens'],['trFlow','flow']]){
      if(!$(id))continue;
      $(id).onclick=e=>{
        const val=e.target.closest('button')?.dataset.value;
        if(!val||val===S[k])return;
        if(k==='lens')S.flow=val==='city'?'out':'both';
        S[k]=val;redraw(id);
      };
    }
    for(const b of $$('[data-choose-fit]'))b.onclick=()=>{S.fit=b.dataset.chooseFit;redraw('chosenFit');};
    for(const b of $$('[data-ym]')){
      const [y,m]=b.dataset.ym.split('-').map(Number);
      b.onfocus=b.onclick=b.onpointerenter=()=>$('outCell').innerHTML=cellText(v,y,m);
    }
    $('outTestCsv').onclick=()=>exportTests(v,S);
    $('outRailCsv').onclick=()=>railCsv(book);
    for(const b of $$('[data-jump]'))b.onclick=()=>{
      const section=$(b.dataset.jump);
      section.tabIndex=-1;section.focus({preventScroll:true});
      section.scrollIntoView({block:'start'});
    };
    mounts('outPlot',el=>drawPlot(v,el));
  }
  async function view(focusId=''){
    const token=++runId,area=S.area;
    if(!cache['outlook'+area]||!cache.railhistory)
      viewContent(`<div class="empty" role="status">${t('正在载入逐月趋势…','Loading monthly series…')}</div>`);
    let p,book;
    try{
      [p,book]=await Promise.all([get('outlook'+area),get('railhistory')]);
      if(token!==runId||S.view!=='outlook')return;
      const v=compute(p,S),s=S;
      const title=titleBlock(t('年度趋势与预测','Annual outlook'),
        t('跨市出行估算截至 2025 年。2026 和 2027 年是基于相同历史数据的两年推算。','Intercity estimates end in 2025. Both 2026 and 2027 are projected from the same history.'),
        `<div class="out-jumps"><button data-jump="outHistory">${t('历年规律','Patterns')}</button>
          <button data-jump="outAudit">${t('检验误差','Validation')}</button>
          <button data-jump="outRail">${t('长期铁路数据','Rail history')}</button></div>`);
      const n=Object.values(v.counts).reduce((a,b)=>a+sum(b),0);
      const desc=t(`${areaName(area)} · ${p.edges.length} 个方向齐全的日期共 ${fmt(n)} 天`,
        `${areaName(area)} · ${fmt(n)} days with all ${p.edges.length} directions recorded`);
      const subset=s.lens==='network'?'':t(`。当前汇总 ${v.ids.length} 个方向。切换研究范围会改变可用日期，同一通道的结果可能略有不同。`,
        `. Selected directions ${v.ids.length}. Switching networks changes eligible dates and may affect the same route.`);
      const html=title+controls(s)+`<p class="fine out-scope">2020–2025 · ${desc}${subset}</p>`+callout(v,s)+
        `<div class="out-main">${plot(v)}${annual(v,s)}</div>
        <div class="out-method">${icon('info',18)}<p>${explanation(s.fit)} ${t('结果用于比较季节与情景，不能据此确定未来增减。','These scenarios support seasonal comparisons. Future growth or decline remains uncertain.')}</p></div>`+
        heatmap(v)+validation(v,s)+rail(book)+
        `<footer><span>${link(DOI,'DIMNet-CPC v3')} · CC BY 4.0 · ${t('各年铁路来源见上表','Rail sources in the table above')}</span>
        ${link(GITHUB+'/blob/main/docs/OUTLOOK.md',t('模型与复现说明','Model and reproduction'))}</footer>`;
      viewContent(html,()=>exportData(v,s));
      wire(v,book);
      const focus=focusId==='chosenFit'?document.querySelector('[data-choose-fit][aria-pressed=true]'):$(focusId);
      (focus?.querySelector('[aria-pressed=true]')||focus)?.focus({preventScroll:true});
    }catch(e){
      if(token!==runId||S.view!=='outlook')return;
      console.error(e);
      viewContent(`<div class="sheet empty" role="alert">${t('年度数据暂时无法读取。','Outlook data unavailable.')} <button class="secondary" id="retryOut">${t('重试','Retry')}</button></div>`);
      $('retryOut').onclick=()=>{delete cache['outlook'+area];view();};
    }
  }
  return {view,openLens,compute,mask,methods,railSeries,score,mean,exportData,exportTests,railCsv};
})();
function outlookView(){return Outlook.view();}
