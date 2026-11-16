import {readFile,writeFile,mkdir} from 'node:fs/promises';
const root = new URL('./',import.meta.url);
const [page,core,app,raw,css,referenceRaw] = await Promise.all(['page.html','core.mjs','app.js','hexagram-data.json','theme.css','db-references.json'].map(f=>readFile(new URL(f,root),'utf8')));
const data=JSON.parse(raw);
const references=JSON.parse(referenceRaw);
if(data.length!==64) throw new Error('Expected 64 hexagrams');
for(const version of Object.values(references.versions)){
 if(version.hexagrams.length!==64 || version.trigrams.length!==8 || version.longTextStatus!=='decoded' || version.yilin?.length!==64 || version.yilin.some(row=>row.verses.length!==64))throw new Error('Incomplete decoded database references');
}
const bundle="(() => {\n'use strict';\n"+core.replaceAll('export ','')+
 '\nconst HEXAGRAMS = '+JSON.stringify(data).replaceAll('<','\\u003c')+';\nconst DATABASE_REFERENCES = '+JSON.stringify(references).replaceAll('<','\\u003c')+';\n'+app+'\n})();';
const html=page.replace('/*__STYLES__*/',()=>css).replace(/\/\*__CORE__\*\/\s*const HEXAGRAMS = \/\*__HEXAGRAMS__\*\/;\s*\/\*__APP__\*\//,()=>bundle);
if(['/*__CORE__*/','/*__APP__*/','/*__HEXAGRAMS__*/','/*__STYLES__*/'].some(marker=>html.includes(marker))) throw new Error('Page template was not replaced');
await mkdir(new URL('dist/',root),{recursive:true});
await writeFile(new URL('dist/index.html',root),html);
console.log('Built dist/index.html — standalone, no external assets.');
