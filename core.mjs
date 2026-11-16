export const TRIGRAMS = [null,
  {name:'乾',image:'天',symbol:'☰',bits:[1,1,1]},
  {name:'兑',image:'泽',symbol:'☱',bits:[1,1,0]},
  {name:'离',image:'火',symbol:'☲',bits:[1,0,1]},
  {name:'震',image:'雷',symbol:'☳',bits:[1,0,0]},
  {name:'巽',image:'风',symbol:'☴',bits:[0,1,1]},
  {name:'坎',image:'水',symbol:'☵',bits:[0,1,0]},
  {name:'艮',image:'山',symbol:'☶',bits:[0,0,1]},
  {name:'坤',image:'地',symbol:'☷',bits:[0,0,0]}
];

// Uniform cut among 48 legal, nonempty divisions; rejection avoids modulo bias.
export function randomCut(cryptoSource = globalThis.crypto) {
  const limit = Math.floor(0x100000000 / 48) * 48;
  const values = new Uint32Array(1);
  do { cryptoSource.getRandomValues(values); } while (values[0] >= limit);
  return values[0] % 48 + 1;
}

export function makeRecord(round, left) {
  if (!Number.isInteger(round) || round < 0 || round > 2) throw new Error('无效变次');
  if (!Number.isInteger(left) || left < 1 || left > 48) throw new Error('左束须为 1–48 策');
  const base = round === 2 ? 6 : 8;
  const remainder = left % base;
  return {round, left, right:49-left, hanging:1, base,
    groups:Math.floor(left/base), remainder, value:remainder+1};
}

export function getResult(records, data) {
  if (records.length !== 3) throw new Error('须完成三变');
  const checked = records.map((r,i)=>makeRecord(i,r.left));
  const [lower, upper, moving] = checked.map(r=>r.value);
  const bits = [...TRIGRAMS[lower].bits, ...TRIGRAMS[upper].bits];
  const changedBits = bits.map((bit,i)=>i===moving-1 ? 1-bit : bit);
  const findTrigram = b=>TRIGRAMS.findIndex(t=>t && t.bits.every((x,i)=>x===b[i]));
  const changedLower = findTrigram(changedBits.slice(0,3));
  const changedUpper = findTrigram(changedBits.slice(3));
  const original = data.find(h=>h.lower===lower && h.upper===upper);
  const changed = data.find(h=>h.lower===changedLower && h.upper===changedUpper);
  if (!original || !changed) throw new Error('卦象资料不完整');
  return {lower,upper,moving,bits,changedBits,original,changed};
}

export function validateHistory(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(item=>item && typeof item.id==='string' &&
    typeof item.question==='string' && item.question.length<=240 &&
    typeof item.date==='string' && Number.isFinite(Date.parse(item.date)) &&
    Array.isArray(item.records) && item.records.length===3 &&
    item.records.every((r,i)=>r && r.round===i && Number.isInteger(r.left) && r.left>=1 && r.left<=48)
  ).slice(0,12).map(item=>({...item,records:item.records.map((r,i)=>makeRecord(i,r.left))}));
}
