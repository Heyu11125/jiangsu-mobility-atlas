/** Static integrity test for the self-contained export. No browser is launched.
 * node tests/offline.cjs [path/to/atlas-offline.html] */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const file=process.argv[2]||'atlas-offline.html';
const html=fs.readFileSync(file,'utf8');
const read=p=>fs.readFileSync(path.resolve(__dirname,'../web',p));
const index=read('index.html').toString();
if(process.argv.includes('--outlook'))assert(html.includes('data-start="outlook"'));
const list=[...index.matchAll(/<script src="\.\/([a-z]+\.js)" defer><\/script>/g)].map(m=>m[1]);
const inline=[...html.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)].map(m=>m[1]);
assert.equal(inline.length,list.length+1);
assert.equal(list.length,10);
assert(list.includes('outlook.js'));
assert(!/<(?:script|img)\b[^>]*\ssrc=|<link rel="stylesheet"/i.test(html.slice(0,html.indexOf('<script>'))));
assert(html.includes('<style>\n'+read('atlas.css').toString()+'\n</style>'));
assert(html.includes('data:image/svg+xml;base64,'+read('mark.svg').toString('base64')));
const header='window.ATLAS_FILES=', sep=';\nwindow.ATLAS_PUBLIC_URL=';
const i=inline[0].indexOf(sep);
assert(inline[0].startsWith(header)&&i>0&&inline[0].endsWith(';'));
const assets=JSON.parse(inline[0].slice(header.length,i));
const url=JSON.parse(inline[0].slice(i+sep.length,-1));
assert(!url||new URL(url).protocol==='https:');
const data=path.resolve(__dirname,'../web/data');
const files=fs.readdirSync(data,{recursive:true}).filter(x=>fs.statSync(path.join(data,x)).isFile())
  .map(x=>x.split(path.sep).join('/')).sort();
assert.deepEqual(Object.keys(assets).sort(),files);
for(const name of files)assert(read('data/'+name).equals(Buffer.from(assets[name],'base64')),name);
list.forEach((name,k)=>assert.equal(inline[k+1],read(name).toString().replace(/<\/script/gi,'<\\/script')));
new vm.Script(inline.join('\n'),{filename:'offline-parse-check.js'});
console.log('PASS · inline scripts, styles, icon and all '+files.length+' data files match. Share URL:',url||'(unset)');
