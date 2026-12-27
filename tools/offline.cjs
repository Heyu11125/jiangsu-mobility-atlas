/** Pack the static atlas as one UTF-8 HTML. No external runtime dependencies. */
'use strict';
const fs=require('node:fs'), path=require('node:path');
const root=path.resolve(__dirname,'../web');
const get=p=>fs.readFileSync(path.join(root,p));
const text=p=>get(p).toString('utf8');
const target=path.resolve(process.argv[2]||'atlas-offline.html');
const url=process.argv[3]||'';
if(url&&new URL(url).protocol!=='https:')throw new Error('Pass an HTTPS sharing URL or omit it');
if(target===path.join(root,'index.html'))throw new Error('Use a separate output path');
const assets={};
for(const p of fs.readdirSync(path.join(root,'data')).sort()){
  if(p.endsWith('.json'))assets[p]=get('data/'+p).toString('base64');
}
for(let k=0;k<28;k++){
  const name='outside/'+String(k).padStart(2,'0')+'.bin';
  assets[name]=get('data/'+name).toString('base64');
}
let html=text('index.html');
if(process.argv[4]==='--outlook')html=html.replace('<html lang="zh-CN">','<html lang="zh-CN" data-start="outlook">');
else if(process.argv.length>4)throw Error('Expected an optional --outlook after the sharing URL');
const scripts=[...html.matchAll(/<script src="\.\/([a-z]+\.js)" defer><\/script>/g)].map(m=>m[1]);
const escape=x=>x.replace(/<\/script/gi,'<\\/script');
const inline=content=>'<script>\n'+escape(content)+'\n</script>';
const bootstrap='window.ATLAS_FILES='+JSON.stringify(assets)+';\nwindow.ATLAS_PUBLIC_URL='+JSON.stringify(url)+';';
const all=[bootstrap,...scripts.map(s=>text(s))].map(inline).join('\n');
html=html.replace(/<script src="\.\/[a-z]+\.js" defer><\/script>\s*/g,'')
  .replace('./mark.svg','data:image/svg+xml;base64,'+get('mark.svg').toString('base64'))
  .replace(/<link rel="stylesheet" href="\.\/atlas\.css">/,()=>'<style>\n'+text('atlas.css')+'\n</style>')
  .replace('</body>',()=>all+'\n</body>');
if(Object.keys(assets).length!==44||scripts.length!==10||html.includes('src="./'))throw Error('Review the list of assets');
fs.mkdirSync(path.dirname(target),{recursive:true});
fs.writeFileSync(target,html);
console.log(Object.keys(assets).length,'data assets,',scripts.length,'scripts,',Buffer.byteLength(html),'bytes');
