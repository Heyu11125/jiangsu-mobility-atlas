/** Static preview drawn from the same map and the 1 October 2025 origin row.
 * Optional build tool. Requires @napi-rs/canvas and a Chinese font. */
'use strict';
const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs'),path=require('node:path');
const M=require('../web/metrics.js');
const geo=require('../web/data/region.json');
const data=M.expand(M.ingest(require('../web/data/flows.json')),require('../web/data/shanghai.json'));
const focus=13,record=M.daily(data,'20251001',focus,'out');
const img=createCanvas(1200,630),c=img.getContext('2d');
const accent='#67f4da',gold='#ffc27b',light='#f3fcff',dim='#97b5c4';
const pos=([x,y])=>[872+x*.124,307+y*.124];
const cities=geo.points.map(pos);
function type(value,x,y,fontSize,col=light,weight=500,align='left',halo=0){
  c.font=`${weight} ${fontSize}px "Segoe UI", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`;
  c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=col;
  if(halo){c.strokeStyle='#0f2a3d';c.lineWidth=halo;c.strokeText(value,x,y);}
  c.fillText(value,x,y);
}
function dot(x,y,r,fill,stroke){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=fill;c.fill();
  if(stroke){c.lineWidth=1.8;c.strokeStyle=stroke;c.stroke();}
}
function shape(k,fill,stroke,w){
  c.beginPath();
  for(const row of geo.layers[k]){
    for(let i=0;i<row.length;i+=2){
      const [x,y]=pos([row[i],row[i+1]]);
      if(i===0)c.moveTo(x,y);else c.lineTo(x,y);
    }
    if(fill)c.closePath();
  }
  if(fill){c.fillStyle=fill;c.fill('evenodd');}
  if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke();}
}
c.lineCap=c.lineJoin='round';
c.fillStyle='#0b2739';c.fillRect(0,0,1200,630);
shape('land','#112b3e','#214157',1);
shape('province','#1b4457','#538092',1.4);
shape('shanghai','#194a59','#70bfc0',1.5);
shape('lakes','#0b2639','#254659',.7);
shape('rivers',null,'#29608177',.9);
shape('river',null,'#071f2eee',3.5);
shape('roads',null,'#6384a32e',.6);
shape('highways',null,'#6286a737',.94);
c.strokeStyle='#8eb9c10a';c.lineWidth=1;
c.beginPath();for(let k=0;k<1200;k+=60){c.moveTo(k,0);c.lineTo(k,630);c.moveTo(0,k);c.lineTo(1200,k);}c.stroke();
const wash=c.createLinearGradient(0,0,1200,0);
wash.addColorStop(0,'#081724');wash.addColorStop(.37,'#081724fc');wash.addColorStop(.6,'#08172423');wash.addColorStop(1,'#0817240a');
c.fillStyle=wash;c.fillRect(0,0,1200,630);
const [x,y]=cities[focus];
for(const {j,v} of record.list){
  const [a,b]=cities[j], dx=a-x,dy=b-y,len=Math.hypot(dx,dy);
  const bend=(.14+Math.min(.17,Math.abs(dx)/len*.18))*(dx<0?-1:1);
  const qx=(x+a)/2+dy*bend,qy=(y+b)/2-dx*bend;
  const w=Math.sqrt(v/160000)*4.1;
  c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(qx,qy,a,b);
  c.lineWidth=2*w;c.strokeStyle='#34ddc028';c.stroke();
  c.lineWidth=w;c.strokeStyle='#5ae8d5e6';c.stroke();
  if(len>99){
    const t=.57,u=1-t, angle=Math.atan2(u*(qy-y)+t*(b-qy),u*(qx-x)+t*(a-qx));
    c.save();c.translate(u*u*x+2*u*t*qx+t*t*a,u*u*y+2*u*t*qy+t*t*b);
    c.rotate(angle);c.fillStyle=accent;c.beginPath();c.moveTo(-5,-6);c.lineTo(8,0);c.lineTo(-5,6);c.closePath();c.fill();c.restore();
  }
}
const labels='南京 无锡 徐州 常州 苏州 南通 连云港 淮安 盐城 扬州 镇江 泰州 宿迁 上海'.split(' ');
const offsets=[[-14,7],[15,6],[-15,7],[-14,5],[-13,12],[14,8],[14,7],[14,5],[14,5],[-14,4],[0,30],[0,-13],[0,-15],[22,8]];
cities.forEach(([a,b],j)=>{
  const [u,v]=offsets[j];
  const hub=j===focus,col=hub?gold:accent;
  dot(a,b,hub?24:12,hub?'#ffba6155':'#6ef3db26');
  dot(a,b,hub?12:6,col,light);
  if(hub)dot(a,b,5,'#0b2433');
  type(labels[j],a+u,b+v,hub?22:17,hub?gold:light,700,u<0?'right':u?'left':'center',5);
});
const left=60;
c.strokeStyle=accent;c.lineWidth=5;
for(let i=0;i<3;i++){
  c.beginPath();c.moveTo(left,80+i*10);c.bezierCurveTo(76,80+i*10,82,66+i*10,94,66+i*10);c.stroke();
}
dot(94,99,4,gold);
type('JIANGSU   +   SHANGHAI     /     2020 – 2025',116,91,19,accent,600);
type('江苏人口流动图谱',left-3,212,60,light,700);
type('Jiangsu Mobility Atlas',left,268,36,dim,600);
type('2025.10.01     ·     上海流向江苏 13 市',left,370,21,light,500);
type((record.total/10000).toFixed(2),left-2,456,76,gold,700);
type('万人次（估算）',left+c.measureText((record.total/10000).toFixed(2)).width+17,452,22,light,500);
const daily=data.byYear['2025'].filter(d=>data.count[d]===data.edges).map(d=>[d,M.daily(data,d,focus,'out').total]);
const peak=Math.max(...daily.map(x=>x[1]));
let last,marker;
c.beginPath();
for(const [d,v] of daily){
  const px=left+(M.span('20250101',d)-1)*1.31,py=549-v/peak*56;
  if(!last||M.span(last,d)>2)c.moveTo(px,py);else c.lineTo(px,py);
  if(d==='20251001')marker=[px,py];
  last=d;
}
c.lineWidth=1.9;c.strokeStyle=accent;c.stroke();
dot(...marker,5,gold,'#091824');
type('DIMNet-CPC v3  ·  Xu et al.  /  CC BY 4.0     +     Natural Earth',left,596,15,dim,500);
type('Heyu11125',1150,596,17,'#b8d8e4',600,'right');
fs.writeFileSync(path.join(__dirname,'../web/cover.png'),img.toBuffer('image/png'));
