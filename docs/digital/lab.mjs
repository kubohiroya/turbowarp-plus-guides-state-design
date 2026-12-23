import {adder,trace,quantize,error,audio} from './model.mjs';
const el = id => document.getElementById(id);
const val = id => el(id).valueAsNumber ?? Number(el(id).value);
const bits = n => n.toString(2).padStart(8,'0');
function encode() {
  const bytes = new TextEncoder().encode(el('word').value);
  el('encoded').textContent = bytes.length+' バイト　'+Array.from(bytes,bits).join(' ');
}
el('word').oninput = encode;
encode();

const gray = Float32Array.from({length:64*32},(_,i) => {
  const x=i%64, y=Math.floor(i/64);
  return (x-42)**2+(y-16)**2<110 ? .62 : x/63;
});
function draw(id,data) {
  const ctx=el(id).getContext('2d');
  const img=ctx.createImageData(64,32);
  data.forEach((x,i) => img.data.set([255*x,255*x,255*x,255],4*i));
  ctx.putImageData(img,0,0);
}
draw('ref',gray);
function image() {
  const depth=val('depth'), q=quantize(gray,depth);
  draw('quant',q.restored);
  el('size').textContent=2**depth+' 階調　'+q.bytes+' バイト　明るさの誤差 '+error(gray,q.restored).toFixed(4);
}
el('depth').onchange=image;
image();

let wave,context,source;
function sound() {
  source?.stop();
  wave=audio(val('rate'),val('pcm'),el('silence').checked);
  el('bytes').textContent='PCM '+wave.bytes+' バイト → 連長圧縮 '+wave.compressed+
    ' バイト　復元波形の誤差 '+wave.rmse.toFixed(4);
  const canvas=el('wave'), ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  for (const [data,color] of [[wave.ref,'#235287'],[wave.held,'#bd4a16']]) {
    ctx.strokeStyle=color;
    ctx.beginPath();
    for(let i=0;i<240;i++) ctx.lineTo(i*3,90-data[i]*82);
    ctx.stroke();
  }
}
for (const key of ['rate','pcm','silence']) el(key).onchange=sound;
for (const key of ['original','sampled']) el(key).onclick=async()=>{
  try {
    context ??= new AudioContext();
    await context.resume();
    source?.stop();
    const buffer=context.createBuffer(1,48000,48000);
    buffer.copyToChannel(key==='original'?wave.ref:wave.held,0);
    source=context.createBufferSource();
    source.buffer=buffer;
    const gain=context.createGain();
    gain.gain.value=.1;
    source.connect(gain).connect(context.destination);
    source.start();
  } catch {
    el('audio-note').textContent='音声再生を利用できません。波形と誤差で比較してください。';
  }
};
sound();

function table(id,rows) {
  el(id).replaceChildren(...rows.map(row=>{
    const tr=document.createElement('tr');
    for (const value of row) {
      const td=document.createElement('td');
      td.textContent=value;
      tr.append(td);
    }
    return tr;
  }));
}
table('truth',Array.from({length:8},(_,i)=>{
  const x=i>>2,y=(i>>1)&1,c=i&1,o=adder(x,y,c);
  return [x,y,c,x&y,x|y,x^y,o.sum,o.carry];
}));
let step=0;
function show(target) {
  try {
    const a=val('a'),b=val('b'),t=trace(a,b);
    step=Math.min(4,Math.max(0,target));
    table('add',t.rows);
    table('cpu',t.states.slice(0,step+1));
    el('state').textContent=bits(a).slice(-4)+' ＋ '+bits(b).slice(-4)+'　'+t.states[step][0];
    el('back').disabled=!step;
    el('next').disabled=step===4;
  } catch(e) {
    el('state').textContent=e.message;
    table('add',[]); table('cpu',[]);
    el('back').disabled=el('next').disabled=true;
  }
}
el('next').onclick=()=>show(step+1);
el('back').onclick=()=>show(step-1);
el('reset').onclick=()=>show(0);
el('a').oninput=el('b').oninput=()=>show(0);
show(0);
