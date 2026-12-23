import assert from 'node:assert/strict';
import {trace, adder, quantize, runs, audio} from '../docs/digital/model.mjs';
for(let a=0;a<2;a++) for(let b=0;b<2;b++) for(let c=0;c<2;c++){
  const x=adder(a,b,c);
  assert.equal(x.sum+2*x.carry,a+b+c);
}
for(let a=0;a<16;a++) for(let b=0;b<16;b++){
  const {states}=trace(a,b);
  assert.equal(states[1][2],a);
  assert.equal(states[2][4][2],0);
  assert.deepEqual(states[4],['HALT',5,(a+b)%16,+(a+b>=16),[a,b,(a+b)%16]]);
}
for(const x of [-1,16,1.5,NaN]) assert.throws(()=>trace(x,1));
for (const depth of [1,2,4,8]){
  const q=quantize(new Float32Array(2048),depth);
  assert.equal(q.bytes,256*depth);
}
const original=[1,1,2,...Array(512).fill(3)];
const encoded=runs(original), restored=[];
for(let i=0;i<encoded.length;i+=2) restored.push(...Array(encoded[i]).fill(encoded[i+1]));
assert.deepEqual(restored,original);
for(const hz of [4000,8000,16000,48000]) for(const depth of [2,4,8]){
  const sound=audio(hz,depth,false);
  assert.equal(sound.bytes,hz*depth/8);
  assert.ok(Number.isFinite(sound.rmse));
}
const tone=audio(8000,8,false), quiet=audio(8000,8,true);
assert.ok(tone.compressed>tone.bytes && quiet.compressed<quiet.bytes);
console.log('8 adder rows, 256 programs, PCM, quantization and run round-trip passed');
