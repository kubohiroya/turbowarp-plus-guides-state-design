import {parse,clean,stats} from './model.mjs';
const $=id=>document.getElementById(id);
const read=async name=>{
  const r=await fetch(name);
  if(!r.ok) throw Error(name);
  return r.text();
};
const [books,loans,answers,sql]=await Promise.all([
  read('books.csv').then(parse),read('loans.csv').then(parse),
  read('answers.json').then(JSON.parse),read('library.sql')
]).catch(e=>{ $('note').textContent='教材を取得できません。再読み込みしてください。'; throw e; });
const data=clean(books,loans);
function row(id,values){
  const tr=$(id).insertRow();
  for(const value of values) tr.insertCell().textContent=value;
  return tr;
}
const index=new Map();
for(const b of books){
  index.set(b.book,b.title);
  row('books',[b.book,b.title,b.pages]);
  $('key').add(new Option(b.book,b.book));
}
function draw(sample,s){
  const X=x=>48+(x-60)*2.35,Y=y=>254-y*7.6;
  const label=(x,y,t)=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="14">${t}</text>`;
  let svg=label(26,15,'日数')+label(387,293,'ページ数');
  for(let y=0;y<=30;y+=5) svg+=`<path stroke="#ccd8de" d="M48 ${Y(y)}H425"/>`+label(26,Y(y)+5,y);
  for(const x of [80,120,160,200]) svg+=label(X(x),275,x);
  const xs=sample.map(l=>l.pages);
  const a=Math.min(...xs), b=Math.max(...xs);
  const fit=x=>s.slope*x+s.intercept;
  svg+=`<line x1="${X(a)}" y1="${Y(fit(a))}" x2="${X(b)}" y2="${Y(fit(b))}" stroke="#087865" stroke-width="3"/>`;
  for(const l of sample){
    const x=X(l.pages),y=Y(l.days);
    svg+=`<circle cx="${x}" cy="${y}" r="3.5" fill="#ac4016"/>`+label(x+(l.days%2?23:-23),y+4,l.loan);
  }
  $('plot').innerHTML=svg;
}
let cleaned=false;
function refresh(){
  const ready=cleaned;
  $('rows').replaceChildren();
  const sample=[];
  for(const l of data){
    const tr=row('rows',[l.loan,ready?l.book:l.raw.replaceAll(' ','␣'),ready?l.pages:'—',l.days??(ready?'欠損':'空欄')]);
    if(ready && (l.days===null || ($('omit').checked && l.loan==='L09') || ($('short').checked && l.pages>120))) tr.dataset.skip='';
    else sample.push(l);
  }
  if(!ready) return;
  $('note').textContent='L02の「␣b2␣」をB2に統一。L10は貸出として残し、日数は欠損とした。';
  $('analysis').hidden=false;
  const s=stats(sample);
  draw(sample,s);
  $('summary').textContent=`${s.n}件　平均 ${s.mean.toFixed(2)}日　中央値 ${s.median}日　分散 ${s.variance.toFixed(3)}日²　相関係数 ${s.r.toFixed(3)}　予測日数 ≈ ${s.slope.toFixed(4)} × ページ数 ${s.intercept<0?'−':'＋'} ${Math.abs(s.intercept).toFixed(3)}`;
  const x=Number($('pages').value);
  $('prediction').textContent=x+'ページ → '+(x*s.slope+s.intercept).toFixed(2)+'日'+($('short').checked && x>120?'（観測範囲外への外挿。信頼性に注意）':'');
}
$('clean').onclick=()=>{ cleaned=true; $('clean').disabled=true; refresh(); };
for(const id of ['short','omit','pages']) $(id).oninput=refresh;

$('note').textContent="貸出10件を読み込みました。";
refresh();
$('clean').disabled=false;
function lookup(){
  const k=$('key').value;
  $('lookup').textContent='KVSで1件取得　'+k+' → '+index.get(k)+'　貸出表と結合すると '+data.filter(l=>l.book===k).map(l=>l.loan).join('、');
  $('sql').textContent=sql.split('-- query')[1].trim().replace("'B2'","'"+k+"'");
  $('check').reset();
  $('answer').textContent='';
}
$('check').onsubmit=e=>{
  e.preventDefault();
  const expected=answers.find(a=>a[0]===$('key').value).slice(2);
  const match=['count','known','sum'].every((k,i)=>$(k).valueAsNumber===expected[i]);
  $('answer').textContent=(match?'一致！':'もう一度、検索IDと欠損の扱いを確認しよう。')+' SQLiteの結果　'+expected.join(' / ');
};
$('key').value='B2';
$('key').onchange=lookup;
lookup();
$('key').disabled=false;
$('check').querySelector('fieldset').disabled=false;
