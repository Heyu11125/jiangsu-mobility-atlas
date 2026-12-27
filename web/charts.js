'use strict';
const ink=(k=0)=>S.theme==='dark'?palette[k]:['#007e77','#bb530b','#6554b1','#176bab','#ba375d'][k];
function titleBlock(title,summary,inputs=''){
  return `<div class="pagehead"><div><h1>${title}</h1><p>${summary}</p></div><div class="filters">${inputs}</div></div>`;
}
function stats(entries){
  return `<div class="stats">${entries.map(([label,val,note])=>`<div><span>${label}</span><b>${val}</b><small>${note}</small></div>`).join('')}</div>`;
}
function legendTags(keys){
  return `<div class="keys">${keys.map(([,label,color])=>`<span><i style="background:${color}"></i>${label}</span>`).join('')}</div>`;
}
function heading(title,right='') {
  return `<div class="sheet-head"><h2>${title}</h2>${right?`<span>${right}</span>`:''}</div>`;
}
function table(headings,body,cls=''){
  return `<div class="scroll ${cls}" tabindex="0" role="region" aria-label="${t('可滚动数据表','Scrollable data table')}"><table><thead><tr>${headings.map(s=>`<th scope="col">${s}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}
function mounts(id,fn){
  const job=()=>{if($(id))fn($(id));};
  chartJobs.push(job);whenReady(job);
}
function viewContent(html,exporter=null){
  chartJobs=[];exportRows=exporter;$('export').disabled=!exporter;
  $('content').innerHTML=html;wireNetwork();
}
function rerender(fn,focusId){
  noTip();remember();fn();
  if(focusId)$(focusId)?.focus({preventScroll:true});
}
function linePlot(id,rows,series,from,to,choose) {
  mounts(id,box=>{
    const width=box.clientWidth,height=box.clientHeight;
    if(!width||!rows.length)return;
    const days=M.span(from,to)-1;
    const maximum=Math.max(...rows.flatMap(r=>series.map(([k])=>r[k])),1);
    const step=Math.pow(10,Math.floor(Math.log10(maximum/4)));
    const tick=[1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*step>=maximum/4)*step;
    const top=tick*4, margin=S.lang==='en'?54:47;
    const wide=width-margin-28;
    const xs=d=>days?margin+(M.span(from,d)-1)/days*wide:margin+wide/2;
    const ys=n=>height-34-(height-54)*n/top;
    const unitScale=S.lang==='en'?1000:10000;
    const fmtAxis=n=>fmt(n/unitScale,tick/unitScale<1?1:tick%unitScale===0?0:1);
    let grid='';
    for(let n=0;n<5;n++){
      const y=ys(tick*n);
      grid+=`<path d="M${margin} ${y}H${width-23}" stroke="var(--border)" stroke-dasharray="${n?'4 4':'none'}"/><text x="${margin-8}" y="${y+4}" text-anchor="end">${fmtAxis(n*tick)}</text>`;
    }
    const ticks=Math.min(days+1,Math.max(2,Math.min(10,Math.floor(width/74))));
    for(let j=0;j<ticks;j++){
      const d=M.offset(from,Math.round(days*j/(ticks-1||1)));
      grid+=`<text x="${xs(d)}" y="${height-8}" text-anchor="middle">${days>365?d.slice(2,4)+'.'+d.slice(4,6):tinyDate(d)}</text>`;
    }
    const plot=series.map(([k,,color],j)=>{
      let path='',dots='';
      for(let i=0;i<rows.length;i++){
        const row=rows[i],x=xs(row.d),y=ys(row[k]);
        const gap=i===0||M.span(rows[i-1].d,row.d)>2;
        path+=(gap?'M':'L')+x.toFixed(2)+' '+y.toFixed(2);
        if(days<=40||gap&&(i===rows.length-1||M.span(row.d,rows[i+1].d)>2)){
          dots+=`<circle cx="${x}" cy="${y}" r="${days<=40?3.8:2.2}" fill="${color}" stroke="var(--surface)" stroke-width="1.2"/>`;
        }
      }
      return `<path d="${path}" stroke="${color}" stroke-width="${days>135?1.75:2.5}" fill="none" stroke-linejoin="round" stroke-linecap="round" ${j===1&&days<90?'stroke-dasharray="6 4"':''}/>${dots}`;
    }).join('');
    box.innerHTML=`<svg width="100%" height="100%" aria-hidden="true"><g font-size="12" fill="var(--dim)">${grid}</g>${plot}<path class="cursor" stroke="var(--mid)" stroke-dasharray="3 3"/></svg>`;
    const byDay=new Map(rows.map(r=>[r.d,r]));
    const locate=e=>{
      const index=cap(Math.round((e.clientX-box.getBoundingClientRect().left-margin)/wide*days),0,days);
      const d=M.offset(from,index),row=byDay.get(d);
      box.querySelector('.cursor').setAttribute('d',`M${xs(d)} 5V${height-32}`);
      tip(e,`${M.iso(d)} · ${week(d)}`+(row&&alertDetail(d)?`<small class="warn">${flagText(d,dailyFlag(d,'province'))}</small>`:'')+(row?series.map(([key,label])=>`<small>${label}　${fmt(row[key],Number.isInteger(row[key])?0:1)} ${t('人次','trips')}</small>`).join(''):`<small>${t('当天未纳入','Date excluded')}</small>`));
      return row;
    };
    box.onpointermove=locate;
    box.onpointerleave=()=>{noTip();box.querySelector('.cursor')?.removeAttribute('d');};
    box.onclick=e=>{const r=locate(e);if(r&&choose)choose(r);};
  });
}
function matrixHTML(m) {
  const max=Math.max(...m.matrix);
  const label=i=>t(CN[i],['NJ','WX','XZ','CZ','SZ','NT','LYG','HA','YC','YZ','ZJ','TZ','SQ','SH'][i]);
  const header='<i></i>'+CN.slice(0,m.n).map((_,j)=>`<i title="${clean(city(j))}" class="col ${j===S.b?'highlight':''}">${label(j)}</i>`).join('');
  const row=(name,i)=>{
    let html=`<i title="${clean(city(i))}" class="${i===S.a?'highlight':''}">${label(i)}</i>`;
    for(let j=0;j<m.n;j++){
      const v=m.matrix[i*m.n+j];
      const text=city(i)+t(' 至 ',' to ')+city(j)+' · '+fmt(v)+' '+t('人次','trips');
      html+=i===j?'<span class="self"></span>':`<button data-cell="${i*m.n+j}" aria-pressed="${i===S.a&&j===S.b}" class="${i===S.b&&j===S.a?'rev':''}" style="--fraction:${.065+.935*Math.pow(v/(max||1),.52)}" aria-label="${clean(text)}"></button>`;
    }
    return html;
  };
  return `<div class="matrixwrap"><div class="matrix" style="--size:${m.n}">${header}${CN.slice(0,m.n).map(row).join('')}</div></div>
    <div class="heatscale">${t('少','Low')} <i></i> ${t('多','High')}<span>${t('最高','Peak')} ${trips(max)}</span></div>`;
}
function chartBox(id,label) {
  return `<div id="${id}" class="plot" role="img" aria-label="${clean(label)}"></div>`;
}
function dailyTable(rows,keys) {
  return table([t('日期','Date'),...keys.map(([,n])=>n)],rows.map(r=>`
    <tr><td><button class="linkbtn" data-day="${r.d}">${M.iso(r.d)}　${week(r.d)}${alertDetail(r.d)?' *':''}</button></td>
    ${keys.map(([k])=>`<td>${fmt(r[k],Number.isInteger(r[k])?0:1)}</td>`).join('')}</tr>`).join(''),'daily');
}
function wireDates(fn) {
  for(const b of $$('[data-day]'))b.onclick=()=>fn(b.dataset.day);
}
function note(text,kind='info') {
  return `<div class="callout">${icon(kind,21)}<div>${text}</div></div>`;
}
function caveat() {
  return `<footer><span>DIMNet-CPC v3 · ${t('估算人次，非去重人数','Estimated trips, not unique people')}</span>
  <button data-about class="linkbtn">${t('数据与方法','Data & methods')}</button></footer>`;
}
function wireCaveat(){
  for(const b of $$('[data-about]'))b.onclick=()=>navigate('about');
}
