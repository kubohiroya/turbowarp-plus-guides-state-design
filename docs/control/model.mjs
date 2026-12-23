export const samples = [42,49,51,48,null,52,57,50,43,60];

export function lamp(previous, reading, threshold, band) {
  if (reading == null || !Number.isFinite(reading) || reading < 0 || reading > 100) return previous;
  if (reading < threshold-band) return 1;
  if (reading > threshold+band) return 0;
  return previous;
}

// At each minute's start, arrivals join the line. Serve up to capacity by its end.
export function line(arrivals, capacity) {
  let waiting=0;
  const history=arrivals.map(n => waiting=Math.max(0,waiting+n-capacity));
  return {history,mean:history.reduce((x,y)=>x+y,0)/history.length,peak:Math.max(...history)};
}

export function simulate(probability, capacity, trials, grouped) {
  // Fixed starting point makes the first n trials identical across reruns.
  let seed=284;
  const toss=()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return Number(seed/4294967296 < probability);
  };
  let total=0,first;
  for(let i=0;i<trials;i++) {
    const arrivals=Array.from({length:12},()=>{
      const one=toss(),two=toss();
      return grouped ? 2*one : one+two;
    });
    const result=line(arrivals,capacity);
    if(!i) first={...result,arrivals};
    total+=result.mean;
  }
  return {first,mean:total/trials};
}

export function parseCounts(raw) {
  if (!raw.trim()) return null;
  const values=raw.trim().split(/[,、，\s]+/);
  if (values.length!==12 || !values.every(v=>/^\d{1,3}$/.test(v))) {
    throw Error('各分の終了時に待っていた人数を、0〜999の整数で12個入力してください。');
  }
  return values.map(Number);
}

export function adjust(count,ms,budget) {
  if(ms>budget) return Math.max(128,Math.floor(count/2));
  if(ms<budget/2) return Math.min(16384,count*2);
  return count;
}
