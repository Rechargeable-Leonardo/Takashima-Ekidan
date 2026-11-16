const $ = id=>document.getElementById(id);
const escapeHTML = value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const roundTitles=['定下卦','定上卦','定动爻'];
const roundNames=['第一变','第二变','第三变'];
const numbers=['零','一','二','三'];
const STORAGE_KEY='guanxiang-lueshi-v1';
const THEME_KEY='guanxiang-theme-v1';
const REFERENCE_SCRIPT_KEY='guanxiang-reference-script-v1';
let referenceScript='cn';
try{if(localStorage.getItem(REFERENCE_SCRIPT_KEY)==='tw')referenceScript='tw';}catch{}
const libraryState={corpus:'gaodao',number:1,line:0,target:1,chapter:1,trigram:1};
let libraryText='';
let state={phase:'ready',round:0,left:24,records:[],question:'',date:null,id:null};
let busy=false;
let toastTimer;
let readingHistory=[];
let storageAvailable=true;
try { readingHistory=validateHistory(JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]')); }
catch { storageAvailable=false; }

function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3000);}
function sticks(count,red=false){return Array.from({length:count},(_,i)=>`<i class="stalk" style="--tilt:${(i%5-2)*.6}deg${red?';background:linear-gradient(90deg,#ad5c43,#cf9674)':''}"></i>`).join('');}
function lineLabel(bit,position){const n=bit?'九':'六';return position===1?'初'+n:position===6?'上'+n:n+['','一','二','三','四','五'][position];}
function diagram(bits,moving=0,showNumbers=true){return `<div class="hex-diagram" role="img" aria-label="${bits.map((b,i)=>`${i+1}爻${b==null?'未定':b?'阳':'阴'}${moving===i+1?'动':''}`).join('，')}">${[...bits].reverse().map((b,i)=>{const n=6-i;return `<div class="hex-line ${b==null?'unknown':''} ${n===moving?'moving':''}">${showNumbers?`<span class="line-order" aria-hidden="true">${['','初','二','三','四','五','上'][n]}</span>`:''}<i></i>${b===0?'<i></i>':''}${n===moving?`<span class="moving-dot" aria-hidden="true">${b?'○':'×'}</span>`:''}</div>`;}).join('')}</div>`;}
function currentResult(){return state.records.length===3?getResult(state.records,HEXAGRAMS):null;}
function steps(){const names=['取太极','定下卦','定上卦','定动爻','成卦'];const active=state.phase==='ready'?0:state.phase==='done'?4:state.round+1;$('steps').innerHTML=names.map((name,i)=>`<li class="${i===active?'current':i<active?'complete':''}" ${i===active?'aria-current="step"':''}><span class="step-number">${i<active?'✓':i+1}</span>${name}</li>`).join('');}
function renderStage(){
 const phase=state.phase;
 let title,desc,kicker,scene,note='',formula='',control='';
 if(phase==='ready'){
  kicker='大衍之数五十';title='取一为太极';desc='五十策，取一不用。余四十九策，静候一问。';
  scene=`<div class="ready-scene"><div class="bamboo-scene"><div class="pile-wrap"><div class="stalk-pile">${sticks(50)}</div><div class="pile-label">筮竹 <strong>五十</strong> 策</div></div></div></div>`;
  note='点击下方，开始三变略筮';
 }else if(phase==='done'){
  const r=currentResult();kicker='三变已定 · 一爻发动';title='卦象已成';desc='观本卦之象，读动爻之辞，参之卦之变。';
  scene=`<div class="done-scene"><div class="done-mark" aria-hidden="true">成</div><div class="completion-name">${escapeHTML(r.original.fullName)}</div><p>${lineLabel(r.bits[r.moving-1],r.moving)}动 · 之${escapeHTML(r.changed.name)}</p></div>`;
  note=storageAvailable?'已自动收入本地卦录 · 可下载保存':'当前浏览器无法保存卦录，请下载保存';
 }else{
  const r=makeRecord(state.round,state.left);
  kicker=roundNames[state.round]+' · '+(state.round===2?'六数定爻':'八数定卦');
  title=phase==='split'?'分二，象两仪':phase==='hung'?'挂一，象三才':'揲数，得其余';
  desc=phase==='split'?'将四十九策随意分开，左右各成一束。':phase==='hung'?`从右束取出一策，置于两束之间；接着以${r.base===8?'八':'六'}策一数。`:`左束以${r.base===8?'八':'六'}策计数，余数加上挂一，${state.round===2?'定动爻':'定'+(state.round===0?'下卦':'上卦')}。`;
  if(phase==='counted'){
   scene=`<div class="count-scene"><div><div class="count-groups" aria-hidden="true">${Array.from({length:r.groups},()=>`<div class="group">${sticks(r.base)}</div>`).join('')||'<span style="color:#a4ad95;font-size:11px">无整组</span>'}</div><div class="pile-label">移去 ${r.groups} 组 × ${r.base} 策</div></div><div><div class="remainder-box"><div class="remainder-sticks" aria-hidden="true">${r.remainder?sticks(r.remainder):'<span style="font:28px var(--serif);color:#a2ac93">0</span>'}</div><span class="plus">+</span><div class="hanging-count" aria-hidden="true">${sticks(1,true)}</div><span class="plus">=</span><div class="big-result"><span class="big-number">${r.value}</span><small>${state.round===2?'第 '+r.value+' 爻':TRIGRAMS[r.value].symbol+' '+TRIGRAMS[r.value].name+'为'+TRIGRAMS[r.value].image}</small></div></div><div class="pile-label">余 ${r.remainder} 策 ＋ 挂一</div></div></div>`;
   formula=`${r.left} ÷ ${r.base} = ${r.groups}，余 <strong>${r.remainder}</strong>；${r.remainder} + 1 = <strong>${r.value}</strong>`;
   note=r.remainder===0?'整除时余 0，加挂一后得 1':'下一步记数，再将四十九策重新合拢';
  }else{
   scene=`<div class="bamboo-scene"><div class="pile-wrap"><div class="stalk-pile" aria-hidden="true">${sticks(r.left)}</div><div class="pile-label">左束 <strong>${r.left}</strong> 策</div></div><div class="scene-divider"></div>${phase==='hung'?`<div class="hanging" aria-label="挂一，一策">${sticks(1,true)}<span>挂一</span></div>`:''}<div class="pile-wrap"><div class="stalk-pile" aria-hidden="true">${sticks(phase==='hung'?r.right-1:r.right)}</div><div class="pile-label">右束 <strong>${phase==='hung'?r.right-1:r.right}</strong> 策</div></div><div class="taiji-wrap" aria-hidden="true"><i class="stalk"></i><span class="taiji-label">太极</span></div></div>`;
   if(phase==='split'){
    control=`<div class="cut-control"><label for="cutRange">分蓍位置</label><input id="cutRange" type="range" min="1" max="48" value="${r.left}" aria-valuetext="左束${r.left}策，右束${r.right}策"><button id="randomCutButton">随机分蓍 ↻</button></div>`;
    note='拖动滑杆随心分蓍，或随机选一处分开';
   }else{formula=`左 ${r.left} ＋ 右 ${r.right-1} ＋ 挂一 1 = 49 策`;note=`本变以${r.base}策一组，数左束；右束不参与计数`;}
  }
 }
 $('stage').innerHTML=`<div class="stage-heading"><div class="stage-kicker">${kicker}</div><h2>${title}</h2><p class="stage-description">${desc}</p></div><div class="stage-scene"><div class="stage-visual">${scene}</div><div class="stage-control">${control}</div></div><div class="formula">${formula}</div><p class="stage-note">${note}</p>`;
 const range=$('cutRange');
 if(range){range.addEventListener('input',e=>{const focus=e.target;const selection=Number(focus.value);state.left=selection;renderCutVisuals();});$('randomCutButton').addEventListener('click',()=>{if(busy)return;state.left=randomCut();renderStage();});}
 const labels={ready:'取一为太极',split:'分二 · 挂一',hung:`以${state.round===2?'六':'八'}揲数`,counted:state.round===2?'记数 · 合卦':`记为${state.round===0?'下':'上'}卦 · 合蓍`,done:'下载卦录'};
 $('nextButton').innerHTML=labels[phase]+` <span class="arrow" aria-hidden="true">${phase==='done'?'↓':'→'}</span>`;
 $('nextButton').disabled=busy;$('quickButton').disabled=busy||phase==='done';$('resetButton').disabled=busy;
}
function renderCutVisuals(){
 // Keep the focused range node in place during keyboard and pointer adjustment.
 const r=makeRecord(state.round,state.left);
 const piles=$('stage').querySelectorAll('.pile-wrap');
 for(const [i,count] of [r.left,r.right].entries()){piles[i].querySelector('.stalk-pile').innerHTML=sticks(count);piles[i].querySelector('strong').textContent=count;}
 $('cutRange').setAttribute('aria-valuetext',`左束${r.left}策，右束${r.right}策`);
}
function renderResult(){
 const r=currentResult();
 let bits=Array(6).fill(null),name='卦象待成',sub='静待三变，内外相成',meta='',foot='',extra='';
 if(state.records[0])bits.splice(0,3,...TRIGRAMS[state.records[0].value].bits);
 if(state.records[1])bits.splice(3,3,...TRIGRAMS[state.records[1].value].bits);
 if(r){bits=r.bits;name=r.original.fullName;sub=`第 ${r.original.number} 卦 · ${lineLabel(bits[r.moving-1],r.moving)}动`;foot='';meta=`<span>下卦 <strong>${TRIGRAMS[r.lower].name} · ${TRIGRAMS[r.lower].image}</strong></span><span>上卦 <strong>${TRIGRAMS[r.upper].name} · ${TRIGRAMS[r.upper].image}</strong></span>`;
  extra=`<div class="changed-preview">${diagram(r.changedBits,0,false)}<div><small>之卦 · 变化的参照</small><p>${escapeHTML(r.changed.fullName)}</p></div></div><button class="view-text-btn" id="viewReading">查看卦录 <span>↓</span></button>`;
 }else{
  meta=`<span>下卦 <strong>${state.records[0]?TRIGRAMS[state.records[0].value].name+' · '+TRIGRAMS[state.records[0].value].image:'待定'}</strong></span><span>上卦 <strong>${state.records[1]?TRIGRAMS[state.records[1].value].name+' · '+TRIGRAMS[state.records[1].value].image:'待定'}</strong></span>`;
  if(state.records.length===1){sub='下卦已定 · 待定上卦';name=TRIGRAMS[state.records[0].value].name+'为'+TRIGRAMS[state.records[0].value].image;}
  if(state.records.length===2){const h=HEXAGRAMS.find(h=>h.lower===state.records[0].value&&h.upper===state.records[1].value);name=h.fullName;sub=`第 ${h.number} 卦 · 待定动爻`;}
  foot=`<p class="progress-caption">${state.records.length===0?'先立内卦，后成外卦。<br>一爻发动，始见其变。':state.records.length===1?'内卦已立，合蓍再筮。':'上下卦合，静候一爻。'}</p>`;
 }
 $('resultCard').innerHTML=`<div class="card-top"><span>${r?'本卦 · 当前之象':'此刻卦象'}</span><span class="live-dot">${r?'已成卦':'演筮中'}</span></div><div class="hex-placeholder">${diagram(bits,r?r.moving:0)}</div><div class="result-name">${escapeHTML(name)}</div><div class="result-subtitle">${sub}</div><div class="result-line"></div><div class="result-meta">${meta}</div><div class="result-footer">${foot}${extra}</div>`;
 if($('viewReading'))$('viewReading').addEventListener('click',()=>$('reading').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}));
}
function renderLogs(){
 $('logCount').textContent=`${numbers[state.records.length]} / 三`;
 $('logs').innerHTML=roundTitles.map((title,i)=>{const r=state.records[i];return `<div class="log-item ${r?'completed':''}"><span class="log-num" aria-hidden="true">${['一','二','三'][i]}</span><div class="log-title">${roundNames[i]} · ${title}</div>${r?`<div class="log-value">${i===2?'第 '+r.value+' 爻':TRIGRAMS[r.value].name+' '+TRIGRAMS[r.value].symbol}</div><div class="log-detail">左 ${r.left} ÷ ${r.base} 余 ${r.remainder}，+ 1 得 ${r.value}</div>`:'<div class="empty-line"></div>'}</div>`;}).join('');
}
function referenceFor(result){
 const version=DATABASE_REFERENCES.versions[referenceScript];
 return {version,original:version.hexagrams.find(h=>h.number===result.original.number),
  changed:version.hexagrams.find(h=>h.number===result.changed.number),
  lower:version.trigrams.find(t=>t.number===result.lower),upper:version.trigrams.find(t=>t.number===result.upper)};
}
function prose(text){return `<p class="library-prose">${escapeHTML(text)}</p>`;}
function gaodaoHTML(section){
 return `${section.judgment?prose(section.judgment):''}${section.cases.map((text,i)=>`<details class="case-detail"><summary>占例 ${i+1} · ${escapeHTML(text.replace(/^【占例[^】]*】\s*/, '').split('\n')[0].slice(0,72))}</summary>${prose(text)}</details>`).join('')}${!section.cases.length?'<p class="library-empty">原库本段未单列占例。</p>':''}`;
}
function classicalHTML(section){return `<h4>原文</h4>${prose(section.original)}<h4>译文</h4>${prose(section.translation)}<h4>解说</h4>${prose(section.analysis)}`;}
function shaoyongText(section){
 const match=section.analysis.match(/(?:^|\n)北宋易[学學]家邵雍解\s*\n([\s\S]*?)(?=\n[台臺][湾灣][国國][学學]大儒傅佩[荣榮]解(?:\n|$)|$)/);
 return match?.[1].trim()||'原库未收录本段邵雍解。';
}
function readingSections(result){
 const ref=referenceFor(result);
 const label=lineLabel(result.bits[result.moving-1],result.moving);
 const line=ref.original.lines[result.moving-1];
 const pair=(label,section)=>[{label:label+' · 原文',text:section.original},{label:label+' · 译文',text:section.translation}];
 const gaodao=ref.original.gaodao.lines[result.moving-1];
 const cases=gaodao.cases;
 return [
  {id:'classical',title:'卦辞',parts:[...pair('卦辞',ref.original.classical),...pair('动爻 · '+label,line)]},
  {id:'shaoyong',title:'北宋易学家邵雍解',parts:[{label:'本卦 · '+result.original.fullName,text:shaoyongText(ref.original.classical)},{label:'动爻 · '+label,text:shaoyongText(line)}]},
  {id:'yilin',title:'焦氏易林',parts:[{label:result.original.fullName+' → '+result.changed.fullName,text:ref.version.yilin.find(row=>row.number===result.original.number).verses[result.changed.number-1]}]},
  {id:'gaodao',title:'高岛占断与占例',parts:[{label:label+' · 占断',text:gaodao.judgment||'原库此动爻下未收录占断。'},...(cases.length?cases.map((text,i)=>({label:label+' · 占例 '+(i+1),text})):[{label:label+' · 占例',text:'原库此动爻下未收录占例。'}])]}
 ];
}
function readingContentHTML(result,expanded=new Set(['classical'])){
 return readingSections(result).map(section=>`<details class="reading-section" data-section="${section.id}"${expanded.has(section.id)?' open':''}><summary><h3 id="reading-${section.id}">${section.title}</h3></summary><div class="reading-section-body ${section.id==='classical'?'reading-grid':'reading-parts'}">${section.parts.map(part=>`<div><div class="verse-label">${escapeHTML(part.label)}</div>${prose(part.text)}</div>`).join('')}</div></details>`).join('');
}
function renderReading(){
 const r=currentResult();$('reading').hidden=!r;if(!r)return;
 const label=lineLabel(r.bits[r.moving-1],r.moving);
 const ref=referenceFor(r);
 const panels=$('reading').querySelectorAll('.reading-section');
 const expanded=panels.length?new Set([...panels].filter(panel=>panel.open).map(panel=>panel.dataset.section)):new Set(['classical']);
 $('reading').innerHTML=`<div class="reading-header"><div><small>以经文观照所问</small><h2>${escapeHTML(r.original.fullName)} · ${label}</h2></div><div class="reading-actions"><label class="db-script-label" for="referenceLanguage">资料字形 <select id="referenceLanguage" aria-label="数据库资料字形"><option value="cn" ${referenceScript==='cn'?'selected':''}>简体</option><option value="tw" ${referenceScript==='tw'?'selected':''}>繁體</option></select></label><button class="btn" id="copyResult">复制卦录 ↗</button></div></div><p class="reading-meta">之卦：${escapeHTML(r.changed.fullName)}${state.date?' · '+escapeHTML(formatDate(state.date)):''}</p>${readingContentHTML(r,expanded)}<p class="db-source">来源：${escapeHTML(ref.version.sourceFile)}。按原库呈现，保留异文及录入差异。</p>`;
 $('copyResult').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(report());toast('卦录已复制');}catch{downloadReport();toast('无法访问剪贴板，已改为下载文本');}});
 $('referenceLanguage').value=referenceScript;
 $('referenceLanguage').addEventListener('change',event=>{referenceScript=event.target.value==='tw'?'tw':'cn';try{localStorage.setItem(REFERENCE_SCRIPT_KEY,referenceScript);}catch{}renderReading();});
}
function render(){steps();renderStage();renderResult();renderLogs();renderReading();$('question').disabled=state.phase!=='ready';$('ritual').classList.toggle('busy',busy);$('historyCount').textContent=readingHistory.length;}
function captureQuestion(){state.question=$('question').value.trim().slice(0,240);}
function complete(){
 state.phase='done';state.date=new Date().toISOString();state.id=globalThis.crypto.randomUUID?.()||Date.now().toString(36)+'-'+randomCut();
 const entry={id:state.id,date:state.date,question:state.question,records:state.records.map(r=>({...r}))};
 readingHistory=[entry,...readingHistory].slice(0,12);
 try{localStorage.setItem(STORAGE_KEY,JSON.stringify(readingHistory));storageAvailable=true;}catch{storageAvailable=false;toast('浏览器存储不可用，可下载卦录保存');}
}
function next(){
 if(busy)return;
 if(state.phase==='ready'){captureQuestion();state.phase='split';state.left=randomCut();}
 else if(state.phase==='split')state.phase='hung';
 else if(state.phase==='hung')state.phase='counted';
 else if(state.phase==='counted'){
  state.records.push(makeRecord(state.round,state.left));
  if(state.records.length===3)complete();else{state.round++;state.phase='split';state.left=randomCut();}
 }else if(state.phase==='done'){downloadReport();return;}
 render();
}
async function quick(){
 if(busy||state.phase==='done')return;
 if(state.phase==='ready'){captureQuestion();state.phase='split';state.left=randomCut();}
 busy=true;render();
 $('quickButton').textContent='演筮中…';
 // Retain any cut already shown or selected; sample only new rounds.
 while(state.records.length<3){
  state.phase='hung';render();await new Promise(resolve=>setTimeout(resolve,240));
  state.phase='counted';render();await new Promise(resolve=>setTimeout(resolve,360));
  state.records.push(makeRecord(state.round,state.left));
  if(state.records.length<3){state.round++;state.left=randomCut();}
 }
 complete();busy=false;render();$('quickButton').innerHTML='一键成卦 <span aria-hidden="true">↗</span>';toast('三变已定，卦象已成');
}
function reset(){if(busy)return;state={phase:'ready',round:0,left:24,records:[],question:'',date:null,id:null};$('question').value='';render();}
function formatDate(value){return new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));}
function report(){
 const r=currentResult();if(!r)return '';
 const label=lineLabel(r.bits[r.moving-1],r.moving);
 const ref=referenceFor(r);
 return ['观象 · 高岛略筮卦录',formatDate(state.date),'所问：'+(state.question||'未填写'),'本卦：第'+r.original.number+'卦 '+r.original.fullName,'动爻：'+label,'之卦：第'+r.changed.number+'卦 '+r.changed.fullName,'',...readingSections(r).flatMap(section=>[section.title,...section.parts.flatMap(part=>[part.label+'：',part.text]),'']),`来源：${ref.version.sourceFile}（${ref.version.label}）。按原库呈现，保留异文及录入差异。`].join('\n');
}
function downloadText(text,filename){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function downloadReport(){if(currentResult())downloadText(report(),`观象_${currentResult().original.name}_${state.date.slice(0,10)}.txt`);}
function openDialog(id){const el=$(id);if(!el.open)el.showModal();}
function setReferenceScript(value){referenceScript=value==='tw'?'tw':'cn';try{localStorage.setItem(REFERENCE_SCRIPT_KEY,referenceScript);}catch{}}
function renderLibrary(){
 const version=DATABASE_REFERENCES.versions[referenceScript];
 const h=version.hexagrams.find(item=>item.number===libraryState.number);
 const canonical=HEXAGRAMS.find(item=>item.number===libraryState.number);
 const bits=[...TRIGRAMS[canonical.lower].bits,...TRIGRAMS[canonical.upper].bits];
 const corpus=libraryState.corpus;
 $('libraryScript').value=referenceScript;
 $('libraryCorpus').value=corpus;
 $('libraryHexagram').value=String(libraryState.number);
 $('libraryTarget').value=String(libraryState.target);
 $('libraryLine').innerHTML='<option value="0">卦辞／总论</option>'+bits.map((bit,i)=>`<option value="${i+1}">${lineLabel(bit,i+1)}</option>`).join('');
 $('libraryLine').value=String(libraryState.line);
 $('libraryChapter').innerHTML=version.treatises.map(chapter=>`<option value="${chapter.number}">${escapeHTML(chapter.title)}</option>`).join('');
 $('libraryChapter').value=String(libraryState.chapter);
 $('libraryTrigram').innerHTML=version.trigrams.map(t=>`<option value="${t.number}">${escapeHTML(t.name)} · ${t.number}</option>`).join('');
 $('libraryTrigram').value=String(libraryState.trigram);
 $('libraryHexagramField').hidden=['treatise','categories'].includes(corpus);
 $('libraryLineField').hidden=!['gaodao','classical'].includes(corpus);
 $('libraryTargetField').hidden=corpus!=='yilin';
 $('libraryChapterField').hidden=corpus!=='treatise';
 $('libraryTrigramField').hidden=corpus!=='categories';
 let heading='',body='',plain='';
 const label=libraryState.line?lineLabel(bits[libraryState.line-1],libraryState.line):'总论';
 if(corpus==='gaodao'){
  const section=libraryState.line?h.gaodao.lines[libraryState.line-1]:h.gaodao.general;
  heading=`高岛占断与占例 · ${canonical.fullName} · ${label}`;body=gaodaoHTML(section);plain=section.text;
 }else if(corpus==='yilin'){
  const target=HEXAGRAMS.find(item=>item.number===libraryState.target);
  heading=`焦氏易林 · ${canonical.fullName} → ${target.fullName}`;
  plain=version.yilin.find(row=>row.number===libraryState.number).verses[libraryState.target-1];body=prose(plain);
 }else if(corpus==='classical'){
  const section=libraryState.line?h.lines[libraryState.line-1]:h.classical;
  heading=`卦辞与爻辞译解 · ${canonical.fullName} · ${libraryState.line?label:'卦辞'}`;
  body=classicalHTML(section);plain=`原文：\n${section.original}\n\n译文：\n${section.translation}\n\n解说：\n${section.analysis}`;
 }else if(corpus==='commentary'){
  heading=`卦文白话与解读 · ${canonical.fullName}`;plain=h.commentary;body=prose(plain);
 }else if(corpus==='treatise'){
  const chapter=version.treatises.find(item=>item.number===libraryState.chapter);
  heading=chapter.title;plain=chapter.text;body=prose(plain);
 }else{
  const trigram=version.trigrams.find(item=>item.number===libraryState.trigram);
  heading=`万物类占 · ${trigram.name}`;plain=trigram.categories;body=prose(plain);
 }
 const source=corpus==='categories'?'libqzy.so 内嵌资料':version.sourceFile;
 libraryText=`${heading}\n资料来源：${source}（${version.label}）\n\n${plain}`;
 $('libraryContent').innerHTML=`<header class="library-doc-heading"><h3>${escapeHTML(heading)}</h3><p>原库资料 · ${escapeHTML(source)} · ${version.label}</p></header>${body}<p class="db-source">按用户提供的素材原文呈现，保留异文与录入差异。</p>`;
}
function openLibrary(){
 const result=currentResult();
 if(result){libraryState.number=result.original.number;libraryState.line=result.moving;libraryState.target=result.changed.number;libraryState.trigram=result.lower;}
 renderLibrary();openDialog('libraryDialog');
}
function applyTheme(theme,remember=false){
 const value=theme==='light'?'light':'dark';
 document.documentElement.setAttribute('data-theme',value);
 const button=$('themeToggle');
 button.textContent=value==='dark'?'☀':'☾';
 const label=value==='dark'?'切换浅色模式':'切换深色模式';
 button.setAttribute('aria-label',label);button.setAttribute('title',label);
 if(remember){try{localStorage.setItem(THEME_KEY,value);}catch{}}
}
function renderHistory(){
 $('historyList').innerHTML=readingHistory.length?readingHistory.map(item=>{const r=getResult(item.records,HEXAGRAMS);return `<button class="history-item" data-history-id="${escapeHTML(item.id)}"><div class="history-top"><span>${escapeHTML(formatDate(item.date))}</span><span>回看 ↗</span></div><div class="history-title">${escapeHTML(r.original.fullName)} <span style="font-size:12px;color:#929e86">之</span> ${escapeHTML(r.changed.name)}</div><div class="history-question">${escapeHTML(item.question||'未填写占题')} · ${lineLabel(r.bits[r.moving-1],r.moving)}动</div></button>`;}).join(''):'<div class="empty-history">尚无卦录<br><span style="font:11px var(--sans);color:#a4ab9a">完成三变后，会在这里留下一笔。</span></div>';
 $('historyList').querySelectorAll('[data-history-id]').forEach(button=>button.addEventListener('click',()=>{if(busy){toast('请等待本次演筮完成');return;}const item=readingHistory.find(x=>x.id===button.dataset.historyId);if(!item)return;state={...item,phase:'done',round:2,left:item.records[2].left,records:item.records.map(r=>({...r}))};$('question').value=item.question;$('historyDialog').close();render();$('ritual').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}));
}
$('nextButton').addEventListener('click',next);$('quickButton').addEventListener('click',quick);$('resetButton').addEventListener('click',reset);
for(const id of ['methodOpen','footerMethod'])$(id).addEventListener('click',()=>openDialog('methodDialog'));
$('historyOpen').addEventListener('click',()=>{renderHistory();openDialog('historyDialog');});
$('navRitual').addEventListener('click',()=>$('ritual').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
$('themeToggle').addEventListener('click',()=>applyTheme(document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark',true));
$('libraryOpen').addEventListener('click',openLibrary);
for(const [id,key] of [['libraryCorpus','corpus'],['libraryHexagram','number'],['libraryLine','line'],['libraryTarget','target'],['libraryChapter','chapter'],['libraryTrigram','trigram']]){
 $(id).addEventListener('change',event=>{libraryState[key]=key==='corpus'?event.target.value:Number(event.target.value);renderLibrary();});
}
$('libraryScript').addEventListener('change',event=>{setReferenceScript(event.target.value);renderLibrary();renderReading();});
$('copyLibrary').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(libraryText);toast('当前资料已复制');}catch{downloadText(libraryText,'观象_资料条目.txt');toast('已下载当前资料文本');}});
$('downloadLibrary').addEventListener('click',()=>downloadText(libraryText,'观象_资料条目.txt'));
const libraryOptions=HEXAGRAMS.map(h=>`<option value="${h.number}">${h.number}. ${escapeHTML(h.fullName)}</option>`).join('');
$('libraryHexagram').innerHTML=libraryOptions;$('libraryTarget').innerHTML=libraryOptions;
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>$(button.dataset.close).close()));
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}));
$('trigramStrip').innerHTML=TRIGRAMS.slice(1).map((t,i)=>`<div class="trigram-item"><div class="symbol">${t.symbol}</div><div class="trigram-name">${t.name}</div><div class="trigram-n">${i+1}</div></div>`).join('');
render();
let savedTheme='dark';try{savedTheme=localStorage.getItem(THEME_KEY)||'dark';}catch{}
applyTheme(savedTheme);
for(const id of ['navRitual','methodOpen','historyOpen','footerMethod','themeToggle','libraryOpen'])$(id).disabled=false;
$('startupNotice').hidden=true;
