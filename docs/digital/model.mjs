// Fixed-size monochrome and mono PCM examples. Headers are excluded throughout.
export function quantize(values, bits) {
  const max = 2 ** bits - 1;
  const codes = Uint8Array.from(values, x => Math.round(x * max));
  const restored = Float32Array.from(codes, c => c / max);
  return {codes, restored, bytes: Math.ceil(values.length * bits / 8)};
}

export function error(a, b) {
  return Math.sqrt(a.reduce((sum, x, i) => sum + (x - b[i]) ** 2, 0) / a.length);
}

// Pack each run as two bytes [length, code], with length in 1..255.
export function runs(codes) {
  const data = [];
  for (let i = 0; i < codes.length;) {
    let n = 1;
    while (n < 255 && codes[i+n] === codes[i]) n++;
    data.push(n, codes[i]);
    i += n;
  }
  return Uint8Array.from(data);
}

export function audio(rate, bits, silent) {
  const hz = 48000;
  const stride = hz / rate;
  const ref = Float32Array.from({length: hz}, (_,i) => {
    const phase = 2 * Math.PI * i / hz;
    return silent && i >= hz/4 ? 0 : .6*Math.sin(440*phase) + .3*Math.sin(3100*phase);
  });
  const samples = Array.from({length:rate}, (_,i) => (ref[i*stride]+1)/2);
  const pcm = quantize(samples,bits);
  const held = Float32Array.from(ref, (_,i) => 2*pcm.restored[Math.floor(i/stride)]-1);
  return {ref,held,bytes:pcm.bytes,compressed:runs(pcm.codes).length,rmse:error(ref,held)};
}

export function adder(a,b,carry) {
  const p = a ^ b;
  return {sum:p ^ carry, carry:(a & b) | (p & carry)};
}

export function trace(a,b) {
  if (![a,b].every(x => Number.isInteger(x) && x >= 0 && x < 16)) throw Error('0〜15の整数を二つ入力してください。');
  const rows = [];
  let r = 0, carry = 0;
  for (let i=0; i<4; i++) {
    const x = (a>>i)&1, y = (b>>i)&1;
    const out = adder(x,y,carry);
    rows.push([i,x,y,carry,out.sum,out.carry]);
    r |= out.sum << i;
    carry = out.carry;
  }
  return {rows, states:[
    ['READY',1,0,0,[a,b,0]], ['LOAD 1',2,a,0,[a,b,0]],
    ['ADD 2',3,r,carry,[a,b,0]], ['STORE 3',4,r,carry,[a,b,r]],
    ['HALT',5,r,carry,[a,b,r]]
  ]};
}
