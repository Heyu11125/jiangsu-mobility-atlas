/* Regional overview. Geometry is a clipped, simplified Natural Earth extract.
   The quadratic arcs encode direction, never actual routes. */
'use strict';
function frame(){
  const plane=$('plane'), rect=plane.getBoundingClientRect();
  const w=rect.width,h=rect.height, compact=mobileMap();
  const left=compact||mapExpanded?0:$('panel').getBoundingClientRect().right-rect.left+8;
  const bottom=compact&&!mapExpanded?h:$('player').getBoundingClientRect().top-rect.top;
  const top=$('scopebar').getBoundingClientRect().bottom-rect.top;
  const safeW=w-left;
  const cx=left+safeW*.493, cy=top+(bottom-top)*.49;
  const scale=Math.min((safeW-(compact?24:66))/5140, (bottom-top-(compact?8:18))/4430);
  const k=Math.max(.027,scale)*camera.z;
  return {w,h,compact,top,bottom,left,cx,cy,k,safeW,
    xy:([a,b])=>[cx+camera.x+a*k,cy+camera.y+b*k]};
}
function redrawMap() {
  if(S.view!=='map'||!$('atlas')||!mapRecord)return;
  const f=frame();if(!f.w||!f.h)return;
  drawTerrain(f);drawRoutes(f);drawSpark();
}
function geoPaths() {
  if(db.geometry)return db.geometry;
  const geometry={};
  for(const [key,lines] of Object.entries(db.geo.layers)){
    const path=new Path2D();
    for(const flat of lines){
      path.moveTo(flat[0],flat[1]);
      for(let j=2;j<flat.length;j+=2)path.lineTo(flat[j],flat[j+1]);
      if(['land','province','shanghai','lakes'].includes(key))path.closePath();
    }
    geometry[key]=path;
  }
  return db.geometry=geometry;
}
function drawTerrain(f) {
  const {w,h,cx,cy,k,left,compact,top,bottom,xy}=f;
  const dark=S.theme==='dark', external=!isRegional();
  const px=Math.min(2,devicePixelRatio||1);
  const key=[w,h,cx,cy,k,camera.x,camera.y,px,S.theme,S.lang,S.scope].join(':');
  if(background===key)return;
  background=key;
  const canvas=$('base'),c=canvas.getContext('2d');
  canvas.width=Math.round(w*px);canvas.height=Math.round(h*px);c.setTransform(px,0,0,px,0,0);
  const color=(a,b)=>dark?a:b;
  const bg=c.createRadialGradient(cx,cy,1,cx,cy,Math.max(w,h)*.83);
  bg.addColorStop(0,color('#0b3042','#cfedfa'));bg.addColorStop(1,color('#061726','#badcec'));
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  c.save();
  c.translate(cx+camera.x,cy+camera.y);c.scale(k,k);
  c.lineJoin='round';c.lineCap='round';
  const path=geoPaths();
  function paint(layer,fill,stroke,width) {
    if(fill){c.fillStyle=fill;c.fill(path[layer],'evenodd');}
    if(stroke){c.lineWidth=width/k;c.strokeStyle=stroke;c.stroke(path[layer]);}
  }
  c.globalAlpha=external?.27:1;
  paint('land',color('#102635','#e2ecee'),color('#2c4958','#bccfd3'),1.05);
  c.shadowBlur=24;c.shadowColor=color('rgba(71,208,220,.27)','rgba(29,123,150,.19)');
  const land=c.createLinearGradient(-1500,-2150,1600,2000);
  land.addColorStop(0,color('#1b4053','#f2faf7'));land.addColorStop(1,color('#15425a','#f5fcfc'));
  paint('province',land,null);c.shadowBlur=0;
  const sh=S.scope==='delta';
  paint('shanghai',sh?color('#1a4d5c','#deefea'):color('#102635','#e2ecee'),null);
  c.save();
  c.beginPath();
  const clip=new Path2D();clip.addPath(path.land);clip.addPath(path.province);clip.addPath(path.shanghai);c.clip(clip,'evenodd');
  paint('roads',null,color('rgba(121,170,191,.105)','rgba(105,150,152,.14)'),.6);
  paint('highways',null,color('rgba(134,181,201,.165)','rgba(111,160,162,.24)'),.8);
  c.restore();
  paint('lakes',color('#092434','#badfec'),color('#244554','#b6d9e9'),.7);
  paint('rivers',null,color('#0b2c41','#b1d7e7'),1.2);
  paint('river',null,color('#092639','#abd8e9'),Math.min(8,3.2*Math.sqrt(camera.z)));
  paint('province',null,color('#5792a2','#71aeb2'),1.13);
  paint('shanghai',null,sh?color('#74b9be','#519d9d'):color('#2c4958','#bccfd3'),1.1);
  c.restore();
  if(external){
    c.fillStyle=color('rgba(6,23,35,.76)','rgba(240,250,252,.88)');c.fillRect(0,0,w,h);
    return;
  }
  // Subtle graticule. Whole degree meridians and parallels align with the projection.
  c.save();c.lineWidth=.7;c.strokeStyle=color('#a3d6e012','#47869819');
  c.beginPath();
  for(let lon=106;lon<135;lon++){
    const x=xy([(lon-119.18)*840,0])[0];
    c.moveTo(x,0);c.lineTo(x,h);
  }
  for(let lat=22;lat<44;lat++){
    const y=xy([0,(32.95-lat)*1000])[1];
    c.moveTo(0,y);c.lineTo(w,y);
  }
  c.stroke(); c.restore();
  function place(zh,en,lon,lat,kind='province'){
    const [x,y]=xy([(lon-119.18)*840,(32.95-lat)*1000]);
    if(x<=left+10||x>=w-12||y<top-3||y>bottom+12)return;
    const water=kind==='water';
    c.fillStyle=kind==='place'?color('#83a4b5','#627e88'):water?color('#54879a','#699bac'):color('#7996a6','#7b999f');
    c.textAlign='center';c.textBaseline='middle';
    c.font=`${kind==='place'?450:530} ${compact?12:kind==='place'?13:water?15:16}px "Segoe UI","Microsoft YaHei",sans-serif`;
    c.fillText(t(zh,en),x,y);
  }
  if(!compact){
    place('安  徽  省','A N H U I',116.48,32.31);
    place('山  东  省','S H A N D O N G',117.94,35.05);
    place('浙  江  省','Z H E J I A N G',118.86,30.77);
    place('黄   海','YELLOW SEA',122.1,33.8,'water');
    if(!sh)place('上海','Shanghai',121.55,31.18,'place');
    place('合肥','Hefei',117.27,31.83,'place');
    place('蚌埠','Bengbu',117.38,32.94,'place');
    if(camera.z>1.35){place('太湖','Taihu',120.19,31.16,'water');place('洪泽湖','Hongze',118.69,33.28,'water');}
  }
  $('plus').disabled=camera.z>=3.65;$('minus').disabled=camera.z<=.8;
}
const projectCity=(f,i)=>f.xy(db.geo.points[i]);
const routeWidth=v=>1+4.6*Math.sqrt(Math.max(0,v)/250000);
function drawRoutes(f=frame()){
  if(!mapRecord||!$('routes')||S.view!=='map')return;
  const panel=$('routes'),focus=document.activeElement?.closest?.('#routes [data-node]')?.dataset.node;
  const key=mapHover>=0?mapHover:S.selected;
  if(!isRegional()){drawBands(f,key);return;}
  const {w,h,compact,bottom,left}=f;
  const dark=S.theme==='dark',inward=S.dir==='in',accent=mapColor();
  const core=dark?(inward?'#6beadc':'#ffc17a'):(inward?'#067a78':'#d75d12');
  const halo=dark?'#113044':'#eff9f9', ink=dark?'#f3fbff':'#173947';
  const [x,y]=projectCity(f,S.city);
  const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paths='', nodes='',tooltip='';
  const pts=db.geo.points.slice(0,S.scope==='delta'?14:13).map(p=>f.xy(p));
  const rows=mapRecord.list, locked=rows.find(r=>r.j===key);
  const defs=`<defs><radialGradient id="pulse"><stop stop-color="${core}" stop-opacity=".67"/><stop offset="1" stop-color="${core}" stop-opacity="0"/></radialGradient></defs>`;
  const effect=`<circle cx="${x}" cy="${y}" r="40" fill="url(#pulse)" opacity=".55"/>`;
  for(const r of [...rows].reverse()){
    const [a,b]=pts[r.j], dx=a-x,dy=b-y,len=Math.hypot(dx,dy);
    if(!len||!r.v)continue;
    const sign=dx<0?-1:1;
    const bend=(.14+Math.min(.17,Math.abs(dx)/len*.18))*sign;
    const qx=(x+a)/2+dy*bend,qy=(y+b)/2-dx*bend;
    const path=inward?`M${a},${b}Q${qx},${qy} ${x},${y}`:`M${x},${y}Q${qx},${qy} ${a},${b}`;
    const active=r.j===key, width=routeWidth(r.v)*(compact?.73:1);
    const opacity=locked&&!active?.16:active?1:.53+.44*Math.min(1,width/5.6);
    const weight=width+(active?1.5:0);
    const line=active?core:accent;
    const u=.63, tx=x*(1-u)**2+2*qx*u*(1-u)+a*u*u,ty=y*(1-u)**2+2*qy*u*(1-u)+b*u*u;
    const deg=Math.atan2((1-u)*(qy-y)+u*(b-qy),(1-u)*(qx-x)+u*(a-qx))*180/Math.PI+(inward?180:0);
    paths+=`<g data-line="${r.j}" opacity="${opacity}"><path d="${path}" stroke="transparent" stroke-width="15" fill="none" pointer-events="stroke"/>
      <path d="${path}" fill="none" stroke="${line}" stroke-width="${weight+7}" stroke-opacity=".095"/>
      <path d="${path}" fill="none" stroke="${line}" stroke-width="${weight}" stroke-linecap="round"/>`;
    if(len>(compact?48:62))paths+=`<path d="M-5.5,-4.6 5.5,0 -5.5,4.6 -3,0Z" fill="${line}" transform="translate(${tx},${ty}) rotate(${deg}) scale(${Math.min(1.34,.75+weight*.115)})"/>`;
    if(motion&&len>44&&(!locked||active))paths+=`<circle r="${Math.min(3.1,weight*.43+.72)}" fill="${dark?'#fff':'#dcffff'}" stroke="${line}" stroke-width=".65"><animateMotion dur="${(2+len/230).toFixed(2)}s" begin="-${(r.j*.341).toFixed(2)}s" repeatCount="indefinite" path="${path}"/></circle>`;
    paths+='</g>';
  }
  const size=compact?(S.lang==='en'?12:13.5):S.lang==='en'?14.5:16.5;
  const taken=pts.map(([a,b],i)=>[a,b,i===S.city?13:7,i===S.city?13:7]);
  const bounds=$('plane').getBoundingClientRect();
  for(const id of ['legend','maptools','attribution']){
    const rect=$(id).getBoundingClientRect();
    taken.push([rect.x+rect.width/2-bounds.x,rect.y+rect.height/2-bounds.y,rect.width/2,rect.height/2]);
  }
  const fits=([a,b,ww,hh])=>a-ww>left+3&&a+ww<w-4&&b-hh>f.top-4&&b+hh<bottom-4&&
    !taken.some(([p,q,u,v])=>Math.abs(p-a)<ww+u+1&&Math.abs(q-b)<hh+v+1);
  const pref=['W','E','W','W','E','E','E','E','E','W','S','N','N','E'];
  const order=[...new Set([S.city,13,9,10,11,3,1,4,2,6,12,7,8,5,0])].filter(i=>i<pts.length);
  for(const i of order){
    const [a,b]=pts[i],center=i===S.city,active=i===key,r=rows.find(z=>z.j===i);
    if(a<left-80||a>w+80||b< -45||b>bottom+55)continue;
    const radius=center?9.5:r?Math.min(9,3.4+routeWidth(r.v)*.8):3.4;
    const rr=radius*(compact?.83:1);
    const label=city(i),font=size+(center?1:0);
    const hW=(label.length*font*(S.lang==='zh'?.51:.29))+(center?11:2);
    const hH=font/2+(center?5:1.5),gap=rr+(center?9:5),hx=hW+gap,hy=hH+gap;
    const slots={W:[-hx,0],E:[hx,0],N:[0,-hy],S:[0,hy],NW:[-hx+3,-hy+5],NE:[hx-3,-hy+5],SW:[-hx+3,hy-5],SE:[hx-3,hy-5]};
    const positions=Array.from(new Set([pref[i],...Object.keys(slots)])).map(k=>[a+slots[k][0],b+slots[k][1],hW,hH]);
    let pos=positions.find(fits);
    // Tight clusters around Zhenjiang may need a short leader, especially on phones.
    if(!pos&&a>left&&a<w&&b>f.top-15&&b<bottom){
      const options=[];
      for(let dx=-4;dx<=4;dx++)for(let dy=-4;dy<=4;dy++){
        const u=dx*12, v=dy*10, item=[a+u,b+v,hW,hH];
        if(!fits(item))continue;
        const cost=Math.hypot(u,v)+.2*Math.hypot(item[0]-positions[0][0],item[1]-positions[0][1]);
        options.push([cost,item]);
      }
      pos=options.sort((a,b)=>a[0]-b[0])[0]?.[1];
      if(pos){
        const dx=pos[0]-a,dy=pos[1]-b;
        const scale=1-Math.min(hW/(Math.abs(dx)||1),hH/(Math.abs(dy)||1));
        paths+=`<path d="M${a},${b}L${a+dx*scale},${b+dy*scale}" fill="none" stroke="${ink}" opacity=".58" stroke-width="1" pointer-events="none"/>`;
      }
    }
    if(!pos&&center)pos=positions[0];
    const tint=center||active?core:r?accent:(dark?'#7398ab':'#66828a');
    const visible=a>left&&a<w&&b>0&&b<bottom;
    const title=label+(r?' · '+fmt(r.v)+' '+t('人次','trips'):'')+' · '+(center?t('中心城市','Focus city'):t('切换中心城市','Set as focus'));
    nodes+=`<g data-node="${i}" role="button" aria-label="${clean(title)}" tabindex="${visible&&!center?0:-1}" opacity="${!center&&locked&&!active?.62:1}">
      <circle cx="${a}" cy="${b}" r="${rr+7}" fill="transparent"/>
      <circle cx="${a}" cy="${b}" r="${rr+(center?8:4)}" fill="${tint}" fill-opacity="${center?.22:.14}" stroke="${tint}" stroke-opacity="${center?.64:.12}"/>
      <circle cx="${a}" cy="${b}" r="${rr}" fill="${tint}" stroke="${dark?'#f5ffff':'#fff'}" stroke-width="${center?2.5:1.55}"/>`;
    if(center)nodes+=`<circle cx="${a}" cy="${b}" r="3.1" fill="${dark?'#172936':'white'}"/>`;
    if(pos){
      const [lx,ly]=pos;taken.push(pos);
      if(center)nodes+=`<rect x="${lx-hW}" y="${ly-hH}" width="${hW*2}" height="${hH*2}" fill="${core}" rx="7"/>`;
      nodes+=`<text x="${lx}" y="${ly+.6}" text-anchor="middle" dominant-baseline="central" font-size="${font}" font-weight="${center?750:600}" fill="${center?(dark?'#142636':'white'):active?core:ink}" stroke="${center?'none':halo}" stroke-linejoin="round" stroke-width="4.8" paint-order="stroke">${clean(label)}</text>`;
    }
    nodes+='</g>';
  }
  if(locked&&mapHover<0){
    const [a,b]=pts[locked.j];
    const tw=S.lang==='zh'?156:184;
    const lx=cap(a,left+tw/2+6,w-tw/2-10),ly=cap(b-68>f.top?b-51:b+55,f.top+25,bottom-30);
    tooltip=`<g pointer-events="none" transform="translate(${lx} ${ly})"><rect x="${-tw/2}" y="-25" width="${tw}" height="50" rx="9" fill="#091b29" stroke="#426477"/><text y="-5" text-anchor="middle" fill="#fff" font-size="14" font-weight="600">${clean(city(locked.j))}　${pct(locked.share)}</text><text y="14" text-anchor="middle" fill="#a6c7d5" font-size="13">${fmt(locked.v)} ${t('估算人次','est. trips')}</text></g>`;
  }
  panel.innerHTML=defs+effect+paths+nodes+tooltip;
  if(focus!=null)panel.querySelector('[data-node="'+focus+'"]')?.focus({preventScroll:true});
  $('legend').innerHTML=`<span>${t('估算人次','Est. trips')}</span>${[10000,100000,250000].map(v=>`<span><i style="height:${routeWidth(v)}px"></i>${S.lang==='en'?v/1000+'k':v/10000+'万'}</span>`).join('')}`;
}
