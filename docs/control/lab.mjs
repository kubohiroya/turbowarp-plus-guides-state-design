import {samples,lamp,adjust,parseCounts,simulate} from './model.mjs';
const el=id=>document.getElementById(id);
const num=id=>Number(el(id).value);
function record(text) {
  const row=document.createElement('li');
  row.textContent=text;
  el('records').append(row);
}
let state=0,changes=0,history=[];
function display(value) {
  el('lamp').classList.toggle('on',!!state);
  el('lamp').textContent=value+'　'+(state?'点灯':'消灯')+'　切替 '+changes+' 回';
}
function reset() {
  state=changes=0;
  history=[];
  const t=num('threshold'), b=num('band');
  el('t').textContent=t;
  el('b').textContent=b;
  el('rule').textContent=(t-b)+' 未満で点灯、'+(t+b)+' を超えると消灯。境界上・境界の間・欠測時は維持。';
  el('step').disabled=el('all').disabled=false;
  el('history').textContent='';
  display('初期状態');
}
function sample(reading) {
  const next=lamp(state,reading,num('threshold'),num('band'));
  if(next!==state) changes++;
  state=next;
  display(reading==null?'欠測':'明るさ '+reading);
}
function step() {
  if(history.length>=samples.length) return;
  sample(samples[history.length]);
  history.push(state);
  el('history').textContent='模擬 '+history.length+'回目　'+history.join(' ');
  if(history.length===samples.length) {
    el('step').disabled=el('all').disabled=true;
    record('模擬照明　しきい値'+num('threshold')+' 幅'+num('band')+'　'+history.join(' ')+'　切替'+changes+'回');
  }
}
el('threshold').oninput=el('band').oninput=el('reset').onclick=reset;
el('step').onclick=step;
el('all').onclick=()=>{while(history.length<samples.length) step();};
reset();

const video=el('video');
const frame=document.createElement('canvas');
frame.width=32;
frame.height=24;
const sensor=frame.getContext('2d',{willReadFrequently:true});
let generation=0,timer,stats;
function stopCamera(message) {
  generation++;
  clearInterval(timer);
  video.srcObject?.getTracks().forEach(track=>track.stop());
  video.srcObject=null;
  if(stats?.n) {
    record('カメラ入力　しきい値'+num('threshold')+' 幅'+num('band')+'　有効'+stats.n+
      '回　欠測'+stats.missing+'回　範囲'+stats.min+'〜'+stats.max+'　切替'+changes+'回');
  }
  stats=null;
  el('camera').textContent=message;
  for(const id of ['threshold','band','reset','start']) el(id).disabled=false;
  el('stop').disabled=true;
  reset();
}
function readCamera() {
  let value=null;
  const track=video.srcObject?.getVideoTracks()[0];
  if(!track || track.readyState==='ended') return stopCamera('カメラ切断');
  if(!track.muted && video.readyState>=2) {
    try {
      sensor.drawImage(video,0,0,32,24);
      const pixels=sensor.getImageData(0,0,32,24).data;
      let total=0;
      for(let i=0;i<pixels.length;i+=4) total+=pixels[i]+pixels[i+1]+pixels[i+2];
      value=Math.round(100*total/(32*24*3*255));
    } catch { value=null; }
  }
  if(value==null) stats.missing++;
  else {
    stats.n++;
    stats.min=Math.min(stats.min,value);
    stats.max=Math.max(stats.max,value);
  }
  sample(value);
  el('camera').textContent='カメラ計測中　'+el('lamp').textContent;
}
el('start').onclick=async()=>{
  const token=++generation;
  reset();
  for(const id of ['threshold','band','step','all','reset','start']) el(id).disabled=true;
  el('stop').disabled=false;
  el('camera').textContent='許可を確認中';
  try {
    const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});
    if(token!==generation) {
      stream.getTracks().forEach(track=>track.stop());
      return;
    }
    video.srcObject=stream;
    await video.play();
    if(token!==generation) return;
    stats={n:0,min:100,max:0,missing:0};
    timer=setInterval(readCamera,500);
    readCamera();
  } catch {
    if(token===generation) stopCamera('利用できません。カメラ未計測。端末タイマーを試してください。');
  }
};
el('stop').onclick=()=>stopCamera('停止しました');
function release() {
  if(!el('stop').disabled) stopCamera('ページを離れたため停止しました');
}
document.addEventListener('visibilitychange',()=>{if(document.hidden) release();});
window.addEventListener('pagehide',release);

el('measure').onclick=async()=>{
  const ctx=el('load').getContext('2d',{willReadFrequently:true});
  const budget=num('budget'), readings=[];
  let count=2048;
  el('measure').disabled=el('budget').disabled=true;
  try {
    for(let i=0;i<8;i++) {
      await new Promise(requestAnimationFrame);
      const start=performance.now();
      ctx.clearRect(0,0,480,120);
      ctx.fillStyle='#72e3bf';
      for(let j=0;j<count;j++) {
        const index=(j*113)%57600;
        ctx.fillRect(index%480,Math.floor(index/480),1,1);
      }
      ctx.getImageData(0,0,1,1);
      const ms=performance.now()-start;
      readings.push(count+'点　'+ms.toFixed(2)+' ms');
      count=adjust(count,ms,budget);
      el('measured').textContent=readings.join('\n');
    }
    record('端末タイマー　目標'+budget+' ms　'+readings.join(' ／ '));
  } finally {
    el('measure').disabled=el('budget').disabled=false;
  }
};

function trial(save) {
  const p=num('prob'),cap=num('capacity'),n=num('trials'),pair=el('group').value==='pair';
  const {first,mean}=simulate(p,cap,n,pair);
  const counts=parseCounts(el('counts').value);
  let summary='モデル　p='+p+'　'+(pair?'ペア':'独立')+'　受付'+cap+'　'+n+'試行　平均 '+mean.toFixed(2)+'人';
  if(counts) {
    const actual=counts.reduce((a,b)=>a+b,0)/counts.length;
    summary+='\n観察値（手入力） '+counts.join(' ')+'　平均 '+actual.toFixed(2)+'人　実測−モデル '+(actual-mean).toFixed(2)+'人';
  } else summary+='\n現地の列は未実測';
  el('result').textContent=summary;
  el('plot').replaceChildren(...first.history.map((x,i)=>{
    const bar=document.createElement('div');
    bar.style.height=(x*80/Math.max(1,first.peak))+'%';
    const value=document.createElement('span'),time=document.createElement('small');
    value.textContent=x;
    time.textContent=i+1;
    bar.append(value,time);
    return bar;
  }));
  el('plot').setAttribute('aria-label','第1試行の各分末の待ち人数 '+first.history.join('、'));
  el('steps').textContent='横軸は1〜12分。棒は第1試行の待ち人数。到着人数は順に '+first.arrivals.join('、')+'。';
  if(save) record(summary+'　第1試行の列 '+first.history.join(' '));
}
function refresh(save) {
  try { trial(save); }
  catch(e) {
    el('result').textContent=e.message;
    el('plot').replaceChildren();
    el('plot').removeAttribute('aria-label');
    el('steps').textContent='';
  }
}
for(const id of ['prob','capacity','group','trials','counts']) el(id).oninput=()=>refresh(false);
el('run').onclick=()=>refresh(true);
refresh(false);

el('save').onclick=()=>{
  if(!el('stop').disabled) stopCamera('記録のため停止しました');
  const rows=Array.from(el('records').children,row=>row.textContent);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([['上映会の照明と入場列',...rows,'考察',el('notes').value].join('\n')],{type:'text/plain;charset=utf-8'}));
  a.download='control.txt';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
