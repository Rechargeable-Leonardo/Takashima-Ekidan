import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {TRIGRAMS,makeRecord,getResult} from './core.mjs';
const canonical=JSON.parse(await readFile(new URL('./hexagram-data.json',import.meta.url),'utf8'));
const database=JSON.parse(await readFile(new URL('./db-references.json',import.meta.url),'utf8'));
assert.equal(database.schemaVersion,2);
for(const script of ['cn','tw']){
 const version=database.versions[script];
 assert.equal(version.hexagrams.length,64);assert.equal(version.trigrams.length,8);
 assert.equal(new Set(version.hexagrams.map(h=>h.number)).size,64);
 assert.equal(new Set(version.hexagrams.map(h=>h.code)).size,64);
 assert.equal(version.longTextStatus,'decoded');
 assert.equal(version.yilin.length,64);assert.equal(version.treatises.length,6);
 assert.match(version.sha256,/^[a-f0-9]{64}$/);
 for(const h of canonical){
  const ref=version.hexagrams.find(item=>item.number===h.number);
  assert(ref,`Missing ${script} hexagram ${h.number}`);
  assert.equal(ref.code,h.lower*10+h.upper);
  for(const field of ['summary','grade','sourceTitle','upperLower']){
   assert.equal(typeof ref[field],'string');assert(ref[field].trim());
   assert(!/^[A-F0-9]{48,}$/.test(ref[field]));
  }
  for(const section of [ref.classical,...ref.lines])for(const field of ['original','translation','analysis']){
   assert(typeof section[field]==='string' && section[field].trim());
   assert(!/^[A-F0-9]{48,}$/.test(section[field]));
  }
  assert.equal(ref.lines.length,6);assert.equal(ref.gaodao.lines.length,6);
  for(const section of [ref.gaodao.general,...ref.gaodao.lines]){
   assert(section.text && Array.isArray(section.cases));
   assert(section.text.includes(section.judgment));
   assert(section.cases.every(text=>text.includes('【占例')&&section.text.includes(text)));
  }
  assert(ref.commentary.includes('【'));
 }
 const traditionalNames=['乾','兌','離','震','巽','坎','艮','坤'];
 for(let n=1;n<=8;n++){
  const ref=version.trigrams.find(t=>t.number===n);
  assert(ref&&ref.text.length>10);
  assert(ref.categories.length>300);
  assert.equal(ref.name,script==='tw'?traditionalNames[n-1]:TRIGRAMS[n].name);
 }
 for(let n=1;n<=64;n++){
  const row=version.yilin[n-1];assert.equal(row.number,n);assert.equal(row.verses.length,64);
  assert(row.verses.every(text=>typeof text==='string'&&text.trim()&&!/^[A-F0-9]{48,}$/.test(text)));
 }
 for(let lower=1;lower<=8;lower++)for(let upper=1;upper<=8;upper++)for(let moving=1;moving<=6;moving++){
  const cuts=[lower===1?8:lower-1,upper===1?8:upper-1,moving===1?6:moving-1];
  const result=getResult(cuts.map((left,i)=>makeRecord(i,left)),canonical);
  for(const h of [result.original,result.changed])assert(version.hexagrams.some(ref=>ref.number===h.number&&ref.code===h.lower*10+h.upper));
  assert(version.yilin[result.original.number-1].verses[result.changed.number-1]);
  assert(version.hexagrams[result.original.number-1].gaodao.lines[moving-1].text);
 }
}
assert.equal(database.versions.cn.hexagrams[0].summary,'刚健中正，自强不息');
assert.equal(database.versions.tw.hexagrams[0].summary,'剛健中正，自強不息');
assert(database.versions.cn.hexagrams[0].classical.original.includes('天行健'));
assert(database.versions.cn.hexagrams[0].gaodao.lines[0].cases.some(text=>text.includes('明治二十二年')));
assert(database.versions.cn.yilin[23].verses[35].includes('复之明夷。尧饮舜舞'));
console.log('Passed: both versions, 8192 Yilin verses, 896 Gaodao sections, classical translations, native category texts and all 384 reading references.');
