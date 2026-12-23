import assert from 'node:assert/strict';
import {samples,lamp,line,parseCounts,simulate,adjust} from '../docs/control/model.mjs';
for (const [b,expected] of [[0,'1101100010'],[5,'1111110010']]) {
  let state=0;
  assert.equal(samples.map(x=>state=lamp(state,x,50,b)).join(''),expected);
}
for (const v of [45,55,null,NaN,-1,101]) for(const s of [0,1]) assert.equal(lamp(s,v,50,5),s);
assert.deepEqual(line([2,2,0,0],1),{history:[1,2,1,0],mean:1,peak:2});
assert.equal(parseCounts(''),null);
assert.throws(()=>parseCounts('1 2'));
assert.throws(()=>parseCounts('1 2 3 4 5 6 7 8 9 10 11 -1'));
assert.equal(parseCounts('1 2 3 4 5 6 7 8 9 10 11 12')[11],12);
for(const grouped of [true,false]){
  assert.equal(simulate(1,1,100,grouped).mean,6.5);
  assert.equal(simulate(.75,2,100,grouped).mean,0);
  assert.deepEqual(simulate(.5,1,1,grouped).first,simulate(.5,1,1000,grouped).first);
  console.log(grouped,simulate(.5,1,1000,grouped).mean);
}
assert.equal(adjust(128,10,1),128);
assert.equal(adjust(16384,0,1),16384);
assert.equal(adjust(2048,3,2),1024);
