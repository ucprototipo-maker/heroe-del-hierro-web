import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const cfg = window.APP_CONFIG || {};
const publicKey = cfg.SUPABASE_PUBLISHABLE_KEY || cfg.SUPABASE_ANON_KEY;
const configured = cfg.SUPABASE_URL?.startsWith('https://') && publicKey && !publicKey.includes('PEGA_AQUI');
const supabase = configured ? createClient(cfg.SUPABASE_URL, publicKey) : null;
let demoMode = !configured;
let currentUser = null;
let students = [];
let evaluations = [];
let realtimeChannel = null;

const $ = (id) => document.getElementById(id);
const recipes = [
  {name:'Guiso de lentejas con verduras',icon:'🥘',desc:'Lentejas cocidas con zanahoria, tomate y verduras. Puede acompañarse con una fuente de vitamina C, como limón o fruta cítrica.',time:'35 min',tags:['Legumbres','Almuerzo','Vitamina C']},
  {name:'Tortilla de sangrecita',icon:'🍳',desc:'Preparación bien cocida con sangrecita, huevo y verduras picadas. Adaptar textura y porción a la edad del niño.',time:'20 min',tags:['Hierro de origen animal','Cena']},
  {name:'Quinua con carne y verduras',icon:'🥗',desc:'Quinua cocida acompañada de carne bien cocida y verduras de temporada.',time:'30 min',tags:['Quinua','Almuerzo']},
  {name:'Saltado de hígado con verduras',icon:'🍲',desc:'Hígado bien cocido con cebolla y verduras. Ofrecer con moderación y de acuerdo con las recomendaciones nutricionales para la edad.',time:'25 min',tags:['Hierro de origen animal','Almuerzo']},
  {name:'Ensalada tibia de frejoles',icon:'🥙',desc:'Frejoles cocidos con tomate, pimiento y limón, acompañados de un cereal o tubérculo.',time:'20 min',tags:['Legumbres','Vitamina C']},
  {name:'Picante suave de sangrecita',icon:'🍛',desc:'Sangrecita bien cocida con papa y verduras, usando condimentos suaves y adecuados para niños.',time:'30 min',tags:['Hierro de origen animal','Almuerzo']}
];

function seedDemo(){
  const saved = localStorage.getItem('hh_demo_data');
  if(saved){const d=JSON.parse(saved);students=d.students||[];evaluations=d.evaluations||[];return;}
  students=[
    {id:'demo-s1',name:'Valeria Quispe',age:8,grade:'3.º A',school:'I.E. Demo Huancayo',guardian_name:'Apoderado de demostración',guardian_phone:'',created_at:new Date().toISOString()},
    {id:'demo-s2',name:'Mateo Huamán',age:7,grade:'2.º B',school:'I.E. Demo Huancayo',guardian_name:'Apoderado de demostración',guardian_phone:'',created_at:new Date().toISOString()},
    {id:'demo-s3',name:'Lucía Rojas',age:9,grade:'4.º A',school:'I.E. Demo Huancayo',guardian_name:'Apoderado de demostración',guardian_phone:'',created_at:new Date().toISOString()}
  ];
  evaluations=[
    {id:'demo-e1',student_id:'demo-s1',created_at:new Date(Date.now()-3600000).toISOString(),level:'green',tired_quickly:false,sleepy:false,concentration:false,rejects_iron_food:false,marked_pallor:false,dizziness:false,frequent_headache:false,persistent_low_energy:false,notes:''},
    {id:'demo-e2',student_id:'demo-s2',created_at:new Date(Date.now()-7200000).toISOString(),level:'yellow',tired_quickly:true,sleepy:true,concentration:false,rejects_iron_food:false,marked_pallor:false,dizziness:false,frequent_headache:false,persistent_low_energy:false,notes:'Datos ficticios para demostración.'},
    {id:'demo-e3',student_id:'demo-s3',created_at:new Date(Date.now()-86400000).toISOString(),level:'green',tired_quickly:false,sleepy:false,concentration:false,rejects_iron_food:false,marked_pallor:false,dizziness:false,frequent_headache:false,persistent_low_energy:false,notes:''}
  ];
  saveDemo();
}
function saveDemo(){localStorage.setItem('hh_demo_data',JSON.stringify({students,evaluations}));}
function levelFor(v){
  if(v.marked_pallor||v.dizziness||v.frequent_headache||v.persistent_low_energy)return 'red';
  if(v.tired_quickly||v.sleepy||v.concentration||v.rejects_iron_food)return 'yellow';
  return 'green';
}
function labelFor(level){return ({green:'Verde · Energía óptima',yellow:'Amarillo · Alerta temprana',red:'Rojo · Derivación prioritaria'})[level]||'Sin evaluación';}
function badge(level){return `<span class="badge ${level}">${level==='green'?'🟢':level==='yellow'?'🟡':'🔴'} ${labelFor(level)}</span>`;}
function latestByStudent(id){return evaluations.filter(e=>e.student_id===id).sort((a,b)=>new Date(b.created_at)-new Date(a.created_at))[0];}
function formatDate(v){return new Date(v).toLocaleDateString('es-PE',{day:'2-digit',month:'short',year:'numeric'});}
function toast(msg){const el=$('toast');el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800);}
function showLogin(){ $('loginView').classList.remove('hidden');$('appView').classList.add('hidden'); }
function showApp(){ $('loginView').classList.add('hidden');$('appView').classList.remove('hidden');$('connectionLabel').textContent=demoMode?'Modo demostración':'Supabase · En tiempo real';$('todayLabel').textContent=new Date().toLocaleDateString('es-PE',{weekday:'short',day:'numeric',month:'short'});renderAll(); }
function go(page){document.querySelectorAll('.page').forEach(p=>p.classList.add('hidden'));$(page+'Page').classList.remove('hidden');document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.page===page));$('pageTitle').textContent=({dashboard:'Resumen general',students:'Estudiantes',evaluation:'Nueva evaluación',recipes:'Recetario del Héroe'})[page];if(page==='evaluation')fillStudentSelect();}
function renderAll(){renderDashboard();renderStudents();renderRecipes();fillStudentSelect();}
function renderDashboard(){
  $('totalStudents').textContent=students.length;
  const latest=students.map(s=>latestByStudent(s.id)).filter(Boolean);
  $('greenCount').textContent=latest.filter(e=>e.level==='green').length;
  $('yellowCount').textContent=latest.filter(e=>e.level==='yellow').length;
  $('redCount').textContent=latest.filter(e=>e.level==='red').length;
  const rows=[...evaluations].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,7);
  $('recentTable').innerHTML=rows.length?rows.map(e=>{const s=students.find(x=>x.id===e.student_id);return `<tr><td><b>${escapeHtml(s?.name||'Estudiante')}</b></td><td>${formatDate(e.created_at)}</td><td>${badge(e.level)}</td></tr>`}).join(''):'<tr><td colspan="3" class="empty">Aún no hay evaluaciones.</td></tr>';
}
function renderStudents(){
  $('studentsTable').innerHTML=students.length?students.map(s=>{const e=latestByStudent(s.id);return `<tr><td><b>${escapeHtml(s.name)}</b></td><td>${s.age} años</td><td>${escapeHtml(s.grade)}</td><td>${escapeHtml(s.guardian_name||'—')}</td><td>${e?badge(e.level):'<span class="muted">Pendiente</span>'}</td></tr>`}).join(''):'<tr><td colspan="5" class="empty">No hay estudiantes registrados.</td></tr>';
}
function fillStudentSelect(){ $('studentSelect').innerHTML='<option value="">Selecciona un estudiante</option>'+students.map(s=>`<option value="${s.id}">${escapeHtml(s.name)} · ${s.grade}</option>`).join(''); }
function renderRecipes(){ $('recipeGrid').innerHTML=recipes.map(r=>`<article class="recipe-card"><div class="recipe-visual">${r.icon}</div><div class="recipe-body"><h4>${r.name}</h4><p>${r.desc}</p><div class="recipe-meta"><span>⏱ ${r.time}</span>${r.tags.map(t=>`<span>${t}</span>`).join('')}</div></div></article>`).join(''); }
function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

async function loadData(){
  const [s,e]=await Promise.all([
    supabase.from('students').select('*').order('created_at',{ascending:false}),
    supabase.from('evaluations').select('*').order('created_at',{ascending:false})
  ]);
  if(s.error||e.error)throw new Error(s.error?.message||e.error?.message);
  students=s.data||[];evaluations=e.data||[];
}
function subscribeRealtime(){
  if(!supabase)return;
  if(realtimeChannel)supabase.removeChannel(realtimeChannel);
  realtimeChannel=supabase.channel('hh-live-updates')
    .on('postgres_changes',{event:'*',schema:'public',table:'students'},async()=>{await loadData();renderAll();toast('Directorio actualizado en tiempo real');})
    .on('postgres_changes',{event:'*',schema:'public',table:'evaluations'},async()=>{await loadData();renderAll();toast('Semáforo actualizado en tiempo real');})
    .subscribe();
}

$('demoBtn').addEventListener('click',()=>{demoMode=true;seedDemo();showApp();});
if(demoMode){$('demoNotice').classList.remove('hidden');$('demoBtn').classList.remove('hidden');}
else{$('loginForm').classList.remove('hidden');}
$('loginForm').addEventListener('submit',async ev=>{ev.preventDefault();$('authMessage').textContent='Ingresando...';const {data,error}=await supabase.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error){$('authMessage').textContent=error.message;return;}currentUser=data.user;try{await loadData();showApp();subscribeRealtime();}catch(err){$('authMessage').textContent='No se pudieron cargar los datos: '+err.message;}});
$('signupBtn').addEventListener('click',async()=>{const email=$('email').value,password=$('password').value;if(!email||password.length<6){$('authMessage').textContent='Ingresa un correo y una contraseña de al menos 6 caracteres.';return;}$('authMessage').textContent='Creando cuenta...';const {data,error}=await supabase.auth.signUp({email,password});$('authMessage').textContent=error?error.message:(data.session?'Cuenta creada. Ya puedes ingresar.':'Cuenta creada. Revisa tu correo para confirmar el registro y luego inicia sesión.');});
$('logoutBtn').addEventListener('click',async()=>{if(!demoMode&&supabase){if(realtimeChannel)await supabase.removeChannel(realtimeChannel);await supabase.auth.signOut();}currentUser=null;showLogin();});
document.querySelectorAll('.nav-link').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
document.querySelectorAll('[data-goto]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.goto)));
$('addStudentBtn').addEventListener('click',()=> $('studentDialog').showModal());
$('closeStudentDialog').addEventListener('click',()=> $('studentDialog').close());
$('cancelStudent').addEventListener('click',()=> $('studentDialog').close());
$('studentForm').addEventListener('submit',async ev=>{
  ev.preventDefault();const item={name:$('studentName').value.trim(),age:Number($('studentAge').value),grade:$('studentGrade').value.trim(),school:$('schoolName').value.trim(),guardian_name:$('guardianName').value.trim(),guardian_phone:$('guardianPhone').value.trim()};
  if(item.age<5||item.age>10){toast('La edad debe estar entre 5 y 10 años.');return;}
  if(demoMode){item.id='demo-'+crypto.randomUUID();item.created_at=new Date().toISOString();students.unshift(item);saveDemo();}
  else{const {data,error}=await supabase.from('students').insert(item).select().single();if(error){toast('Error al guardar: '+error.message);return;}students.unshift(data);}
  $('studentForm').reset();$('studentDialog').close();renderAll();toast('Estudiante registrado correctamente.');
});
$('evaluationForm').addEventListener('submit',async ev=>{
  ev.preventDefault();const studentId=$('studentSelect').value;if(!studentId){toast('Selecciona un estudiante.');return;}
  const names=['tired_quickly','sleepy','concentration','rejects_iron_food','marked_pallor','dizziness','frequent_headache','persistent_low_energy'];const item={student_id:studentId,notes:$('notes').value.trim()};names.forEach(n=>item[n]=$(`evaluationForm`).elements[n].checked);item.level=levelFor(item);
  if(demoMode){item.id='demo-'+crypto.randomUUID();item.created_at=new Date().toISOString();evaluations.unshift(item);saveDemo();}
  else{const {data,error}=await supabase.from('evaluations').insert(item).select().single();if(error){toast('Error al guardar: '+error.message);return;}evaluations.unshift(data);}
  const student=students.find(s=>s.id===studentId);showEvaluationResult(item,student);renderAll();toast('Evaluación guardada.');
});
function recommendedRecipes(level){
  if(level==='yellow') return [recipes[0],recipes[1],recipes[4]];
  if(level==='green') return [recipes[2],recipes[0],recipes[5]];
  return [];
}
function recipeRecommendationMarkup(level){
  if(level==='red') return '<p><b>Recetas:</b> no se muestran recomendaciones como respuesta a esta alerta. Primero debe realizarse la evaluación en el establecimiento de salud.</p>';
  const items=recommendedRecipes(level);
  return `<div class="recommendation-list"><b>Ideas de recetas para complementar una alimentación variada:</b>${items.map(r=>`<div class="recommendation-item"><span>${r.icon}</span><div><b>${escapeHtml(r.name)}</b><small>${escapeHtml(r.desc)}</small></div></div>`).join('')}</div><p class="tiny muted">Verificar alergias, tolerancia, porciones y adecuación para la edad con la familia o un profesional de nutrición. Estas recetas no diagnostican, previenen ni tratan anemia.</p>`;
}
function showEvaluationResult(e,s){
  const box=$('evaluationResult');box.className='result-box '+e.level;let message='';
  if(e.level==='green')message='No se marcaron las señales de alerta contempladas en esta ficha. Mantener el refuerzo positivo, los hábitos saludables y el seguimiento habitual.';
  if(e.level==='yellow')message='Registrar las observaciones durante la semana, informar preventivamente al apoderado y sugerir una evaluación en el establecimiento de salud.';
  if(e.level==='red')message='Contactar al apoderado el mismo día y priorizar la derivación al establecimiento de salud para evaluación profesional. No retrasar la atención por probar recetas o cambios alimentarios.';
  box.innerHTML=`<h4>${e.level==='green'?'🟢':e.level==='yellow'?'🟡':'🔴'} ${labelFor(e.level)}</h4><b>${escapeHtml(s?.name||'Estudiante')}</b><br>${message}${recipeRecommendationMarkup(e.level)}`;
  box.classList.remove('hidden');box.scrollIntoView({behavior:'smooth',block:'nearest'});
}

async function init(){
  if(demoMode){return;}
  const {data:{session}}=await supabase.auth.getSession();
  if(session){currentUser=session.user;try{await loadData();showApp();subscribeRealtime();}catch(e){$('authMessage').textContent=e.message;showLogin();}}
}
init();
