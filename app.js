import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const cfg = window.APP_CONFIG || {};
const publicKey = cfg.SUPABASE_PUBLISHABLE_KEY || cfg.SUPABASE_ANON_KEY;
const configured = cfg.SUPABASE_URL?.startsWith('https://') && publicKey && !String(publicKey).includes('PEGA_AQUI');
const supabase = configured ? createClient(cfg.SUPABASE_URL, publicKey) : null;
let currentUser = null;
let userProfile = null;
let managedUsers = [];
let students = [];
let evaluations = [];
let realtimeChannel = null;
let activeRecipeFilter = 'all';

const $ = (id) => document.getElementById(id);
const yellowSignals = ['tired_quickly', 'sleepy', 'concentration', 'rejects_iron_food'];
const redSignals = ['marked_pallor', 'dizziness', 'frequent_headache', 'persistent_low_energy'];
const allSignals = [...yellowSignals, ...redSignals];
const signalLabels = {
  tired_quickly: 'Se cansa rápidamente',
  sleepy: 'Sueño o bostezos frecuentes',
  concentration: 'Dificultad para concentrarse',
  rejects_iron_food: 'Rechaza alimentos con hierro',
  marked_pallor: 'Palidez marcada',
  dizziness: 'Mareos',
  frequent_headache: 'Dolor de cabeza frecuente',
  persistent_low_energy: 'Desgano persistente'
};

const recipes = [
  {name:'Guiso de lentejas con verduras',icon:'🥘',image:"assets/recipes/Guiso de lentejas con verduras.jpeg",desc:'Lentejas cocidas con zanahoria, tomate y verduras de temporada. Acompáñalo con una fruta o alimento fuente de vitamina C.',time:'35 min',category:'Legumbres',tags:['Legumbres','Almuerzo','Vitamina C'],ingredients:['Lentejas bien cocidas','Zanahoria y tomate','Cebolla y verduras de temporada','Limón para acompañar, si corresponde'],steps:['Lava y cocina las lentejas hasta que estén suaves.','Prepara un aderezo suave con cebolla y tomate.','Agrega las verduras y las lentejas; cocina hasta integrar.','Sirve con una fruta o acompañamiento fuente de vitamina C.']},
  {name:'Tortilla de sangrecita',icon:'🍳',image:"assets/recipes/Tortilla de sangrecita.jpeg",desc:'Preparación bien cocida con sangrecita, huevo y verduras picadas. Adapta la textura y la porción a la edad.',time:'20 min',category:'Hierro de origen animal',tags:['Hierro de origen animal','Cena'],ingredients:['Sangrecita de procedencia segura','Huevo','Cebolla y verduras picadas','Aceite vegetal en poca cantidad'],steps:['Asegura una adecuada higiene de manos y utensilios.','Cocina completamente la sangrecita.','Mezcla con huevo y verduras picadas.','Cocina la tortilla por ambos lados hasta que esté completamente hecha.']},
  {name:'Quinua con carne y verduras',icon:'🥗',image:"assets/recipes/Quinua con carne y verduras.jpeg",desc:'Quinua cocida acompañada de carne bien cocida y verduras de temporada.',time:'30 min',category:'Quinua',tags:['Quinua','Almuerzo'],ingredients:['Quinua lavada','Carne magra en trozos pequeños','Zanahoria y arvejas','Cebolla y hierbas suaves'],steps:['Lava la quinua según las indicaciones de preparación.','Cocina la carne completamente con un aderezo suave.','Añade las verduras y cocina hasta que estén tiernas.','Incorpora la quinua cocida y mezcla.']},
  {name:'Saltado de hígado con verduras',icon:'🍲',image:"assets/recipes/Saltado de higado con verduras.jpeg",desc:'Hígado bien cocido con cebolla y verduras. Ofrecer de acuerdo con las recomendaciones nutricionales para la edad.',time:'25 min',category:'Hierro de origen animal',tags:['Hierro de origen animal','Almuerzo'],ingredients:['Hígado','Cebolla y tomate','Verduras de temporada','Aceite vegetal en poca cantidad'],steps:['Limpia y corta los ingredientes en trozos pequeños.','Cocina completamente el hígado.','Añade cebolla, tomate y verduras.','Sirve una porción adecuada para la edad, según orientación nutricional.']},
  {name:'Ensalada tibia de frejoles',icon:'🥙',image:"assets/recipes/Ensalada tibia de frejoles.jpeg",desc:'Frejoles cocidos con tomate, pimiento y limón, acompañados de un cereal o tubérculo.',time:'20 min',category:'Legumbres',tags:['Legumbres','Vitamina C'],ingredients:['Frejoles bien cocidos','Tomate y pimiento','Limón','Papa o cereal como acompañamiento'],steps:['Cocina los frejoles hasta que estén suaves.','Pica el tomate y el pimiento en trozos pequeños.','Mezcla con los frejoles tibios.','Acompaña con limón y una porción de papa o cereal.']},
  {name:'Picante suave de sangrecita',icon:'🍛',image:"assets/recipes/Picante suave de sangrecita.jpeg",desc:'Sangrecita bien cocida con papa y verduras, usando condimentos suaves y adecuados para niños.',time:'30 min',category:'Hierro de origen animal',tags:['Hierro de origen animal','Almuerzo'],ingredients:['Sangrecita de procedencia segura','Papa','Cebolla y verduras','Condimentos suaves'],steps:['Lava y prepara los ingredientes.','Cocina completamente la sangrecita.','Añade papa y verduras en trozos pequeños.','Cocina hasta que todos los ingredientes estén bien hechos y suaves.']}
];

function levelFor(v) {
  if (redSignals.some(n => Boolean(v[n]))) return 'red';
  if (yellowSignals.some(n => Boolean(v[n]))) return 'yellow';
  return 'green';
}
function labelFor(level) { return ({green:'Verde · Energía óptima',yellow:'Amarillo · Alerta temprana',red:'Rojo · Derivación prioritaria'})[level] || 'Sin evaluación'; }
function badge(level) { return `<span class="badge ${level}">${level==='green'?'🟢':level==='yellow'?'🟡':'🔴'} ${labelFor(level)}</span>`; }
function latestByStudent(id) { return evaluations.filter(e => e.student_id === id).sort((a,b) => new Date(b.created_at)-new Date(a.created_at))[0]; }
function formatDate(v) { return new Date(v).toLocaleDateString('es-PE',{day:'2-digit',month:'short',year:'numeric'}); }
function formatDateTime(v) { return new Date(v).toLocaleString('es-PE',{day:'2-digit',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'}); }
function defaultIndications(level) {
  return ({
    green: 'Continuar con el seguimiento habitual, reforzar hábitos saludables y mantener la observación escolar.',
    yellow: 'Registrar las observaciones durante la semana, informar al apoderado y sugerir una evaluación preventiva en el establecimiento de salud.',
    red: 'Contactar al apoderado el mismo día y priorizar la evaluación en un establecimiento de salud. No retrasar la atención por probar recetas o cambios alimentarios.'
  })[level] || 'Mantener el seguimiento correspondiente.';
}
function canDeleteStudent(student) {
  return student?.created_by === currentUser?.id || userProfile?.role === 'admin';
}
function escapeHtml(s='') { return String(s).replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function toast(msg) { const el=$('toast'); el.textContent=msg; el.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),2800); }
function showLogin() { $('loginView').classList.remove('hidden'); $('appView').classList.add('hidden'); }
function roleLabel(role) { return ({admin:'Administrador',docente:'Docente',salud:'Personal de salud'})[role] || 'Usuario'; }
async function loadProfile() {
  const {data,error}=await supabase.from('profiles').select('id,role,full_name,is_active').eq('id',currentUser.id).single();
  if(error) throw new Error('No se pudo consultar el perfil. Ejecuta la actualización SQL de usuarios. '+error.message);
  userProfile=data;
  if(!userProfile.is_active) throw new Error('Esta cuenta está desactivada. Contacta al administrador.');
}
async function finishAuthenticatedEntry() {
  await loadProfile();
  if(currentUser.user_metadata?.must_change_password) {
    $('changePasswordMessage').textContent='';
    $('changePasswordDialog').showModal();
    return;
  }
  await loadData(); showApp(); subscribeRealtime();
}
function showApp() {
  $('loginView').classList.add('hidden'); $('appView').classList.remove('hidden');
  $('connectionLabel').textContent = 'Supabase · Conectado';
  $('adminNavLink').classList.toggle('hidden', userProfile?.role !== 'admin');
  const displayName=userProfile?.full_name || currentUser?.email?.split('@')[0] || 'Docente';
  $('profileName').textContent=displayName; $('profileRole').textContent=roleLabel(userProfile?.role);
  $('profileAvatar').textContent=(displayName.trim()[0]||'U').toUpperCase();
  $('todayLabel').textContent = new Date().toLocaleDateString('es-PE',{weekday:'short',day:'numeric',month:'short'});
  renderAll(); updateLivePreview();
}
function go(page) {
  document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'));
  $(page+'Page').classList.remove('hidden');
  document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page===page));
  if(page==='users' && userProfile?.role !== 'admin') { toast('Solo el administrador puede gestionar usuarios.'); go('dashboard'); return; }
  $('pageTitle').textContent = ({dashboard:'Resumen general',students:'Directorio de estudiantes',evaluation:'Nueva evaluación',recipes:'Recetario del Héroe',users:'Gestión de usuarios'})[page];
  if(page==='evaluation') fillStudentSelect();
  if(page==='users') loadManagedUsers().catch(err=>toast(err.message));
  window.scrollTo({top:0,behavior:'smooth'});
}
function renderAll() { renderDashboard(); renderStudents(); renderRecipes(); fillStudentSelect(); }
function renderDashboard() {
  $('totalStudents').textContent = students.length;
  const latest = students.map(s=>latestByStudent(s.id)).filter(Boolean);
  $('greenCount').textContent = latest.filter(e=>e.level==='green').length;
  $('yellowCount').textContent = latest.filter(e=>e.level==='yellow').length;
  $('redCount').textContent = latest.filter(e=>e.level==='red').length;
  const rows = [...evaluations].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,7);
  $('recentTable').innerHTML = rows.length ? rows.map(e=>{
    const s=students.find(x=>x.id===e.student_id);
    return `<tr><td><b>${escapeHtml(s?.name||'Estudiante')}</b></td><td>${formatDate(e.created_at)}</td><td>${badge(e.level)}</td></tr>`;
  }).join('') : '<tr><td colspan="3" class="empty">Aún no hay evaluaciones.</td></tr>';
}
function renderStudents() {
  const query = ($('studentSearch')?.value || '').trim().toLocaleLowerCase('es');
  const filter = $('studentFilter')?.value || 'all';
  const filtered = students.filter(s=>{
    const e=latestByStudent(s.id); const level=e?.level||'pending';
    const matchesQuery = `${s.name} ${s.grade} ${s.guardian_name||''}`.toLocaleLowerCase('es').includes(query);
    return matchesQuery && (filter==='all' || filter===level);
  });
  $('studentsTable').innerHTML = filtered.length ? filtered.map(s=>{
    const e=latestByStudent(s.id);
    const deleteAction=canDeleteStudent(s)
      ? `<button class="mini-action danger-action" type="button" data-student-action="delete" data-student-id="${s.id}">Eliminar</button>`
      : '';
    return `<tr><td><b>${escapeHtml(s.name)}</b></td><td>${s.age} años</td><td>${escapeHtml(s.grade)}</td><td>${escapeHtml(s.guardian_name||'—')}</td><td>${e?badge(e.level):'<span class="muted">Pendiente</span>'}</td><td><div class="student-row-actions"><button class="mini-action" type="button" data-student-action="history" data-student-id="${s.id}">Ver historial</button>${deleteAction}</div></td></tr>`;
  }).join('') : `<tr><td colspan="6" class="empty">${students.length?'No se encontraron estudiantes con esos filtros.':'No hay estudiantes registrados.'}</td></tr>`;
  $('studentCountLabel').textContent = `${filtered.length} de ${students.length} estudiantes`;
}
function fillStudentSelect() {
  const selected=$('studentSelect').value;
  $('studentSelect').innerHTML='<option value="">Selecciona un estudiante</option>'+students.map(s=>`<option value="${s.id}">${escapeHtml(s.name)} · ${escapeHtml(s.grade)}</option>`).join('');
  if(students.some(s=>s.id===selected)) $('studentSelect').value=selected;
  updateSelectedStudentInfo();
}
function updateSelectedStudentInfo() {
  const info=$('selectedStudentInfo');
  if(!info) return;
  const student=students.find(s=>s.id===$('studentSelect').value);
  if(!student) {
    info.textContent=students.length?'Selecciona un estudiante para comenzar.':'Aún no hay estudiantes registrados. Registra primero al estudiante en el módulo Estudiantes.';
    if($('previewStudentName')) $('previewStudentName').textContent='Aún no seleccionado';
    if($('previewStudentMeta')) $('previewStudentMeta').textContent=students.length?'Selecciona un estudiante en el formulario.':'Registra primero a un estudiante.';
    return;
  }
  info.textContent=[student.age?`${student.age} años`:null,student.grade||null].filter(Boolean).join(' · ') || 'Estudiante seleccionado';
  const previewName=$('previewStudentName');
  const previewMeta=$('previewStudentMeta');
  if(previewName) previewName.textContent=student.name;
  if(previewMeta) previewMeta.textContent=[student.age?`${student.age} años`:null,student.grade||null].filter(Boolean).join(' · ') || 'Datos del estudiante';
}
function renderRecipes() {
  const query=($('recipeSearch')?.value||'').trim().toLocaleLowerCase('es');
  const filtered=recipes.map((r,index)=>({...r,index})).filter(r=>{
    const matchesFilter=activeRecipeFilter==='all'||r.category===activeRecipeFilter;
    const matchesQuery=`${r.name} ${r.desc} ${r.tags.join(' ')}`.toLocaleLowerCase('es').includes(query);
    return matchesFilter&&matchesQuery;
  });
  $('recipeGrid').innerHTML=filtered.length?filtered.map(r=>`<article class="recipe-card"><div class="recipe-visual"><img src="${r.image}" alt="Fotografía de ${escapeHtml(r.name)}" loading="lazy" decoding="async"></div><div class="recipe-body"><h4>${escapeHtml(r.name)}</h4><p>${escapeHtml(r.desc)}</p><div class="recipe-meta"><span>◷ ${r.time}</span>${r.tags.slice(0,2).map(t=>`<span>${escapeHtml(t)}</span>`).join('')}</div></div><button class="recipe-more" data-recipe-index="${r.index}">Ver ingredientes y preparación →</button></article>`).join(''):'<div class="recipe-empty">No encontramos recetas con ese criterio. Prueba otra búsqueda.</div>';
}
function recommendedRecipes(level) {
  if(level==='yellow') return [recipes[0],recipes[1],recipes[4]];
  if(level==='green') return [recipes[2],recipes[0],recipes[5]];
  return [];
}
function recipeRecommendationMarkup(level, items = recommendedRecipes(level)) {
  if(level==='red') return '<p><b>Recetas:</b> no se muestran recomendaciones como respuesta a esta alerta. Primero debe realizarse la evaluación en el establecimiento de salud.</p>';
  return `<div class="recommendation-list"><b>Ideas de recetas para complementar una alimentación variada:</b>${items.map(r=>`<div class="recommendation-item"><img src="${r.image}" alt="" loading="lazy" decoding="async"><div><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.desc)}</small></div></div>`).join('')}</div><p class="tiny muted">Verificar alergias, tolerancia, porciones y adecuación para la edad con la familia o un profesional de nutrición. Estas recetas no diagnostican, previenen ni tratan anemia.</p>`;
}
function savedRecommendations(e) {
  if(Array.isArray(e.recommended_recipes) && e.recommended_recipes.length) {
    return e.recommended_recipes.map(item => {
      if(typeof item === 'string') return recipes.find(r=>r.name===item) || {name:item,desc:'',image:''};
      return item;
    });
  }
  return recommendedRecipes(e.level);
}
function showEvaluationResult(e,s) {
  const box=$('evaluationResult'); box.className='result-box '+e.level;
  let message='';
  if(e.level==='green') message='No se marcaron las señales de alerta contempladas en esta ficha.';
  if(e.level==='yellow') message='Se identificaron señales de alerta temprana que requieren seguimiento y comunicación con la familia.';
  if(e.level==='red') message='Se identificaron señales que requieren priorizar la evaluación en un establecimiento de salud.';
  const indications=e.indications || defaultIndications(e.level);
  box.innerHTML=`<h4>${e.level==='green'?'🟢':e.level==='yellow'?'🟡':'🔴'} ${labelFor(e.level)}</h4><b>${escapeHtml(s?.name||'Estudiante')}</b><p>${message}</p><div class="saved-indications"><b>Indicaciones y seguimiento</b><p>${escapeHtml(indications)}</p></div>${recipeRecommendationMarkup(e.level,savedRecommendations(e))}`;
  box.classList.remove('hidden'); box.scrollIntoView({behavior:'smooth',block:'nearest'});
}
function renderSignalHistory(e, signalNames) {
  return signalNames.map(name => `<div class="history-signal ${e[name]?'is-marked':'is-clear'}"><span>${escapeHtml(signalLabels[name])}</span><b>${e[name]?'✓ Sí':'— No'}</b></div>`).join('');
}
function renderEvaluationHistory(e) {
  const recommendations=savedRecommendations(e);
  const indications=e.indications || defaultIndications(e.level);
  const recipesMarkup=e.level==='red'
    ? '<p class="history-no-recipes">No se recomendaron recetas para esta alerta. La prioridad es la evaluación en un establecimiento de salud.</p>'
    : recommendations.length
      ? `<div class="history-recipes">${recommendations.map(r=>`<div class="history-recipe">${r.image?`<img src="${escapeHtml(r.image)}" alt="" loading="lazy">`:''}<span>${escapeHtml(r.name||'Receta')}</span></div>`).join('')}</div>`
      : '<p class="history-no-recipes">No hay recetas asociadas a este registro.</p>';
  return `<article class="history-evaluation">
    <div class="history-evaluation-head"><div><p class="eyebrow">REGISTRO DE EVALUACIÓN</p><h4>${formatDateTime(e.created_at)}</h4></div>${badge(e.level)}</div>
    <section class="history-section"><h5>Señales de alerta temprana</h5><div class="history-signals-grid">${renderSignalHistory(e,yellowSignals)}</div></section>
    <section class="history-section"><h5>Señales de derivación prioritaria</h5><div class="history-signals-grid">${renderSignalHistory(e,redSignals)}</div></section>
    <section class="history-section"><h5>Observaciones registradas</h5><p>${e.notes?escapeHtml(e.notes):'<span class="muted">No se agregaron observaciones.</span>'}</p></section>
    <section class="history-section"><h5>Indicaciones y seguimiento</h5><p>${escapeHtml(indications)}</p></section>
    <section class="history-section"><h5>Recomendaciones del recetario</h5>${recipesMarkup}</section>
  </article>`;
}
function openStudentHistory(studentId) {
  const student=students.find(s=>s.id===studentId);
  if(!student) { toast('No se encontró al estudiante.'); return; }
  const history=evaluations.filter(e=>e.student_id===studentId).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  $('historyTitle').textContent=student.name;
  $('historySubtitle').textContent=[student.age?`${student.age} años`:null,student.grade||null,student.school||null].filter(Boolean).join(' · ');
  $('studentHistoryContent').innerHTML=`<section class="history-student-summary"><div><small>APODERADO</small><b>${escapeHtml(student.guardian_name||'No registrado')}</b></div><div><small>TELÉFONO</small><b>${escapeHtml(student.guardian_phone||'No registrado')}</b></div><div><small>EVALUACIONES</small><b>${history.length}</b></div></section>${history.length?`<div class="history-timeline">${history.map(renderEvaluationHistory).join('')}</div>`:'<div class="history-empty"><b>Aún no hay evaluaciones.</b><p>Cuando registres una evaluación para este estudiante, aparecerá aquí con sus señales, observaciones, indicaciones y recetas sugeridas.</p></div>'}`;
  $('studentHistoryDialog').showModal();
}
async function deleteStudent(studentId, button) {
  const student=students.find(s=>s.id===studentId);
  if(!student) return;
  if(!canDeleteStudent(student)) { toast('Solo quien registró al estudiante o un administrador puede eliminarlo.'); return; }
  const confirmed=confirm(`¿Eliminar a ${student.name}?\n\nEsta acción eliminará permanentemente su ficha y todas las evaluaciones guardadas en su historial. No se puede deshacer.`);
  if(!confirmed) return;
  const originalText=button?.textContent;
  if(button) { button.disabled=true; button.textContent='Eliminando…'; }
  try {
    const {data,error}=await supabase.from('students').delete().eq('id',studentId).select('id');
    if(error) throw error;
    if(!data?.length) throw new Error('No se eliminó el estudiante. Verifica tus permisos o ejecuta la actualización SQL incluida.');
    students=students.filter(s=>s.id!==studentId);
    evaluations=evaluations.filter(e=>e.student_id!==studentId);
    renderAll();
    toast('Estudiante e historial eliminados correctamente.');
  } catch(err) {
    toast('No se pudo eliminar: '+(err.message||'Error desconocido.'));
  } finally {
    if(button) { button.disabled=false; button.textContent=originalText||'Eliminar'; }
  }
}
function updateLivePreview() {
  if(!$('evaluationForm')) return;
  const data={}; allSignals.forEach(n=>data[n]=$('evaluationForm').elements[n].checked);
  const level=levelFor(data);
  const y=yellowSignals.filter(n=>data[n]).length;
  const r=redSignals.filter(n=>data[n]).length;
  const total=y+r;
  const box=$('liveAssessment');
  const previousLevel=box.dataset.level || 'green';
  const levelChanged=previousLevel!==level;

  $('yellowSignalCount').textContent=`${y} marcada${y===1?'':'s'}`;
  $('redSignalCount').textContent=`${r} marcada${r===1?'':'s'}`;
  if($('previewYellowCount')) $('previewYellowCount').textContent=y;
  if($('previewRedCount')) $('previewRedCount').textContent=r;

  box.className=`live-assessment ${level}`;
  box.dataset.level=level;
  const traffic=$('trafficLight');
  if(traffic){
    traffic.dataset.level=level;
    traffic.setAttribute('aria-label',`Semáforo en ${level==='green'?'verde':level==='yellow'?'amarillo':'rojo'}`);
    traffic.querySelectorAll('[data-bulb]').forEach(bulb=>bulb.classList.toggle('active',bulb.dataset.bulb===level));
  }
  const changeLabel=$('levelChangeLabel');
  if(changeLabel) changeLabel.textContent=levelChanged?'Nivel actualizado':'Nivel actual';
  if(levelChanged){
    box.classList.remove('level-change');
    void box.offsetWidth;
    box.classList.add('level-change');
  }
  $('liveLevelTitle').textContent=labelFor(level);
  $('liveLevelText').textContent=level==='green'?'No hay señales marcadas.':level==='yellow'?`${y} señal${y===1?'':'es'} de alerta temprana marcada${y===1?'':'s'}.`:`${r} señal${r===1?'':'es'} de derivación prioritaria marcada${r===1?'':'s'}.`;

  if($('previewProgressText')) $('previewProgressText').textContent=`${total} de ${allSignals.length}`;
  if($('previewProgressBar')) $('previewProgressBar').style.width=`${(total/allSignals.length)*100}%`;

  const selected=allSignals.filter(n=>data[n]);
  const list=$('selectedSignalList');
  if(list) list.innerHTML=selected.length?selected.map(n=>{
    const input=$('evaluationForm').elements[n];
    const title=input.closest('.check-card')?.querySelector('.check-copy b')?.textContent||n;
    const priority=redSignals.includes(n)?'priority':'early';
    return `<li class="selected-signal ${priority}"><span aria-hidden="true">●</span>${escapeHtml(title)}</li>`;
  }).join(''):'<li class="no-signals">Aún no has marcado señales.</li>';

  const next={
    green:{title:'Seguimiento habitual',text:'Mantén el refuerzo positivo y los hábitos saludables. Continúa con la observación habitual.'},
    yellow:{title:'Acompañamiento preventivo',text:'Registra las observaciones durante la semana, informa al apoderado y sugiere una evaluación preventiva en el establecimiento de salud.'},
    red:{title:'Derivación prioritaria',text:'Contacta al apoderado el mismo día y prioriza la evaluación en el establecimiento de salud. No retrases la atención por probar recetas.'}
  }[level];
  const nextBox=$('liveNextStep');
  if(nextBox){nextBox.className=`preview-next-step ${level}`;$('liveNextStepTitle').textContent=next.title;$('liveNextStepText').textContent=next.text;}
}
function openRecipe(index) {
  const r=recipes[index]; if(!r) return;
  $('recipeDetail').innerHTML=`<div class="recipe-detail-visual"><img src="${r.image}" alt="Fotografía de ${escapeHtml(r.name)}"></div><div class="recipe-detail-content"><p class="eyebrow">RECETARIO DEL HÉROE · ${escapeHtml(r.time)}</p><h3>${escapeHtml(r.name)}</h3><p>${escapeHtml(r.desc)}</p><h4>Ingredientes sugeridos</h4><ul>${r.ingredients.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul><h4>Preparación</h4><ol>${r.steps.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ol><p class="tiny muted">Contenido educativo general. Ajustar ingredientes, textura y porción a la edad, alergias y tolerancia del niño con orientación familiar o nutricional.</p><div class="form-actions"><button class="btn secondary" type="button" id="closeRecipeDialog">Cerrar</button></div></div>`;
  $('recipeDialog').showModal();
  $('closeRecipeDialog').addEventListener('click',()=>$('recipeDialog').close(),{once:true});
}

async function loadData() {
  const [s,e]=await Promise.all([
    supabase.from('students').select('*').order('created_at',{ascending:false}),
    supabase.from('evaluations').select('*').order('created_at',{ascending:false})
  ]);
  if(s.error||e.error) throw new Error(s.error?.message||e.error?.message);
  students=s.data||[]; evaluations=e.data||[];
}
function subscribeRealtime() {
  if(!supabase) return;
  if(realtimeChannel) supabase.removeChannel(realtimeChannel);
  realtimeChannel=supabase.channel('hh-live-updates')
    .on('postgres_changes',{event:'*',schema:'public',table:'students'},async()=>{await loadData();renderAll();toast('Directorio actualizado en tiempo real');})
    .on('postgres_changes',{event:'*',schema:'public',table:'evaluations'},async()=>{await loadData();renderAll();toast('Semáforo actualizado en tiempo real');})
    .subscribe();
}

// User administration: all privileged operations are executed by a Supabase Edge Function.
async function callAdmin(action, payload={}) {
  const {data,error}=await supabase.functions.invoke('admin-users',{body:{action,...payload}});
  if(error) {
    let detail=error.message;
    try { const body=await error.context?.json(); if(body?.error) detail=body.error; } catch {}
    throw new Error(detail || 'No se pudo completar la operación administrativa.');
  }
  if(data?.error) throw new Error(data.error);
  return data;
}
function renderManagedUsers() {
  const q=($('userSearch').value||'').trim().toLocaleLowerCase('es');
  const status=$('userStatusFilter').value;
  const rows=managedUsers.filter(u=>{
    const matches=`${u.full_name||''} ${u.email||''}`.toLocaleLowerCase('es').includes(q);
    return matches && (status==='all' || (status==='active' ? u.is_active : !u.is_active));
  });
  $('managedUsersCount').textContent=managedUsers.length;
  $('activeUsersCount').textContent=managedUsers.filter(u=>u.is_active).length;
  $('inactiveUsersCount').textContent=managedUsers.filter(u=>!u.is_active).length;
  $('usersTable').innerHTML=rows.length?rows.map(u=>`<tr>
    <td><div class="user-identity"><span class="user-avatar">${escapeHtml((u.full_name||u.email||'U').slice(0,1).toUpperCase())}</span><div><b>${escapeHtml(u.full_name||'Sin nombre')}</b><small>${escapeHtml(u.email||'Sin correo')}</small></div></div></td>
    <td><select class="role-select" data-role-user="${escapeHtml(u.id)}" ${u.id===currentUser.id?'disabled title="No puedes cambiar tu propio rol aquí"':''}><option value="docente" ${u.role==='docente'?'selected':''}>Docente</option><option value="salud" ${u.role==='salud'?'selected':''}>Personal de salud</option><option value="admin" ${u.role==='admin'?'selected':''}>Administrador</option></select></td>
    <td><span class="user-status ${u.is_active?'is-active':'is-inactive'}"><i></i>${u.is_active?'Activo':'Desactivado'}</span></td>
    <td>${u.created_at?formatDate(u.created_at):'—'}</td>
    <td><div class="user-row-actions"><button class="mini-action" data-user-action="reset" data-user-id="${escapeHtml(u.id)}" type="button">Restablecer clave</button><button class="mini-action ${u.is_active?'danger-action':'success-action'}" data-user-action="toggle" data-user-id="${escapeHtml(u.id)}" data-next-active="${u.is_active?'false':'true'}" type="button" ${u.id===currentUser.id?'disabled':''}>${u.is_active?'Desactivar':'Activar'}</button></div></td>
  </tr>`).join(''):'<tr><td colspan="5" class="empty">No hay usuarios que coincidan con la búsqueda.</td></tr>';
  $('usersFootnote').textContent=`Mostrando ${rows.length} de ${managedUsers.length} cuentas. La cuenta con la que ingresaste no puede desactivarse desde esta pantalla.`;
}
async function loadManagedUsers() {
  if(userProfile?.role!=='admin') return;
  $('usersTable').innerHTML='<tr><td colspan="5" class="empty">Cargando usuarios...</td></tr>';
  const data=await callAdmin('list');
  managedUsers=data.users||[]; renderManagedUsers();
}
function showTemporaryPassword(password,email) {
  $('tempPasswordValue').textContent=password;
  $('tempPasswordValue').dataset.email=email;
  $('tempPasswordDialog').showModal();
}

// Acceso real: no existe modo de demostración ni almacenamiento local de datos.
if (!configured || !supabase) {
  $('configNotice').classList.remove('hidden');
  $('loginSubmit').disabled = true;
  $('email').disabled = true;
  $('password').disabled = true;
  $('authMessage').textContent = 'Primero conecta la URL y la clave pública de tu proyecto Supabase en config.js. Después podrás iniciar sesión.';
} else {
  $('loginForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const button = $('loginSubmit');
    button.disabled = true;
    button.textContent = 'Verificando acceso...';
    $('authMessage').textContent = 'Conectando con Supabase...';
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: $('email').value.trim().toLowerCase(),
        password: $('password').value
      });
      if (error) throw error;
      currentUser = data.user;
      await finishAuthenticatedEntry();
    } catch (err) {
      $('authMessage').textContent = readableAuthError(err);
      if (currentUser) await supabase.auth.signOut();
      currentUser = null;
      userProfile = null;
      showLogin();
    } finally {
      button.disabled = false;
      button.innerHTML = 'Ingresar de forma segura <span>→</span>';
    }
  });
}
function readableAuthError(err) {
  const message = String(err?.message || 'No se pudo iniciar sesión.');
  if (/invalid login credentials/i.test(message)) return 'Correo o contraseña incorrectos. Verifica tus datos o solicita al administrador que restablezca tu contraseña.';
  if (/email not confirmed/i.test(message)) return 'La cuenta todavía no está confirmada. Solicita al administrador que revise su estado en Supabase.';
  if (/failed to fetch|network/i.test(message)) return 'No se pudo conectar con Supabase. Revisa la URL del proyecto y tu conexión a Internet.';
  return message;
}
$('logoutBtn').addEventListener('click',async()=>{
  if(realtimeChannel) await supabase.removeChannel(realtimeChannel);
  await supabase.auth.signOut();
  currentUser=null; userProfile=null; managedUsers=[]; students=[]; evaluations=[]; showLogin();
  $('authMessage').textContent='Sesión cerrada correctamente.';
});
document.querySelectorAll('.nav-link').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.goto)));

// User management UI
$('addUserBtn').addEventListener('click',()=>{ $('userForm').reset(); $('userFormMessage').textContent=''; $('userDialog').showModal(); });
$('closeUserDialog').addEventListener('click',()=> $('userDialog').close());
$('cancelUser').addEventListener('click',()=> $('userDialog').close());
$('refreshUsersBtn').addEventListener('click',()=>loadManagedUsers().then(()=>toast('Directorio actualizado.')).catch(e=>toast(e.message)));
$('userSearch').addEventListener('input',renderManagedUsers);
$('userStatusFilter').addEventListener('change',renderManagedUsers);
$('userForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  if(userProfile?.role!=='admin') return;
  const button=$('createUserSubmit'); button.disabled=true; button.textContent='Creando cuenta...';
  $('userFormMessage').textContent='Creando la cuenta de forma segura en Supabase...';
  try {
    const result=await callAdmin('create',{email:$('newUserEmail').value.trim().toLowerCase(),full_name:$('newUserName').value.trim(),role:$('newUserRole').value});
    $('userDialog').close();
    showTemporaryPassword(result.temporary_password,result.user.email);
    await loadManagedUsers();
    toast('Cuenta creada correctamente.');
  } catch(err) { $('userFormMessage').textContent=err.message; }
  finally { button.disabled=false; button.innerHTML='Crear cuenta <span>→</span>'; }
});
$('usersTable').addEventListener('change',async ev=>{
  const select=ev.target.closest('[data-role-user]'); if(!select) return;
  const id=select.dataset.roleUser; const role=select.value; select.disabled=true;
  try { await callAdmin('set_role',{user_id:id,role}); await loadManagedUsers(); toast('Rol actualizado.'); }
  catch(err) { toast(err.message); await loadManagedUsers(); }
  finally { select.disabled=false; }
});
$('usersTable').addEventListener('click',async ev=>{
  const button=ev.target.closest('[data-user-action]'); if(!button) return;
  const id=button.dataset.userId; const action=button.dataset.userAction; button.disabled=true;
  try {
    if(action==='toggle') {
      const next=button.dataset.nextActive==='true';
      if(!confirm(next?'¿Activar esta cuenta?':'¿Desactivar esta cuenta? El usuario perderá acceso a los datos protegidos.')) return;
      await callAdmin('set_active',{user_id:id,is_active:next});
      await loadManagedUsers(); toast(next?'Cuenta activada.':'Cuenta desactivada.');
    }
    if(action==='reset') {
      if(!confirm('Se generará una nueva contraseña temporal. La contraseña anterior dejará de funcionar. ¿Continuar?')) return;
      const result=await callAdmin('reset_password',{user_id:id});
      showTemporaryPassword(result.temporary_password,result.email);
      toast('Contraseña temporal generada.');
    }
  } catch(err) { toast(err.message); }
  finally { button.disabled=false; }
});
$('closeTempPassword').addEventListener('click',()=> $('tempPasswordDialog').close());
$('doneTempPassword').addEventListener('click',()=> $('tempPasswordDialog').close());
$('copyTempPassword').addEventListener('click',async()=>{
  try { await navigator.clipboard.writeText($('tempPasswordValue').textContent); toast('Contraseña copiada.'); }
  catch { toast('No se pudo copiar automáticamente; selecciona la contraseña.'); }
});
$('changePasswordForm').addEventListener('submit',async ev=>{
  ev.preventDefault(); const a=$('firstNewPassword').value,b=$('repeatNewPassword').value;
  if(a.length<8){$('changePasswordMessage').textContent='La contraseña debe tener al menos 8 caracteres.';return;}
  if(a!==b){$('changePasswordMessage').textContent='Las contraseñas no coinciden.';return;}
  $('changePasswordMessage').textContent='Guardando...';
  const {data,error}=await supabase.auth.updateUser({password:a,data:{...currentUser.user_metadata,must_change_password:false}});
  if(error){$('changePasswordMessage').textContent=error.message;return;}
  currentUser=data.user; $('changePasswordDialog').close(); $('changePasswordForm').reset();
  try { await loadProfile(); await loadData(); showApp(); subscribeRealtime(); toast('Contraseña actualizada correctamente.'); }
  catch(err){$('authMessage').textContent=err.message;await supabase.auth.signOut();showLogin();}
});

// Student directory and modal
$('addStudentBtn').addEventListener('click',()=> $('studentDialog').showModal());
$('closeStudentDialog').addEventListener('click',()=> $('studentDialog').close());
$('cancelStudent').addEventListener('click',()=> $('studentDialog').close());
$('studentSearch').addEventListener('input',renderStudents);
$('studentFilter').addEventListener('change',renderStudents);
$('studentsTable').addEventListener('click',async ev=>{
  const button=ev.target.closest('[data-student-action]');
  if(!button) return;
  const studentId=button.dataset.studentId;
  if(button.dataset.studentAction==='history') openStudentHistory(studentId);
  if(button.dataset.studentAction==='delete') await deleteStudent(studentId,button);
});
$('closeStudentHistory').addEventListener('click',()=> $('studentHistoryDialog').close());
$('studentHistoryDialog').addEventListener('click',ev=>{if(ev.target===$('studentHistoryDialog'))$('studentHistoryDialog').close();});
$('studentForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  const item={name:$('studentName').value.trim(),age:Number($('studentAge').value),grade:$('studentGrade').value.trim(),school:$('schoolName').value.trim(),guardian_name:$('guardianName').value.trim(),guardian_phone:$('guardianPhone').value.trim()};
  if(item.age<5||item.age>10){toast('La edad debe estar entre 5 y 10 años.');return;}
  const {data,error}=await supabase.from('students').insert(item).select().single();
  if(error){toast('Error al guardar: '+error.message);return;}
  students.unshift(data);
  $('studentForm').reset();$('studentDialog').close();renderAll();toast('Estudiante registrado correctamente.');
});

// Evaluation form with instant preview
allSignals.forEach(n=>$('evaluationForm').elements[n].addEventListener('change',updateLivePreview));
$('studentSelect').addEventListener('change',()=>{updateSelectedStudentInfo();updateLivePreview();});
$('evaluationForm').addEventListener('reset',()=>setTimeout(()=>{$('evaluationResult').classList.add('hidden');updateSelectedStudentInfo();updateLivePreview();},0));
$('evaluationForm').addEventListener('submit',async ev=>{
  ev.preventDefault();
  const studentId=$('studentSelect').value;
  if(!studentId){toast('Selecciona un estudiante.');return;}
  const item={student_id:studentId,notes:$('notes').value.trim()};
  allSignals.forEach(n=>item[n]=$('evaluationForm').elements[n].checked);
  item.level=levelFor(item);
  item.indications=$('indications').value.trim() || defaultIndications(item.level);
  item.recommended_recipes=recommendedRecipes(item.level).map(r=>({name:r.name,image:r.image,desc:r.desc}));
  const {data,error}=await supabase.from('evaluations').insert(item).select().single();
  if(error){toast('Error al guardar: '+error.message);return;}
  evaluations.unshift(data);
  const student=students.find(s=>s.id===studentId);showEvaluationResult(item,student);renderAll();updateLivePreview();toast('Evaluación guardada correctamente.');
});

// Recipe search, category filters and detail modal
$('recipeSearch').addEventListener('input',renderRecipes);
document.querySelectorAll('.filter-chip').forEach(btn=>btn.addEventListener('click',()=>{
  activeRecipeFilter=btn.dataset.filter;
  document.querySelectorAll('.filter-chip').forEach(b=>b.classList.toggle('active',b===btn));
  renderRecipes();
}));
$('recipeGrid').addEventListener('click',ev=>{
  const button=ev.target.closest('[data-recipe-index]');
  if(button)openRecipe(Number(button.dataset.recipeIndex));
});
$('recipeDialog').addEventListener('click',ev=>{if(ev.target===$('recipeDialog'))$('recipeDialog').close();});

async function init(){
  if(!configured || !supabase) return;
  const {data:{session},error}=await supabase.auth.getSession();
  if(error){$('authMessage').textContent='No se pudo recuperar la sesión: '+error.message;return;}
  if(session){
    currentUser=session.user;
    try{await finishAuthenticatedEntry();}
    catch(e){$('authMessage').textContent=readableAuthError(e);await supabase.auth.signOut();currentUser=null;userProfile=null;showLogin();}
  }
}
init();
