/** Binary fixture for research/check_display.py. Pipe stdout only.
 * Ask the app for every date, city and direction, including unavailable days.
 * For each screen, a missing counterpart occupies an explicit -1 slot.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const assert = require('node:assert/strict');
const M = require('../web/metrics.js');

const read = name => fs.readFileSync(path.join(__dirname, '../web/data', name));
const data = M.ingest(JSON.parse(read('flows.json')));
const days = M.days('20200101','20251231');
const width = 366;
const expanded = process.argv.includes('--include-shanghai');
const delta = expanded ? M.expand(data, JSON.parse(read('shanghai.json'))) : null;
for (let k = 0; k < (expanded ? 28 : 26); k++) {
  const city = Math.floor(k/2);
  const dir = k%2 ? 'in' : 'out';
  const stream = zlib.gunzipSync(read('outside/'+String(k).padStart(2,'0')+'.bin'));
  const other = M.decode(stream,data.dates.length);
  const buf = Buffer.alloc(4*days.length*width,0xff);
  for (const [i,day] of days.entries()) {
    const {list,total,known} = expanded
      ? M.mapDaily(data,delta,day,city,dir,'all',other)
      : M.daily(data,day,city,dir,'all',other);
    assert.equal(known,list.length);
    assert.equal(total,known ? M.sum(list,row=>row.v) : null);
    let last = Infinity;
    for (const {j,v,share} of list) {
      assert(Number.isInteger(j) && j>=0 && j<width && j!==city);
      assert(Number.isSafeInteger(v) && v>=0 && v<=last);
      assert.equal(share,total ? v/total : null);
      const p = 4*(i*width+j);
      assert.equal(buf.readInt32LE(p),-1);
      buf.writeInt32LE(v,p);
      last = v;
    }
  }
  process.stdout.write(buf);
}
