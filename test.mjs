import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {TRIGRAMS,makeRecord,getResult,randomCut,validateHistory} from './core.mjs';
const data=JSON.parse(await readFile(new URL('./hexagram-data.json',import.meta.url),'utf8'));
assert.equal(data.length,64);
assert.equal(new Set(data.map(h=>h.number)).size,64);
assert.equal(new Set(data.map(h=>h.lower+','+h.upper)).size,64);
for(const h of data){assert(h.number>=1&&h.number<=64);assert(h.lower>=1&&h.lower<=8&&h.upper>=1&&h.upper<=8);assert(h.name&&h.fullName&&h.judgment);assert.equal(h.lines.length,6);assert(h.lines.every(s=>typeof s==='string'&&s.length>0));}
// Canonical King Wen sequence, lower/upper trigram numbers.
const pairs=['1,1','8,8','4,6','6,7','1,6','6,1','6,8','8,6','1,5','2,1','1,8','8,1','3,1','1,3','7,8','8,4','4,2','5,7','2,8','8,5','4,3','3,7','8,7','4,8','4,1','1,7','4,7','5,2','6,6','3,3','7,2','5,4','7,1','1,4','8,3','3,8','3,5','2,3','7,6','6,4','2,7','4,5','1,2','5,1','8,2','5,8','6,2','5,6','3,2','5,3','4,4','7,7','7,5','2,4','3,4','7,3','5,5','2,2','6,5','2,6','2,5','7,4','3,6','6,3'];
for(const h of data)assert.equal(h.lower+','+h.upper,pairs[h.number-1],`卦序 ${h.number}`);
for(const round of [0,1,2]){
 const counts=Array(round===2?6:8).fill(0);
 for(let left=1;left<=48;left++){
  const r=makeRecord(round,left);counts[r.value-1]++;
  assert.equal(r.left+r.right,49);assert.equal(r.groups*r.base+r.remainder,r.left);assert.equal(r.value,r.remainder+1);
 }
 assert(counts.every(n=>n===48/counts.length));
}
assert.equal(makeRecord(0,8).value,1);assert.equal(makeRecord(2,6).value,1);
assert.equal(makeRecord(0,7).value,8);assert.equal(makeRecord(2,5).value,6);
let cases=0;
for(let lower=1;lower<=8;lower++)for(let upper=1;upper<=8;upper++)for(let moving=1;moving<=6;moving++){
 const cuts=[lower===1?8:lower-1,upper===1?8:upper-1,moving===1?6:moving-1];
 const r=getResult(cuts.map((n,i)=>makeRecord(i,n)),data);
 assert.equal(r.lower,lower);assert.equal(r.upper,upper);assert.equal(r.moving,moving);
 assert.equal(r.bits.filter((b,i)=>b!==r.changedBits[i]).length,1);
 assert.equal(r.bits[moving-1],1-r.changedBits[moving-1]);
 assert.deepEqual([...TRIGRAMS[r.changed.lower].bits,...TRIGRAMS[r.changed.upper].bits],r.changedBits);
 cases++;
}
const example=getResult([makeRecord(0,3),makeRecord(1,7),makeRecord(2,2)],data);
assert.equal(example.original.number,24);assert.equal(example.changed.number,36);
assert.deepEqual(validateHistory([null,{}, {id:'bad',question:'x',date:'bad',records:[]}]),[]);
assert.equal(validateHistory([{id:'valid',question:'问',date:'2026-11-12T00:00:00Z',records:[0,1,2].map(i=>makeRecord(i,1))}]).length,1);
let calls=0;const cryptoStub={getRandomValues(buffer){buffer[0]=calls++===0?0xffffffff:47;return buffer;}};
assert.equal(randomCut(cryptoStub),48);assert.equal(calls,2);
for(const bad of [0,49,1.5,-1,NaN])assert.throws(()=>makeRecord(0,bad));
console.log(`Passed: 64 canonical mappings, all ${cases} hexagram/moving-line combinations, cut distributions, boundaries, random rejection and history validation.`);
