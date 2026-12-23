import {run} from './trace.mjs';
const el = id => document.getElementById(id);
let steps=[], pos=0;
function show(i) {
  pos=i;
  el('prev').disabled = i===0;
  el('end').disabled = el('next').disabled = i>=steps.length-1;
  const s=steps[i];
  el('step').value = s ? i+'/'+(steps.length-1)+'　'+s.message+'　'+
    Object.entries(s.counts).map(([k,v])=>k+v).join(' ／ ') : '';
  el('bars').replaceChildren();
  if (!s) return;
  const max=Math.max(1,...s.a.map(Math.abs));
  s.a.forEach((x,j)=>{
    const row=document.createElement('div');
    row.textContent='['+j+']　'+x;
    row.style.background='linear-gradient(to right, '+(s.indices.includes(j)?'#ffca88':'#bbe6dc')+' '+100*Math.abs(x)/max+'%, transparent 0)';
    el('bars').append(row);
  });
}
document.querySelector('form').onsubmit = event=>{
  event.preventDefault();
  try {
    const mode=document.querySelector('select').value;
    const args=[mode,JSON.parse(el('array').value),Number(el('key').value)];
    const trace=run(...args,true);
    const r=trace.result;
    if (JSON.stringify(r)!==JSON.stringify(run(...args,false).result)) throw Error('結果が異なります');
    steps=trace.steps;
    el('answer').value='観測あり・なしで一致　'+(mode==='bubble'?JSON.stringify(r.array):r.index<0?'なし':r.index+'番');
  } catch(e) {
    steps=[];
    el('answer').value=e instanceof SyntaxError?'配列を [3,1,3,2] の形で入力してください。':e.message;
  }
  show(0);
};
el('prev').onclick=()=>show(pos-1);
el('next').onclick=()=>show(pos+1);
el('end').onclick=()=>show(steps.length-1);
