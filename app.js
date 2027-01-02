/* ===== Mi agenda · estado y lógica ===== */
const KEY = "mi-agenda:v1";
const MESES = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
const MES_AB = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
const DIAS = ["domingo","lunes","martes","miércoles","jueves","viernes","sábado"];
const TIPOS_MOV = ["Caminata","Fuerza","Cardio","Yoga","Pilates","Baile","Deporte","Estiramiento","Descanso","Otro"];
const CATS = ["Casa","Comida","Salud","Transporte","Trabajo","Placer","Regalos","Otros"];
const TIPOS_EV = [["cita","Cita"],["evento","Evento"],["cumple","Cumpleaños"]];
const DOW_AB = ["lu","ma","mi","ju","vi","sá","do"];
const EM_MOOD   = ["😔","😕","😐","🙂","🤩"];
const EM_ENERGY = ["🪫","🌗","🔆","⚡","🚀"];
const EM_MOV = {Caminata:"🚶‍♀️",Fuerza:"🏋️‍♀️",Cardio:"🏃‍♀️",Yoga:"🧘‍♀️",Pilates:"🤸‍♀️",Baile:"💃",Deporte:"⚽",Estiramiento:"🤍",Descanso:"😴",Otro:"🧩"};
const EM_CAT = {Casa:"🏠",Comida:"🍽️",Salud:"💊",Transporte:"🚇",Trabajo:"💻",Placer:"🍸",Regalos:"🎁",Otros:"🧾"};
const EM_EV = {cita:"📌",evento:"⭐",cumple:"🎂"};

const PREG_ANO = [
  ["Título del año","Si este año fuera un libro, ¿cómo se llamaría el capítulo?"],
  ["Quién fui","¿Quién era en enero y quién soy hoy? Nombrá el cambio concreto, no el sentimiento."],
  ["Lo que atravesé","¿Cuál fue la prueba más dura y qué recurso tuyo apareció para sostenerla?"],
  ["Lo que elegí","¿Cuál fue la decisión que más me cambió el año, y qué me costó tomarla?"],
  ["Lo que aprendí de mi cuerpo","¿Qué entendí este año sobre mi energía, mi descanso y mis límites físicos?"],
  ["Lo que aprendí de mis vínculos","¿Qué cambió en cómo me vinculo, doy y pido?"],
  ["Lo que dejo acá","¿Qué creencia, hábito, relación o exigencia no cruza conmigo al año que viene?"],
  ["Lo que me llevo","¿Qué quiero que sobreviva de esta versión mía?"],
  ["Mi intención","¿Cuál es la única cosa que quiero que sea verdad el 31 de diciembre del año que viene?"]
];

/* ---------- almacenamiento ---------- */
function plantilla(){
  return { v:1, name:"", curr:"$", year:new Date().getFullYear(), habits:[], events:[], years:{} };
}
let S = plantilla();
try{
  const raw = localStorage.getItem(KEY);
  if(raw){ const p = JSON.parse(raw); if(p && typeof p === "object"){ S = Object.assign(plantilla(), p); S.events ||= []; S.curr ||= "$"; } }
}catch(e){ /* navegador sin almacenamiento: la agenda funciona igual, sin guardar */ }

// Hasta la versión 4 cada día nacía con tres tareas vacías. Se limpian una vez.
if(!S.mig_tareas){
  try{
    Object.values(S.years || {}).forEach(Y => {
      Object.values((Y && Y.days) || {}).forEach(d => {
        if(Array.isArray(d.tasks)) d.tasks = d.tasks.filter(t => t && ((t.t||"").trim() || t.done));
      });
    });
  }catch(e){}
  S.mig_tareas = 1;
}

let saveTimer = null;
function save(){
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 300);
  flagSaved();
}
function flush(){
  clearTimeout(saveTimer); saveTimer = null;
  try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){}
}
let flagTimer = null;
function flagSaved(){
  const f = document.getElementById("savedFlag"); if(!f) return;
  f.classList.add("on"); clearTimeout(flagTimer);
  flagTimer = setTimeout(()=>f.classList.remove("on"), 1400);
}

function yearData(y){
  y = String(y);
  if(!S.years[y]) S.years[y] = { days:{}, months:{}, year:{} };
  const d = S.years[y];
  d.days ||= {}; d.months ||= {}; d.year ||= {};
  return d;
}
function dayData(iso, create){
  const Y = yearData(iso.slice(0,4));
  if(!Y.days[iso]){
    if(!create) return null;
    Y.days[iso] = { mood:0, energy:0, sleep:0, water:0, food:"", acts:[], gastos:[], tasks:[], diary:"", answer:"", habits:{} };
  }
  const d = Y.days[iso];
  d.habits ||= {}; d.gastos ||= [];
  // Hasta la versión 5 los minutos y el esfuerzo eran uno solo para todo el día.
  // Se reparten entre las actividades de ese día, conservando el total de minutos.
  if(!Array.isArray(d.acts)){
    d.acts = [];
    const viejas = Array.isArray(d.move) ? d.move : [];
    const tot = d.mins || 0, rp = d.rpe || 0, n = viejas.length;
    if(n){
      const parte = Math.round(tot / n);
      viejas.forEach((t, i) => d.acts.push({ t, mins: i === 0 ? tot - parte*(n-1) : parte, rpe: rp }));
    } else if(tot || rp){
      d.acts.push({ t:"Otro", mins:tot, rpe:rp });
    }
    delete d.move; delete d.mins; delete d.rpe;
  }
  if(!Array.isArray(d.tasks)) d.tasks = [];
  return d;
}

/* ---------- fechas ---------- */
const pad = n => String(n).padStart(2,"0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const diasDelMes = (y,m) => new Date(y, m+1, 0).getDate();
const diasDelAno = y => ((y%4===0 && y%100!==0) || y%400===0) ? 366 : 365;
function diaDelAno(d){
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const b = new Date(d.getFullYear(), 0, 1);
  return Math.round((a - b) / 86400000) + 1;
}

let cur = new Date();
if(cur.getFullYear() !== S.year){ cur = new Date(S.year, 0, 1); }
let vista = "dia";
let mesVista = cur.getMonth();
let mesHab = cur.getMonth();

/* ---------- utilidades ---------- */
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const n = document.createElement(tag); if(cls) n.className = cls; if(txt != null) n.textContent = txt; return n; };
const prom = a => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0;
const r1 = n => Math.round(n*10)/10;
const palabras = t => (t||"").trim() ? t.trim().split(/\s+/).length : 0;

function plata(n){
  const v = Math.round(n*100)/100;
  const txt = v % 1 === 0 ? v.toLocaleString("es-AR") : v.toLocaleString("es-AR",{minimumFractionDigits:2,maximumFractionDigits:2});
  return (S.curr || "$") + " " + txt;
}
function aNumero(txt){
  // acepta "8.500", "8500,50", "$ 8.500" y "8500.50"
  let t = String(txt||"").replace(/[^\d.,-]/g,"").trim();
  if(!t) return NaN;
  const coma = t.lastIndexOf(","), punto = t.lastIndexOf(".");
  if(coma > -1 && punto > -1){
    if(coma > punto) t = t.replace(/\./g,"").replace(",",".");
    else t = t.replace(/,/g,"");
  } else if(coma > -1){
    t = (t.length - coma - 1) === 3 ? t.replace(/,/g,"") : t.replace(",",".");
  } else if(punto > -1){
    if((t.length - punto - 1) === 3 && t.split(".").length > 1) t = t.replace(/\./g,"");
  }
  const n = parseFloat(t);
  return isNaN(n) ? NaN : Math.abs(n);
}
function gastosDe(k){ const d = dayData(k,false); return (d && d.gastos) || []; }
function totalDia(k){ return gastosDe(k).reduce((a,g)=>a+(g.m||0),0); }

function eventosDe(isoFecha){
  const md = isoFecha.slice(5);
  return S.events.filter(e => e.date === isoFecha || (e.anual && e.date.slice(5) === md));
}
function nombreKind(k){ const f = TIPOS_EV.find(x=>x[0]===k); return f ? f[1] : "Evento"; }
function anosDesde(e, isoFecha){
  if(e.kind !== "cumple" || !e.anual) return null;
  const n = Number(isoFecha.slice(0,4)) - Number(e.date.slice(0,4));
  return n > 0 ? n : null;
}

function diasDe(y, m){ // m 0-11, devuelve [iso] del mes
  const out = [];
  for(let i=1;i<=diasDelMes(y,m);i++) out.push(`${y}-${pad(m+1)}-${pad(i)}`);
  return out;
}
function registrado(d){
  if(!d) return false;
  return !!(d.mood || d.energy || (d.acts||[]).length || d.sleep || d.water || (d.food||"").trim() ||
    (d.diary||"").trim() || (d.answer||"").trim() ||
    (d.tasks||[]).some(t=>(t.t||"").trim()) || (d.gastos||[]).length || Object.values(d.habits||{}).some(Boolean));
}

/* ===================== MI DÍA ===================== */
function renderDia(){
  const d = dayData(iso(cur), true);
  const ddd = diaDelAno(cur);
  $("brandYear").textContent = cur.getFullYear();
  $("brandDay").textContent = `día ${ddd} de ${diasDelAno(cur.getFullYear())}`;
  $("dDow").textContent = DIAS[cur.getDay()];
  $("dNum").innerHTML = `${cur.getDate()} de <em>${MESES[cur.getMonth()]}</em>`;
  const hoy = iso(new Date()) === iso(cur);
  $("dMeta").textContent = cur.getFullYear() + (hoy ? " · hoy" : "");
  $("datePick").value = iso(cur);

  $("qText").textContent = preguntaDe(cur);
  $("qAnswer").value = d.answer || "";

  escala("scMood", d.mood, v => { d.mood = v; save(); renderDia(); }, EM_MOOD);
  escala("scEnergy", d.energy, v => { d.energy = v; save(); renderDia(); }, EM_ENERGY);

  const cm = $("chMove");
  if(cm.dataset.listo !== "1"){
    cm.innerHTML = "";
    TIPOS_MOV.forEach(t => {
      const b = el("button","chip", (EM_MOV[t] ? EM_MOV[t] + " " : "") + t);
      b.type = "button"; b.dataset.mov = t;
      cm.appendChild(b);
    });
    cm.addEventListener("click", ev => {
      const b = ev.target.closest("button[data-mov]");
      if(!b || !cm.contains(b)) return;
      ev.preventDefault();
      const t = b.dataset.mov, dd = dayData(iso(cur), true);
      const i = dd.acts.findIndex(a => a.t === t);
      if(i >= 0) dd.acts.splice(i, 1);
      else dd.acts.push({ t, mins:0, rpe:0 });
      save(); renderDia();
    });
    cm.dataset.listo = "1";
  }
  cm.querySelectorAll("button[data-mov]").forEach(b => {
    b.setAttribute("aria-pressed", d.acts.some(a => a.t === b.dataset.mov));
  });
  renderActividades(d);

  $("vSleep").innerHTML = `${d.sleep ? r1(d.sleep) : "–"}<small>h</small>`;
  $("vWater").textContent = d.water || 0;

  const dr = $("wDrops"); dr.innerHTML = "";
  const vasos = Math.min(d.water || 0, 12);
  for(let i=0;i<Math.max(8,vasos);i++){
    const g = el("i", i < vasos ? "" : "off", "💧");
    g.style.animationDelay = (i*0.035) + "s";
    dr.appendChild(g);
  }

  $("fFood").value = d.food || "";
  $("fDiary").value = d.diary || "";

  const tl = $("taskList"); tl.innerHTML = "";
  if(tl.dataset.listo !== "1"){
    tl.addEventListener("click", ev => {
      const dd = dayData(iso(cur), true);
      const b = ev.target.closest("[data-tarea]");
      if(b && tl.contains(b)){
        ev.preventDefault();
        const i = Number(b.dataset.tarea);
        if(dd.tasks[i]){ dd.tasks[i].done = !dd.tasks[i].done; save(); renderDia(); }
        return;
      }
      const x = ev.target.closest("[data-borrar]");
      if(x && tl.contains(x)){
        ev.preventDefault();
        dd.tasks.splice(Number(x.dataset.borrar), 1); save(); renderDia();
      }
    });
    tl.dataset.listo = "1";
  }
  if(!d.tasks.length){
    tl.appendChild(el("p","empty","Sin tareas para hoy. Agregá las que quieras, no hay límite."));
  }
  d.tasks.forEach((t, i) => {
    const row = el("div","task" + (t.done ? " done" : ""));
    row.style.animationDelay = Math.min(i*0.03, 0.25) + "s";
    const tk = el("button","tick"); tk.type = "button"; tk.setAttribute("aria-pressed", !!t.done);
    tk.setAttribute("aria-label", `Marcar «${t.t || "tarea"}» como hecha`);
    tk.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6.5"/></svg>';
    tk.dataset.tarea = i;
    const inp = document.createElement("input");
    inp.type = "text"; inp.id = `task-${i}`; inp.value = t.t || "";
    inp.setAttribute("aria-label", "Tarea");
    inp.oninput = () => { t.t = inp.value; save(); };
    const del = el("button","habit-del","×"); del.type = "button";
    del.dataset.borrar = i;
    del.setAttribute("aria-label", `Borrar «${t.t || "tarea"}»`);
    row.append(tk, inp, del); tl.appendChild(row);
  });
  const hechas = d.tasks.filter(t => t.done).length;
  if(d.tasks.length){
    const pie = el("p","hint", hechas === d.tasks.length
      ? `✓ Las ${d.tasks.length} hechas.`
      : `${hechas} de ${d.tasks.length} hechas.`);
    pie.style.marginTop = "10px";
    tl.appendChild(pie);
  }

  renderAnillo(d);
  renderEventosDia();
  renderGastosDia(d);
  renderHabToday(d);
}

function renderActividades(d){
  const box = $("actList"); box.innerHTML = "";
  if(box.dataset.listo !== "1"){
    box.addEventListener("click", ev => {
      const dd = dayData(iso(cur), true);
      const q = ev.target.closest("[data-quitar]");
      if(q && box.contains(q)){
        ev.preventDefault();
        dd.acts.splice(Number(q.dataset.quitar), 1); save(); renderDia(); return;
      }
      const b = ev.target.closest("[data-act]");
      if(!b || !box.contains(b)) return;
      ev.preventDefault();
      const a = dd.acts[Number(b.dataset.act)];
      if(!a) return;
      const campo = b.dataset.f, paso = Number(b.dataset.d);
      const tope = campo === "mins" ? 600 : 10;
      a[campo] = Math.min(tope, Math.max(0, (a[campo] || 0) + paso));
      save(); renderDia();
    });
    box.dataset.listo = "1";
  }
  if(!d.acts.length) return;
  d.acts.forEach((a, i) => {
    const c = el("div","act");
    c.style.animationDelay = Math.min(i*0.05, 0.25) + "s";
    const hd = el("div","act-hd");
    const em = el("span","em", EM_MOV[a.t] || "🧩"); em.setAttribute("aria-hidden","true");
    const del = el("button","habit-del","×"); del.type = "button";
    del.dataset.quitar = i; del.setAttribute("aria-label", `Quitar ${a.t}`);
    hd.append(em, el("b", null, a.t), del);
    c.appendChild(hd);

    const row = el("div","row2");
    row.appendChild(stepAct(i, "mins", "Minutos", a.mins, 5, `${a.mins||0}`, "min"));
    row.appendChild(stepAct(i, "rpe", "Esfuerzo", a.rpe, 1, a.rpe ? String(a.rpe) : "–", "/10"));
    c.appendChild(row);
    box.appendChild(c);
  });
  const tot = d.acts.reduce((x,a) => x + (a.mins||0), 0);
  if(tot){
    const t = el("div","act-total");
    t.appendChild(el("span","lb", `Total del día · ${d.acts.length} ${d.acts.length===1?"actividad":"actividades"}`));
    t.appendChild(el("span","vl", `${tot} min`));
    box.appendChild(t);
  }
}
function stepAct(i, campo, etiqueta, valor, paso, texto, unidad){
  const wrap = document.createElement("div");
  wrap.appendChild(el("span","fld-label", etiqueta));
  const st = el("div","stepper");
  const menos = el("button", null, "−"); menos.type = "button";
  menos.dataset.act = i; menos.dataset.f = campo; menos.dataset.d = -paso;
  menos.setAttribute("aria-label", `Bajar ${etiqueta.toLowerCase()}`);
  const val = el("span","val"); val.textContent = texto;
  const u = document.createElement("small"); u.textContent = unidad; val.appendChild(u);
  const mas = el("button", null, "+"); mas.type = "button";
  mas.dataset.act = i; mas.dataset.f = campo; mas.dataset.d = paso;
  mas.setAttribute("aria-label", `Subir ${etiqueta.toLowerCase()}`);
  st.append(menos, val, mas);
  wrap.appendChild(st);
  return wrap;
}

function renderAnillo(d){
  const bloques = [
    !!(d.answer||"").trim(), !!d.mood, !!d.energy,
    (d.acts||[]).length > 0,
    !!d.sleep, !!d.water, !!(d.food||"").trim(),
    (d.tasks||[]).length > 0,
    !!(d.diary||"").trim(),
    S.habits.length ? S.habits.some(h=>d.habits[h.id]) : true
  ];
  const pc = Math.round(bloques.filter(Boolean).length / bloques.length * 100);
  const LEN = 2 * Math.PI * 18;
  const fg = $("ringFg");
  fg.setAttribute("stroke-dasharray", LEN.toFixed(1));
  fg.setAttribute("stroke-dashoffset", (LEN * (1 - pc/100)).toFixed(1));
  fg.style.stroke = pc === 100 ? "var(--ok)" : "var(--accent)";
  $("ringPct").textContent = pc === 100 ? "✓" : pc + "%";
}

let gCatSel = "Comida";
function renderEventosDia(){
  const box = $("dEvents"); box.innerHTML = "";
  const evs = eventosDe(iso(cur));
  evs.forEach(e => {
    const p = el("div","ev-pill");
    const i = el("span","em", EM_EV[e.kind] || "⭐"); i.setAttribute("aria-hidden","true"); p.appendChild(i);
    const n = anosDesde(e, iso(cur));
    p.appendChild(document.createTextNode(e.t + (n ? ` · cumple ${n}` : "")));
    box.appendChild(p);
  });
}
function renderGastosDia(d){
  const box = $("gList"); box.innerHTML = "";
  if(!d.gastos.length){
    box.appendChild(el("p","empty","Sin gastos anotados hoy. Anotar los chicos es lo que cambia la foto de fin de mes."));
  }
  d.gastos.forEach((g, idx) => {
    const row = el("div","gasto");
    row.style.animationDelay = Math.min(idx*0.04,0.3) + "s";
    const ge = el("span","em", EM_CAT[g.c] || "🧾"); ge.setAttribute("aria-hidden","true");
    row.appendChild(ge);
    const c = el("div","gc");
    c.appendChild(el("span","gk", g.c || "Otros"));
    c.appendChild(document.createTextNode(g.d || "—"));
    row.appendChild(c);
    row.appendChild(el("div","gq", plata(g.m || 0)));
    const del = el("button","habit-del","×"); del.type = "button";
    del.setAttribute("aria-label", `Borrar el gasto ${g.d || ""}`);
    del.onclick = () => { d.gastos.splice(idx,1); save(); renderDia(); };
    row.appendChild(del);
    box.appendChild(row);
  });
  if(d.gastos.length){
    const t = el("div","gtotal");
    t.appendChild(el("span","lb","Total del día"));
    t.appendChild(el("span","vl", plata(d.gastos.reduce((a,g)=>a+(g.m||0),0))));
    box.appendChild(t);
  }
  const cc = $("gCat"); cc.innerHTML = "";
  CATS.forEach(cat => {
    const b = el("button",null,(EM_CAT[cat]||"") + " " + cat); b.type = "button";
    b.setAttribute("aria-pressed", cat === gCatSel);
    b.onclick = () => { gCatSel = cat; renderGastosDia(dayData(iso(cur),true)); };
    cc.appendChild(b);
  });
}
function addGasto(){
  const desc = $("gDesc"), amt = $("gAmt");
  const m = aNumero(amt.value);
  if(isNaN(m) || m === 0){ amt.focus(); amt.placeholder = "Poné un número"; return; }
  const d = dayData(iso(cur), true);
  d.gastos.push({ d: desc.value.trim() || gCatSel, m, c: gCatSel });
  desc.value = ""; amt.value = ""; amt.placeholder = "Monto";
  save(); renderDia(); desc.focus();
}
function escala(id, val, cb, ems){
  const c = $(id);
  // Los botones se crean una sola vez. Después solo se actualiza su estado:
  // así el toque nunca cae sobre un elemento que acaba de ser reemplazado.
  if(c.dataset.listo !== "1"){
    c.innerHTML = "";
    for(let i=1;i<=5;i++){
      const b = document.createElement("button"); b.type = "button";
      b.dataset.v = i;
      b.setAttribute("aria-label", `${i} de 5`);
      const e = el("span","em", ems[i-1]); e.setAttribute("aria-hidden","true");
      b.append(e, el("span","nb", String(i)));
      c.appendChild(b);
    }
    c.addEventListener("click", ev => {
      const b = ev.target.closest("button[data-v]");
      if(!b || !c.contains(b)) return;
      ev.preventDefault();
      c._elegir(Number(b.dataset.v));
    });
    c.dataset.listo = "1";
  }
  c._elegir = v => cb(val === v ? 0 : v);
  c.querySelectorAll("button[data-v]").forEach(b => {
    b.setAttribute("aria-pressed", Number(b.dataset.v) === val);
  });
}
function renderHabToday(d){
  const box = $("habToday"); box.innerHTML = "";
  if(box.dataset.listo !== "1"){
    box.addEventListener("click", ev => {
      const b = ev.target.closest("[data-hab]");
      if(!b || !box.contains(b)) return;
      ev.preventDefault();
      const dd = dayData(iso(cur), true), id = b.dataset.hab;
      dd.habits[id] = !dd.habits[id]; save(); renderDia();
    });
    box.dataset.listo = "1";
  }
  if(!S.habits.length){
    const p = el("p","empty","Todavía no definiste hábitos. Andá a «Hábitos» y escribí los que querés sostener este año.");
    box.appendChild(p);
    $("habTitle").textContent = "Hábitos";
    return;
  }
  $("habTitle").textContent = `Hábitos · ${S.habits.filter(h=>d.habits[h.id]).length} de ${S.habits.length}`;
  S.habits.forEach((h, i) => {
    const row = el("div","habit-row");
    const tk = el("button","tick"); tk.type = "button";
    tk.setAttribute("aria-pressed", !!d.habits[h.id]);
    tk.setAttribute("aria-label", h.name);
    tk.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6.5"/></svg>';
    tk.dataset.hab = h.id;
    const nm = el("div","habit-name", h.name);
    const st = el("div","habit-streak");
    const r = rachaTexto(h.id);
    if(r){
      if(r.n >= 3){ const f = el("span","fire","🔥"); f.setAttribute("aria-hidden","true"); st.appendChild(f); }
      st.appendChild(document.createTextNode(r.txt));
    }
    row.style.animationDelay = Math.min(i*0.05,0.3) + "s";
    row.append(tk, nm, st); box.appendChild(row);
  });
  const hechos = S.habits.filter(h => d.habits[h.id]).length;
  if(hechos === S.habits.length && S.habits.length){
    const c = el("div","alldone");
    const e = el("span","em","🎉"); e.setAttribute("aria-hidden","true");
    c.append(e, el("span",null,"Todos tus hábitos, hechos. Así se construye un año."));
    box.appendChild(c);
  }
}
function rachaTexto(hid){
  let n = 0; const d = new Date(cur);
  while(true){
    const dd = dayData(iso(d), false);
    if(dd && dd.habits && dd.habits[hid]){ n++; d.setDate(d.getDate()-1); } else break;
    if(n > 400) break;
  }
  if(!n) return null;
  return { n, txt: n >= 2 ? `${n} días seguidos` : "hoy" };
}

/* ===================== HÁBITOS ===================== */
function renderHabitos(){
  const list = $("habEditList"); list.innerHTML = "";
  if(!S.habits.length){
    list.appendChild(el("p","empty","Elegí entre tres y seis. Los que escribas acá aparecen cada día para tildar."));
  }
  S.habits.forEach(h => {
    const row = el("div","habit-row");
    const inp = document.createElement("input");
    inp.type = "text"; inp.value = h.name; inp.maxLength = 60; inp.id = `hab-${h.id}`;
    inp.setAttribute("aria-label","Nombre del hábito");
    inp.style.cssText = "flex:1;background:transparent;border:none;padding:2px 0";
    inp.oninput = () => { h.name = inp.value; save(); };
    const del = el("button","habit-del","×"); del.type = "button";
    del.setAttribute("aria-label",`Borrar el hábito ${h.name}`);
    del.onclick = () => {
      if(del.dataset.sure){
        S.habits = S.habits.filter(x => x.id !== h.id); save(); render();
      } else {
        del.dataset.sure = "1"; del.textContent = "¿seguro?";
        del.style.fontSize = "12px"; del.classList.add("danger");
        setTimeout(()=>{ if(del.isConnected){ delete del.dataset.sure; del.textContent="×"; del.style.fontSize=""; del.classList.remove("danger"); } }, 3500);
      }
    };
    row.append(inp, del); list.appendChild(row);
  });

  monPick("habMonPick", mesHab, m => { mesHab = m; renderHabitos(); });
  renderGrid();
  renderHabBars($("habBars"), mesHab);
}
function addHabito(){
  const inp = $("habNew"); const nombre = inp.value.trim();
  if(!nombre) return;
  S.habits.push({ id: "h" + Date.now().toString(36) + Math.random().toString(36).slice(2,5), name: nombre });
  inp.value = ""; save(); renderHabitos(); renderDia();
}
function renderGrid(){
  const box = $("habGrid"); box.innerHTML = "";
  const y = S.year;
  if(!S.habits.length){ box.appendChild(el("p","empty","Agregá un hábito para ver tu grilla del mes.")); return; }
  const dd = diasDelMes(y, mesHab);
  const t = document.createElement("table");
  const thead = document.createElement("tr"); thead.appendChild(el("th"));
  for(let i=1;i<=dd;i++) thead.appendChild(el("th", null, String(i)));
  t.appendChild(thead);
  const hoyISO = iso(new Date());
  S.habits.forEach(h => {
    const tr = document.createElement("tr");
    tr.appendChild(el("td","hname", h.name));
    for(let i=1;i<=dd;i++){
      const key = `${y}-${pad(mesHab+1)}-${pad(i)}`;
      const d = dayData(key, false);
      const td = document.createElement("td");
      const c = el("span","cellbox" + (d && d.habits && d.habits[h.id] ? " on" : "") + (key === hoyISO ? " today" : ""));
      c.title = `${h.name} · ${i} de ${MESES[mesHab]}`;
      td.appendChild(c); tr.appendChild(td);
    }
    t.appendChild(tr);
  });
  box.appendChild(t);
}
function pctHabito(hid, y, m){ // m = null → año entero
  const dias = m === null ? MESES.flatMap((_,i)=>diasDe(y,i)) : diasDe(y,m);
  const hoyISO = iso(new Date());
  const validos = dias.filter(k => k <= hoyISO);
  const base = validos.length || dias.length;
  let n = 0;
  (validos.length ? validos : dias).forEach(k => { const d = dayData(k,false); if(d && d.habits && d.habits[hid]) n++; });
  return { n, base, pc: base ? Math.round(n/base*100) : 0 };
}
function renderHabBars(box, m){
  box.innerHTML = "";
  if(!S.habits.length){ box.appendChild(el("p","empty","Sin hábitos definidos todavía.")); return; }
  S.habits.forEach(h => {
    const r = pctHabito(h.id, S.year, m);
    const line = el("div","barline");
    const nm = el("div","nm");
    const e = el("span",null, r.pc >= 70 ? "🌳" : (r.pc >= 35 ? "🌿" : "🌱")); e.setAttribute("aria-hidden","true");
    nm.append(e, document.createTextNode(h.name));
    line.appendChild(nm);
    const bar = el("div","bar"); const i = el("i"); i.style.width = r.pc + "%";
    if(r.pc >= 70) i.classList.add("deep");
    bar.appendChild(i); line.appendChild(bar);
    line.appendChild(el("div","pc", r.pc + "%"));
    box.appendChild(line);
    const sub = el("p","hint", `${r.n} de ${r.base} días`);
    sub.style.margin = "2px 0 0"; box.appendChild(sub);
  });
}
function monPick(id, sel, cb){
  const c = $(id); c.innerHTML = "";
  MES_AB.forEach((m,i) => {
    const b = el("button",null,m); b.type = "button";
    b.setAttribute("aria-pressed", i === sel);
    b.onclick = () => cb(i);
    c.appendChild(b);
  });
  const act = c.children[sel]; if(act) act.scrollIntoView({block:"nearest", inline:"center"});
}

/* ===================== ESTADÍSTICAS ===================== */
function statsMes(y, m){
  const dias = diasDe(y, m);
  const regs = dias.map(k => ({k, d: dayData(k,false)})).filter(x => registrado(x.d));
  const mood = regs.filter(x=>x.d.mood).map(x=>x.d.mood);
  const ener = regs.filter(x=>x.d.energy).map(x=>x.d.energy);
  const sleep = regs.filter(x=>x.d.sleep).map(x=>x.d.sleep);
  const water = regs.filter(x=>x.d.water).map(x=>x.d.water);
  const movDias = regs.filter(x => (x.d.acts||[]).some(a => a.mins > 0));
  const mins = regs.reduce((a,x) => a + (x.d.acts||[]).reduce((b,y) => b + (y.mins||0), 0), 0);
  // desglose por tipo de actividad
  const porAct = {};
  regs.forEach(x => (x.d.acts||[]).forEach(a => {
    const k = a.t || "Otro";
    porAct[k] ||= { mins:0, n:0, rpes:[] };
    porAct[k].mins += a.mins || 0;
    porAct[k].n++;
    if(a.rpe) porAct[k].rpes.push(a.rpe);
  }));
  Object.values(porAct).forEach(v => { v.rpe = v.rpes.length ? prom(v.rpes) : 0; delete v.rpes; });
  const sesiones = Object.values(porAct).reduce((a,v) => a + v.n, 0);
  const pal = regs.reduce((a,x)=>a+palabras(x.d.diary)+palabras(x.d.answer),0);
  const respuestas = regs.filter(x=>(x.d.answer||"").trim()).length;
  const tareasOk = regs.filter(x => x.d.tasks.length && x.d.tasks.every(t => t.done)).length;
  const tareasHechas = regs.reduce((a,x) => a + x.d.tasks.filter(t => t.done).length, 0);
  const tareasTotal = regs.reduce((a,x) => a + x.d.tasks.length, 0);
  let mejor = null, peor = null;
  regs.forEach(x => {
    if(x.d.mood){
      if(!mejor || x.d.mood > mejor.d.mood) mejor = x;
      if(!peor || x.d.mood < peor.d.mood) peor = x;
    }
  });
  // racha de registro más larga
  let racha = 0, best = 0;
  dias.forEach(k => { if(registrado(dayData(k,false))){ racha++; best = Math.max(best,racha); } else racha = 0; });
  // tipo de movimiento más frecuente
  const topMov = Object.entries(porAct).sort((a,b) => b[1].mins - a[1].mins)[0] || null;
  // gastos
  const porCat = {}; let gasto = 0, nGastos = 0, diaCaro = null;
  dias.forEach(k => {
    const gs = gastosDe(k);
    let tot = 0;
    gs.forEach(g => { const v = g.m || 0; gasto += v; tot += v; nGastos++; porCat[g.c||"Otros"] = (porCat[g.c||"Otros"]||0) + v; });
    if(tot > 0 && (!diaCaro || tot > diaCaro.tot)) diaCaro = { k, tot };
  });
  const diasConGasto = dias.filter(k => totalDia(k) > 0).length;
  return { dias, regs, total:dias.length, n:regs.length, mood:prom(mood), ener:prom(ener),
    sleep:prom(sleep), water:prom(water), mins, movN:movDias.length, porAct, sesiones, pal, respuestas,
    tareasOk, tareasHechas, tareasTotal, mejor, peor, racha:best, topMov, moodN:mood.length,
    gasto, nGastos, porCat, diaCaro, diasConGasto };
}

function renderMes(){
  const y = S.year, m = mesVista;
  $("mesTitle").textContent = `${MESES[m].charAt(0).toUpperCase()+MESES[m].slice(1)} ${y}`;
  monPick("mesMonPick", m, i => { mesVista = i; calSel = null; renderMes(); });
  renderCalendario(y, m);
  renderAgendaMes(y, m);
  renderGastosMes(y, m);
  renderMovMes(y, m);
  const s = statsMes(y,m);
  const prev = m > 0 ? statsMes(y,m-1) : null;

  const tiles = $("mesTiles"); tiles.innerHTML = "";
  const delta = (a,b) => (b && b.moodN && a) ? (a-b > 0.05 ? `+${r1(a-b)} vs ${MES_AB[m-1]}` : (b-a > 0.05 ? `${r1(a-b)} vs ${MES_AB[m-1]}` : `igual que ${MES_AB[m-1]}`)) : "";
  [
    ["📓 Días anotados", s.n, `de ${s.total}`, ""],
    ["💭 Ánimo", s.moodN ? r1(s.mood) : "–", s.moodN ? "/5" : "", s.moodN ? delta(s.mood, prev && prev.mood) : ""],
    ["⚡ Energía", s.ener ? r1(s.ener) : "–", s.ener ? "/5" : "", ""],
    ["🏃‍♀️ Movimiento", s.mins, "min", s.movN ? `${s.movN} ${s.movN===1?"día":"días"}` : ""],
    ["🌙 Sueño", s.sleep ? r1(s.sleep) : "–", s.sleep ? "h" : "", "promedio"],
    ["💧 Agua", s.water ? r1(s.water) : "–", s.water ? "vasos" : "", "promedio"],
    ["🔥 Racha", s.racha, s.racha===1?"día":"días", "anotando seguido"],
    ["🖊️ Escritura", s.pal, "palabras", `${s.respuestas} respuestas`]
  ].forEach(([k,v,u,sub]) => {
    const t = el("div","tile");
    t.appendChild(el("span","k",k));
    const vv = el("div","v"); vv.textContent = v;
    if(u){ const sm = el("small",null,u); vv.appendChild(sm); }
    t.appendChild(vv);
    if(sub) t.appendChild(el("div","s",sub));
    tiles.appendChild(t);
  });

  sparkDias($("mesSpark"), s);
  $("mesSparkCap").textContent = s.moodN ? `Ánimo día a día · ${s.moodN} ${s.moodN===1?"día registrado":"días registrados"}.` : "Todavía no registraste ánimo en este mes.";

  // hitos automáticos
  const ul = $("mesHitos"); ul.innerHTML = "";
  const hitos = hitosMes(s, prev, m);
  if(!hitos.length){ ul.appendChild(el("li","empty","Anotá algunos días y acá va a aparecer el resumen del mes.")); }
  hitos.forEach(h => ul.appendChild(liHito(h)));

  renderHabBars($("mesHab"), m);

  const md = yearData(y).months[m] ||= {};
  [["mWins","wins"],["mLearn","learn"],["mHard","hard"],["mNext","next"]].forEach(([id,k]) => {
    const n = $(id); n.value = md[k] || "";
    n.oninput = () => { md[k] = n.value; save(); };
  });
}
let calSel = null;
let evKindSel = "evento";
function renderCalendario(y, m){
  $("calTitle").textContent = `${MESES[m].charAt(0).toUpperCase()+MESES[m].slice(1)} ${y}`;
  const g = $("calGrid"); g.innerHTML = "";
  DOW_AB.forEach(d => g.appendChild(el("div","dowh",d)));
  const primero = new Date(y, m, 1);
  const off = (primero.getDay() + 6) % 7; // semana arranca el lunes
  for(let i=0;i<off;i++){ const b = el("button","blank"); b.type = "button"; b.tabIndex = -1; b.setAttribute("aria-hidden","true"); g.appendChild(b); }
  const hoyISO = iso(new Date());
  for(let i=1;i<=diasDelMes(y,m);i++){
    const k = `${y}-${pad(m+1)}-${pad(i)}`;
    const b = document.createElement("button"); b.type = "button";
    if(k === hoyISO) b.classList.add("hoy");
    b.setAttribute("aria-pressed", calSel === k);
    const evs = eventosDe(k);
    b.setAttribute("aria-label", `${i} de ${MESES[m]}${evs.length ? `, ${evs.length} ${evs.length===1?"anotación":"anotaciones"}` : ""}`);
    b.appendChild(el("span",null,String(i)));
    const dots = el("div","dots");
    [...new Set(evs.map(e=>e.kind))].slice(0,3).forEach(kind => { const d = el("i"); d.className = "dot-"+kind; dots.appendChild(d); });
    b.appendChild(dots);
    b.onclick = () => { calSel = (calSel === k) ? null : k; renderMes(); };
    g.appendChild(b);
  }
  const panel = $("calDay");
  panel.hidden = !calSel;
  if(!calSel) return;
  const f = parseISO(calSel);
  $("calDayTitle").textContent = `${DIAS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]}`;
  const list = $("calDayList"); list.innerHTML = "";
  const evs = eventosDe(calSel);
  if(!evs.length) list.appendChild(el("p","empty","Nada anotado para este día."));
  evs.forEach(e => {
    const row = el("div","ev");
    const i = el("span","em", EM_EV[e.kind] || "⭐"); i.setAttribute("aria-hidden","true"); row.appendChild(i);
    const t = el("div","txt");
    const n = anosDesde(e, calSel);
    t.appendChild(el("span","kind", nombreKind(e.kind) + (e.anual ? " · cada año" : "")));
    t.appendChild(document.createTextNode(e.t + (n ? ` · cumple ${n}` : "")));
    row.appendChild(t);
    const del = el("button","habit-del","×"); del.type = "button";
    del.setAttribute("aria-label", `Borrar ${e.t}`);
    del.onclick = () => { S.events = S.events.filter(x => x.id !== e.id); save(); renderMes(); };
    row.appendChild(del);
    list.appendChild(row);
  });
  const ks = $("evKind"); ks.innerHTML = "";
  TIPOS_EV.forEach(([val,lab]) => {
    const b = el("button",null,(EM_EV[val]||"") + " " + lab); b.type = "button";
    b.setAttribute("aria-pressed", val === evKindSel);
    b.onclick = () => {
      evKindSel = val;
      if(val === "cumple") $("evYearly").checked = true;
      renderCalendario(y, m);
    };
    ks.appendChild(b);
  });
}
function addEvento(){
  if(!calSel) return;
  const inp = $("evText"); const t = inp.value.trim();
  if(!t){ inp.focus(); return; }
  S.events.push({
    id: "e" + Date.now().toString(36) + Math.random().toString(36).slice(2,5),
    date: calSel, t, kind: evKindSel,
    anual: $("evYearly").checked || evKindSel === "cumple"
  });
  inp.value = ""; $("evYearly").checked = false;
  save(); renderMes(); inp.focus();
}
function renderAgendaMes(y, m){
  const box = $("mesAgenda"); box.innerHTML = "";
  const filas = [];
  for(let i=1;i<=diasDelMes(y,m);i++){
    const k = `${y}-${pad(m+1)}-${pad(i)}`;
    eventosDe(k).forEach(e => filas.push({ e, k, i }));
  }
  if(!filas.length){
    box.appendChild(el("p","empty","Todavía no hay nada anotado en este mes. Marcá los cumpleaños una vez y se repiten solos todos los años."));
    return;
  }
  const hoyISO = iso(new Date());
  filas.forEach(({e,k,i}) => {
    const row = el("div","ev");
    const dot = el("span","em", EM_EV[e.kind] || "⭐"); dot.setAttribute("aria-hidden","true"); row.appendChild(dot);
    const t = el("div","txt");
    const n = anosDesde(e, k);
    t.appendChild(el("span","kind", nombreKind(e.kind)));
    t.appendChild(document.createTextNode(e.t + (n ? ` · cumple ${n}` : "")));
    row.appendChild(t);
    const w = el("div","when", `${i} ${MES_AB[m]}`);
    if(k < hoyISO) w.style.opacity = ".5";
    row.appendChild(w);
    box.appendChild(row);
  });
}
function renderGastosMes(y, m){
  const s = statsMes(y, m);
  const tiles = $("gTiles"); tiles.innerHTML = "";
  const prev = m > 0 ? statsMes(y, m-1) : null;
  const promDia = s.diasConGasto ? s.gasto / s.diasConGasto : 0;
  let cmp = "";
  if(prev && prev.gasto){
    const dif = Math.round((s.gasto - prev.gasto) / prev.gasto * 100);
    cmp = dif === 0 ? `igual que ${MES_AB[m-1]}` : `${dif > 0 ? "+" : ""}${dif}% vs ${MES_AB[m-1]}`;
  }
  [
    ["💸 Total del mes", plata(s.gasto), "", cmp],
    ["📅 Por día con gasto", s.diasConGasto ? plata(promDia) : "–", "", `${s.diasConGasto} ${s.diasConGasto===1?"día":"días"}`],
    ["🧾 Movimientos", s.nGastos, "", s.diaCaro ? `día más caro: ${parseISO(s.diaCaro.k).getDate()} ${MES_AB[m]}` : ""]
  ].forEach(([k,v,u,sub]) => {
    const t = el("div","tile");
    t.appendChild(el("span","k",k));
    const vv = el("div","v"); vv.textContent = v;
    if(u) vv.appendChild(el("small",null,u));
    vv.style.fontSize = "20px";
    t.appendChild(vv);
    if(sub) t.appendChild(el("div","s",sub));
    tiles.appendChild(t);
  });
  barrasCat($("gBars"), s.porCat, s.gasto);
  const nota = $("gNota");
  if(!s.gasto){ nota.textContent = "Anotá tus gastos en «Mi día» y acá vas a ver en qué se te va el mes."; return; }
  const top = Object.entries(s.porCat).sort((a,b)=>b[1]-a[1])[0];
  nota.textContent = top ? `Tu categoría más pesada fue ${top[0].toLowerCase()}: ${plata(top[1])}, el ${Math.round(top[1]/s.gasto*100)}% del mes.` : "";
}
function renderMovMes(y, m){
  const s = statsMes(y, m);
  const tiles = $("movTiles"); tiles.innerHTML = "";
  const rpes = Object.values(s.porAct).filter(v => v.rpe).map(v => v.rpe);
  [
    ["⏱️ Minutos totales", s.mins, "min", `${s.movN} ${s.movN===1?"día activo":"días activos"}`],
    ["🔁 Sesiones", s.sesiones, "", `${Object.keys(s.porAct).length} ${Object.keys(s.porAct).length===1?"actividad":"actividades"}`],
    ["🔥 Esfuerzo medio", rpes.length ? r1(prom(rpes)) : "–", rpes.length ? "/10" : "", "percibido"]
  ].forEach(([k,v,u,sub]) => {
    const t = el("div","tile");
    t.appendChild(el("span","k",k));
    const vv = el("div","v"); vv.textContent = v;
    if(u) vv.appendChild(el("small",null,u));
    vv.style.fontSize = "22px";
    t.appendChild(vv);
    if(sub) t.appendChild(el("div","s",sub));
    tiles.appendChild(t);
  });
  barrasAct($("movBars"), s.porAct, s.mins);
  const nota = $("movNota");
  if(!s.mins){ nota.textContent = "Marcá tus actividades en «Mi día» y acá vas a ver cuántos minutos le diste a cada una."; return; }
  const top = Object.entries(s.porAct).sort((a,b)=>b[1].mins-a[1].mins)[0];
  nota.textContent = top ? `Lo que más hiciste fue ${top[0].toLowerCase()}: ${top[1].mins} minutos en ${top[1].n} ${top[1].n===1?"sesión":"sesiones"}${top[1].rpe ? `, con un esfuerzo medio de ${r1(top[1].rpe)}/10` : ""}.` : "";
}
function barrasAct(box, porAct, total){
  box.innerHTML = "";
  const ent = Object.entries(porAct).sort((a,b) => b[1].mins - a[1].mins);
  if(!ent.length){ box.appendChild(el("p","empty","Sin actividades registradas todavía.")); return; }
  ent.forEach(([t,v]) => {
    const pc = total ? Math.round(v.mins/total*100) : 0;
    const line = el("div","barline");
    const nm = el("div","nm");
    const e = el("span",null, EM_MOV[t] || "🧩"); e.setAttribute("aria-hidden","true");
    nm.append(e, document.createTextNode(t));
    line.appendChild(nm);
    const bar = el("div","bar"); const i = el("i"); i.style.width = Math.max(pc,2) + "%";
    i.classList.add("deep"); bar.appendChild(i); line.appendChild(bar);
    line.appendChild(el("div","pc", pc + "%"));
    box.appendChild(line);
    const sub = el("p","hint", `${v.mins} min · ${v.n} ${v.n===1?"sesión":"sesiones"}${v.rpe ? ` · esfuerzo ${r1(v.rpe)}/10` : ""}`);
    sub.style.margin = "2px 0 0"; box.appendChild(sub);
  });
}
function barrasCat(box, porCat, total){
  box.innerHTML = "";
  const ent = Object.entries(porCat).sort((a,b)=>b[1]-a[1]);
  if(!ent.length) return;
  ent.forEach(([c,v]) => {
    const pc = total ? Math.round(v/total*100) : 0;
    const line = el("div","barline");
    const nm = el("div","nm");
    const e = el("span",null,EM_CAT[c] || "🧾"); e.setAttribute("aria-hidden","true");
    nm.append(e, document.createTextNode(c));
    line.appendChild(nm);
    const bar = el("div","bar"); const i = el("i"); i.style.width = Math.max(pc,2) + "%";
    bar.appendChild(i); line.appendChild(bar);
    line.appendChild(el("div","pc", pc + "%"));
    box.appendChild(line);
    const sub = el("p","hint", plata(v)); sub.style.margin = "2px 0 0";
    box.appendChild(sub);
  });
}
function liHito(h){
  const li = document.createElement("li");
  const e = el("span","em", h[0]); e.setAttribute("aria-hidden","true");
  const t = document.createElement("div"); t.innerHTML = h[1];
  li.append(e, t);
  return li;
}
function hitosMes(s, prev, m){
  const H = [];
  if(!s.n) return H;
  const nombreDia = k => { const d = parseISO(k); return `${d.getDate()} de ${MESES[d.getMonth()]}`; };
  H.push(["📓", `Anotaste <b>${s.n} de ${s.total} días</b>. Tu racha más larga fue de <b>${s.racha} ${s.racha===1?"día":"días"}</b> seguidos.`]);
  if(s.moodN){
    H.push(["💭", `Tu ánimo promedio fue <b>${r1(s.mood)} de 5</b>${prev && prev.moodN ? `, contra ${r1(prev.mood)} en ${MESES[m-1]}` : ""}.`]);
    if(s.mejor) H.push(["🌟", `El día más alto fue el <b>${nombreDia(s.mejor.k)}</b>${(s.mejor.d.diary||"").trim() ? `: «${s.mejor.d.diary.trim().slice(0,90)}${s.mejor.d.diary.trim().length>90?"…":""}»` : "."}`]);
    if(s.peor && s.mejor && s.peor.k !== s.mejor.k) H.push(["🌧️", `El más bajo, el <b>${nombreDia(s.peor.k)}</b>. Mirarlo sin juicio también es información.`]);
  }
  if(s.mins){
    const det = Object.entries(s.porAct).sort((a,b)=>b[1].mins-a[1].mins)
      .map(([t,v]) => `${t.toLowerCase()} ${v.mins} min`).join(", ");
    H.push(["🏃‍♀️", `Te moviste <b>${s.mins} minutos</b> en ${s.movN} ${s.movN===1?"día":"días"}, repartidos en ${det}.`]);
  }
  else H.push(["🤍", `No registraste movimiento este mes. Si lo hiciste y no lo anotaste, ya sabés dónde está la fuga.`]);
  if(s.sleep) H.push(["🌙", `Dormiste <b>${r1(s.sleep)} horas</b> promedio${s.sleep < 7 ? " — por debajo de las 7 que pide casi cualquier cuerpo adulto" : ""}.`]);
  if(s.water) H.push(["💧", `Tomaste <b>${r1(s.water)} vasos</b> de agua por día en promedio.`]);
  if(s.tareasTotal) H.push(["🎯", `Tachaste <b>${s.tareasHechas} de ${s.tareasTotal} tareas</b>${s.tareasOk ? `, y cerraste el día entero en <b>${s.tareasOk} ${s.tareasOk===1?"jornada":"jornadas"}</b>` : ""}.`]);
  if(s.gasto){
    const top = Object.entries(s.porCat).sort((a,b)=>b[1]-a[1])[0];
    H.push(["💸", `Gastaste <b>${plata(s.gasto)}</b> en ${s.nGastos} movimientos${top ? `, sobre todo en <b>${top[0].toLowerCase()}</b> (${Math.round(top[1]/s.gasto*100)}%)` : ""}${prev && prev.gasto ? `. El mes anterior fueron ${plata(prev.gasto)}` : ""}.`]);
    if(s.diaCaro) H.push(["🧾", `El día más caro fue el <b>${parseISO(s.diaCaro.k).getDate()} de ${MESES[m]}</b>, con ${plata(s.diaCaro.tot)}.`]);
  }
  const evsMes = s.dias.flatMap(k => eventosDe(k));
  if(evsMes.length){
    const cumples = evsMes.filter(e => e.kind === "cumple").length;
    H.push(["🗓️", `Tuviste <b>${evsMes.length} ${evsMes.length===1?"anotación":"anotaciones"}</b> en el calendario${cumples ? `, incluidos ${cumples} ${cumples===1?"cumpleaños":"cumpleaños"}` : ""}.`]);
  }
  if(s.pal) H.push(["🖊️", `Escribiste <b>${s.pal} palabras</b> entre diario y respuestas, y contestaste <b>${s.respuestas}</b> preguntas del día.`]);
  if(S.habits.length){
    const r = S.habits.map(h => ({h, ...pctHabito(h.id, S.year, m)})).sort((a,b)=>b.pc-a.pc);
    if(r[0] && r[0].pc > 0) H.push(["🌱", `El hábito que más sostuviste fue <b>${r[0].h.name}</b>, ${r[0].pc}% de los días.`]);
    const ult = r[r.length-1];
    if(r.length > 1 && ult.pc < 40) H.push(["🪫", `El que más te costó: <b>${ult.h.name}</b>, ${ult.pc}%. ¿Es el hábito o es el momento del día en que lo pusiste?`]);
  }
  return H;
}
function sparkDias(svg, s){
  svg.innerHTML = "";
  const W = 320, Hh = 74, pad = 6;
  const vals = s.dias.map(k => { const d = dayData(k,false); return d && d.mood ? d.mood : null; });
  const n = vals.length;
  if(!vals.some(v => v !== null)){
    const t = document.createElementNS("http://www.w3.org/2000/svg","text");
    t.setAttribute("x", W/2); t.setAttribute("y", Hh/2+4); t.setAttribute("text-anchor","middle");
    t.setAttribute("font-size","11"); t.setAttribute("fill","currentColor"); t.setAttribute("opacity",".45");
    t.textContent = "sin datos todavía"; svg.appendChild(t); return;
  }
  const x = i => pad + i*(W-pad*2)/Math.max(1,n-1);
  const yv = v => Hh-pad - (v-1)*(Hh-pad*2)/4;
  // línea base de referencia (3/5)
  const base = document.createElementNS("http://www.w3.org/2000/svg","line");
  base.setAttribute("x1",pad); base.setAttribute("x2",W-pad);
  base.setAttribute("y1",yv(3)); base.setAttribute("y2",yv(3));
  base.setAttribute("stroke","currentColor"); base.setAttribute("stroke-opacity",".14"); base.setAttribute("stroke-dasharray","3 4");
  svg.appendChild(base);
  // segmentos continuos
  let seg = [];
  const flushSeg = () => {
    if(seg.length > 1){
      const p = document.createElementNS("http://www.w3.org/2000/svg","polyline");
      p.setAttribute("points", seg.map(([i,v])=>`${x(i)},${yv(v)}`).join(" "));
      p.setAttribute("fill","none"); p.setAttribute("stroke","var(--accent)");
      p.setAttribute("stroke-width","2.2"); p.setAttribute("stroke-linejoin","round"); p.setAttribute("stroke-linecap","round");
      svg.appendChild(p);
      try{ const L = p.getTotalLength() || 400; p.style.setProperty("--len", L); p.style.strokeDasharray = L; }catch(e){}
    }
    seg = [];
  };
  vals.forEach((v,i) => { if(v === null) flushSeg(); else seg.push([i,v]); });
  flushSeg();
  vals.forEach((v,i) => {
    if(v === null) return;
    const c = document.createElementNS("http://www.w3.org/2000/svg","circle");
    c.setAttribute("cx",x(i)); c.setAttribute("cy",yv(v)); c.setAttribute("r","2.2");
    c.setAttribute("fill","var(--accent)");
    c.style.animationDelay = (0.5 + i*0.012) + "s";
    svg.appendChild(c);
  });
}

/* ===================== MI AÑO ===================== */
function renderAno(){
  const y = S.year;
  $("anoTitle").textContent = `Mi ${y}, entero`;
  const ms = MESES.map((_,i) => statsMes(y,i));
  const totalN = ms.reduce((a,s)=>a+s.n,0);
  const allMood = ms.flatMap(s => s.regs.filter(x=>x.d.mood).map(x=>x.d.mood));
  const allSleep = ms.flatMap(s => s.regs.filter(x=>x.d.sleep).map(x=>x.d.sleep));
  const mins = ms.reduce((a,s)=>a+s.mins,0);
  const movN = ms.reduce((a,s)=>a+s.movN,0);
  const pal = ms.reduce((a,s)=>a+s.pal,0);
  const resp = ms.reduce((a,s)=>a+s.respuestas,0);
  // racha anual
  let racha = 0, best = 0;
  MESES.forEach((_,i) => diasDe(y,i).forEach(k => { if(registrado(dayData(k,false))){ racha++; best = Math.max(best,racha); } else racha = 0; }));

  const tiles = $("anoTiles"); tiles.innerHTML = "";
  [
    ["📓 Días anotados", totalN, `de ${diasDelAno(y)}`, ""],
    ["💭 Ánimo del año", allMood.length ? r1(prom(allMood)) : "–", allMood.length ? "/5" : "", `${allMood.length} días`],
    ["🏃‍♀️ Movimiento", Math.round(mins/60), "h", `${movN} días activos`],
    ["🌙 Sueño", allSleep.length ? r1(prom(allSleep)) : "–", allSleep.length ? "h" : "", "promedio"],
    ["🔥 Racha máxima", best, best===1?"día":"días", "anotando seguido"],
    ["🖊️ Escritura", pal, "palabras", `${resp} preguntas respondidas`]
  ].forEach(([k,v,u,sub]) => {
    const t = el("div","tile");
    t.appendChild(el("span","k",k));
    const vv = el("div","v"); vv.textContent = v;
    if(u) vv.appendChild(el("small",null,u));
    t.appendChild(vv);
    if(sub) t.appendChild(el("div","s",sub));
    tiles.appendChild(t);
  });

  sparkMeses($("anoSpark"), ms);

  const gastoAno = ms.reduce((a,x)=>a+x.gasto,0);
  const catAno = {};
  ms.forEach(x => Object.entries(x.porCat).forEach(([c,v]) => catAno[c] = (catAno[c]||0)+v));
  const mesesConGasto = ms.filter(x=>x.gasto).length;
  const caro = ms.map((x,i)=>({x,i})).filter(o=>o.x.gasto).sort((a,b)=>b.x.gasto-a.x.gasto)[0];
  const gt = $("gAnoTiles"); gt.innerHTML = "";
  [
    ["💸 Total del año", plata(gastoAno), mesesConGasto ? `${mesesConGasto} ${mesesConGasto===1?"mes":"meses"} con registros` : "sin registros"],
    ["📅 Promedio mensual", mesesConGasto ? plata(gastoAno/mesesConGasto) : "–", "sobre los meses anotados"],
    ["🔺 Mes más caro", caro ? MESES[caro.i] : "–", caro ? plata(caro.x.gasto) : ""]
  ].forEach(([k,v,sub]) => {
    const t = el("div","tile");
    t.appendChild(el("span","k",k));
    const vv = el("div","v"); vv.textContent = v; vv.style.fontSize = "20px";
    t.appendChild(vv);
    if(sub) t.appendChild(el("div","s",sub));
    gt.appendChild(t);
  });
  barrasCat($("gAnoBars"), catAno, gastoAno);

  const actAno = {};
  ms.forEach(x => Object.entries(x.porAct).forEach(([t,v]) => {
    actAno[t] ||= { mins:0, n:0, rpeSum:0, rpeN:0 };
    actAno[t].mins += v.mins; actAno[t].n += v.n;
    if(v.rpe){ actAno[t].rpeSum += v.rpe * v.n; actAno[t].rpeN += v.n; }
  }));
  Object.values(actAno).forEach(v => { v.rpe = v.rpeN ? v.rpeSum/v.rpeN : 0; });
  barrasAct($("movAnoBars"), actAno, Object.values(actAno).reduce((a,v)=>a+v.mins,0));

  const cards = $("anoCards"); cards.innerHTML = "";
  ms.forEach((s,i) => {
    const c = el("div","ycard" + (s.n ? "" : " void"));
    c.appendChild(el("div","m", MESES[i]));
    c.appendChild(el("div","big", s.moodN ? r1(s.mood) + " / 5" : "—"));
    c.appendChild(el("div","sm", s.n ? `${s.n} días · ${s.mins} min` : "sin registros"));
    const b = el("button", null, "Ver el mes"); b.type = "button";
    b.style.cssText = "font-family:var(--mono);font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:var(--accent);margin-top:7px;padding:0";
    b.onclick = () => { mesVista = i; calSel = null; irA("mes"); };
    c.appendChild(b);
    cards.appendChild(c);
  });

  const ul = $("anoHitos"); ul.innerHTML = "";
  const H = hitosAno(ms, y, totalN, allMood, mins, movN, pal, resp, best);
  if(!H.length) ul.appendChild(el("li","empty","Cuando tengas meses cargados, acá aparece la lectura del año."));
  H.forEach(h => ul.appendChild(liHito(h)));

  renderHabBars($("anoHab"), null);

  const yd = yearData(y).year;
  const form = $("anoForm");
  if(form.dataset.built !== String(y)){
    form.innerHTML = ""; form.dataset.built = String(y);
    PREG_ANO.forEach(([titulo, texto], i) => {
      const lab = el("label","fld");
      lab.appendChild(el("span","fld-label", `${i+1} · ${titulo}`));
      const p = el("p",null,texto);
      p.style.cssText = "font-family:var(--display);font-size:15.5px;font-weight:500;margin:0 0 8px;line-height:1.4";
      lab.appendChild(p);
      const ta = document.createElement("textarea");
      ta.id = `yq-${i}`; ta.value = yd["q"+i] || "";
      ta.oninput = () => { yd["q"+i] = ta.value; save(); };
      lab.appendChild(ta); form.appendChild(lab);
    });
  } else {
    PREG_ANO.forEach((_,i) => { const ta = $("yq-"+i); if(ta) ta.value = yd["q"+i] || ""; });
  }
  const lt = $("yLetter"); lt.value = yd.letter || "";
  lt.oninput = () => { yd.letter = lt.value; save(); };
}
function hitosAno(ms, y, totalN, allMood, mins, movN, pal, resp, best){
  const H = [];
  if(!totalN) return H;
  const conMood = ms.map((s,i)=>({s,i})).filter(x=>x.s.moodN);
  H.push(["📓", `Anotaste <b>${totalN} días</b> de ${diasDelAno(y)}, el <b>${Math.round(totalN/diasDelAno(y)*100)}%</b> del año. Tu racha más larga: <b>${best} días</b>.`]);
  if(conMood.length >= 2){
    const alto = conMood.reduce((a,b)=> b.s.mood > a.s.mood ? b : a);
    const bajo = conMood.reduce((a,b)=> b.s.mood < a.s.mood ? b : a);
    H.push(["💭", `Tu mejor mes de ánimo fue <b>${MESES[alto.i]}</b> (${r1(alto.s.mood)}/5); el más cuesta arriba, <b>${MESES[bajo.i]}</b> (${r1(bajo.s.mood)}/5).`]);
  }
  const masActivo = ms.map((s,i)=>({s,i})).filter(x=>x.s.mins).sort((a,b)=>b.s.mins-a.s.mins)[0];
  if(masActivo){
    const aa = {};
    ms.forEach(x => Object.entries(x.porAct).forEach(([t,v]) => aa[t] = (aa[t]||0) + v.mins));
    const top = Object.entries(aa).sort((a,b)=>b[1]-a[1])[0];
    H.push(["🏃‍♀️", `Te moviste <b>${Math.round(mins/60)} horas</b> en total, repartidas en <b>${movN} días</b>. El mes más activo fue <b>${MESES[masActivo.i]}</b>${top ? `, y la actividad que más sostuviste, <b>${top[0].toLowerCase()}</b>, con ${Math.round(top[1]/60)} horas` : ""}.`]);
  }
  const masEscrito = ms.map((s,i)=>({s,i})).filter(x=>x.s.pal).sort((a,b)=>b.s.pal-a.s.pal)[0];
  if(pal) H.push(["🖊️", `Escribiste <b>${pal} palabras</b> sobre tu propia vida y respondiste <b>${resp}</b> preguntas${masEscrito ? `. Donde más escribiste fue en <b>${MESES[masEscrito.i]}</b>` : ""}.`]);
  const gastoAno = ms.reduce((a,x)=>a+x.gasto,0);
  if(gastoAno){
    const catAno = {};
    ms.forEach(x => Object.entries(x.porCat).forEach(([c,v]) => catAno[c] = (catAno[c]||0)+v));
    const top = Object.entries(catAno).sort((a,b)=>b[1]-a[1])[0];
    H.push(["💸", `Registraste <b>${plata(gastoAno)}</b> de gastos en el año${top ? `. Donde más se fue: <b>${top[0].toLowerCase()}</b>, ${plata(top[1])}` : ""}.`]);
  }
  const evsAno = S.events.filter(e => e.anual || e.date.slice(0,4) === String(y));
  if(evsAno.length){
    const cumples = evsAno.filter(e=>e.kind==="cumple").length;
    H.push(["🗓️", `Tenés <b>${evsAno.length}</b> ${evsAno.length===1?"anotación":"anotaciones"} en tu calendario${cumples ? `, de las cuales ${cumples} son cumpleaños que se repiten todos los años` : ""}.`]);
  }
  const sleepAll = ms.flatMap(s=>s.regs.filter(x=>x.d.sleep).map(x=>x.d.sleep));
  if(sleepAll.length) H.push(["🌙", `Dormiste <b>${r1(prom(sleepAll))} horas</b> promedio a lo largo del año.`]);
  if(S.habits.length){
    const r = S.habits.map(h => ({h, ...pctHabito(h.id, y, null)})).sort((a,b)=>b.pc-a.pc);
    if(r[0] && r[0].n) H.push(["🌱", `De tus hábitos, <b>${r[0].h.name}</b> fue el más constante: <b>${r[0].n} días</b> en el año (${r[0].pc}%).`]);
  }
  const conTexto = ms.map((s,i)=>({s,i})).filter(x => (yearData(y).months[x.i]||{}).wins);
  if(conTexto.length) H.push(["🕯️", `Cerraste por escrito <b>${conTexto.length} ${conTexto.length===1?"mes":"meses"}</b>. Releerlos ahora, todos juntos, suele ser la parte más reveladora.`]);
  return H;
}
function sparkMeses(svg, ms){
  svg.innerHTML = "";
  const W = 320, Hh = 74, pad = 8;
  const vals = ms.map(s => s.moodN ? s.mood : null);
  if(!vals.some(v=>v!==null)){
    const t = document.createElementNS("http://www.w3.org/2000/svg","text");
    t.setAttribute("x",W/2); t.setAttribute("y",Hh/2+4); t.setAttribute("text-anchor","middle");
    t.setAttribute("font-size","11"); t.setAttribute("fill","currentColor"); t.setAttribute("opacity",".45");
    t.textContent = "sin datos todavía"; svg.appendChild(t); return;
  }
  const bw = (W-pad*2)/12;
  vals.forEach((v,i) => {
    const x = pad + i*bw;
    const h = v ? (v-0.6)*(Hh-pad*2)/4.4 : 0;
    const r = document.createElementNS("http://www.w3.org/2000/svg","rect");
    r.setAttribute("x", x+bw*0.16); r.setAttribute("width", bw*0.68);
    r.setAttribute("y", Hh-pad-Math.max(h,1)); r.setAttribute("height", Math.max(h,1));
    r.setAttribute("rx","2.5"); r.setAttribute("class","mb");
    r.style.animationDelay = (i*0.045) + "s";
    r.setAttribute("fill", v ? "var(--accent)" : "currentColor");
    if(!v) r.setAttribute("opacity",".15");
    svg.appendChild(r);
  });
}

/* ===================== AJUSTES ===================== */
function renderAjustes(){
  $("sName").value = S.name || "";
  $("sCurr").value = S.curr || "$";
  $("wipeYear").textContent = S.year;
  const sel = $("sYear");
  if(!sel.options.length){
    const base = new Date().getFullYear();
    for(let y = base-2; y <= base+3; y++){
      const o = document.createElement("option"); o.value = y; o.textContent = y; sel.appendChild(o);
    }
  }
  sel.value = S.year;
}

/* ===================== NAVEGACIÓN ===================== */
function irA(v){
  vista = v;
  ["dia","habitos","mes","ano","ajustes"].forEach(k => { $("view-"+k).hidden = (k !== v); });
  document.querySelectorAll(".nav button").forEach(b => {
    if(b.dataset.view === v) b.setAttribute("aria-current","page"); else b.removeAttribute("aria-current");
  });
  if(location.hash.slice(1) !== v) history.replaceState(null,"","#"+v);
  render();
  window.scrollTo({top:0, behavior:"instant"});
}
function render(){
  if(vista === "dia") renderDia();
  else if(vista === "habitos") renderHabitos();
  else if(vista === "mes") renderMes();
  else if(vista === "ano") renderAno();
  else if(vista === "ajustes") renderAjustes();
  const d = new Date(cur);
  $("brandYear").textContent = S.year;
  $("brandDay").textContent = `día ${diaDelAno(d)} de ${diasDelAno(d.getFullYear())}`;
}

/* ===================== EVENTOS ===================== */
function mover(n){ cur.setDate(cur.getDate()+n); if(cur.getFullYear() !== S.year){ S.year = cur.getFullYear(); save(); } renderDia(); }
$("prevDay").onclick = () => mover(-1);
$("nextDay").onclick = () => mover(1);
$("datePick").onchange = e => {
  if(!e.target.value) return;
  cur = parseISO(e.target.value);
  if(cur.getFullYear() !== S.year){ S.year = cur.getFullYear(); mesVista = cur.getMonth(); mesHab = cur.getMonth(); save(); }
  renderDia();
};
$("qAnswer").oninput = e => { dayData(iso(cur),true).answer = e.target.value; save(); };
$("fFood").oninput  = e => { dayData(iso(cur),true).food   = e.target.value; save(); };
$("fDiary").oninput = e => { dayData(iso(cur),true).diary  = e.target.value; save(); };

document.querySelectorAll(".stepper").forEach(st => {
  st.querySelectorAll("button").forEach(b => {
    b.onclick = () => {
      const d = dayData(iso(cur), true), k = st.dataset.step, delta = parseFloat(b.dataset.d);
      const lim = { sleep:[0,14], water:[0,20] }[k];
      if(!lim) return;
      d[k] = Math.min(lim[1], Math.max(lim[0], r1((d[k]||0) + delta)));
      save(); renderDia();
    };
  });
});

$("gAdd").onclick = addGasto;
$("gAmt").onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); addGasto(); } };
$("gDesc").onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); $("gAmt").focus(); } };
$("evAdd").onclick = addEvento;
$("evText").onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); addEvento(); } };

function addTarea(){
  const inp = $("taskNew"); const t = inp.value.trim();
  if(!t) return;
  dayData(iso(cur), true).tasks.push({ t, done:false });
  inp.value = ""; save(); renderDia(); $("taskNew").focus();
}
$("taskAdd").onclick = addTarea;
$("taskNew").onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); addTarea(); } };

$("habAdd").onclick = addHabito;
$("habNew").onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); addHabito(); } };

document.querySelectorAll(".nav button").forEach(b => { b.onclick = () => irA(b.dataset.view); });

$("sName").oninput = e => { S.name = e.target.value; save(); };
$("sCurr").oninput = e => { S.curr = e.target.value.trim() || "$"; save(); };
$("sYear").onchange = e => {
  S.year = Number(e.target.value);
  cur = (new Date().getFullYear() === S.year) ? new Date() : new Date(S.year, 0, 1);
  mesVista = cur.getMonth(); mesHab = cur.getMonth();
  const f = $("anoForm"); if(f) f.dataset.built = "";
  save(); render();
};

$("btnExport").onclick = () => {
  flush();
  $("expBox").hidden = false; $("impBox").hidden = true;
  const t = $("expText"); t.value = JSON.stringify(S);
  t.focus(); t.select();
  navigator.clipboard?.writeText(t.value).then(
    () => { $("btnExport").textContent = "Copiado ✓"; setTimeout(()=>{ $("btnExport").textContent = "Copiar respaldo"; }, 2200); },
    () => {}
  );
};
$("btnImportOpen").onclick = () => { $("impBox").hidden = false; $("expBox").hidden = true; $("impMsg").textContent = ""; $("impText").focus(); };
$("btnImportCancel").onclick = () => { $("impBox").hidden = true; };
$("btnImportDo").onclick = () => {
  const msg = $("impMsg");
  try{
    const p = JSON.parse($("impText").value);
    if(!p || typeof p !== "object" || !p.years) throw new Error("formato");
    S = Object.assign(plantilla(), p);
    S.habits ||= []; S.years ||= {}; S.events ||= []; S.curr ||= "$";
    cur = (new Date().getFullYear() === S.year) ? new Date() : new Date(S.year, 0, 1);
    mesVista = cur.getMonth(); mesHab = cur.getMonth();
    const f = $("anoForm"); if(f) f.dataset.built = "";
    flush(); $("impBox").hidden = true; irA("dia");
    msg.textContent = "";
  }catch(err){
    msg.textContent = "Eso no parece un respaldo válido. Pegá el texto completo, desde la primera llave hasta la última.";
  }
};
$("btnWipe").onclick = () => {
  $("btnWipe").hidden = true; $("btnWipeYes").hidden = false; $("btnWipeNo").hidden = false;
};
$("btnWipeNo").onclick = () => { $("btnWipe").hidden = false; $("btnWipeYes").hidden = true; $("btnWipeNo").hidden = true; };
$("btnWipeYes").onclick = () => {
  delete S.years[String(S.year)];
  S.events = S.events.filter(e => e.anual || e.date.slice(0,4) !== String(S.year));
  flush();
  $("btnWipe").hidden = false; $("btnWipeYes").hidden = true; $("btnWipeNo").hidden = true;
  cur = (new Date().getFullYear() === S.year) ? new Date() : new Date(S.year, 0, 1);
  const f = $("anoForm"); if(f) f.dataset.built = "";
  irA("dia");
};

/* tema */
const themeBtn = $("themeBtn");
function aplicarTema(t){
  if(t === "auto") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", t);
  themeBtn.textContent = t === "auto" ? "Auto" : (t === "dark" ? "Noche" : "Día");
}
let tema = "auto";
try{ tema = localStorage.getItem(KEY+":tema") || "auto"; }catch(e){}
aplicarTema(tema);
themeBtn.onclick = () => {
  tema = tema === "auto" ? "light" : (tema === "light" ? "dark" : "auto");
  aplicarTema(tema);
  try{ localStorage.setItem(KEY+":tema", tema); }catch(e){}
};

addEventListener("hashchange", () => {
  const v = location.hash.slice(1);
  if(["dia","habitos","mes","ano","ajustes"].includes(v) && v !== vista) irA(v);
});
addEventListener("beforeunload", flush);

/* ===== bienvenida ===== */
const KEY_W = KEY + ":bienvenida";
let wStep = 0;
function mostrarBienvenida(){
  wStep = 0;
  $("wName").value = S.name || "";
  pintarBienvenida();
  $("welcome").hidden = false;
  document.body.style.overflow = "hidden";
  $("wName").focus({preventScroll:true});
}
function pintarBienvenida(){
  document.querySelectorAll("#welcome .w-slide").forEach(sl => {
    sl.hidden = Number(sl.dataset.step) !== wStep;
  });
  document.querySelectorAll("#welcome .w-dots i").forEach((d,i) => d.classList.toggle("on", i === wStep));
  $("welcome").scrollTop = 0;
}
function cerrarBienvenida(){
  const n = $("wName").value.trim();
  if(n && !S.name){ S.name = n; save(); flush(); if(vista === "ajustes") renderAjustes(); }
  try{ localStorage.setItem(KEY_W, "1"); }catch(e){}
  $("welcome").hidden = true;
  document.body.style.overflow = "";
}
document.querySelectorAll("#welcome [data-w]").forEach(b => {
  b.onclick = () => {
    const a = b.dataset.w;
    if(a === "done"){ cerrarBienvenida(); return; }
    wStep = Math.min(2, Math.max(0, wStep + (a === "next" ? 1 : -1)));
    pintarBienvenida();
  };
});
$("wName").onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); wStep = 1; pintarBienvenida(); } };
addEventListener("keydown", e => { if(e.key === "Escape" && !$("welcome").hidden) cerrarBienvenida(); });
$("btnWelcome").onclick = mostrarBienvenida;

/* ===== arranque, con recuperación al republicar ===== */
function arrancar(d){
  d = d || {};
  if(d.cur) cur = parseISO(d.cur);
  if(typeof d.mesVista === "number") mesVista = d.mesVista;
  if(typeof d.mesHab === "number") mesHab = d.mesHab;
  const h = location.hash.slice(1);
  vista = d.vista || (["dia","habitos","mes","ano","ajustes"].includes(h) ? h : "dia");
  irA(vista);
  let vista_ya = "1";
  try{ vista_ya = localStorage.getItem(KEY_W); }catch(e){}
  if(!vista_ya) mostrarBienvenida();
}
window.claude?.hot?.snapshot?.(() => { flush(); return { vista, cur: iso(cur), mesVista, mesHab }; });
if(window.claude?.hot?.ready) window.claude.hot.ready(arrancar);
else arrancar();
