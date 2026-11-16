import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
const root=new URL('./',import.meta.url);
const [page,core,app,raw,referenceRaw]=await Promise.all(['page.html','core.mjs','app.js','hexagram-data.json','db-references.json'].map(f=>readFile(new URL(f,root),'utf8')));
const elements=new Map();const saved=new Map();let downloaded=false;let copied='';
class Element {
 constructor(){this.innerHTML='';this.textContent='';this.value='';this.hidden=false;this.disabled=false;this.listeners={};this.attributes={};this.classList={toggle(){}};}
 addEventListener(name,fn){this.listeners[name]=fn;}
 querySelectorAll(){return [];}
 scrollIntoView(){}
 setAttribute(name,value){this.attributes[name]=String(value);}
 getAttribute(name){return this.attributes[name]??null;}
 click(){downloaded=true;}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
for(const match of page.matchAll(/<[a-z][a-z0-9-]*\b([^>]*\bid="([^"]+)"[^>]*)>/gi)){
 const element=new Element();element.hidden=/\bhidden\b/.test(match[1]);element.disabled=/\bdisabled\b/.test(match[1]);
 elements.set(match[2],element);
}
const document={
 documentElement:new Element(),
 getElementById(id){
  if(['cutRange','randomCutButton','viewReading','copyResult','referenceLanguage'].includes(id)){
   const shown=[...elements.values()].some(e=>e.innerHTML.includes(`id="${id}"`));
   if(!shown)return null;if(!elements.has(id))elements.set(id,new Element());
  }
  return elements.get(id)||null;
 },querySelectorAll(){return [];},createElement(){return new Element();}
};
const context=vm.createContext({document,crypto:webcrypto,localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},
 setTimeout:fn=>{queueMicrotask(fn);return 1;},clearTimeout(){},Blob,URL,Intl,Date,console,matchMedia:()=>({matches:true}),navigator:{clipboard:{writeText:async text=>{copied=text;}}}});
vm.runInContext(core.replaceAll('export ','')+'\nconst HEXAGRAMS = '+raw+';\nconst DATABASE_REFERENCES = '+referenceRaw+';\n'+app,context);
const run=code=>vm.runInContext(code,context);
assert.equal(run('state.phase'),'ready');assert.equal(run('readingHistory.length'),0);
elements.get('question').value='演示：复卦三爻动';
elements.get('nextButton').listeners.click();
assert.equal(run('state.phase'),'split');assert(elements.get('question').disabled);
for(const [round,left] of [3,7,2].entries()){
 run(`state.left=${left}`);elements.get('nextButton').listeners.click();assert.equal(run('state.phase'),'hung');
 elements.get('nextButton').listeners.click();assert.equal(run('state.phase'),'counted');
 elements.get('nextButton').listeners.click();assert.equal(run('state.records.length'),round+1);
}
assert.equal(run('state.phase'),'done');assert.equal(run('currentResult().original.number'),24);assert.equal(run('currentResult().changed.number'),36);
assert(run('report()').includes('六三'));assert.equal(run('readingHistory.length'),1);assert.equal(elements.get('reading').hidden,false);
assert(elements.get('reading').innerHTML.includes('ZHOUYI4.db'));
const readingTitles=['卦辞','北宋易学家邵雍解','焦氏易林','高岛占断与占例'];
assert.deepEqual([...elements.get('reading').innerHTML.matchAll(/<details class="reading-section"[^>]*><summary><h3[^>]*>(.*?)<\/h3><\/summary>/g)].map(m=>m[1]),readingTitles);
assert(elements.get('reading').innerHTML.includes('复之明夷。尧饮舜舞'));
assert(elements.get('reading').innerHTML.includes('事多反复，阴阳差错'));
assert(elements.get('reading').innerHTML.includes('循环往复，生机复萌'));
for(const removed of ['本卦白话与解读','傅佩荣解','传统解卦','原库卦评','万物类占','八卦取象','三变记录']){
 assert(!elements.get('reading').innerHTML.includes(removed),`Removed from reading: ${removed}`);
 assert(!run('report()').includes(removed),`Removed from report: ${removed}`);
}
let previous=-1;
for(const title of readingTitles){const index=run('report()').indexOf(title);assert(index>previous);previous=index;}
await elements.get('copyResult').listeners.click();assert.equal(copied,run('report()'));
// Check author boundaries and moving-line case selection throughout both source versions.
run(`for(const script of ['cn','tw']){
 referenceScript=script;
 for(const h of DATABASE_REFERENCES.versions[script].hexagrams){
  for(const section of [h.classical,...h.lines]){
   const text=shaoyongText(section);
   if(!section.analysis.includes(text)||/原库未收录|傅佩|传统解卦|傳統解卦/.test(text))throw new Error('Incorrect Shaoyong selection: '+script+' '+h.number);
  }
  for(let moving=1;moving<=6;moving++){
   const lower=Math.floor(h.code/10),upper=h.code%10;
   const cuts=[lower===1?8:lower-1,upper===1?8:upper-1,moving===1?6:moving-1];
   const result=getResult(cuts.map((left,i)=>makeRecord(i,left)),HEXAGRAMS);
   const sections=readingSections(result);
   if(result.original.number!==h.number)throw new Error('Incorrect fixture');
   if(sections[0].parts[0].text!==h.classical.original||sections[0].parts[1].text!==h.classical.translation||sections[0].parts[2].text!==h.lines[moving-1].original||sections[0].parts[3].text!==h.lines[moving-1].translation)throw new Error('Incorrect original or translation');
   const gaodao=h.gaodao.lines[moving-1],cases=gaodao.cases;
   if(sections[3].parts[0].text!==(gaodao.judgment||'原库此动爻下未收录占断。'))throw new Error('Incorrect Gaodao judgment');
   if(cases.length?JSON.stringify(sections[3].parts.slice(1).map(part=>part.text))!==JSON.stringify(cases):sections[3].parts[1].text!=='原库此动爻下未收录占例。')throw new Error('Incorrect Gaodao cases');
  }
 }
}
referenceScript='cn';`);
elements.get('referenceLanguage').listeners.change({target:{value:'tw'}});
assert(elements.get('reading').innerHTML.includes('ZHOUYITW4.db'));
assert(elements.get('reading').innerHTML.includes('地雷复'));
assert(run('report()').includes('ZHOUYITW4.db'));
assert(elements.get('reading').innerHTML.includes('事多反復，陰陽差錯'));
assert(!elements.get('reading').innerHTML.includes('傅佩榮解'));
assert.equal(saved.get('guanxiang-reference-script-v1'),'tw');
elements.get('libraryOpen').listeners.click();assert.equal(elements.get('libraryDialog').open,true);
assert(elements.get('libraryContent').innerHTML.includes('高岛占断与占例'));
elements.get('libraryScript').listeners.change({target:{value:'cn'}});
elements.get('libraryCorpus').listeners.change({target:{value:'yilin'}});
assert(elements.get('libraryContent').innerHTML.includes('复之明夷。尧饮舜舞'));
assert.equal(elements.get('libraryTargetField').hidden,false);
assert.equal(elements.get('libraryLineField').hidden,true);
elements.get('libraryHexagram').listeners.change({target:{value:'1'}});
elements.get('libraryLine').listeners.change({target:{value:'1'}});
elements.get('libraryCorpus').listeners.change({target:{value:'gaodao'}});
assert(elements.get('libraryContent').innerHTML.includes('明治二十二年'));
assert.equal(elements.get('libraryTargetField').hidden,true);
elements.get('libraryCorpus').listeners.change({target:{value:'classical'}});
assert(elements.get('libraryContent').innerHTML.includes('潜龙勿用'));
elements.get('libraryCorpus').listeners.change({target:{value:'commentary'}});
assert(elements.get('libraryContent').innerHTML.includes('【白话】'));
elements.get('libraryCorpus').listeners.change({target:{value:'treatise'}});
assert.equal(elements.get('libraryChapterField').hidden,false);
assert.equal(elements.get('libraryHexagramField').hidden,true);
elements.get('libraryTrigram').listeners.change({target:{value:'1'}});
elements.get('libraryCorpus').listeners.change({target:{value:'categories'}});
assert(elements.get('libraryContent').innerHTML.includes('乾卦，万物类占'));
assert(elements.get('libraryContent').innerHTML.includes('libqzy.so'));
elements.get('nextButton').listeners.click();assert(downloaded);
elements.get('resetButton').listeners.click();assert.equal(run('state.phase'),'ready');assert.equal(elements.get('question').value,'');
// A quick reading must continue a manually selected cut and save exactly once.
elements.get('nextButton').listeners.click();run('state.left=48');await run('quick()');
assert.equal(run('state.phase'),'done');assert.equal(run('state.records[0].left'),48);assert.equal(run('readingHistory.length'),2);assert.equal(run('busy'),false);
for(let i=0;i<13;i++){run('reset()');await run('quick()');}
assert.equal(run('readingHistory.length'),12);assert.equal(JSON.parse([...saved.values()][0]).length,12);
const html=await readFile(new URL('dist/index.html',root),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];new vm.Script(script);
assert(!['/*__CORE__*/','/*__HEXAGRAMS__*/','/*__APP__*/','/*__STYLES__*/'].some(marker=>html.includes(marker)));
assert(!/<script[^>]+src=|<link[^>]+(?:stylesheet|fonts)/i.test(html));
// Execute the shipped script, with host globals that a classic script must not clobber.
const browserHistory={back(){}};
const bundleContext=vm.createContext({document,crypto:webcrypto,localStorage:{getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)},
 setTimeout:fn=>{queueMicrotask(fn);return 1;},clearTimeout(){},Blob,URL,Intl,Date,console,matchMedia:()=>({matches:true}),navigator:{clipboard:{writeText:async()=>{}}}});
Object.defineProperty(bundleContext,'history',{value:browserHistory,configurable:false,writable:false});
Object.defineProperty(bundleContext,'$',{value:'host-owned',configurable:false,writable:false});
elements.get('startupNotice').hidden=false;
for(const id of ['navRitual','methodOpen','historyOpen','nextButton','quickButton','resetButton','footerMethod','themeToggle','libraryOpen'])elements.get(id).disabled=true;
vm.runInContext(script,bundleContext);
assert.equal(bundleContext.history,browserHistory);assert.equal(bundleContext.$,'host-owned');
assert.equal(bundleContext.state,undefined);assert.equal(bundleContext.TRIGRAMS,undefined);
assert.equal(elements.get('startupNotice').hidden,true);
assert(elements.get('stage').innerHTML.includes('取一为太极'));
assert(elements.get('resultCard').innerHTML.includes('卦象待成'));
assert.equal(elements.get('nextButton').disabled,false);
assert.equal(elements.get('methodOpen').disabled,false);
assert.equal(elements.get('resetButton').disabled,false);
assert.equal(elements.get('libraryOpen').disabled,false);
elements.get('nextButton').listeners.click();
await elements.get('quickButton').listeners.click();
assert(elements.get('resultCard').innerHTML.includes('本卦 · 当前之象'));
assert.equal(elements.get('reading').hidden,false);
assert.equal(document.documentElement.getAttribute('data-theme'),'dark');
assert.equal(elements.get('themeToggle').disabled,false);
elements.get('themeToggle').listeners.click();
assert.equal(document.documentElement.getAttribute('data-theme'),'light');
assert.equal(saved.get('guanxiang-theme-v1'),'light');
assert.equal(elements.get('themeToggle').getAttribute('aria-label'),'切换深色模式');
elements.get('themeToggle').listeners.click();
assert.equal(document.documentElement.getAttribute('data-theme'),'dark');
// Script-disabled hosts still receive a useful initial view and an explanation.
for(const [id,text] of [['stage','取一为太极'],['steps','定下卦'],['resultCard','卦象待成'],['nextButton','取一为太极'],['trigramStrip','乾'],['logs','第一变']]){
 const section=page.slice(page.indexOf(`id="${id}"`));
 assert(section.slice(0,section.indexOf('</section>')===-1?3000:section.indexOf('</section>')).includes(text),`Static fallback for ${id}`);
}
assert(/id="startupNotice"(?![^>]*\bhidden\b)/.test(page));
assert(page.includes('<noscript>'));
console.log('Passed: four-section reading and copy order, merged originals and translations, Shaoyong isolation and matching cases in all 768 bilingual readings, manual flow, history cap and standalone startup. DOM layout is not browser-tested.');
