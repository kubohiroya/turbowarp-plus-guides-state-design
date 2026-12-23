import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse,clean,stats} from '../docs/library/model.mjs';
const csv=k=>parse(fs.readFileSync('docs/library/'+k+'.csv','utf8'));
const rows=clean(csv('books'),csv('loans'));
assert.equal(rows[1].book,'B2');
assert.equal(rows[9].days,null);
for(const [sample,n,mean,median,variance,r,slope] of [
  [rows,9,64/9,4,67.654321,-.249574,-.044444],
  [rows.slice(0,8),8,4.25,4,2.4375,.930949,.0325],
  [rows.filter(l=>l.pages<=120),5,8.4,3,117.04,-.369814,-.204167]
]){
  const actual=stats(sample);
  for(const [k,v] of Object.entries({n,mean,median,variance,r,slope})) assert.ok(Math.abs(actual[k]-v)<1e-6,k);
}
