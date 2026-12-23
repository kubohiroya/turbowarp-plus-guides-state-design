// These two fixed classroom files have no quoted fields.
export function parse(text) {
  const [head,...rows]=text.trimEnd().split(/\r?\n/);
  return rows.map(row=>Object.fromEntries(head.split(',').map((k,i)=>[k,row.split(',')[i]])));
}
export function clean(books,loans) {
  const index=new Map(books.map(b=>[b.book,b]));
  return loans.map(l=>{
    const b=index.get(l.book.trim().toUpperCase());
    if(!b) throw Error('蔵書にないID '+l.book);
    return {loan:l.loan,raw:l.book,...b,pages:Number(b.pages),days:l.days===''?null:Number(l.days)};
  });
}
export function stats(rows) {
  const sample=rows.filter(l=>l.days!==null);
  const n=sample.length;
  const mean=f=>sample.reduce((s,l)=>s+f(l),0)/n;
  const x=mean(l=>l.pages), y=mean(l=>l.days);
  const vx=mean(l=>(l.pages-x)**2), vy=mean(l=>(l.days-y)**2);
  const cov=mean(l=>(l.pages-x)*(l.days-y));
  const sorted=sample.map(l=>l.days).sort((a,b)=>a-b);
  return {n,mean:y,median:(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2,
    variance:vy,r:vx*vy?cov/Math.sqrt(vx*vy):null,
    slope:vx?cov/vx:null,intercept:vx?y-x*cov/vx:null};
}
