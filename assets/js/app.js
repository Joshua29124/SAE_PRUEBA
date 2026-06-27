
const state = { content:null, current:0, completed:{}, unlocked:0, selections:{}, sequence:{}, classSelected:null, classAnswers:{} };
const $ = (sel) => document.querySelector(sel);
const el = (tag, attrs={}, children=[]) => {
  const n=document.createElement(tag);
  Object.entries(attrs||{}).forEach(([k,v])=>{
    if(k==='class') n.className=v; else if(k==='html') n.innerHTML=v; else if(k.startsWith('on')) n.addEventListener(k.substring(2),v); else n.setAttribute(k,v);
  });
  (Array.isArray(children)?children:[children]).filter(Boolean).forEach(c=> n.appendChild(typeof c==='string'?document.createTextNode(c):c));
  return n;
};
const lines = (txt='') => String(txt).split('\n').map(s=>s.trim()).filter(Boolean);
const escapeHtml = s => String(s||'').replace(/[&<>"]/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));

async function boot(){
  SCORM.init();
  const r = await fetch('data/content.json');
  state.content = await r.json();
  state.content.scenes.forEach((s,i)=>{ if(i===0) state.completed[s.id]=false; });
  renderShell();
  renderScene(0);
}
function renderShell(){
  const m=state.content.metadata;
  $('#courseTitle').textContent=m.course;
  $('#themeTitle').textContent=m.theme;
  $('#moduleTitle').textContent=m.module;
  $('#versionPill').textContent=m.version;
  $('#sideFoot').innerHTML = `<strong>${escapeHtml(m.institution)}</strong><br>${escapeHtml(m.format)} · Prototipo funcional`;
  renderNav();
}
function renderNav(){
  const nav=$('#navList'); nav.innerHTML='';
  state.content.scenes.forEach((s,i)=>{
    const locked = i>state.unlocked;
    const b=el('button',{class:`navItem ${i===state.current?'active':''} ${state.completed[s.id]?'done':''} ${locked?'locked':''}`, onclick:()=>{ if(!locked) renderScene(i); }},[
      el('span',{class:'num'},[state.completed[s.id]?'✓':String(i+1).padStart(2,'0')]),
      el('span',{class:'navTitle'},[s.title])
    ]);
    nav.appendChild(b);
  });
  const done = Object.values(state.completed).filter(Boolean).length;
  const total = state.content.scenes.length;
  $('#progressText').textContent = `${done}/${total}`;
  $('#progressFill').style.width = `${Math.round((done/total)*100)}%`;
}
function imgFor(i){ return `assets/img/scene_${String(i+1).padStart(2,'0')}.svg`; }
function renderScene(i){
  state.current=i;
  const s=state.content.scenes[i];
  const stage=$('#stage'); stage.innerHTML='';
  $('#sceneCounter').textContent = `Escena ${i+1} de ${state.content.scenes.length}`;
  const left = el('section',{class:'card'},[
    el('div',{class:'eyebrow'},[s.type]),
    el(i===0?'h1':'h2',{},[s.title]),
    el('p',{class:'lead'},[s.text || '']),
    el('div',{class:'instruction'},[s.instruction || 'Revisa la información de esta escena.'])
  ]);
  const comp = renderComponent(s);
  left.appendChild(comp);
  const right = el('aside',{class:'visual ' + (i===0?'logoVisual':'')},[
    el('img',{src: i===0 ? 'assets/img/sae_logo.png' : imgFor(i), alt:s.visual || s.title})
  ]);
  const scene = el('div',{class:'scene'},[left,right]);
  stage.appendChild(scene);
  updateActions();
  renderNav();
}
function completeCurrent(){
  const s=state.content.scenes[state.current];
  state.completed[s.id]=true;
  state.unlocked=Math.max(state.unlocked,state.current+1);
  renderNav(); updateActions();
}
function isComplete(){ return !!state.completed[state.content.scenes[state.current].id]; }
function updateActions(){
  const i=state.current, total=state.content.scenes.length;
  $('#prevBtn').disabled=i===0;
  $('#nextBtn').textContent = i===total-1 ? 'Finalizar tema' : 'Siguiente';
  $('#nextBtn').disabled = !isComplete();
}
function next(){
  const total=state.content.scenes.length;
  if(!isComplete()) return;
  if(state.current===total-1){
    SCORM.complete();
    showModal('Tema finalizado', 'Tu avance fue registrado. Puedes cerrar esta ventana o volver al curso en el LMS SAE.');
  } else renderScene(state.current+1);
}
function prev(){ if(state.current>0) renderScene(state.current-1); }
function showModal(title, body){
  $('#modalTitle').textContent=title; $('#modalBody').textContent=body; $('#modal').classList.add('show');
}
function hideModal(){ $('#modal').classList.remove('show'); }
function renderComponent(s){
  const wrap=el('div',{});
  const c=s.component;
  if(c==='cover_screen' || c==='closing_screen'){
    if(c==='closing_screen' && s.cards && s.cards.length){
      wrap.appendChild(el('div',{class:'grid'},s.cards.map((card,idx)=> el('div',{class:'tile visited'},[el('div',{class:'k'},[`Clave ${idx+1}`]),el('h3',{},[card.title]),el('p',{},[card.body])]))));
    }
    const btn=el('button',{class:'btn primary', onclick:completeCurrent},[s.button || (c==='cover_screen'?'Comenzar':'Finalizar')]);
    wrap.appendChild(el('div',{style:'margin-top:22px'},[btn]));
  } else if(['objective_interactive','info_cards','interactive_nodes','comparison_columns','comparison_cards'].includes(c)){
    const cards=s.cards||[];
    const grid=el('div',{class:c==='interactive_nodes'?'nodes':'grid'});
    cards.forEach((card,idx)=>{
      const t=el('button',{class:`tile ${c==='interactive_nodes'?'node':''}`, onclick:(ev)=>{
        ev.currentTarget.classList.add('visited');
        showModal(card.title, card.body || 'Elemento revisado.');
        const all=[...grid.querySelectorAll('.tile')].every(x=>x.classList.contains('visited'));
        if(all) completeCurrent();
      }},[el('span',{class:'check'},['✓']),el('div',{class:'k'},[`${idx+1}`]),el('h3',{},[card.title]),el('p',{},[card.body || 'Selecciona para revisar.'])]);
      grid.appendChild(t);
    });
    wrap.appendChild(grid);
  } else if(c==='decision_reflection' || c==='decision_challenge'){
    const opts=el('div',{class:'options'});
    const fb=el('div',{class:'feedback'});
    (s.options||[]).forEach(o=>{
      opts.appendChild(el('button',{class:'option', onclick:(ev)=>{
        [...opts.children].forEach(x=>x.classList.remove('correct','incorrect'));
        const isCorrect = !s.correct || o.key===s.correct;
        ev.currentTarget.classList.add(isCorrect?'correct':'incorrect');
        fb.className='feedback show '+(isCorrect?'ok':'bad');
        fb.textContent = feedbackFor(s, isCorrect);
        if(isCorrect || c==='decision_reflection') completeCurrent();
      }},[el('span',{class:'letter'},[o.key]),el('span',{},[o.text])]))
    });
    wrap.appendChild(opts); wrap.appendChild(fb);
  } else if(c==='checklist_reveal'){
    const list=el('div',{class:'checklist'});
    (s.checklist||[]).forEach(item=>{
      list.appendChild(el('button',{class:'checkItem', onclick:(ev)=>{
        ev.currentTarget.classList.add('done');
        ev.currentTarget.querySelector('.box').textContent='✓';
        if([...list.children].every(x=>x.classList.contains('done'))) completeCurrent();
      }},[el('span',{class:'box'},[]), el('span',{},[el('h3',{},[item.title]), el('p',{},[item.body])])]))
    });
    wrap.appendChild(list);
  } else if(c==='sequence_order'){
    const original=(s.steps||[]).map((x,idx)=>({...x, correct:idx}));
    const arr=original.slice().sort(()=>Math.random()-0.5);
    state.sequence[s.id]=state.sequence[s.id]||arr;
    const list=el('div',{class:'sequence'});
    function draw(){
      list.innerHTML='';
      state.sequence[s.id].forEach((step,idx)=>{
        list.appendChild(el('div',{class:'step'},[el('span',{},[`${idx+1}. ${step.title}`]),el('span',{class:'stepBtns'},[
          el('button',{class:'iconBtn', onclick:()=>{ if(idx>0){ const a=state.sequence[s.id]; [a[idx-1],a[idx]]=[a[idx],a[idx-1]]; draw(); }}},['↑']),
          el('button',{class:'iconBtn', onclick:()=>{ const a=state.sequence[s.id]; if(idx<a.length-1){ [a[idx+1],a[idx]]=[a[idx],a[idx+1]]; draw(); }}},['↓'])
        ])]));
      });
    }
    draw();
    const fb=el('div',{class:'feedback'});
    const check=el('button',{class:'btn primary', onclick:()=>{
      const ok=state.sequence[s.id].every((step,idx)=>step.correct===idx);
      fb.className='feedback show '+(ok?'ok':'bad'); fb.textContent=feedbackFor(s,ok);
      if(ok) completeCurrent();
    }},['Revisar orden']);
    wrap.appendChild(list); wrap.appendChild(el('div',{style:'margin-top:16px'},[check])); wrap.appendChild(fb);
  } else if(c==='drag_classification'){
    const data=s.classification||{items:[],categories:[]};
    const box=el('div',{class:'classification'});
    const items=el('div',{class:'items'});
    const cats=el('div',{class:'cats'});
    data.items.forEach((it,idx)=>items.appendChild(el('button',{class:'classItem', onclick:(ev)=>{ state.classSelected=idx; [...items.children].forEach(x=>x.classList.remove('active')); ev.currentTarget.classList.add('active'); }},[it.text])));
    data.categories.forEach(cat=>cats.appendChild(el('button',{class:'cat', onclick:(ev)=>{
      if(state.classSelected===null) { showModal('Selecciona un ejemplo', 'Primero elige una tarjeta de la columna izquierda.'); return; }
      const it=data.items[state.classSelected];
      if(it.category===cat){ state.classAnswers[it.text]=cat; ev.currentTarget.classList.add('correct'); ev.currentTarget.innerHTML=`<h4>${escapeHtml(cat)}</h4><small>${escapeHtml(it.text)}</small>`; items.children[state.classSelected].disabled=true; items.children[state.classSelected].classList.remove('active'); state.classSelected=null; if(Object.keys(state.classAnswers).length===data.items.length) completeCurrent(); }
      else showModal('Intenta de nuevo', 'La categoría seleccionada no corresponde a ese ejemplo. Revisa la función de cada elemento.');
    }},[el('h4',{},[cat]),el('small',{},['Selecciona un ejemplo y luego esta categoría.'])])));
    box.appendChild(items); box.appendChild(cats);
    wrap.appendChild(box);
  } else {
    wrap.appendChild(el('div',{class:'grid'},[el('button',{class:'tile',onclick:completeCurrent},[el('h3',{},['Revisar escena']),el('p',{},['Selecciona esta tarjeta para continuar.'])])]))
  }
  return wrap;
}
function feedbackFor(s, ok){
  const fb=s.feedback||'';
  if(!fb) return ok?'Respuesta correcta.':'Revisa nuevamente.';
  const correct=fb.match(/Correcto(?:\s*\([A-Z]\))?:\s*“?([^”\n]+)”?/i);
  const incorrect=fb.match(/Incorrecto(?:\s*\([A-Z\/]+\))?:\s*“?([^”\n]+)”?/i);
  if(ok && correct) return correct[1];
  if(!ok && incorrect) return incorrect[1];
  return fb.replace(/Correcto:|Incorrecto:/g,'').trim();
}
window.addEventListener('DOMContentLoaded',boot);
