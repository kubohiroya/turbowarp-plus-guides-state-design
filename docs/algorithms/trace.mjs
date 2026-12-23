export function run(mode, input, key, observe) {
  if (!Array.isArray(input) || input.length > 16 || !input.every(Number.isSafeInteger) ||
      !Number.isSafeInteger(key)) throw Error('安全な範囲の整数を指定してください。');
  if (mode === 'binary' && input.some((x,i) => i && x < input[i-1]))
    throw Error('二分探索には昇順の配列が必要です。');
  const a = input.slice(), steps = [];
  const counts = {参照:0, 比較:0, 交換:0, 書込:0};
  function record(type, message, indices = []) {
    if (!observe) return;
    if (type) counts[type]++;
    steps.push({a:a.slice(), counts:{...counts}, message, indices});
  }
  function read(i) {
    record('参照', '参照 ['+i+'] → '+a[i], [i]);
    return a[i];
  }
  function compare(x,y) {
    const c = Math.sign(x-y);
    record('比較', '比較 '+x+[' < ',' = ',' > '][c+1]+y);
    return c;
  }
  function swap(i,j,x,y) {
    record('交換', '交換 '+i+'番と'+j+'番', [i,j]);
    a[i] = y;
    record('書込', '書込 ['+i+'] ← '+y, [i]);
    a[j] = x;
    record('書込', '書込 ['+j+'] ← '+x, [j]);
  }
  let index = -1;
  record(null,'開始');
  if (mode === 'bubble') {
    for (let end=a.length-1; end>0; end--) {
      for (let i=0; i<end; i++) {
        const x=read(i), y=read(i+1);
        if (compare(x,y)>0) swap(i,i+1,x,y);
      }
    }
  } else {
    let left=0, right=a.length-1;
    while (left<=right) {
      const i=mode==='binary' ? Math.floor((left+right)/2) : left;
      const c=compare(read(i),key);
      if (!c) { index=i; break; }
      if (mode==='binary' && c>0) right=i-1;
      else left=i+1;
    }
  }
  return {result:{array:a,index},steps};
}
