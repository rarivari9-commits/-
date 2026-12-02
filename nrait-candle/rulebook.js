import {BOOK_CHAPTERS as chapters, createBookSections, fitParagraphWords} from './book-content.js';
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const symbols = {
  appearance: '<path d="M3 16c6-10 20-10 26 0-6 10-20 10-26 0Z"/><circle cx="16" cy="16" r="5"/><circle cx="16" cy="16" r="1"/>',
  nature: '<path d="M16 27 5 16C-2 7 10 0 16 9 22 0 34 7 27 16Z"/><path d="m16 9-4 7 6 3-4 7"/>',
  path: '<path d="m3 8 8-4 10 4 8-4v22l-8 3-10-4-8 4Z M11 4v21m10-17v21"/><path d="m7 20 8-8 8 6 3-8"/>',
  craft: '<path d="m4 5 4-3 11 9-4 5Zm12 10 3-3 10 13-3 3ZM2 19h12l3-4h13l-6 6h-7l-1 5H6l-1-5Z"/>',
  game: '<circle cx="16" cy="16" r="12"/><path d="m21 9-3 10-9 4 4-10Z M16 1v4m0 22v4M1 16h4m22 0h4"/>',
};
const icon = id => `<svg viewBox="0 0 32 32" aria-hidden="true">${symbols[id]}</svg>`;
const stamp = (id, small = false) => `<div class="rb-stamp${small?' rb-stamp-small':''}" aria-hidden="true">${icon(id)}</div>`;
const rules = (label, count = 2) => `<section class="rb-field"><h3>${label}</h3><div class="rb-lines" aria-hidden="true">${'<i></i>'.repeat(count)}</div></section>`;
const engraving = id => {
  if (id === 'path') return `<svg class="rb-engraving rb-route" viewBox="0 0 280 115" aria-hidden="true"><path d="M13 85 38 40 63 85m-40-17 15-28 14 27M7 90h63M201 90l27-38 19 38m-33-19 14-19 9 17M196 95h62"/><path class="rb-dashed" d="M49 96c42 5 17-43 64-38s27 43 61 27 4-54 40-53"/><path d="m206 23 12 8-5 12M110 61l-4 10h10l-5-10Zm-6 10v10h14V71m-18-1 11-14 12 14M150 36l2-13 2 13 12 2-12 2-2 12-2-12-12-2Z"/><path class="rb-hatching" d="m27 77 7-14m-4 21 7-14m1 12 6-11m173 12 6-10m1 14 5-10"/></svg>`;
  if (id === 'craft') return `<svg class="rb-engraving rb-forge" viewBox="0 0 280 210" aria-hidden="true"><path d="M35 125h93l20-21h93l-29 30-40 9-5 29 13 10H82l12-11-9-35H45Zm61 13h59m-65-9h63M82 187h99"/><path d="m82 20 19-12 64 47-18 24-67-48Zm68 54 11-15 64 81-12 10ZM46 18l-7 68 8 23 10-23-1-68Zm-7 68h18m-20 25h23m-13 1v25m-7-8h14"/><path d="m170 28 46-6 11 66-46 8Z m9 10 29-4 7 43-27 5Z"/><path d="m191 51 9-6 6 6-2 17-9 4-6-7Z"/><path class="rb-hatching" d="m91 23 50 35m-44-39 51 35m-61-27 50 36m-18 80 3 22m-15-23 3 22m-15-21 5 23m30-26 2 25m13-27v26m24-48 24-7m-24 13 17-5"/></svg>`;
  return `<svg class="rb-engraving rb-compass" viewBox="0 0 280 210" aria-hidden="true"><circle cx="140" cy="101" r="73"/><circle cx="140" cy="101" r="65"/><circle cx="140" cy="101" r="7"/><path d="m140 17 12 70 71 14-71 11-12 73-12-73-71-11 71-14Z m0 24v53l53 7-53 9v54l-10-54-53-9 53-9Z M140 8v12m0 163v12M47 101h13m160 0h13m-157-65 10 10m109 109 10 10m0-129-10 10M86 155l-10 10"/><path d="m100 48 12 28-26-13m82 73 23 13-13-26M102 155l13-27-27 13m78-65 26-13-13 27"/><path class="rb-hatching" d="m140 43 2 46m-3-31 5 28m-2-12 4 13m9 15 34-1m-31 4 19-2m-46 17 5 34m-8-27 6 14"/></svg>`;
};


/** Book reading state is independent of the room and gramophone. */
export function initRulebook({config,nature,reducedMotion=false,onClose,onSound,progress={},onProgress}={}) {
  const dialog=document.createElement('section');
  dialog.id='rulebook';dialog.className='rulebook';dialog.hidden=true;dialog.tabIndex=-1;
  dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-label','Книга Нрайт');
  dialog.innerHTML=`<div class="rb-shadow" aria-hidden="true"></div><div class="rb-volume">
    <div class="rb-cover-back" aria-hidden="true"></div><div class="rb-block rb-block-left" aria-hidden="true"></div><div class="rb-block rb-block-right" aria-hidden="true"></div>
    <div class="rb-spread"><article class="rb-page rb-left"></article><article class="rb-page rb-right"></article></div><div class="rb-binding" aria-hidden="true"></div>
    <div class="rb-recalled-leaves" aria-hidden="true"><span>ОБЛИК</span><span>НРАВ</span></div>
    <div class="rb-turn-shadow" aria-hidden="true"></div><div class="rb-flip" aria-hidden="true"><div class="rb-sheet-front rb-sheet-face rb-page"></div><div class="rb-sheet-back rb-sheet-face rb-page"></div></div>
    <div class="rb-front-cover" aria-hidden="true"><div>${icon('craft')}<span>НРАЙТ</span><i></i></div></div>
    <nav class="rb-bookmarks" aria-label="Разделы книги">${chapters.map((c,i)=>`<button type="button" class="rb-bookmark" data-chapter="${c.id}" style="--ribbon:${c.color}" aria-label="${c.label}" ${i<2?'hidden':''}>${icon(c.id)}<span>${c.label}</span></button>`).join('')}</nav>
    <button class="rb-close" type="button" aria-label="Закрыть книгу и вернуться к столу"><span></span></button>
    <button class="rb-turn rb-previous" type="button" aria-label="Предыдущий разворот"><span></span></button><button class="rb-turn rb-next" type="button" aria-label="Следующий разворот"><span></span></button>
    </div><p class="rb-status" aria-live="polite"></p>`;
  (document.getElementById('experience')||document.body).append(dialog);
  const left=dialog.querySelector('.rb-left'),right=dialog.querySelector('.rb-right'),volume=dialog.querySelector('.rb-volume'),spread=dialog.querySelector('.rb-spread');
  const flip=dialog.querySelector('.rb-flip'),front=dialog.querySelector('.rb-sheet-front'),back=dialog.querySelector('.rb-sheet-back');
  const status=dialog.querySelector('.rb-status'),previous=dialog.querySelector('.rb-previous'),next=dialog.querySelector('.rb-next');
  const sections=createBookSections(config,nature);
  let opened=false,busy=false,closing=false,memories=!!progress.memoriesUnlocked,lastFocus=null;
  let pages=[],activeId=typeof progress.bookPage==='string'?progress.bookPage:'path:overview',queuedTarget=null,motion=null,resizeTimer=0;
  const timers=new Set(),animations=new Set();
  function later(callback,delay){const id=setTimeout(()=>{timers.delete(id);callback();},reducedMotion?0:delay);timers.add(id);return id;}
  function cancelMotion(){timers.forEach(clearTimeout);timers.clear();animations.forEach(a=>a.cancel());animations.clear();flip.className='rb-flip';volume.classList.remove('is-turning');motion=null;queuedTarget=null;}
  function animate(element,frames,options){const a=element.animate(frames,options);animations.add(a);a.finished.then(()=>animations.delete(a)).catch(()=>animations.delete(a));return a;}
  const persist=patch=>onProgress?.(patch);
  const sound=name=>onSound?.(name);
  const chapter=id=>chapters.find(c=>c.id===id);
  const heading=(id,subtitle='')=>{const c=chapter(id);return `<div class="rb-page-heading"><span class="rb-section-number">${c.number}</span><h2>${c.label}</h2>${subtitle?`<p>${escape(subtitle)}</p>`:''}<div class="rb-heading-rule" aria-hidden="true"></div></div>`;};
  const card=()=>{const tag=memories?'div':'button';return `<div class="rb-card-mount"><${tag} ${memories?'':'type="button" aria-label="Карта Нрайт. Вспомнить Облик и Нрав"'} class="rb-character-card${memories?' is-spent':''}"><img src="${escape(config?.images?.card)}" alt="Карта Нрайт" draggable="false"></${tag}><i></i><i></i><i></i><i></i></div>`;};
  function blockHTML(block){
    if(block.type==='heading')return heading(block.chapter,block.subtitle);
    if(block.type==='leafTitle')return `<div class="rb-leaf-title">${icon(block.chapter)}<span>${escape(block.label)}</span></div>`;
    if(block.type==='card')return card();
    if(block.type==='engraving')return engraving(block.id);
    if(block.type==='stamp')return stamp(block.id);
    if(block.type==='caption')return `<p class="rb-caption">${escape(block.text)}</p>`;
    if(block.type==='fieldTitle')return `<h3 class="rb-field-heading">${escape(block.label)}</h3>`;
    if(block.type==='paragraph')return `<p class="rb-paragraph">${escape(block.text)}</p>`;
    if(block.type==='rules')return `<div class="rb-lines" aria-hidden="true">${'<i></i>'.repeat(block.lines)}</div>`;
    if(block.type==='facts')return `<dl class="rb-facts">${block.values.map(([label,value,note])=>`<div><dt>${escape(label)}</dt><dd>${escape(value)}${note?`<em>${escape(note)}</em>`:''}</dd></div>`).join('')}</dl>`;
    if(block.type==='photo')return `<figure class="rb-photo"><div><img src="${escape(block.src)}" alt="${escape(block.alt)}" draggable="false"></div></figure>`;
    if(block.type==='image')return `<figure class="rb-illustration"><img src="${escape(block.src)}" alt="${escape(block.alt)}"><figcaption>${escape(block.caption||'')}</figcaption></figure>`;
    if(block.type==='sectionLink')return `<button type="button" class="rb-section-link" data-section="${escape(block.target)}"><span>${escape(block.label)}</span><i aria-hidden="true"></i><span>${pageNumber(block.target)||''}</span></button>`;
    return '';
  }
  const pageNumber=id=>{const i=pages.findIndex(p=>p.section===id);return i<0?null:i*2+1;};
  const leafHTML=(blocks,n)=>`<div class="rb-page-content">${blocks.map(blockHTML).join('')}</div><span class="rb-folio" aria-hidden="true">${n}</span>`;
  function allowed(){return pages.filter(p=>memories||!['appearance','nature'].includes(p.chapter));}
  function current(){return pages.find(p=>p.id===activeId)||pages.find(p=>p.id==='path:overview')||pages[0];}
  function setBusy(value){busy=value;dialog.setAttribute('aria-busy',String(value));volume.classList.toggle('is-busy',value);}
  function updateNavigation(){
    const p=current();if(!p)return;dialog.dataset.chapter=p.chapter;dialog.dataset.page=p.id;dialog.classList.toggle('has-memories',memories);
    const list=allowed(),index=list.findIndex(v=>v.id===p.id);previous.hidden=index<=0;next.hidden=index>=list.length-1;
    dialog.querySelectorAll('[data-chapter]').forEach(b=>{b.hidden=!memories&&['appearance','nature'].includes(b.dataset.chapter);b.setAttribute('aria-current',b.dataset.chapter===p.chapter?'page':'false');});
  }
  function render(){
    const p=current();if(!p)return;activeId=p.id;
    left.innerHTML=leafHTML(p.left,p.number);right.innerHTML=leafHTML(p.right,p.number+1);
    left.scrollTop=right.scrollTop=dialog.scrollTop=0;updateNavigation();
  }
  // Measure actual typography, not a character quota. An oversized paragraph
  // continues at a word boundary; headings stay with at least two body lines.
  function paginate(){
    const restore=activeId,style=getComputedStyle(left);
    const paperHeight=left.clientHeight||620;
    const usable=paperHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)-30;
    volume.style.setProperty('--rb-image-cap',`${Math.max(80,usable-45)}px`);
    const measure=document.createElement('div');measure.className='rb-page rb-measure';
    measure.style.width=`${left.clientWidth}px`;measure.style.height=`${paperHeight}px`;measure.style.padding=style.padding;volume.append(measure);
    const content=document.createElement('div');content.className='rb-page-content';measure.append(content);
    const fits=blocks=>{content.innerHTML=blocks.map(blockHTML).join('');return content.offsetHeight<=usable;};
    const paginateLeaf=(source,section)=>{
      const leaves=[];let leaf=[];
      const continuation=()=>({type:'leafTitle',chapter:section.chapter,label:section.label});
      const flush=()=>{if(leaf.length){leaves.push(leaf);leaf=[];}};
      for(const sourceBlock of source.flatMap(block=>block.type==='facts'?block.values.map(value=>({...block,values:[value]})):[block])){
        let block={...sourceBlock};
        if(block.type==='fieldTitle'&&!fits([...leaf,block,{type:'rules',lines:2}]))flush();
        if(fits([...leaf,block])){leaf.push(block);continue;}
        if(block.type==='paragraph'){
          let words=String(block.text||'').split(/\s+/).filter(Boolean);
          while(words.length){
            const take=fitParagraphWords(words,text=>fits([...leaf,{...block,text}]));
            if(take){leaf.push({...block,text:words.slice(0,take).join(' ')});words=words.slice(take);if(words.length){flush();leaf=[continuation()];}}
            else if(leaf.length){flush();leaf=[];}
            else {leaf.push({...block,text:words.shift()});flush();}
          }
        }else if(block.type==='rules'){
          let remaining=block.lines;
          while(remaining>0){let count=remaining;while(count>0&&!fits([...leaf,{type:'rules',lines:count}]))count--;
            if(count){leaf.push({type:'rules',lines:count});remaining-=count;if(remaining)flush();}
            else if(leaf.length)flush();else{leaf.push({type:'rules',lines:1});remaining--;flush();}
          }
        }else{flush();leaf.push(block);}
      }
      flush();return leaves;
    };
    const nextPages=[];
    for(const section of sections){
      const leaves=[...paginateLeaf(section.left,section),...paginateLeaf(section.right,section)];
      if(leaves.length%2)leaves.push([{type:'leafTitle',chapter:section.chapter,label:section.label}]);
      for(let i=0;i<leaves.length;i+=2)nextPages.push({id:i?`${section.id}:${i/2+1}`:section.id,section:section.id,chapter:section.chapter,label:section.label,left:leaves[i],right:leaves[i+1],number:nextPages.length*2+1});
    }
    measure.remove();pages=nextPages;
    const exact=pages.find(p=>p.id===restore),sectionId=restore.replace(/:\d+$/,'');
    activeId=(exact||pages.find(p=>p.section===sectionId)||pages.find(p=>p.id==='path:overview')).id;
    if(!memories&&['appearance','nature'].includes(current().chapter))activeId='path:overview';
  }
  function focusReading(){const target=dialog.querySelector('button.rb-character-card')||dialog.querySelector('.rb-bookmark[aria-current="page"]');target?.focus({preventScroll:true});}
  function announce(){const p=current();status.textContent=`${chapter(p.chapter).label}. ${p.label}. Страницы ${p.number}–${p.number+1}.`;}
  function finishTurn(id){
    activeId=id;render();flip.className='rb-flip';volume.classList.remove('is-turning');motion=null;setBusy(false);persist({bookPage:activeId});announce();
    const nextTarget=queuedTarget;queuedTarget=null;if(nextTarget&&nextTarget!==activeId)later(()=>turnTo(nextTarget),100);
  }
  function turnTo(id){
    if(!opened||closing||id===activeId||!allowed().some(p=>p.id===id))return;
    if(busy){if(motion==='turn')queuedTarget=id;return;}
    const target=pages.find(p=>p.id===id),forward=pages.indexOf(target)>pages.indexOf(current());
    setBusy(true);motion='turn';sound('page');
    if(reducedMotion){finishTurn(id);return;}
    if(matchMedia('(max-width:700px)').matches){
      // On a stacked narrow spread use a continuous paper dissolve. A rigid
      // leaf flying across two vertically stacked pages would be misleading.
      const out=animate(spread,[{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-8px)'}],{duration:380,easing:'ease-in',fill:'forwards'});
      out.finished.then(()=>{if(!opened||closing)return;activeId=id;render();out.cancel();const incoming=animate(spread,[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:620,easing:'cubic-bezier(.2,.7,.25,1)',fill:'both'});incoming.finished.then(()=>{incoming.cancel();finishTurn(id);}).catch(()=>{});}).catch(()=>{});return;
    }
    front.innerHTML=forward?right.innerHTML:leafHTML(target.right,target.number+1);
    back.innerHTML=forward?leafHTML(target.left,target.number):left.innerHTML;
    flip.querySelectorAll('button').forEach(b=>{b.tabIndex=-1;b.disabled=true;});
    flip.className=`rb-flip is-visible ${forward?'is-forward':'is-backward'}`;
    volume.classList.add('is-turning');
    // Only the covered leaf changes beforehand. The exposed stationary page
    // remains intact until its printed reverse has physically landed on it.
    if(forward)right.innerHTML=leafHTML(target.right,target.number+1);else left.innerHTML=leafHTML(target.left,target.number);
    const start=forward?0:-180,end=forward?-180:0;
    const animation=animate(flip,[
      {transform:`translateZ(3px) rotateY(${start}deg)`,offset:0},
      {transform:`translateZ(6px) rotateY(${start+(end-start)*.14}deg) rotateZ(${forward?-1:1}deg)`,offset:.2},
      {transform:`translateZ(10px) rotateY(${start+(end-start)*.52}deg) rotateZ(${forward?-1.4:1.4}deg)`,offset:.53},
      {transform:`translateZ(3px) rotateY(${end}deg)`,offset:1},
    ],{duration:1300,easing:'cubic-bezier(.34,.02,.2,1)',fill:'both'});
    animation.finished.then(()=>{if(!opened||closing)return;finishTurn(id);animation.cancel();}).catch(()=>{});
  }
  function step(delta){const list=allowed(),i=list.findIndex(p=>p.id===activeId);if(list[i+delta])turnTo(list[i+delta].id);}
  function recall(){
    if(!opened||busy||closing||memories)return;
    memories=true;activeId='path:overview';persist({memoriesUnlocked:true,bookPage:activeId});render();setBusy(true);motion='recall';sound('cardLaugh');
    if(reducedMotion){setBusy(false);motion=null;focusReading();announce();return;}
    // Two loose printed leaves travel left in succession; the Path spread is
    // never replaced. Their final resting edges remain visible at the spine.
    const memory=chapters.slice(0,2);
    memory.forEach((c,i)=>later(()=>{
      sound('page');const sheet=document.createElement('div');sheet.className='rb-memory-sheet rb-page';sheet.setAttribute('aria-hidden','true');
      sheet.innerHTML=`${heading(c.id)}${stamp(c.id)}<p class="rb-paragraph">${escape(c.id==='appearance'?config?.character?.fullName:nature?.character)}</p>`;
      volume.append(sheet);
      const a=animate(sheet,[{opacity:0,transform:'rotateY(0deg) translateZ(12px)'},{opacity:1,transform:'rotateY(-8deg) translateZ(12px)',offset:.14},{opacity:1,transform:'rotateY(-85deg) translateZ(20px)',offset:.58},{opacity:.2,transform:'rotateY(-174deg) translateZ(2px)',offset:.93},{opacity:0,transform:'rotateY(-180deg) translateZ(1px)'}],{duration:1500,easing:'cubic-bezier(.34,.02,.2,1)',fill:'both'});
      a.finished.then(()=>{a.cancel();sheet.remove();}).catch(()=>sheet.remove());
    },200+i*1400));
    later(()=>{setBusy(false);motion=null;updateNavigation();focusReading();status.textContent='Облик и Нрав перелистаны влево. Открыт Путь. Карта сохранена в альбоме.';},3150);
  }
  function open(){
    if(opened||closing)return;cancelMotion();opened=true;setBusy(true);lastFocus=document.activeElement;
    dialog.hidden=false;dialog.inert=false;dialog.classList.remove('is-closing','is-open');document.body.classList.add('book-open');
    paginate();render();sound('bookOpen');dialog.getBoundingClientRect();requestAnimationFrame(()=>dialog.classList.add('is-open'));
    later(()=>{setBusy(false);focusReading();announce();},1600);
  }
  function close(){
    if(!opened||closing)return;cancelMotion();render();closing=true;setBusy(true);sound('bookClose');dialog.classList.add('is-closing');dialog.inert=true;
    later(()=>{opened=false;closing=false;setBusy(false);dialog.hidden=true;dialog.inert=false;dialog.classList.remove('is-open','is-closing');document.body.classList.remove('book-open');onClose?.();if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});},650);
  }
  const click=event=>{
    if(event.target.closest('.rb-close'))close();
    else if(event.target.closest('button.rb-character-card'))recall();
    else if(event.target.closest('.rb-previous'))step(-1);
    else if(event.target.closest('.rb-next'))step(1);
    else if(event.target.closest('[data-section]'))turnTo(event.target.closest('[data-section]').dataset.section);
    else{const b=event.target.closest('.rb-bookmark');if(b){const first=allowed().find(p=>p.chapter===b.dataset.chapter);if(first)turnTo(first.id);}}
  };
  const key=event=>{
    if(!opened)return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close();}
    if(event.key==='ArrowRight'){event.preventDefault();step(1);}
    if(event.key==='ArrowLeft'){event.preventDefault();step(-1);}
    if(event.key!=='Tab')return;
    const controls=[...dialog.querySelectorAll('button')].filter(el=>!el.hidden&&!el.disabled&&!el.closest('[aria-hidden=true]')&&el.getClientRects().length);
    if(!controls.length){event.preventDefault();dialog.focus();return;}
    if(event.shiftKey&&(document.activeElement===controls[0]||!dialog.contains(document.activeElement))){event.preventDefault();controls.at(-1).focus();}
    else if(!event.shiftKey&&(document.activeElement===controls.at(-1)||!dialog.contains(document.activeElement))){event.preventDefault();controls[0].focus();}
  };
  const resize=()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(!opened||closing)return;cancelMotion();setBusy(false);paginate();render();},180);};
  dialog.addEventListener('click',click);document.addEventListener('keydown',key,true);addEventListener('resize',resize);
  return {open,close,get isOpen(){return opened;},dispose(){cancelMotion();clearTimeout(resizeTimer);removeEventListener('resize',resize);document.removeEventListener('keydown',key,true);dialog.removeEventListener('click',click);dialog.remove();document.body.classList.remove('book-open');}};
}
