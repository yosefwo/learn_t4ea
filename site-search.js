(()=>{
'use strict';
const top=document.querySelector('.top');
if(!top || document.getElementById('site-search-open'))return;
const pages=[['index.html','AIG / Pipeline'],['tcl.html','Tcl / Python / Bash'],['t4st.html','T4ST']];
const current=location.pathname.split('/').pop()||'index.html';
const icon='<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>';
const button=document.createElement('button');
button.id='site-search-open';button.type='button';button.title='חיפוש בכל האתר (Ctrl+K)';button.setAttribute('aria-label','חיפוש בכל האתר');button.innerHTML=icon+'<span>חיפוש</span>';
top.querySelector('#theme')?.before(button);
const dialog=document.createElement('dialog');dialog.id='site-search-dialog';dialog.setAttribute('aria-labelledby','site-search-title');
dialog.innerHTML='<div class="ss-header"><h2 id="site-search-title">חיפוש באתר</h2><button type="button" id="site-search-close" aria-label="סגור חיפוש">✕</button></div><div class="ss-input">'+icon+'<input id="site-search-input" type="search" enterkeyhint="search" autocomplete="off" dir="auto" placeholder="הקלד שאלה, מושג או מילה..." aria-label="חיפוש בכל מדריכי האתר"><button type="button" id="site-search-clear" aria-label="נקה חיפוש">✕</button></div><div class="ss-tools"><label><input type="checkbox" id="site-search-quiz"> שאלות מבחן בלבד</label><span id="site-search-status" role="status"></span></div><div id="site-search-results"></div>';
document.body.append(dialog);
const input=dialog.querySelector('#site-search-input'), quizOnly=dialog.querySelector('#site-search-quiz'), status=dialog.querySelector('#site-search-status'), results=dialog.querySelector('#site-search-results');
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const norm=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[\u0591-\u05bd\u05bf-\u05c7]/g,'').replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\b(?:simplify|simplifies|simplified|simplifying)\b/g,'simplify').replace(/\b(?:validate|validates|validated|validating|validation)\b/g,'validate').replace(/\bpipelines\b/g,'pipeline').trim();
const stop=new Set('what which how when where who is are was were be been being a an the of in on to for from by with and or as you your gives give possibility should done does do can could would answers possible select all that apply true false question'.split(' '));
function tokens(q){const words=norm(q).replace(/\bmultiple answers (?:are )?possible\b/g,' ').split(' ').filter(Boolean), useful=words.filter(w=>!stop.has(w));return [...new Set(useful.length?useful:words)]}
function txt(node){const clone=node.cloneNode(true);clone.querySelectorAll('script,style,svg,button,.result,.quiz-reference,template,[hidden]').forEach(e=>e.remove());const walker=clone.ownerDocument.createTreeWalker(clone,4);const parts=[];while(walker.nextNode())parts.push(walker.currentNode.nodeValue);return clean(parts.join(' '))}
function indexPage(doc,file,label){
 const out=[];
 function entry(id,title,body,kind,chapter){
  if(!id || !title)return;
  out.push({file,label,id,title,body,kind,chapter,nt:norm(title),nb:norm(body)});
 }
 doc.querySelectorAll('main section[data-lesson], main section#glossary').forEach(section=>{
  const chapter=clean(section.querySelector('h2')?.textContent)||section.id;
  if(section.id==='glossary'){
   section.querySelectorAll('.glossary-entry[id]').forEach(a=>entry(a.id,clean(a.querySelector('h3')?.textContent)||a.id,txt(a),'מושג',chapter));return;
  }
  const intro=[];let active=null;
  const flush=()=>{if(active){entry(active.id,active.title,active.parts.join(' '),'חומר לימוד',chapter);active=null}};
  for(const child of section.children){
   if(child.matches('.quiz,[data-search-quiz]')){continue;}
   if(child.matches('h3[id],h4[id]')){flush();active={id:child.id,title:clean(child.textContent),parts:[]};continue;}
   if(child.matches('h2'))continue;
   const text=txt(child);if(active)active.parts.push(text);else intro.push(text);
  }
  flush();
  entry(section.id,chapter,intro.join(' '),'פרק',chapter);
  section.querySelectorAll('.quiz[id],[data-search-quiz][id]').forEach(q=>entry(q.id,clean(q.querySelector('h3,h4,summary,p')?.textContent)||'שאלת תרגול',txt(q),'שאלת מבחן',chapter));
 });
 return out;
}
let catalog=indexPage(document,current,pages.find(p=>p[0]===current)?.[1]||'AIG / Pipeline'),loaded=false,loading=null,failed=[];
async function loadOthers(){
 if(loaded)return;
 if(loading)return loading;
 loading=Promise.all(pages.filter(([file])=>file!==current).map(async([file,label])=>{
  try{const response=await fetch(file);if(!response.ok)throw Error('HTTP '+response.status);const doc=new DOMParser().parseFromString(await response.text(),'text/html');catalog.push(...indexPage(doc,file,label));}
  catch{failed.push(label)}
 })).then(()=>{loaded=true;render()});
 return loading;
}
function match(e,q,words){
 const all=e.nt+' '+e.nb;
 if(!words.every(w=>all.includes(w)))return -1;
 const titleHits=words.filter(w=>e.nt.includes(w)).length;
 return (e.nt.includes(q)?100:0)+(e.nb.includes(q)?25:0)+titleHits*12+(e.kind==='שאלת מבחן'?5:0);
}
function snippet(e,words){
 const body=e.body;
 if(e.kind==='שאלת מבחן')return '';
 const lower=body.toLowerCase();let pos=-1;
 for(const w of words){const p=lower.indexOf(w);if(p>=0&&(pos<0||p<pos))pos=p}
 const start=Math.max(0,pos-45);
 return (start?'…':'')+body.slice(start,start+180)+(body.length>start+180?'…':'');
}
function render(){
 const raw=input.value.trim(),q=norm(raw).replace(/\bmultiple answers (?:are )?possible\b/g,'').replace(/\bselect all that apply\b/g,'').trim(), words=tokens(raw);results.replaceChildren();
 if(!q){status.textContent='';const p=document.createElement('p');p.className='ss-empty';p.textContent='חיפוש בעברית ובאנגלית בכל המדריכים, כולל שאלות ותשובות לבחירה.';results.append(p);return}
 const matches=catalog.filter(e=>!quizOnly.checked||e.kind==='שאלת מבחן').map(e=>({e,score:match(e,q,words)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||a.e.title.localeCompare(b.e.title));
 status.textContent=matches.length+' תוצאות'+(!loaded?' · טוען את שאר המדריכים…':failed.length?' · חלק מהמדריכים לא נטענו':'');
 if(!matches.length){const p=document.createElement('p');p.className='ss-empty';p.textContent=loaded?'לא נמצאו תוצאות. נסה לחפש פחות מילים.':'מחפש במדריכים נוספים…';results.append(p);return}
 for(const {e} of matches.slice(0,100)){
  const a=document.createElement('a');a.className='ss-result';a.href=e.file+'#'+encodeURIComponent(e.id);
  const meta=document.createElement('small');meta.textContent=e.label+' · '+e.kind+(e.chapter!==e.title?' · '+e.chapter:'');
  const title=document.createElement('strong');title.dir='auto';title.textContent=e.title;
  a.append(meta,title);
  const excerpt=snippet(e,words);if(excerpt){const p=document.createElement('span');p.dir='auto';p.textContent=excerpt;a.append(p)}
  a.addEventListener('click',event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   if(e.file===current){event.preventDefault();dialog.close();for(const id of ['search','glossary-search']){const field=document.getElementById(id);if(field?.value){field.value='';field.dispatchEvent(new Event('input'))}}const target=document.getElementById(e.id);if(target){if(target.matches('details'))target.open=true;history.pushState(null,'','#'+encodeURIComponent(e.id));target.scrollIntoView({block:'start'});target.classList.add('ss-target');setTimeout(()=>target.classList.remove('ss-target'),2400)}}
  });
  results.append(a);
 }
 if(matches.length>100){const p=document.createElement('p');p.className='ss-empty';p.textContent='מוצגות 100 התוצאות הראשונות. ניתן לצמצם את החיפוש.';results.append(p)}
}
function open(){
 if(dialog.open)return;
 dialog.showModal();input.focus();render();loadOthers();
}
button.addEventListener('click',open);dialog.querySelector('#site-search-close').addEventListener('click',()=>dialog.close());
dialog.querySelector('#site-search-clear').addEventListener('click',()=>{input.value='';render();input.focus()});
input.addEventListener('input',render);quizOnly.addEventListener('change',render);
input.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){const first=results.querySelector('a');if(first){e.preventDefault();first.focus()}}if(e.key==='Enter'&&results.querySelector('a')){e.preventDefault();results.querySelector('a').click()}});
results.addEventListener('keydown',e=>{if(!['ArrowDown','ArrowUp'].includes(e.key))return;const links=[...results.querySelectorAll('a')],i=links.indexOf(document.activeElement);if(i<0)return;e.preventDefault();if(e.key==='ArrowUp'&&i===0)input.focus();else links[Math.max(0,Math.min(links.length-1,i+(e.key==='ArrowDown'?1:-1)))]?.focus()});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
dialog.addEventListener('close',()=>button.focus({preventScroll:true}));
function revealHash(){const target=document.getElementById(location.hash.slice(1));if(target?.matches('details[data-search-quiz]'))target.open=true}revealHash();window.addEventListener('hashchange',revealHash);
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();open()}});
})();