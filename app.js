'use strict';
/* BESTLX — versión calma.
   Inicio con opciones; cada opción abre su propia pantalla.
   Datos en el teléfono (localStorage) + copia en Google Sheet vía Apps Script. */

const KEY = 'bestlx-v1';
const TABS = {
  lectura: 'Lectura', libros: 'Libros', social: 'Social', canvas: 'Canvas',
  xp: 'XP', notas: 'Notas', agua: 'Agua', salud: 'Salud', enfoque: 'Enfoque', repaso: 'Repaso', personas: 'Personas', tienda: 'Tienda', canjes: 'Canjes'
};
const NIVELES = ['Calentamiento', 'Conversación corta', 'Iniciar', 'Grupo', 'Fuera de la zona'];
const SITS = { conocer: 'Conocer a alguien', amigos: 'Amigos', profundas: 'Profundas', divertidas: 'Divertidas', entrevista: 'Entrevista' };
const ATTR = ['Fuerza', 'Mente', 'Carisma', 'Disciplina', 'Enfoque'];
const RANGOS = [
  { n: 'Iniciado', xp: 0 }, { n: 'Hoplita', xp: 300 }, { n: 'Espartano', xp: 1000 },
  { n: 'Campeón', xp: 2500 }, { n: 'Semidiós', xp: 5000 }, { n: 'GOD', xp: 10000 }
];
const JEFES = ['La Hidra del Scroll', 'El Cíclope de la Pereza', 'Las Sirenas de la Distracción', 'El Minotauro del Desorden', 'Medusa de la Postergación', 'El Coloso del Cansancio', 'Cerbero del Desvelo'];
const LUGARES = { casa: 'Casa', u: 'U', bus: 'Bus', calle: 'Calle' };

const DEF = {
  cfg: { url: '', token: '', meta: 10 },
  lectura: [], libros: [], social: [], canvas: [],
  xp: [], notas: [], agua: [], salud: [], enfoque: [], repaso: [], personas: [], tienda: [], canjes: [],
  queue: [], swap: { f: '', n: 0 }, canvasOn: false,
  inicio: '', mision: null, ab: { lug: 'casa', min: 10 }, timer: null, c40: { nivel: 1, mejor: 0 }
};

let S = JSON.parse(JSON.stringify(DEF));
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* vacío o bloqueado */ }
S.cfg = Object.assign({}, DEF.cfg, S.cfg);
for (const k in DEF) if (S[k] === undefined) S[k] = JSON.parse(JSON.stringify(DEF[k]));

const D = { frases: [], retos: {}, preguntas: {}, ap: { ventas: [], objeciones: [], negocios: [], casos: [], tech: [], ingles: [], rutinas: [], misiones: [] } };
const ui = {
  view: 'inicio', form: '', rate: 0, sync: '', verHechas: false,
  sit: 'conocer', q: 0, draft: {}, sim: null, simId: null, caso: null, rep: {}, c40: null,
  notaFiltro: 'todas', notaBusca: '', biblioBusca: '', overlay: null, guionTipo: 'apertura', etiqueta: 'idea', carta: 3, energia: 0, enfTema: ''
};

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoy = () => iso(new Date());
const ahora = () => { const d = new Date(); return `${iso(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const fecha = s => new Date(s + 'T12:00:00');
const addDays = (s, n) => { const d = fecha(s); d.setDate(d.getDate() + n); return iso(d); };
const lunes = s => addDays(s, -((fecha(s).getDay() + 6) % 7));
const dayNum = s => Math.round(fecha(s).getTime() / 864e5);
const dayOfYear = s => dayNum(s) - dayNum(s.slice(0, 4) + '-01-01');
const num = v => Number(String(v == null ? '' : v).replace(',', '.')) || 0;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const corta = s => fecha(s).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* sin espacio */ } };
const url = (action, extra) => `${S.cfg.url}?action=${action}&token=${encodeURIComponent(S.cfg.token)}${extra || ''}`;
const dia = r => String(r['Fecha y hora'] || r.Fecha || '').slice(0, 10);
const rnd = n => Math.floor(Math.random() * n);
const plural = (n, s, p) => `${n} ${n === 1 ? s : (p || s + 's')}`;
if (!S.inicio) S.inicio = hoy();
/* limpia datos de funciones que ya no existen (conteo de redes, tiempo en pantalla) */
S.queue = S.queue.filter(q => Object.values(TABS).includes(q.tab));
delete S.redes; delete S.pantalla; delete S.intro;
save();

function toast(t) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = t; el.className = 'show';
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.className = ''; }, 1900);
}
function copiar(t) {
  (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Copiado')).catch(() => { window.prompt('Copia este texto:', t); });
}

/* ---------- guardar y sincronizar ---------- */
function upsert(tab, keys, row) {
  const a = S[tab];
  const i = a.findIndex(r => keys.every(k => String(r[k]) === String(row[k])));
  if (i >= 0) { a[i] = Object.assign({}, a[i], row); row = a[i]; } else a.push(row);
  S.queue.push({ action: 'upsert', tab: TABS[tab], keys, row });
  save(); flush();
}
function append(tab, row) {
  S[tab].push(row);
  S.queue.push({ action: 'append', tab: TABS[tab], row });
  save(); flush();
}
let busy = false;
async function flush() {
  if (!S.cfg.url || busy) return;
  busy = true;
  try {
    while (S.queue.length) {
      const r = await fetch(S.cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token: S.cfg.token }, S.queue[0])) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || 'error');
      S.queue.shift(); save();
    }
    ui.sync = '';
  } catch (e) {
    ui.sync = e.message === 'token' ? 'El token no coincide con el del Apps Script.' : e.message === 'tab' ? 'Actualiza Code.gs y publica una nueva versión.' : 'Sin conexión con el Sheet; se reintentará.';
  }
  busy = false;
}
async function pull(manual) {
  if (!S.cfg.url) return;
  await flush();
  if (S.queue.length) { if (manual) { toast('No se pudo sincronizar'); render(); } return; }
  try {
    const r = await fetch(url('all'));
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'error');
    if (S.queue.length) return;
    for (const k in TABS) if (Array.isArray(j.data[TABS[k]])) S[k] = j.data[TABS[k]];
    S.canvasOn = !!j.data._canvas;
    ui.sync = ''; save();
    evaluar(); render();
    if (manual) toast('Sincronizado');
  } catch (e) {
    ui.sync = e.message === 'token' ? 'El token no coincide con el del Apps Script.' : 'No se pudo leer el Sheet.';
    if (manual) { toast('No se pudo sincronizar'); render(); }
  }
}
async function syncCanvas() {
  if (!S.cfg.url) return toast('Primero conecta el Sheet en Progreso › Ajustes');
  toast('Leyendo Canvas…');
  try {
    const r = await fetch(url('canvas_sync'));
    const j = await r.json();
    if (!j.ok) throw new Error(j.detalle || j.error);
    await pull();
    toast(`Canvas: ${j.n} entregas`);
  } catch (e) {
    toast(/CANVAS_URL|CANVAS_TOKEN/.test(e.message) ? 'Falta configurar Canvas en el script' : 'Canvas no respondió');
  }
}

/* ---------- XP y rangos ---------- */
const hasMot = m => S.xp.some(r => r.Motivo === m);
const startsMot = p => S.xp.filter(r => String(r.Motivo).startsWith(p));
const xpTotal = () => S.xp.reduce((t, r) => t + num(r.Puntos), 0);
const attrXP = a => S.xp.filter(r => r.Atributo === a).reduce((t, r) => t + num(r.Puntos), 0);
const attrNivel = a => Math.floor(Math.sqrt(Math.max(0, attrXP(a)) / 20)) + 1;
const rangoIdx = xp => { let i = 0; RANGOS.forEach((r, k) => { if (xp >= r.xp) i = k; }); return i; };
const gastado = () => S.canjes.reduce((t, r) => t + num(r.Costo), 0);
const saldo = () => Math.max(0, xpTotal() - gastado());
function rangoPct() {
  const xp = xpTotal(), i = rangoIdx(xp), sig = RANGOS[i + 1];
  return sig ? Math.round((xp - RANGOS[i].xp) / (sig.xp - RANGOS[i].xp) * 100) : 100;
}

/* Da XP una sola vez por motivo. */
function award(attr, pts, motivo, detalle, opt) {
  opt = opt || {};
  if (motivo && hasMot(motivo)) return 0;
  const antes = rangoIdx(xpTotal());
  append('xp', { 'Fecha y hora': opt.fecha && opt.fecha < hoy() ? opt.fecha + ' 21:00:00' : ahora(), Atributo: attr, Puntos: pts, Motivo: motivo || 'x:' + Date.now(), Detalle: detalle || '' });
  const despues = rangoIdx(xpTotal());
  if (despues > antes) ui.overlay = { tipo: 'rango', i: despues };
  else if (pts > 0 && !opt.silent) toast(`+${pts} XP`);
  if (motivo && !motivo.startsWith('logro:')) checkLogros();
  return pts;
}

/* ---------- rachas y escudos ---------- */
const cubierto = f => hasMot('escudo:' + f);
function racha(fechas) {
  const set = new Set(fechas);
  let d = hoy(), n = 0;
  if (!set.has(d) && !cubierto(d)) d = addDays(d, -1);
  while (set.has(d) || cubierto(d)) { n++; d = addDays(d, -1); }
  return n;
}
const diasLectura = () => S.lectura.filter(r => num(r['Páginas']) > 0).map(r => r.Fecha);
const rachaLectura = () => racha(diasLectura());
const escudosDisp = () => S.canjes.filter(r => r.Premio === 'Escudo de racha').length - startsMot('escudo:').length;
function rachaRota() {
  const ayer = addDays(hoy(), -1), ante = addDays(hoy(), -2), set = new Set(diasLectura());
  if (set.has(ayer) || cubierto(ayer) || !(set.has(ante) || cubierto(ante))) return 0;
  let d = ante, n = 0;
  while (set.has(d) || cubierto(d)) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- hábitos ---------- */
function nivelSocial() {
  for (let l = 1; l <= 5; l++) {
    const c = S.social.filter(r => num(r.Nivel) === l && r.Hecho === 'sí').length;
    if (c < 5 || l === 5) return { l, c: Math.min(c, 5) };
  }
}
function retoHoy() {
  const f = hoy();
  const reg = S.social.find(r => r.Fecha === f);
  if (reg) return { reg, texto: reg.Reto, l: num(reg.Nivel) };
  const l = nivelSocial().l;
  const hechos = new Set(S.social.filter(r => r.Hecho === 'sí').map(r => r.Reto));
  let pool = (D.retos[l] || []).filter(t => !hechos.has(t));
  if (!pool.length) pool = D.retos[l] || [];
  const n = S.swap.f === f ? S.swap.n : 0;
  return { texto: pool.length ? pool[(dayNum(f) + n) % pool.length] : '', l };
}
const libroActual = () => [...S.libros].reverse().find(b => !b.Fin);
const paginasDe = libro => S.lectura.filter(r => r.Libro === libro).reduce((t, r) => t + num(r['Páginas']), 0);
const paginasDia = f => S.lectura.filter(r => r.Fecha === f).reduce((t, r) => t + num(r['Páginas']), 0);
const vasos = f => S.agua.filter(r => dia(r) === f).reduce((t, r) => t + (num(r.Vasos) || 1), 0);
const saludDe = f => S.salud.find(r => r.Fecha === f);
const notaDe = (f, tipo) => S.notas.find(r => r['Fecha y hora'] === f && r.Tipo === tipo);
const fraseHoy = () => D.frases.length ? D.frases[dayOfYear(hoy()) % D.frases.length] : null;
function habitos(f) {
  f = f || hoy();
  const meta = num(S.cfg.meta) || 10;
  return [
    { k: 'leer', t: 'Leer', ok: paginasDia(f) > 0, det: `${paginasDia(f)}/${meta} págs` },
    { k: 'agua', t: 'Agua', ok: vasos(f) >= 8, det: `${vasos(f)}/8 vasos` },
    { k: 'reto', t: 'Reto social', ok: S.social.some(r => r.Fecha === f && r.Hecho === 'sí'), det: `nivel ${nivelSocial().l}` },
    { k: 'cuerpo', t: 'Cuerpo', ok: startsMot('rutina:').some(r => r.Motivo.endsWith(':' + f)) || num((saludDe(f) || {}).Pasos) >= 8000, det: 'rutina o 8.000 pasos' }
  ];
}

/* ---------- Canvas ---------- */
function tareas() {
  const now = Date.now();
  return S.canvas.map(r => {
    const d = new Date(String(r.Vence).replace(' ', 'T'));
    return Object.assign({}, r, { d, h: (d - now) / 36e5, done: r.Entregado === 'sí' });
  }).filter(r => !isNaN(r.d)).sort((a, b) => a.d - b.d);
}
const pendientes = () => tareas().filter(r => !r.done && r.h > -24 * 7);
const pruebasProximas = dias => tareas().filter(r => r.Tipo === 'prueba' && !r.done && r.h > 0 && r.h <= 24 * dias);
function cuando(r) {
  if (r.h <= 0) return 'vencida';
  if (r.h <= 24) return `hoy ${pad(r.d.getHours())}:${pad(r.d.getMinutes())}`;
  if (r.h <= 48) return `mañana ${pad(r.d.getHours())}:${pad(r.d.getMinutes())}`;
  return `${r.d.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' })} · en ${Math.ceil(r.h / 24)} días`;
}
function actualizadoCanvas() {
  const u = S.canvas.map(r => String(r.Actualizado || '')).sort().pop();
  if (!u) return '';
  const min = Math.round((Date.now() - new Date(u.replace(' ', 'T'))) / 6e4);
  return min < 60 ? `hace ${min} min` : min < 1440 ? `hace ${Math.round(min / 60)} h` : `el ${u.slice(0, 10)}`;
}
const promptPrueba = r => `Tengo una prueba de ${r.Materia}: "${r['Título']}" el ${cuando(r)}. Explícame los temas que suelen entrar como si los viera por primera vez, con ejemplos. Después hazme 10 preguntas tipo prueba, una a la vez, y corrígeme cada respuesta.`;

/* ---------- aprender ---------- */
function itemPorId(id) {
  const tipos = { v: 'ventas', n: 'negocios', i: 'ingles', o: 'objeciones', c: 'casos', t: 'tech', r: 'rutinas', m: 'misiones' };
  return (D.ap[tipos[id[0]]] || []).find(x => x.id === id);
}
const titulo = it => it ? (it.t || it.en || it.o || it.r || it.c || it.nombre || '') : '';
const explic = it => it ? (it.e ? `${it.e}${it.ej ? '\n\nEjemplo: ' + it.ej : ''}` : it.es ? `${it.es}\n\nUso: ${it.uso}` : '') : '';
const espartano = () => rangoIdx(xpTotal()) >= 2;
const repasoDe = id => S.repaso.find(r => r.ID === id);
const repasosPend = () => S.repaso.filter(r => num(r.Paso) < 3 && String(r.Siguiente) <= hoy());
const dominados = () => S.repaso.filter(r => num(r.Paso) >= 3);
function addRepaso(id) { if (!repasoDe(id)) upsert('repaso', ['ID'], { ID: id, Paso: 0, Siguiente: addDays(hoy(), 1), Visto: hoy() }); }
function conceptoDelDia(tipo) {
  const lista = D.ap[tipo].filter(x => !x.adv || espartano());
  if (!lista.length) return null;
  const nuevos = lista.filter(x => !repasoDe(x.id));
  const pool = nuevos.length ? nuevos : lista;
  return pool[dayNum(hoy()) % pool.length];
}
const nivelTech = () => Math.min(3, 1 + Math.floor(rangoIdx(xpTotal()) / 2));

/* ---------- jefe semanal ---------- */
const POOL_JEFE = [
  { k: 'paginas', t: n => `Leer ${n} páginas`, n: [50, 70, 100] },
  { k: 'retos', t: n => `Hacer ${n} retos sociales`, n: [3, 4, 5] },
  { k: 'misiones', t: n => `Completar ${n} misiones`, n: [4, 6, 8] },
  { k: 'enfoque', t: n => `${n} bloques de enfoque`, n: [3, 5, 7] },
  { k: 'agua', t: n => `${n} días con 8 vasos de agua`, n: [3, 4, 5] },
  { k: 'repasos', t: n => `${n} repasos`, n: [8, 12, 15] },
  { k: 'rutinas', t: n => `${n} rutinas de ejercicio`, n: [2, 3, 3] }
];
function jefe() {
  const lun = lunes(hoy()), seed = Math.round(dayNum(lun) / 7), dif = Math.min(2, Math.floor(rangoIdx(xpTotal()) / 2));
  const idx = [];
  for (let i = 0; idx.length < 3; i++) { const k = (seed * 3 + i * 5) % POOL_JEFE.length; if (!idx.includes(k)) idx.push(k); }
  const dias = Array.from({ length: 7 }, (_, i) => addDays(lun, i)), enSem = r => dias.includes(dia(r));
  const prog = {
    paginas: dias.reduce((t, f) => t + paginasDia(f), 0),
    retos: S.social.filter(r => dias.includes(r.Fecha) && r.Hecho === 'sí').length,
    misiones: S.xp.filter(r => enSem(r) && String(r.Motivo).startsWith('aburrido:')).length,
    enfoque: S.enfoque.filter(enSem).length,
    agua: dias.filter(f => vasos(f) >= 8).length,
    repasos: S.xp.filter(r => enSem(r) && String(r.Motivo).startsWith('rep:')).length,
    rutinas: S.xp.filter(r => enSem(r) && String(r.Motivo).startsWith('rutina:')).length
  };
  const metas = idx.map(k => { const g = POOL_JEFE[k], n = g.n[dif], v = prog[g.k]; return { t: g.t(n), v: Math.min(v, n), n, ok: v >= n }; });
  return { nombre: JEFES[seed % JEFES.length], lun, metas, listo: metas.every(m => m.ok), derrotado: startsMot('jefe:' + lun + ':').length > 0 };
}

/* ---------- logros ---------- */
const LOGROS = [
  { id: 'libro1', n: 'Primer libro terminado', a: 'Disciplina', c: () => S.libros.some(b => b.Fin) },
  { id: 'pag100', n: '100 páginas leídas', a: 'Disciplina', c: () => S.lectura.reduce((t, r) => t + num(r['Páginas']), 0) >= 100 },
  { id: 'pag1000', n: '1.000 páginas leídas', a: 'Disciplina', c: () => S.lectura.reduce((t, r) => t + num(r['Páginas']), 0) >= 1000 },
  { id: 'racha7', n: '7 días seguidos leyendo', a: 'Disciplina', c: () => rachaLectura() >= 7 },
  { id: 'racha30', n: '30 días seguidos leyendo', a: 'Disciplina', c: () => rachaLectura() >= 30 },
  { id: 'reto1', n: 'Primer reto social', a: 'Carisma', c: () => S.social.some(r => r.Hecho === 'sí') },
  { id: 'social3', n: 'Nivel social 3', a: 'Carisma', c: () => nivelSocial().l >= 3 },
  { id: 'social5', n: 'Nivel social 5', a: 'Carisma', c: () => nivelSocial().l >= 5 },
  { id: 'jefe1', n: 'Primer jefe derrotado', a: 'Disciplina', c: () => startsMot('jefe:').length > 0 },
  { id: 'jefe5', n: '5 jefes derrotados', a: 'Disciplina', c: () => new Set(startsMot('jefe:').map(r => r.Motivo.split(':')[1])).size >= 5 },
  { id: 'mis10', n: '10 misiones en vez de scroll', a: 'Enfoque', c: () => startsMot('aburrido:').length >= 10 },
  { id: 'mis50', n: '50 misiones en vez de scroll', a: 'Enfoque', c: () => startsMot('aburrido:').length >= 50 },
  { id: 'enf1', n: 'Primer bloque de enfoque', a: 'Mente', c: () => S.enfoque.length > 0 },
  { id: 'enf10', n: '10 horas de enfoque', a: 'Mente', c: () => S.enfoque.reduce((t, r) => t + num(r.Minutos), 0) >= 600 },
  { id: 'dom20', n: '20 conceptos dominados', a: 'Mente', c: () => dominados().length >= 20 },
  { id: 'tech10', n: '10 retos de Go, redes o ciber', a: 'Mente', c: () => startsMot('tech:').length >= 10 },
  { id: 'sim10', n: '10 llamadas simuladas', a: 'Carisma', c: () => startsMot('sim:').length >= 10 },
  { id: 'c40', n: 'Ronda perfecta de Cuarenta en nivel 5', a: 'Mente', c: () => num(S.c40.mejor) >= 5 },
  { id: 'agua7', n: '7 días con 8 vasos de agua', a: 'Fuerza', c: () => startsMot('agua:').length >= 7 },
  { id: 'pasos10k', n: '10.000 pasos en un día', a: 'Fuerza', c: () => S.salud.some(r => num(r.Pasos) >= 10000) },
  { id: 'ritual7', n: '7 rituales nocturnos', a: 'Disciplina', c: () => S.notas.filter(r => r.Tipo === 'ritual').length >= 7 },
  { id: 'vict1', n: 'Primera victoria anotada', a: 'Disciplina', c: () => S.notas.some(r => r.Tipo === 'victoria') }
];
function checkLogros() {
  const nuevos = LOGROS.filter(l => !hasMot('logro:' + l.id) && l.c());
  nuevos.forEach(l => award(l.a, 25, 'logro:' + l.id, l.n, { silent: true }));
  if (nuevos.length === 1) toast('Logro: ' + nuevos[0].n);
  else if (nuevos.length > 1) toast(`${nuevos.length} logros nuevos`);
}

/* ---------- evaluación (idempotente) ---------- */
function evaluar() {
  const fo = f => ({ silent: true, fecha: f }), o = { silent: true };
  S.lectura.forEach(r => {
    if (num(r['Páginas']) > 0) award('Disciplina', 8, 'leer:' + r.Fecha, 'Lectura', fo(r.Fecha));
    if (paginasDia(r.Fecha) >= (num(S.cfg.meta) || 10)) award('Disciplina', 7, 'meta:' + r.Fecha, 'Meta de lectura', fo(r.Fecha));
  });
  S.social.forEach(r => { if (r.Hecho === 'sí') award('Carisma', 15, 'reto:' + r.Fecha, r.Reto, fo(r.Fecha)); });
  S.libros.forEach(b => { if (b.Fin) award('Disciplina', 40, `libro:${b.Libro}:${b.Inicio}`, b.Libro, o); });
  const desde = addDays(S.inicio, -7);
  tareas().forEach(r => { if (r.done && String(r.Vence).slice(0, 10) >= desde) award('Mente', r.Prioridad === 'Alta' ? 25 : 15, 'canvas:' + r.ID, r['Título'], o); });
  [...new Set(S.agua.map(dia))].forEach(f => { if (vasos(f) >= 8) award('Fuerza', 12, 'agua:' + f, '8 vasos', fo(f)); });
  S.salud.forEach(r => {
    if (num(r.Pasos) >= 8000) award('Fuerza', 10, 'pasos:' + r.Fecha, num(r.Pasos) + ' pasos', fo(r.Fecha));
    if (num(r['Sueño']) >= 7) award('Disciplina', 8, 'sueno:' + r.Fecha, num(r['Sueño']) + ' h', fo(r.Fecha));
  });
  checkLogros();
}

/* ---------- misión de "estoy aburrido" ---------- */
const TIPO_NOMBRE = { ventas: 'Ventas', negocios: 'Negocios', ingles: 'Inglés', sim: 'Simulador de llamada', caso: 'Caso de negocio', cuarenta: 'Cuarenta', tech: 'Go, redes y ciber', repaso: 'Repaso', prueba: 'Para tu prueba', texto: 'Misión' };
function generarMision(excluir) {
  const { lug, min } = S.ab, c = [];
  const add = (tipo, item, peso) => { if (!item || (excluir && (item.id || tipo) === excluir)) return; for (let i = 0; i < peso; i++) c.push({ tipo, item }); };
  const pr = pruebasProximas(3)[0];
  if (pr && lug !== 'calle' && !hasMot(`prueba:${hoy()}:${pr.ID}`)) add('prueba', { id: 'p' + pr.ID }, 6);
  if (repasosPend().length) add('repaso', { id: 'repaso' }, 3);
  const nuevo = tipo => { const l = D.ap[tipo].filter(x => (!x.adv || espartano()) && !repasoDe(x.id)); return l.length ? l[rnd(l.length)] : D.ap[tipo][rnd(D.ap[tipo].length)]; };
  if (D.ap.ventas.length) add('ventas', nuevo('ventas'), 3);
  if (D.ap.negocios.length) add('negocios', nuevo('negocios'), 2);
  if (D.ap.ingles.length) add('ingles', nuevo('ingles'), 2);
  if (min >= 10 && lug !== 'bus' && D.ap.objeciones.length) add('sim', D.ap.objeciones[rnd(D.ap.objeciones.length)], 2);
  if (min >= 10) { const l = D.ap.casos.filter(x => !hasMot('caso:' + x.id)); if (l.length) add('caso', l[rnd(l.length)], 2); }
  add('cuarenta', { id: 'cuarenta' }, 1);
  if (min >= 20 && (lug === 'casa' || lug === 'u')) { const l = D.ap.tech.filter(x => x.n <= nivelTech() && !hasMot('tech:' + x.id)); if (l.length) add('tech', l[rnd(l.length)], 2); }
  D.ap.misiones.filter(m => m.lug.includes(lug) && m.min <= min).forEach(m => add('texto', m, 1));
  if (!c.length) return null;
  const p = c[rnd(c.length)];
  return { tipo: p.tipo, id: p.item.id || p.tipo, ts: Date.now(), saltos: 0 };
}
function completarMision(detalle) {
  if (!S.mision) return;
  award('Enfoque', 5, 'aburrido:' + S.mision.ts, detalle || TIPO_NOMBRE[S.mision.tipo], { silent: true });
  S.mision = null; save();
}
function itemDeMision(m) {
  if (m.tipo === 'texto') return D.ap.misiones.find(x => x.id === m.id);
  if (m.tipo === 'sim') return D.ap.objeciones.find(x => x.id === m.id);
  if (m.tipo === 'caso') return D.ap.casos.find(x => x.id === m.id);
  if (m.tipo === 'tech') return D.ap.tech.find(x => x.id === m.id);
  if (m.tipo === 'prueba') return tareas().find(r => 'p' + r.ID === m.id);
  return itemPorId(m.id) || { id: m.id };
}

/* ---------- Cuarenta ---------- */
const C40_R = ['A', '2', '3', '4', '5', '6', '7', 'J', 'Q', 'K'];
const C40_P = [['♠', 'negro'], ['♥', 'rojo'], ['♦', 'rojo'], ['♣', 'negro']];
let c40Timer = null;
function c40Empezar(enMision) {
  const nv = Math.max(1, num(S.c40.nivel) || 1);
  const mazo = []; C40_R.forEach(r => C40_P.forEach(p => mazo.push({ r, p: p[0], col: p[1] })));
  for (let i = mazo.length - 1; i > 0; i--) { const j = rnd(i + 1); [mazo[i], mazo[j]] = [mazo[j], mazo[i]]; }
  const n = Math.min(30, 6 + 2 * nv), salidas = mazo.slice(0, n), pregs = [], usados = new Set();
  while (pregs.length < 3) {
    if (pregs.length === 2 && rnd(2)) { pregs.push({ t: '¿Cuántas cartas quedan en el mazo?', r: 40 - n, op: [40 - n - 4, 40 - n - 2, 40 - n, 40 - n + 2] }); break; }
    const r = C40_R[rnd(10)];
    if (usados.has(r)) continue; usados.add(r);
    pregs.push({ t: `¿Cuántos ${r} quedan sin salir?`, r: 4 - salidas.filter(c => c.r === r).length, op: [0, 1, 2, 3, 4] });
  }
  ui.c40 = { fase: 'mostrando', cartas: salidas, i: 0, pregs, k: 0, ok: 0, nv, vel: Math.max(550, 1400 - 100 * nv), enMision };
  c40Paso();
}
function c40Paso() {
  clearTimeout(c40Timer);
  if (!ui.c40 || ui.c40.fase !== 'mostrando') return;
  render();
  c40Timer = setTimeout(() => {
    if (!ui.c40) return;
    ui.c40.i++;
    if (ui.c40.i >= ui.c40.cartas.length) { ui.c40.fase = 'pregunta'; render(); } else c40Paso();
  }, ui.c40.vel);
}
function c40Responder(v) {
  const g = ui.c40, p = g.pregs[g.k];
  g.ultima = { bien: Number(v) === p.r, r: p.r };
  if (g.ultima.bien) g.ok++;
  g.k++;
  if (g.k >= g.pregs.length) {
    g.fase = 'resultado';
    if (g.ok === 3) { S.c40.nivel = g.nv + 1; S.c40.mejor = Math.max(num(S.c40.mejor), g.nv); }
    else if (g.ok <= 1) S.c40.nivel = Math.max(1, g.nv - 1);
    save();
    award('Mente', 5 + 3 * g.ok, 'cuarenta:' + Date.now(), `${g.ok}/3 en nivel ${g.nv}`);
    if (g.enMision) completarMision('Cuarenta');
  }
}

/* ---------- modo enfoque ---------- */
let tick = null;
const enfoqueRestante = () => S.timer ? Math.max(0, S.timer.start + S.timer.min * 6e4 - Date.now()) : 0;
const fmtMin = ms => `${pad(Math.floor(ms / 6e4))}:${pad(Math.floor(ms / 1000) % 60)}`;
function startTick() {
  clearInterval(tick);
  tick = setInterval(() => {
    if (!S.timer) return clearInterval(tick);
    const el = $('#reloj');
    if (enfoqueRestante() <= 0) { clearInterval(tick); if (navigator.vibrate) navigator.vibrate(300); render(); }
    else if (el) el.textContent = fmtMin(enfoqueRestante());
  }, 1000);
}

/* =================================================================
   PIEZAS DE INTERFAZ
   ================================================================= */
const ICO = {
  back: '<path d="M15 18l-6-6 6-6"/>',
  next: '<path d="M9 18l6-6-6-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.6.6 1 1.4 1 2.5h6c0-1.1.4-1.9 1-2.5A6 6 0 0 0 12 3z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  school: '<path d="M2 9.5 12 5l10 4.5L12 14z"/><path d="M6 11.5v4.5c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7"/>',
  shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/>'
};
const ico = (k, s) => `<svg class="ico" ${s ? `style="width:${s}px;height:${s}px"` : ''} viewBox="0 0 24 24" aria-hidden="true">${ICO[k] || ''}</svg>`;
const draft = (k, def) => ui.draft[k] !== undefined ? ui.draft[k] : (def || '');
const card = (body, cls) => `<section class="card ${cls || ''}">${body}</section>`;
const h2 = (t, extra) => `<div class="card-h"><h2>${t}</h2>${extra || ''}</div>`;
const chip = t => `<span class="chip">${t}</span>`;
function screen(titulo, body, back, sub) {
  return `<header class="top"><button class="back" data-a="go" data-v="${back || 'inicio'}" aria-label="Volver">${ico('back', 22)}</button>
    <div><h1>${titulo}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div></header>${body}`;
}
function fila(t, meta, accion, v) {
  return `<button class="fila" data-a="${accion || 'go'}" data-v="${esc(v)}"><span class="fila-t">${t}${meta ? `<small>${meta}</small>` : ''}</span>${ico('next', 18)}</button>`;
}
function mas(t, body, abierto) { return `<details class="mas" ${abierto ? 'open' : ''}><summary>${t}</summary>${body}</details>`; }

/* ---- ítems de aprendizaje (ctx = 'mision' | 'modulo') ---- */
function itemBody(tipo, it, ctx) {
  if (!it) return '<p class="muted">Este contenido ya no está disponible.</p>';
  const c = `data-c="${ctx}"`;
  if (tipo === 'ventas' || tipo === 'negocios') {
    return `<p class="titulo">${esc(it.t)}</p><p>${esc(it.e)}</p><p class="ejemplo">${esc(it.ej)}</p>
      ${tipo === 'negocios' ? '<p class="muted small">Para aprender; no es asesoría financiera.</p>' : ''}
      <button class="btn pri" ${c} data-a="concepto" data-v="${it.id}">${repasoDe(it.id) && ctx !== 'mision' ? 'Ya lo aprendiste ✓' : 'Lo entendí'}</button>`;
  }
  if (tipo === 'ingles') return `<p class="titulo" lang="en">${esc(it.en)}</p><p>${esc(it.es)}</p><p class="muted">Para: ${esc(it.uso)}. Dila en voz alta 3 veces.</p><button class="btn pri" ${c} data-a="ingles" data-v="${it.id}">La practiqué</button>`;
  if (tipo === 'sim') {
    const st = ui.sim && ui.sim.id === it.id ? ui.sim : { rev: false, rate: 0 };
    return `<p class="muted">${esc(it.cliente)}</p><p class="titulo">"${esc(it.o)}"</p>
      <label for="sim-${it.id}">Tu respuesta (en voz alta o escrita)</label><textarea id="sim-${it.id}" data-draft="sim-${it.id}">${esc(draft('sim-' + it.id))}</textarea>
      ${st.rev ? `<div class="modelo"><b>Respuesta modelo</b><p>${esc(it.r)}</p></div><label>¿Qué tan bien te salió?</label>
        <div class="rate">${[1, 2, 3, 4, 5].map(n => `<button data-a="sim-rate" data-v="${n}" class="${st.rate === n ? 'on' : ''}">${n}</button>`).join('')}</div>
        <button class="btn pri" ${c} data-a="sim-fin" data-v="${it.id}">Guardar práctica</button>`
      : `<button class="btn pri" data-a="sim-ver" data-v="${it.id}">Ver respuesta modelo</button>`}`;
  }
  if (tipo === 'caso') {
    return `<p class="titulo">${esc(it.c)}</p><label for="caso-${it.id}">¿Qué harías?</label><textarea id="caso-${it.id}" data-draft="caso-${it.id}">${esc(draft('caso-' + it.id))}</textarea>
      ${ui.caso === it.id ? `<div class="modelo"><b>Un análisis posible</b><p>${esc(it.a)}</p></div><button class="btn pri" ${c} data-a="caso-fin" data-v="${it.id}">Listo</button>` : `<button class="btn pri" data-a="caso-ver" data-v="${it.id}">Ver análisis</button>`}`;
  }
  if (tipo === 'tech') {
    return `<p class="muted">${esc(it.area)} · nivel ${it.n}</p><p class="titulo">${esc(it.r)}</p>
      <div class="row"><button class="btn pri grow" ${c} data-a="tech" data-v="${it.id}">Lo hice</button><button class="btn" data-a="copiar" data-v="${esc('Ayúdame con este ejercicio sin darme la respuesta completa; dame pistas: ' + it.r)}">Pistas con Claude</button></div>`;
  }
  if (tipo === 'cuarenta') return `<p class="titulo">Una ronda del entrenador de Cuarenta</p><p class="muted">Salen cartas una a una; luego 3 preguntas sobre lo que queda.</p><button class="btn pri" data-a="c40-ir" data-v="mision">Empezar ronda</button>`;
  if (tipo === 'repaso') return `<p class="titulo">${plural(repasosPend().length, 'repaso pendiente', 'repasos pendientes')}</p><p class="muted">Repasa lo que aprendiste para que no se te olvide.</p><button class="btn pri" data-a="go" data-v="aprender:repaso">Ir a repasar</button>`;
  if (tipo === 'prueba') return `<p class="titulo">${esc(it.Materia)}: ${esc(it['Título'])}</p><p class="muted">${cuando(it)}. Copia el prompt, ábrelo en Claude y estudia 10 minutos.</p>
    <div class="row"><button class="btn grow" data-a="copiar" data-v="${esc(promptPrueba(it))}">Copiar prompt</button><button class="btn pri grow" ${c} data-a="prueba-fin" data-v="${it.ID}">Hecho</button></div>`;
  if (tipo === 'texto') return `<p class="titulo">${esc(it.t)}</p><button class="btn pri" data-a="texto-fin" data-v="${it.id}">${it.accion === 'enfoque' ? 'Empezar enfoque' : it.accion === 'rutina' ? 'Elegir rutina' : 'Hecho'}</button>`;
  return '';
}

function tareaItem(r) {
  return `<li class="tarea ${r.h <= 0 && !r.done ? 'vencida' : ''}"><div class="row between"><span class="muted small up">${esc(r.Materia)}</span>${r.Prioridad === 'Alta' && !r.done ? '<span class="chip fuerte">Alta</span>' : `<span class="chip">${esc(r.Prioridad)}</span>`}</div>
    <a class="tarea-t" href="${esc(r.Link)}" target="_blank" rel="noopener">${esc(r['Título'])}</a>
    <small>${r.Tipo === 'prueba' ? 'Prueba' : 'Tarea'} · ${cuando(r)} · ${num(r.Peso)}% de la nota${r.done ? ' · entregada' : ''}</small></li>`;
}

/* =================================================================
   PANTALLAS
   ================================================================= */
const V = {};

V.inicio = () => {
  const xp = xpTotal(), rg = RANGOS[rangoIdx(xp)], hab = habitos(), hechos = hab.filter(h => h.ok).length;
  const rep = repasosPend().length, cd = conceptoDelDia('ventas'), semana = pendientes().filter(r => r.h <= 24 * 7).length;
  const nota = notaDe(hoy(), 'dia'), timer = S.timer && enfoqueRestante() > 0;
  const saludo = (() => { const h = new Date().getHours(); return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'; })();
  return `<header class="home-h"><p class="sub">${new Date().toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>${saludo}, Luis</h1><p class="sub">${rg.n} · ${xp} XP</p></header>
    ${S.mision ? `<button class="hero" data-a="go" data-v="aburrido"><span><span class="hero-t">Tu misión te espera</span><span class="hero-s">${TIPO_NOMBRE[S.mision.tipo]}</span></span><span class="hero-go">${ico('arrow', 20)}</span></button>`
      : `<button class="hero" data-a="go" data-v="aburrido"><span><span class="hero-t">Estoy aburrido</span><span class="hero-s">Una misión de 5 a 20 minutos</span></span><span class="hero-go">${ico('arrow', 20)}</span></button>`}
    ${timer ? `<button class="aviso" data-a="go" data-v="clases">Enfoque en curso · ${fmtMin(enfoqueRestante())}</button>` : ''}
    <div class="bento">
      <button class="tile" data-a="go" data-v="aprender"><span class="tile-h">Aprender ${ico('bulb', 18)}</span>
        <span class="tile-n">${rep}</span><span class="tile-l">${rep === 1 ? 'repaso pendiente' : 'repasos pendientes'}</span>
        <span class="tile-f">${cd ? 'Hoy: ' + esc(cd.t.charAt(0).toLowerCase() + cd.t.slice(1)) : ''}</span></button>
      <button class="tile" data-a="go" data-v="habitos"><span class="tile-h">Hábitos <span class="muted">${hechos}/4</span></span>
        <span class="checks">${hab.map(h => `<span><i class="box ${h.ok ? 'on' : ''}">${h.ok ? ico('check', 12) : ''}</i>${h.t}</span>`).join('')}</span></button>
    </div>
    <div class="trio">
      <button class="mini" data-a="go" data-v="clases"><span class="muted">Clases</span><span class="mini-n">${S.canvas.length ? semana : '—'}</span><span class="muted xs">${S.canvas.length ? 'esta semana' : 'sin conectar'}</span></button>
      <button class="mini" data-a="go" data-v="diario"><span class="muted">Diario</span>${ico('note', 20)}<span class="muted xs">${nota ? 'nota guardada' : 'sin nota'}</span></button>
      <button class="mini" data-a="go" data-v="progreso"><span class="muted">Progreso</span><span class="bar"><i style="width:${rangoPct()}%"></i></span><span class="muted xs">${rg.n}</span></button>
    </div>`;
};

V.aburrido = () => {
  if (S.mision) {
    const m = S.mision, it = itemDeMision(m);
    return screen('Tu misión', `${card(`<p class="muted small up">${TIPO_NOMBRE[m.tipo]}</p>${itemBody(m.tipo, it, 'mision')}`, 'mision')}
      <div class="row">${m.saltos < 2 ? `<button class="btn grow" data-a="ab-otra">Otra misión (${2 - m.saltos})</button>` : ''}<button class="btn ghost grow" data-a="ab-cancelar">Cancelar</button></div>
      <p class="muted small center">Al terminarla ganas su XP más 5 de Enfoque.</p>`);
  }
  const { lug, min } = S.ab;
  return screen('Estoy aburrido', `${card(`<label>¿Dónde estás?</label><div class="seg">${Object.keys(LUGARES).map(k => `<button data-a="ab-lug" data-v="${k}" class="${lug === k ? 'on' : ''}">${LUGARES[k]}</button>`).join('')}</div>
      <label>¿Cuánto tiempo tienes?</label><div class="seg">${[5, 10, 20].map(m => `<button data-a="ab-min" data-v="${m}" class="${min === m ? 'on' : ''}">${m} min</button>`).join('')}</div>
      <button class="btn acc xl" data-a="ab-dame">Dame una misión</button>`)}
    <p class="muted small center">Llevas ${plural(startsMot('aburrido:').length, 'misión', 'misiones')} en vez de scroll.</p>`);
};

V.aprender = () => {
  const rep = repasosPend().length, cd = conceptoDelDia('ventas');
  const vistos = t => D.ap[t].filter(x => repasoDe(x.id)).length;
  return screen('Aprender', `
    ${cd ? card(`${h2('Concepto del día', chip('Ventas'))}${itemBody('ventas', cd, 'modulo')}`) : ''}
    <div class="lista">
      ${rep ? fila('Repaso', plural(rep, 'pendiente', 'pendientes'), 'go', 'aprender:repaso') : ''}
      ${fila('Ventas', `${vistos('ventas')} de ${D.ap.ventas.length} conceptos · guiones`, 'go', 'aprender:ventas')}
      ${fila('Simulador de llamada', 'Practica objeciones de clientes', 'go', 'aprender:simulador')}
      ${fila('Negocios e inversión', `${vistos('negocios')} de ${D.ap.negocios.length} conceptos`, 'go', 'aprender:negocios')}
      ${fila('Casos de negocio', `${D.ap.casos.filter(x => hasMot('caso:' + x.id)).length} de ${D.ap.casos.length} resueltos`, 'go', 'aprender:casos')}
      ${fila('Cuarenta', `Nivel ${num(S.c40.nivel) || 1}`, 'go', 'aprender:cuarenta')}
      ${fila('Go, redes y ciber', `${startsMot('tech:').length} de ${D.ap.tech.length} retos`, 'go', 'aprender:tech')}
      ${fila('Inglés para vender', `${vistos('ingles')} de ${D.ap.ingles.length} frases`, 'go', 'aprender:ingles')}
      ${rep ? '' : fila('Repaso', 'Al día', 'go', 'aprender:repaso')}
      ${fila('Biblioteca', plural(S.repaso.length, 'cosa aprendida', 'cosas aprendidas'), 'go', 'aprender:biblioteca')}
    </div>`);
};

const MOD = {
  ventas() {
    const it = conceptoDelDia('ventas'), guiones = S.notas.filter(r => r.Tipo === 'guion'), g = t => guiones.filter(r => r.Etiqueta === t);
    const vistos = D.ap.ventas.filter(x => repasoDe(x.id)), bloq = D.ap.ventas.filter(x => x.adv).length;
    return screen('Ventas', `${card(itemBody('ventas', it, 'modulo'))}
      ${!espartano() ? `<p class="muted small center">${bloq} conceptos avanzados se abren al llegar a Espartano.</p>` : ''}
      ${card(`${h2('Mis guiones')}<p class="muted">Tus mejores frases para llamadas, con tus palabras.</p>
        <div class="seg">${[['apertura', 'Apertura'], ['objecion', 'Objeciones'], ['cierre', 'Cierre']].map(([k, t]) => `<button data-a="guion-tipo" data-v="${k}" class="${ui.guionTipo === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        <textarea id="g-t" data-draft="g-t" placeholder="Te llamo porque vi tu local y tengo una idea para tus redes. ¿Tienes 2 minutos?">${esc(draft('g-t'))}</textarea>
        <button class="btn pri" data-a="guion-add">Guardar guion</button>
        ${['apertura', 'objecion', 'cierre'].map(k => g(k).length ? mas(`${{ apertura: 'Apertura', objecion: 'Objeciones', cierre: 'Cierre' }[k]} (${g(k).length})`, `<ul class="list">${g(k).map(r => `<li>${esc(r.Texto)}</li>`).join('')}</ul>`) : '').join('')}`)}
      ${vistos.length ? mas(`Ya aprendiste (${vistos.length})`, `<ul class="list">${vistos.map(x => `<li>${esc(x.t)}</li>`).join('')}</ul>`) : ''}`, 'aprender');
  },
  simulador() {
    if (!ui.simId || !D.ap.objeciones.find(x => x.id === ui.simId)) ui.simId = (D.ap.objeciones[rnd(D.ap.objeciones.length)] || {}).id;
    return screen('Simulador', `${card(itemBody('sim', D.ap.objeciones.find(x => x.id === ui.simId), 'modulo'))}
      <button class="btn ghost wide" data-a="sim-nuevo">Otro cliente</button>
      <p class="muted small center">Responde en voz alta como si fuera una llamada real, y recién después mira la respuesta modelo.</p>`, 'aprender');
  },
  negocios() {
    const vistos = D.ap.negocios.filter(x => repasoDe(x.id));
    return screen('Negocios e inversión', `${card(itemBody('negocios', conceptoDelDia('negocios'), 'modulo'))}
      ${vistos.length ? mas(`Ya aprendiste (${vistos.length})`, `<ul class="list">${vistos.map(x => `<li>${esc(x.t)}</li>`).join('')}</ul>`) : ''}`, 'aprender');
  },
  casos() {
    const pend = D.ap.casos.filter(x => !hasMot('caso:' + x.id)), it = pend[0] || D.ap.casos[dayNum(hoy()) % (D.ap.casos.length || 1)];
    return screen('Casos de negocio', card(itemBody('caso', it, 'modulo')), 'aprender', `${D.ap.casos.length - pend.length} de ${D.ap.casos.length} resueltos`);
  },
  cuarenta() {
    const g = ui.c40, nv = num(S.c40.nivel) || 1;
    let body;
    if (!g) body = `<p>Salen cartas una a una. Cuéntalas en la cabeza y luego responde 3 preguntas sobre lo que queda.</p>
      <p class="muted">Nivel ${nv}: ${Math.min(30, 6 + 2 * nv)} cartas, ${(Math.max(550, 1400 - 100 * nv) / 1000).toFixed(1)} s cada una. 3 de 3 te sube de nivel.</p>
      <button class="btn pri xl" data-a="c40-ir" data-v="modulo">Empezar ronda</button>`;
    else if (g.fase === 'mostrando') { const c = g.cartas[g.i]; body = `<div class="naipe ${c.col}" aria-live="assertive"><span>${c.r}</span><span class="palo">${c.p}</span></div><p class="muted center">Carta ${g.i + 1} de ${g.cartas.length}</p>`; }
    else if (g.fase === 'pregunta') { const p = g.pregs[g.k]; body = `${g.ultima ? `<p class="${g.ultima.bien ? 'ok' : 'mal'}">${g.ultima.bien ? '✓ Correcto' : '✗ Eran ' + g.ultima.r}</p>` : ''}<p class="titulo">${p.t}</p><div class="rate">${p.op.map(o => `<button data-a="c40-r" data-v="${o}">${o}</button>`).join('')}</div><p class="muted small">Pregunta ${g.k + 1} de 3</p>`; }
    else body = `${g.ultima ? `<p class="${g.ultima.bien ? 'ok' : 'mal'}">${g.ultima.bien ? '✓ Correcto' : '✗ Eran ' + g.ultima.r}</p>` : ''}<p class="titulo">${g.ok} de 3</p><p class="muted">${g.ok === 3 ? `Subes al nivel ${g.nv + 1}.` : g.ok <= 1 ? 'Bajas un nivel para afinar.' : 'Te quedas en este nivel.'}</p><div class="row"><button class="btn pri grow" data-a="c40-ir" data-v="modulo">Otra ronda</button><button class="btn ghost" data-a="c40-salir">Salir</button></div>`;
    return screen('Cuarenta', `${card(body)}<p class="muted small center">El mazo tiene 40 cartas: A, 2 a 7, J, Q y K de cada palo.</p>`, 'aprender', `Nivel ${nv}`);
  },
  tech() {
    const nv = nivelTech();
    return screen('Go, redes y ciber', ['Go', 'Redes', 'Ciber'].map(a => {
      const l = D.ap.tech.filter(x => x.area === a), sig = l.find(x => x.n <= nv && !hasMot('tech:' + x.id));
      return card(`${h2(a === 'Ciber' ? 'Ciberseguridad' : a, `<span class="muted small">${l.filter(x => hasMot('tech:' + x.id)).length}/${l.length}</span>`)}
        ${sig ? itemBody('tech', sig, 'modulo') : '<p class="muted">Completaste los retos de tu nivel. Sube de rango para abrir más.</p>'}
        ${mas('Todos los retos', `<ul class="list">${l.map(x => `<li>${hasMot('tech:' + x.id) ? '✓' : x.n > nv ? '·' : '○'} ${esc(x.r)}<small>nivel ${x.n}${x.n > nv ? ' · se abre con más rango' : ''}</small></li>`).join('')}</ul>`)}`);
    }).join(''), 'aprender');
  },
  ingles() {
    const it = D.ap.ingles.length ? (D.ap.ingles.filter(x => !repasoDe(x.id))[0] || D.ap.ingles[dayNum(hoy()) % D.ap.ingles.length]) : null;
    return screen('Inglés para vender', `${card(itemBody('ingles', it, 'modulo'))}
      ${mas('Todas las frases', `<ul class="list">${D.ap.ingles.map(x => `<li lang="en">${repasoDe(x.id) ? '✓ ' : ''}${esc(x.en)}<small>${esc(x.es)}</small></li>`).join('')}</ul>`)}`, 'aprender');
  },
  repaso() {
    const p = repasosPend();
    if (!p.length) return screen('Repaso', card(`<p class="titulo">Estás al día.</p><p class="muted">Cada concepto o frase que aprendes vuelve al día 1, al 3 y al 7. Llevas ${plural(dominados().length, 'concepto dominado', 'conceptos dominados')}.</p>`), 'aprender');
    const r = p[0], it = itemPorId(r.ID), rev = ui.rep[r.ID];
    return screen('Repaso', card(`<p class="muted small">${p.length} pendientes · paso ${num(r.Paso) + 1} de 3</p><p class="titulo" ${it && it.en ? 'lang="en"' : ''}>${esc(titulo(it))}</p>
      ${rev ? `<p class="pre">${esc(explic(it))}</p><div class="row"><button class="btn pri grow" data-a="rep-ok" data-v="${r.ID}">Lo sabía</button><button class="btn grow" data-a="rep-no" data-v="${r.ID}">No lo recordaba</button></div>`
        : `<p class="muted">¿Lo recuerdas? Explícalo en tu cabeza y luego revisa.</p><button class="btn pri" data-a="rep-ver" data-v="${r.ID}">Mostrar</button>`}`), 'aprender');
  },
  biblioteca() {
    const q = ui.biblioBusca.toLowerCase();
    const l = S.repaso.map(r => ({ r, it: itemPorId(r.ID) })).filter(x => x.it && (!q || (titulo(x.it) + ' ' + explic(x.it)).toLowerCase().includes(q)));
    return screen('Biblioteca', `<input data-live="biblioBusca" placeholder="Buscar en lo que aprendiste" value="${esc(ui.biblioBusca)}" aria-label="Buscar">
      ${l.length ? `<div class="lista">${l.map(({ r, it }) => mas(`${num(r.Paso) >= 3 ? '★ ' : ''}${esc(titulo(it))}`, `<p class="pre">${esc(explic(it))}</p>`)).join('')}</div>` : '<p class="muted center">Aquí se guarda todo lo que aprendes en Ventas, Negocios e Inglés.</p>'}`, 'aprender');
  }
};

V.habitos = () => {
  const f = hoy(), b = libroActual(), meta = num(S.cfg.meta) || 10, pg = paginasDia(f), v = vasos(f), r = retoHoy();
  const reg = b ? S.lectura.find(x => x.Fecha === f && x.Libro === b.Libro) : null, s = saludDe(f) || {};
  const rr = rachaRota(), e = escudosDisp();
  const leer = !b || ui.form === 'libro'
    ? `<label for="l-t">Título</label><input id="l-t" autocomplete="off"><label for="l-a">Autor</label><input id="l-a" autocomplete="off"><label for="l-p">Páginas totales</label><input id="l-p" type="number" inputmode="numeric" min="1">
       <div class="row"><button class="btn pri grow" data-a="libro-guardar">Empezar este libro</button>${b ? '<button class="btn ghost" data-a="cancelar">Cancelar</button>' : ''}</div>`
    : `<p class="muted">${esc(b.Libro)}${num(b['Páginas totales']) ? ` · ${Math.min(paginasDe(b.Libro), num(b['Páginas totales']))} de ${num(b['Páginas totales'])}` : ''} · racha de ${rachaLectura()} días</p>
       <div class="row"><input id="pags" class="num" type="number" inputmode="numeric" min="0" value="${reg ? num(reg['Páginas']) || '' : ''}" placeholder="0" aria-label="Páginas de hoy"><button class="btn pri grow" data-a="leer-guardar">Guardar páginas</button></div>
       ${mas('Libro', `<div class="row"><button class="btn grow" data-a="libro-fin">Terminé este libro</button><button class="btn grow" data-a="libro-cambiar">Cambiar de libro</button></div>`)}`;
  let reto;
  if (ui.form === 'reto') reto = `<label>¿Cómo te fue?</label><div class="rate">${[1, 2, 3, 4, 5].map(n => `<button data-a="rate" data-v="${n}" class="${ui.rate === n ? 'on' : ''}">${n}</button>`).join('')}</div>
      <label for="nota">Nota (opcional)</label><textarea id="nota">${esc(r.reg ? r.reg.Nota : '')}</textarea><div class="row"><button class="btn pri grow" data-a="reto-guardar">Guardar</button><button class="btn ghost" data-a="cancelar">Cancelar</button></div>`;
  else if (r.reg) reto = `<p class="muted">${r.reg.Hecho === 'sí' ? `Hecho${num(r.reg['Cómo te fue']) ? ` · te fue ${num(r.reg['Cómo te fue'])}/5` : ''}` : 'Hoy no. Mañana hay otro.'}</p>${r.reg.Hecho === 'sí' ? '' : '<button class="btn" data-a="reto-si">Sí lo hice</button>'}`;
  else reto = `<div class="row"><button class="btn pri grow" data-a="reto-si">Lo hice</button><button class="btn" data-a="reto-no">Hoy no</button><button class="btn ghost" data-a="reto-otro">Cambiar</button></div>`;
  const hab = habitos();
  const blk = (k, t, det, body) => { const h = hab.find(x => x.k === k); return card(`<div class="card-h"><h2><i class="box ${h.ok ? 'on' : ''}">${h.ok ? ico('check', 12) : ''}</i>${t}</h2><span class="muted small">${det}</span></div>${body}`); };
  const lista = D.preguntas[ui.sit] || [];
  return screen('Hábitos', `
    ${rr ? card(`<p>Tu racha de lectura de <b>${rr} días</b> se cortó ayer.</p>${e > 0 ? `<button class="btn pri" data-a="escudo">Usar escudo (te quedan ${e})</button>` : '<button class="btn" data-a="go" data-v="progreso:tienda">Comprar escudo · 100 XP</button>'}`, 'aviso-card') : ''}
    ${blk('leer', 'Leer', `${pg}/${meta} págs`, leer)}
    ${blk('agua', 'Agua', `${v}/8 vasos`, `<div class="vasos" aria-hidden="true">${Array.from({ length: 8 }, (_, i) => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</div><button class="btn pri" data-a="agua">+1 vaso</button>`)}
    ${blk('reto', 'Reto social', `nivel ${r.l} · ${NIVELES[r.l - 1]}`, `<p class="titulo sm">${esc(r.texto) || '…'}</p>${reto}`)}
    ${card(`${h2('Preguntas para conversar')}<div class="seg wrap">${Object.keys(SITS).map(k => `<button data-a="sit" data-v="${k}" class="${ui.sit === k ? 'on' : ''}">${SITS[k]}</button>`).join('')}</div><p class="titulo sm">${esc(lista[ui.q % (lista.length || 1)] || '…')}</p><button class="btn pri" data-a="otra">Otra pregunta</button>`)}
    ${blk('cuerpo', 'Cuerpo', 'rutina o 8.000 pasos', `
      ${mas('Rutinas', D.ap.rutinas.map(x => `<div class="rutina"><div class="row between"><b>${esc(x.nombre)}</b><span class="muted small">${x.min} min</span></div><ol class="ejs">${x.ej.map(z => `<li>${esc(z)}</li>`).join('')}</ol><button class="btn" data-a="rutina" data-v="${x.id}">Terminé esta rutina</button></div>`).join(''))}
      ${mas('Pasos y sueño', `<div class="row"><div class="grow"><label for="s-p">Pasos de hoy</label><input id="s-p" type="number" inputmode="numeric" min="0" value="${num(s.Pasos) || ''}"></div><div class="grow"><label for="s-s">Horas que dormiste</label><input id="s-s" type="number" inputmode="decimal" step="0.5" min="0" value="${num(s['Sueño']) || ''}"></div></div><button class="btn pri" data-a="salud">Guardar</button>`)}`)}
    ${mas('Personas que no quieres perder', personasBody())}`);
};
function personasDue() { return S.personas.filter(p => !p['Último'] || addDays(String(p['Último']), num(p.Cada) || 14) <= hoy()); }
function personasBody() {
  const due = personasDue();
  return `${S.personas.length ? `<ul class="list">${S.personas.map(p => `<li class="row between"><span>${esc(p.Nombre)}<small>${p['Último'] ? 'último contacto ' + corta(String(p['Último'])) : 'sin contacto anotado'}</small></span><button class="btn sm ${due.includes(p) ? 'pri' : ''}" data-a="persona" data-v="${esc(p.Nombre)}">Le escribí</button></li>`).join('')}</ul>` : '<p class="muted">Agrega amigos o familia a los que no quieres dejar de escribir.</p>'}
    <div class="row"><input id="p-n" class="grow" placeholder="Nombre" autocomplete="off"><input id="p-c" type="number" inputmode="numeric" min="1" placeholder="Cada (días)" style="width:110px"><button class="btn pri" data-a="persona-add">Agregar</button></div>`;
}

V.clases = () => {
  const todas = tareas(), p = pendientes(), lista = ui.verHechas ? todas : p, pr = pruebasProximas(7);
  const grupos = [['Vencidas', r => r.h <= 0 && !r.done], ['Hoy y mañana', r => r.h > 0 && r.h <= 48], ['Esta semana', r => r.h > 48 && r.h <= 24 * 7], ['Después', r => r.h > 24 * 7], ['Entregadas', r => r.done && r.h <= 0]];
  let enf;
  if (S.timer && enfoqueRestante() > 0) enf = `<div class="reloj" id="reloj">${fmtMin(enfoqueRestante())}</div><p class="center muted">${esc(S.timer.tema)}</p><button class="btn ghost wide" data-a="enf-cancelar">Cancelar bloque</button>`;
  else if (S.timer) enf = `<p class="titulo">25 minutos en: ${esc(S.timer.tema)}</p><p class="muted">Descansa 5 minutos lejos de la pantalla.</p><button class="btn pri xl" data-a="enf-fin">Cobrar +10 XP</button>`;
  else enf = `<p class="muted">25 minutos en una sola cosa, con el celular boca abajo.</p>
    ${p.filter(r => r.h > 0).length ? `<div class="seg wrap">${p.filter(r => r.h > 0).slice(0, 4).map(r => { const t = r.Materia + ': ' + r['Título']; return `<button data-a="enf-tema" data-v="${esc(t)}" class="${ui.enfTema === t ? 'on' : ''}">${esc(r.Materia)}</button>`; }).join('')}</div>` : ''}
    <input id="enf-t" data-draft="enf-t" placeholder="¿En qué vas a trabajar?" value="${esc(draft('enf-t', ui.enfTema))}"><button class="btn pri" data-a="enf-start">Empezar 25 minutos</button>`;
  let cuerpo;
  if (!S.cfg.url) cuerpo = `<p class="muted center">Conecta tu Sheet en Progreso › Ajustes para ver tus entregas de Canvas.</p>`;
  else if (!S.canvas.length) cuerpo = `<p class="muted center">Aún no hay datos de Canvas. Revisa CANVAS_URL y CANVAS_TOKEN en el script y toca Sincronizar.</p>`;
  else cuerpo = grupos.map(([t, fn]) => { const g = lista.filter(fn); return g.length ? card(`${h2(t)}<ul class="list">${g.map(tareaItem).join('')}</ul>`) : ''; }).join('') || '<p class="muted center">Nada pendiente.</p>';
  return screen('Clases', `${card(`${h2('Modo enfoque')}${enf}`)}
    ${pr.length ? card(`${h2('Pruebas cerca')}<ul class="list">${pr.map(r => `<li><b>${esc(r.Materia)}</b> · ${esc(r['Título'])}<small>${cuando(r)}</small><button class="btn sm" data-a="copiar" data-v="${esc(promptPrueba(r))}">Copiar prompt para estudiar con Claude</button></li>`).join('')}</ul>`) : ''}
    ${cuerpo}
    <div class="row"><button class="btn grow" data-a="canvas-sync">Sincronizar Canvas</button><button class="btn ghost" data-a="ver-hechas">${ui.verHechas ? 'Ocultar entregadas' : 'Ver entregadas'}</button></div>`, 'inicio', S.canvas.length ? `${p.length} pendientes · actualizado ${actualizadoCanvas()}` : '');
};

V.diario = () => {
  const f = hoy(), dn = notaDe(f, 'dia'), rt = notaDe(f, 'ritual'), en = dn && !ui.energia ? num(dn['Energía']) : ui.energia;
  const tipos = { todas: 'Todas', dia: 'Del día', ritual: 'Ritual', rapida: 'Rápidas', victoria: 'Victorias', carta: 'Cartas' }, q = ui.notaBusca.toLowerCase();
  const lista = S.notas.filter(r => r.Tipo !== 'guion' && (ui.notaFiltro === 'todas' || r.Tipo === ui.notaFiltro) && (!q || String(r.Texto).toLowerCase().includes(q))).sort((a, b) => String(b['Fecha y hora']).localeCompare(String(a['Fecha y hora']))).slice(0, 40);
  const frase = fraseHoy();
  return screen('Diario', `
    ${frase ? `<blockquote class="frase" lang="${frase.l}">${esc(frase.t)}</blockquote>` : ''}
    ${card(`${h2('Nota del día', dn ? '<span class="muted small">guardada</span>' : '')}<textarea id="nd" data-draft="nd" placeholder="¿Cómo fue tu día?">${esc(draft('nd', dn ? dn.Texto : ''))}</textarea>
      <label>Energía</label><div class="rate">${[1, 2, 3, 4, 5].map(n => `<button data-a="energia" data-v="${n}" class="${en === n ? 'on' : ''}">${n}</button>`).join('')}</div>
      <button class="btn pri" data-a="nota-dia">${dn ? 'Actualizar' : 'Guardar'}</button>`)}
    ${rt ? card(`${h2('Ritual de hoy')}<p class="pre">${esc(rt.Texto)}</p>`) : card(`${h2('Cierra el día')}
      <label for="rt1">¿Qué hiciste bien hoy?</label><input id="rt1" data-draft="rt1" value="${esc(draft('rt1'))}">
      <label for="rt2">¿Qué mejoras mañana?</label><input id="rt2" data-draft="rt2" value="${esc(draft('rt2'))}">
      <label for="rt3">Una cosa que agradeces</label><input id="rt3" data-draft="rt3" value="${esc(draft('rt3'))}">
      <button class="btn pri" data-a="ritual">Guardar ritual</button>`)}
    ${mas('Nota rápida', `<div class="seg">${['idea', 'negocio', 'U', 'personal'].map(t => `<button data-a="etiqueta" data-v="${t}" class="${ui.etiqueta === t ? 'on' : ''}">${t}</button>`).join('')}</div><textarea id="nr" data-draft="nr">${esc(draft('nr'))}</textarea><button class="btn pri" data-a="nota-rapida">Guardar</button>`)}
    ${mas('Victoria', `<p class="muted">Un logro pequeño y real, para leerlo en un día bajo.</p><input id="vc" data-draft="vc" value="${esc(draft('vc'))}" placeholder="Hoy…"><button class="btn pri" data-a="victoria">Guardar victoria</button>`)}
    ${mas('Carta a tu yo del futuro', `<textarea id="ct" data-draft="ct" placeholder="Querido Luis del futuro…">${esc(draft('ct'))}</textarea><div class="seg">${[3, 6].map(m => `<button data-a="carta-m" data-v="${m}" class="${ui.carta === m ? 'on' : ''}">Abrir en ${m} meses</button>`).join('')}</div><button class="btn pri" data-a="carta">Sellar carta</button>`)}
    ${mas('Todas tus notas', `<input data-live="notaBusca" placeholder="Buscar" value="${esc(ui.notaBusca)}" aria-label="Buscar notas"><div class="seg wrap">${Object.keys(tipos).map(k => `<button data-a="nota-filtro" data-v="${k}" class="${ui.notaFiltro === k ? 'on' : ''}">${tipos[k]}</button>`).join('')}</div>
      ${lista.length ? `<ul class="list">${lista.map(r => r.Tipo === 'carta' && String(r.Abre) > f ? `<li>Carta sellada<small>se abre el ${corta(String(r.Abre))}</small></li>` : `<li><span class="pre">${esc(r.Texto)}</span><small>${esc(tipos[r.Tipo] || r.Tipo)}${r.Etiqueta ? ' · ' + esc(r.Etiqueta) : ''}${num(r['Energía']) ? ' · energía ' + num(r['Energía']) : ''} · ${corta(dia(r))}</small></li>`).join('')}</ul>` : '<p class="muted">Todavía no hay notas aquí.</p>'}`)}`);
};

V.progreso = () => {
  const xp = xpTotal(), i = rangoIdx(xp), sig = RANGOS[i + 1], j = jefe();
  return screen('Progreso', `
    ${card(`<p class="muted small up">Tu rango</p><p class="rango">${RANGOS[i].n}</p><p class="muted">${xp} XP${sig ? ` · ${sig.xp - xp} para ${sig.n}` : ' · rango máximo'}</p><div class="bar big"><i style="width:${rangoPct()}%"></i></div>`)}
    ${card(`${h2('Jefe de la semana', j.derrotado ? '<span class="muted small">vencido</span>' : '')}<p class="titulo sm">${esc(j.nombre)}</p>
      <ul class="metas">${j.metas.map(m => `<li class="${m.ok ? 'ok' : ''}"><span>${m.ok ? '✓' : '○'} ${esc(m.t)}</span><b>${m.v}/${m.n}</b></li>`).join('')}</ul>
      ${j.derrotado ? '' : j.listo ? '<button class="btn acc" data-a="jefe">Derrotar al jefe · +150 XP</button>' : '<p class="muted small">Cumple las 3 metas antes del domingo.</p>'}`)}
    <div class="lista">
      ${fila('Atributos y logros', `${LOGROS.filter(l => hasMot('logro:' + l.id)).length} de ${LOGROS.length} logros`, 'go', 'progreso:nivel')}
      ${fila('Tienda', `${saldo()} XP para gastar`, 'go', 'progreso:tienda')}
      ${fila('Tablero', 'Tu semana y tu año en números', 'go', 'progreso:tablero')}
      ${fila('Ajustes', S.cfg.url ? (ui.sync || 'Conectado al Sheet') : 'Conecta tu Google Sheet', 'go', 'progreso:ajustes')}
    </div>`);
};

const PRO = {
  nivel() {
    return screen('Atributos y logros', `${card(ATTR.map(a => { const x = attrXP(a), l = attrNivel(a), base = 20 * (l - 1) ** 2, next = 20 * l ** 2; return `<div class="attr"><div class="row between"><span>${a}</span><span class="muted small">nivel ${l} · ${x} XP</span></div><div class="bar"><i style="width:${Math.round((x - base) / (next - base) * 100)}%"></i></div></div>`; }).join(''))}
      ${card(`${h2('Logros')}<ul class="list">${LOGROS.map(l => `<li class="${hasMot('logro:' + l.id) ? '' : 'apagado'}">${hasMot('logro:' + l.id) ? '★' : '○'} ${esc(l.n)}<small>+25 XP · ${l.a}</small></li>`).join('')}</ul>`)}
      ${mas('Últimos movimientos', `<ul class="list">${[...S.xp].reverse().slice(0, 15).map(r => `<li class="row between"><span>${esc(r.Detalle || r.Motivo.split(':')[0])}<small>${esc(r.Atributo)} · ${esc(String(r['Fecha y hora']).slice(5, 16))}</small></span><b>${num(r.Puntos) > 0 ? '+' : ''}${num(r.Puntos)}</b></li>`).join('') || '<li class="muted">Aún no ganas XP.</li>'}</ul>`)}`, 'progreso');
  },
  tienda() {
    const s = saldo();
    return screen('Tienda', `${card(`<p class="muted small up">Tu saldo</p><p class="rango">${s} XP</p><p class="muted small">Gastar XP no te baja de rango.</p>`)}
      ${card(`${h2('Escudo de racha', `<span class="muted small">tienes ${Math.max(0, escudosDisp())}</span>`)}<p class="muted">Salva tu racha de lectura una vez.</p><button class="btn" data-a="canje" data-v="Escudo de racha|100">Comprar · 100 XP</button>`)}
      ${card(`${h2('Tus premios')}${S.tienda.length ? `<ul class="list">${S.tienda.map(p => `<li class="row between"><span>${esc(p.Premio)}<small>${num(p.Costo)} XP</small></span><button class="btn sm ${s >= num(p.Costo) ? 'pri' : ''}" data-a="canje" data-v="${esc(p.Premio)}|${num(p.Costo)}">Canjear</button></li>`).join('')}</ul>` : '<p class="muted">Ideas: una partida de PS5 (120 XP), tu comida favorita (200 XP).</p>'}
        <div class="row"><input id="t-p" class="grow" placeholder="Premio" autocomplete="off"><input id="t-c" type="number" inputmode="numeric" min="1" placeholder="XP" style="width:80px"><button class="btn pri" data-a="premio-add">Agregar</button></div>`)}
      ${S.canjes.length ? mas('Canjes', `<ul class="list">${[...S.canjes].reverse().slice(0, 15).map(c => `<li class="row between"><span>${esc(c.Premio)}<small>${esc(String(c['Fecha y hora']).slice(0, 16))}</small></span><b>−${num(c.Costo)}</b></li>`).join('')}</ul>`) : ''}`, 'progreso');
  },
  tablero() {
    const sems = semanas(8), lbl = sems.map(l => l.slice(8) + '/' + l.slice(5, 7));
    const xpS = sems.map(l => S.xp.filter(r => enSemana(l, dia(r)) && num(r.Puntos) > 0).reduce((t, r) => t + num(r.Puntos), 0));
    const enfS = sems.map(l => Math.round(S.enfoque.filter(r => enSemana(l, dia(r))).reduce((t, r) => t + num(r.Minutos), 0) / 6) / 10);
    const pagS = sems.map(l => S.lectura.filter(r => enSemana(l, r.Fecha)).reduce((t, r) => t + num(r['Páginas']), 0));
    return screen('Tablero', `${card(`${h2('Tu año en XP')}${heatmap()}<p class="muted small">Últimas 26 semanas. Cada cuadro es un día; más amarillo, más XP.</p>`)}
      ${card(`${h2('XP por semana')}${barras(xpS, lbl)}`)}
      ${card(`${h2('Páginas por semana')}${barras(pagS, lbl)}`)}
      ${card(`${h2('Horas de enfoque por semana')}${barras(enfS, lbl)}`)}
      ${card(`${h2('Tu energía')}${energiaInsight()}`)}
      ${revisionMes(new Date().getDate() <= 5 ? 1 : 0)}`, 'progreso');
  },
  ajustes() {
    const app = location.origin + location.pathname, base = S.cfg.url ? `${S.cfg.url}?token=${encodeURIComponent(S.cfg.token)}` : '';
    const atajos = base ? [
      ['Resumen de las 7:00 y al llegar a la U', `${base}&action=resumen`],
      ['"Oye Siri, estoy aburrido"', `${base}&action=mision`],
      ['"Oye Siri, nota BESTLX" (agrega el texto dictado al final)', `${base}&action=nota&texto=`],
      ['+1 vaso de agua (widget)', `${base}&action=agua`],
      ['Salud nocturna (cambia PASOS por la variable)', `${base}&action=salud&pasos=PASOS`],
      ['Resumen del domingo', `${base}&action=semana`],
      ['Foco Estudio → abrir modo enfoque', `${app}?ir=clases`],
      ['Llegar a casa → misión', `${app}?ir=aburrido`]
    ] : [];
    return screen('Ajustes', `${card(`<p class="muted">${S.cfg.url ? (ui.sync || (S.queue.length ? `${S.queue.length} registros esperando envío.` : 'Conectado. Todo está guardado en tu Sheet.')) : 'Sin Sheet conectado: por ahora los datos viven solo en este teléfono.'}</p>
        ${S.cfg.url ? `<p class="muted small">Canvas: ${S.canvasOn ? (S.canvas.length ? `${S.canvas.length} entregas, actualizado ${actualizadoCanvas()}` : 'configurado, sin datos aún') : 'sin configurar en el script'}.</p>` : ''}
        <label for="c-u">URL de la app web de Apps Script</label><input id="c-u" type="url" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(S.cfg.url)}">
        <label for="c-k">Token (el mismo de Code.gs)</label><input id="c-k" autocapitalize="off" autocomplete="off" value="${esc(S.cfg.token)}">
        <label for="c-m">Meta diaria de páginas</label><input id="c-m" type="number" inputmode="numeric" min="1" value="${num(S.cfg.meta) || 10}">
        <div class="row"><button class="btn pri grow" data-a="cfg-guardar">Guardar ajustes</button>${S.cfg.url ? '<button class="btn" data-a="sync">Sincronizar</button>' : ''}</div>`)}
      ${atajos.length ? mas('URLs para tus Atajos', `<p class="muted small">Toca una para copiarla.</p><ul class="list">${atajos.map(([t, u]) => `<li><button class="link-row" data-a="copiar" data-v="${esc(u)}">${esc(t)}<small>${esc(u.replace(/token=[^&]+/, 'token=•••'))}</small></button></li>`).join('')}</ul>`) : ''}`, 'progreso');
  }
};

/* ---------- gráficos ---------- */
function heatmap() {
  const sem = 26, fin = hoy(), ini = addDays(lunes(fin), -7 * (sem - 1)), por = {};
  S.xp.forEach(r => { const d = dia(r); if (num(r.Puntos) > 0) por[d] = (por[d] || 0) + num(r.Puntos); });
  const max = Math.max(30, ...Object.values(por));
  let cells = '';
  for (let w = 0; w < sem; w++) for (let d = 0; d < 7; d++) {
    const f = addDays(ini, w * 7 + d); if (f > fin) continue;
    const v = por[f] || 0;
    cells += `<rect x="${w * 12}" y="${d * 12}" width="10" height="10" rx="2" fill="${v ? '#F4C542' : '#EFE9DD'}" fill-opacity="${v ? (0.3 + 0.7 * Math.min(1, v / max)).toFixed(2) : 1}"><title>${f}: ${v} XP</title></rect>`;
  }
  return `<svg viewBox="0 0 ${sem * 12} 84" class="chart" role="img" aria-label="XP por día en las últimas 26 semanas">${cells}</svg>`;
}
function barras(vals, labels) {
  const max = Math.max(1, ...vals), w = 300 / vals.length;
  return `<svg viewBox="0 0 300 120" class="chart" role="img" aria-label="${labels.map((l, i) => l + ': ' + vals[i]).join(', ')}">
    ${vals.map((v, i) => { const h = Math.round(80 * v / max); return `<rect x="${i * w + 5}" y="${92 - h}" width="${w - 10}" height="${Math.max(h, 1)}" rx="4" fill="${i === vals.length - 1 ? '#F4C542' : '#E9E2D4'}"/><text x="${i * w + w / 2}" y="${86 - h}" text-anchor="middle" font-size="10" fill="#222">${v}</text><text x="${i * w + w / 2}" y="110" text-anchor="middle" font-size="9.5" fill="#808080">${labels[i]}</text>`; }).join('')}
  </svg>`;
}
const semanas = n => { const l0 = lunes(hoy()); return Array.from({ length: n }, (_, i) => addDays(l0, -7 * (n - 1 - i))); };
const enSemana = (lun, f) => f >= lun && f <= addDays(lun, 6);
function energiaInsight() {
  const dias = S.notas.filter(r => r.Tipo === 'dia' && num(r['Energía'])).map(r => ({ f: r['Fecha y hora'], e: num(r['Energía']) }));
  if (dias.length < 5) return '<p class="muted">Anota tu energía en la nota del día al menos 5 días y aquí verás con qué se relaciona.</p>';
  const prom = a => a.length ? (a.reduce((t, x) => t + x.e, 0) / a.length).toFixed(1) : '–';
  const bien = dias.filter(d => num((saludDe(d.f) || {})['Sueño']) >= 7), mal = dias.filter(d => { const s = num((saludDe(d.f) || {})['Sueño']); return s > 0 && s < 7; });
  const mov = dias.filter(d => S.xp.some(r => dia(r) === d.f && r.Atributo === 'Fuerza' && num(r.Puntos) > 0)), sin = dias.filter(d => !mov.includes(d));
  return `<table>${bien.length || mal.length ? `<tr><td>Con 7 h o más de sueño</td><td>${prom(bien)}</td></tr><tr><td>Con menos de 7 h</td><td>${prom(mal)}</td></tr>` : ''}<tr><td>Días que te moviste</td><td>${prom(mov)}</td></tr><tr><td>Días sin moverte</td><td>${prom(sin)}</td></tr></table>`;
}
function revisionMes(desplaza) {
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - desplaza);
  const ym = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, p = new Date(d); p.setMonth(p.getMonth() - 1);
  const ymP = `${p.getFullYear()}-${pad(p.getMonth() + 1)}`, enM = (r, m) => dia(r).slice(0, 7) === m;
  const tot = m => S.xp.filter(r => enM(r, m)).reduce((t, r) => t + num(r.Puntos), 0);
  const pags = S.lectura.filter(r => String(r.Fecha).slice(0, 7) === ym).reduce((t, r) => t + num(r['Páginas']), 0);
  const logros = S.xp.filter(r => enM(r, ym) && String(r.Motivo).startsWith('logro:')), vic = S.notas.filter(r => r.Tipo === 'victoria' && enM(r, ym));
  return card(`${h2('Revisión de ' + d.toLocaleDateString('es', { month: 'long' }))}<p>${tot(ym)} XP (${tot(ymP)} el mes anterior) · ${pags} páginas.</p>
    ${logros.length ? `<p class="muted">Logros: ${logros.map(r => esc(r.Detalle)).join(' · ')}</p>` : ''}${vic.length ? `<ul class="list">${vic.slice(-5).map(v => `<li>${esc(v.Texto)}</li>`).join('')}</ul>` : ''}`);
}

/* ---------- overlay de nuevo rango ---------- */
function overlay() {
  if (!ui.overlay) return '';
  const r = RANGOS[ui.overlay.i];
  return `<div class="ov" role="dialog" aria-modal="true" aria-label="Nuevo rango: ${r.n}"><div class="ov-in">
    <p class="muted small up">Nuevo rango</p><p class="ov-t">${r.n}</p><p class="muted">${xpTotal()} XP${r.n === 'GOD' ? ' · llegaste a la cima' : ''}</p>
    <button class="btn acc xl" data-a="ov-cerrar">Continuar</button></div></div>`;
}

/* ---------- render ---------- */
function render() {
  const [base, sub] = ui.view.split(':');
  let html;
  if (base === 'aprender' && sub && MOD[sub]) html = MOD[sub]();
  else if (base === 'progreso' && sub && PRO[sub]) html = PRO[sub]();
  else html = (V[base] || V.inicio)();
  const act = document.activeElement, live = act && act.dataset && act.dataset.live, pos = act && act.selectionStart;
  $('#view').innerHTML = html;
  $('#ov').innerHTML = overlay();
  if (live) { const el = document.querySelector(`[data-live="${live}"]`); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { /* */ } } }
  if (S.timer && base === 'clases') startTick();
}
function go(v) {
  if (ui.view === 'aprender:cuarenta' && v !== 'aprender:cuarenta') { clearTimeout(c40Timer); if (ui.c40 && ui.c40.fase === 'mostrando') ui.c40 = null; }
  ui.view = v || 'inicio'; ui.form = '';
  try { history.replaceState(null, '', '#' + ui.view); } catch (e) { /* */ }
  window.scrollTo(0, 0);
}

/* ---------- acciones ---------- */
const A = {
  go(v) { go(v); },
  cancelar() { ui.form = ''; },
  copiar(v) { copiar(v); },
  'ov-cerrar'() { ui.overlay = null; },
  'ab-lug'(v) { S.ab.lug = v; save(); },
  'ab-min'(v) { S.ab.min = Number(v); save(); },
  'ab-dame'() { S.mision = generarMision(); save(); if (!S.mision) toast('No hay misiones para ese lugar y tiempo'); },
  'ab-otra'() { const m = S.mision, n = generarMision(m.id); if (n) { n.saltos = m.saltos + 1; n.ts = m.ts; S.mision = n; save(); } },
  'ab-cancelar'() { S.mision = null; save(); },
  concepto(v, el) { const it = itemPorId(v); if (!it) return; award('Mente', 6, 'concepto:' + v, it.t); addRepaso(v); if (el.dataset.c === 'mision') { completarMision(it.t); go('inicio'); } },
  ingles(v, el) { const it = itemPorId(v); if (!it) return; award('Mente', 4, `ingles:${v}:${hoy()}`, it.en); addRepaso(v); if (el.dataset.c === 'mision') { completarMision('Inglés'); go('inicio'); } },
  'sim-ver'(v) { ui.sim = { id: v, rev: true, rate: 0 }; },
  'sim-rate'(v) { if (ui.sim) ui.sim.rate = Number(v); },
  'sim-fin'(v, el) {
    const r = (ui.sim && ui.sim.rate) || 3;
    award('Carisma', 6 + r, 'sim:' + Date.now(), `Simulador ${r}/5`);
    delete ui.draft['sim-' + v]; ui.sim = null;
    if (el.dataset.c === 'mision') { completarMision('Simulador'); go('inicio'); } else ui.simId = null;
  },
  'sim-nuevo'() { ui.simId = null; ui.sim = null; },
  'caso-ver'(v) { ui.caso = v; },
  'caso-fin'(v, el) {
    award('Mente', 12, 'caso:' + v, 'Caso de negocio');
    const t = (ui.draft['caso-' + v] || '').trim();
    if (t) append('notas', { 'Fecha y hora': ahora(), Tipo: 'rapida', Texto: 'Caso: ' + t, 'Energía': '', Etiqueta: 'negocio', Abre: '' });
    delete ui.draft['caso-' + v]; ui.caso = null;
    if (el.dataset.c === 'mision') { completarMision('Caso'); go('inicio'); }
  },
  tech(v, el) { const it = D.ap.tech.find(x => x.id === v); if (!it) return; award('Mente', 10 + 5 * it.n, 'tech:' + v, it.r); if (el.dataset.c === 'mision') { completarMision(it.area); go('inicio'); } },
  'prueba-fin'(v, el) { award('Mente', 15, `prueba:${hoy()}:${v}`, 'Estudio para prueba'); if (el.dataset.c === 'mision') { completarMision('Para tu prueba'); go('inicio'); } },
  'texto-fin'(v) {
    const m = D.ap.misiones.find(x => x.id === v); if (!m) return;
    if (m.accion === 'enfoque') { completarMision(m.t); go('clases'); return; }
    if (m.accion === 'rutina') { completarMision(m.t); go('habitos'); return; }
    if (m.accion === 'agua') append('agua', { 'Fecha y hora': ahora(), Vasos: 1 });
    if (m.xp) award(m.a, m.xp, 'mis:' + S.mision.ts, m.t);
    completarMision(m.t); evaluar(); go('inicio');
  },
  'c40-ir'(v) { const enMision = v === 'mision' || (S.mision && S.mision.tipo === 'cuarenta'); if (v === 'mision') go('aprender:cuarenta'); c40Empezar(enMision); },
  'c40-r'(v) { c40Responder(v); },
  'c40-salir'() { ui.c40 = null; },
  'rep-ver'(v) { ui.rep[v] = true; },
  'rep-ok'(v) {
    const r = repasoDe(v), p = num(r.Paso) + 1;
    upsert('repaso', ['ID'], Object.assign({}, r, { Paso: p, Siguiente: addDays(hoy(), [1, 2, 4, 0][p] || 0) }));
    award('Mente', 3, `rep:${v}:${hoy()}`, 'Repaso');
    if (p >= 3) toast('Concepto dominado ★');
    delete ui.rep[v];
  },
  'rep-no'(v) { const r = repasoDe(v); upsert('repaso', ['ID'], Object.assign({}, r, { Paso: 0, Siguiente: addDays(hoy(), 1) })); award('Mente', 1, `rep:${v}:${hoy()}`, 'Repaso'); delete ui.rep[v]; },
  rate(v) { ui.rate = Number(v); },
  'reto-si'() { const r = retoHoy(); ui.form = 'reto'; ui.rate = r.reg ? num(r.reg['Cómo te fue']) : 0; },
  'reto-no'() { const r = retoHoy(); upsert('social', ['Fecha'], { Fecha: hoy(), Nivel: r.l, Reto: r.texto, Hecho: 'no', 'Cómo te fue': '', Nota: '' }); },
  'reto-otro'() { const f = hoy(); S.swap = { f, n: (S.swap.f === f ? S.swap.n : 0) + 1 }; save(); },
  'reto-guardar'() {
    const antes = nivelSocial().l, r = retoHoy();
    upsert('social', ['Fecha'], { Fecha: hoy(), Nivel: r.l, Reto: r.texto, Hecho: 'sí', 'Cómo te fue': ui.rate || '', Nota: $('#nota').value.trim() });
    ui.form = '';
    award('Carisma', 15, 'reto:' + hoy(), r.texto);
    if (nivelSocial().l > antes) toast(`Subiste al nivel social ${nivelSocial().l}`);
  },
  'leer-guardar'() {
    const b = libroActual(), p = Math.max(0, Math.round(num($('#pags').value)));
    upsert('lectura', ['Fecha', 'Libro'], { Fecha: hoy(), Libro: b.Libro, 'Páginas': p, Minutos: '' });
    if (p > 0) award('Disciplina', 8, 'leer:' + hoy(), 'Lectura');
    if (paginasDia(hoy()) >= (num(S.cfg.meta) || 10)) award('Disciplina', 7, 'meta:' + hoy(), 'Meta de lectura');
  },
  'libro-cambiar'() { ui.form = 'libro'; },
  'libro-fin'() {
    const b = libroActual();
    if (!confirm(`¿Marcar "${b.Libro}" como terminado?`)) return;
    upsert('libros', ['Libro', 'Inicio'], Object.assign({}, b, { Fin: hoy() }));
    award('Disciplina', 40, `libro:${b.Libro}:${b.Inicio}`, b.Libro);
  },
  'libro-guardar'() {
    const t = $('#l-t').value.trim(); if (!t) return toast('Escribe el título');
    const b = libroActual();
    if (b) upsert('libros', ['Libro', 'Inicio'], Object.assign({}, b, { Fin: hoy() }));
    upsert('libros', ['Libro', 'Inicio'], { Libro: t, Autor: $('#l-a').value.trim(), Inicio: hoy(), Fin: '', 'Páginas totales': Math.round(num($('#l-p').value)) || '' });
    ui.form = '';
  },
  sit(v) { ui.sit = v; ui.q = rnd(40); },
  otra() { ui.q++; },
  persona(v) { const p = S.personas.find(x => x.Nombre === v); if (!p) return; upsert('personas', ['Nombre'], Object.assign({}, p, { 'Último': hoy() })); award('Carisma', 8, `persona:${v}:${hoy()}`, 'Escribiste a ' + v); },
  'persona-add'() { const n = $('#p-n').value.trim(); if (!n) return toast('Escribe un nombre'); upsert('personas', ['Nombre'], { Nombre: n, Cada: Math.max(1, Math.round(num($('#p-c').value)) || 14), 'Último': '' }); },
  agua() { append('agua', { 'Fecha y hora': ahora(), Vasos: 1 }); evaluar(); toast(vasos(hoy()) >= 8 ? 'Meta de agua cumplida' : `Vaso ${vasos(hoy())} de 8`); },
  salud() { const p = Math.round(num($('#s-p').value)), s = Math.round(num($('#s-s').value) * 10) / 10; upsert('salud', ['Fecha'], { Fecha: hoy(), Pasos: p || '', 'Sueño': s || '' }); evaluar(); toast('Guardado'); },
  rutina(v) { const r = D.ap.rutinas.find(x => x.id === v); if (r) award('Fuerza', r.min >= 20 ? 25 : 15, `rutina:${v}:${hoy()}`, r.nombre); },
  energia(v) { ui.energia = Number(v); const dn = notaDe(hoy(), 'dia'); if (dn) upsert('notas', ['Fecha y hora', 'Tipo'], Object.assign({}, dn, { 'Energía': Number(v) })); },
  'nota-dia'() {
    const t = ($('#nd').value || '').trim(), dn = notaDe(hoy(), 'dia');
    if (!t && !ui.energia && !dn) return toast('Escribe algo o elige tu energía');
    upsert('notas', ['Fecha y hora', 'Tipo'], { 'Fecha y hora': hoy(), Tipo: 'dia', Texto: t, 'Energía': ui.energia || (dn ? num(dn['Energía']) : ''), Etiqueta: '', Abre: '' });
    delete ui.draft.nd; award('Disciplina', 5, 'nota:' + hoy(), 'Nota del día');
  },
  ritual() {
    const a = ($('#rt1').value || '').trim(), b = ($('#rt2').value || '').trim(), c = ($('#rt3').value || '').trim();
    if (!a && !b && !c) return toast('Responde al menos una');
    upsert('notas', ['Fecha y hora', 'Tipo'], { 'Fecha y hora': hoy(), Tipo: 'ritual', Texto: `Bien: ${a}\nMejoro: ${b}\nAgradezco: ${c}`, 'Energía': '', Etiqueta: '', Abre: '' });
    ['rt1', 'rt2', 'rt3'].forEach(k => delete ui.draft[k]);
    award('Disciplina', 10, 'ritual:' + hoy(), 'Ritual nocturno');
  },
  etiqueta(v) { ui.etiqueta = v; },
  'nota-rapida'() { const t = ($('#nr').value || '').trim(); if (!t) return toast('Escribe la nota'); append('notas', { 'Fecha y hora': ahora(), Tipo: 'rapida', Texto: t, 'Energía': '', Etiqueta: ui.etiqueta, Abre: '' }); delete ui.draft.nr; toast('Nota guardada'); },
  victoria() { const t = ($('#vc').value || '').trim(); if (!t) return toast('Escribe tu victoria'); append('notas', { 'Fecha y hora': ahora(), Tipo: 'victoria', Texto: t, 'Energía': '', Etiqueta: '', Abre: '' }); delete ui.draft.vc; award('Disciplina', 3, 'victoria:' + Date.now(), 'Victoria'); },
  'carta-m'(v) { ui.carta = Number(v); },
  carta() {
    const t = ($('#ct').value || '').trim(); if (!t) return toast('Escribe la carta');
    const d = new Date(); d.setMonth(d.getMonth() + ui.carta);
    append('notas', { 'Fecha y hora': ahora(), Tipo: 'carta', Texto: t, 'Energía': '', Etiqueta: '', Abre: iso(d) });
    delete ui.draft.ct; toast(`Carta sellada hasta el ${corta(iso(d))}`);
  },
  'nota-filtro'(v) { ui.notaFiltro = v; },
  'guion-tipo'(v) { ui.guionTipo = v; },
  'guion-add'() { const t = ($('#g-t').value || '').trim(); if (!t) return toast('Escribe el guion'); append('notas', { 'Fecha y hora': ahora(), Tipo: 'guion', Texto: t, 'Energía': '', Etiqueta: ui.guionTipo, Abre: '' }); delete ui.draft['g-t']; toast('Guion guardado'); },
  escudo() { award('Disciplina', 0, 'escudo:' + addDays(hoy(), -1), 'Escudo de racha', { silent: true }); toast('Racha salvada'); },
  jefe() { const j = jefe(); if (!j.listo || j.derrotado) return; ATTR.forEach(a => award(a, 30, `jefe:${j.lun}:${a}`, 'Jefe: ' + j.nombre, { silent: true })); toast(`Derrotaste a ${j.nombre}`); },
  canje(v) {
    const [p, c] = v.split('|'), costo = num(c);
    if (saldo() < costo) return toast(`Te faltan ${costo - saldo()} XP`);
    if (!confirm(`¿Canjear "${p}" por ${costo} XP?`)) return;
    append('canjes', { 'Fecha y hora': ahora(), Premio: p, Costo: costo });
    toast(p === 'Escudo de racha' ? 'Escudo comprado' : 'Disfrútalo: te lo ganaste');
  },
  'premio-add'() { const p = $('#t-p').value.trim(), c = Math.round(num($('#t-c').value)); if (!p || !c) return toast('Escribe premio y costo'); upsert('tienda', ['Premio'], { Premio: p, Costo: c }); },
  'enf-tema'(v) { ui.enfTema = v; ui.draft['enf-t'] = v; },
  'enf-start'() { const t = ($('#enf-t').value || '').trim() || 'Enfoque'; S.timer = { start: Date.now(), min: 25, tema: t }; save(); startTick(); },
  'enf-cancelar'() { if (confirm('¿Cancelar el bloque?')) { S.timer = null; save(); } },
  'enf-fin'() {
    const t = S.timer; if (!t) return;
    const previo = S.enfoque.filter(r => dia(r) === hoy()).pop();
    append('enfoque', { 'Fecha y hora': ahora(), Tema: t.tema, Minutos: t.min });
    award('Mente', 10, 'enf:' + t.start, t.tema);
    S.timer = null; save();
    if (previo && (Date.now() - new Date(String(previo['Fecha y hora']).replace(' ', 'T'))) < 45 * 6e4) toast('Llevas 50 minutos: estira 2 minutos');
  },
  'ver-hechas'() { ui.verHechas = !ui.verHechas; },
  'canvas-sync'() { syncCanvas(); },
  'cfg-guardar'() {
    S.cfg.url = $('#c-u').value.trim(); S.cfg.token = $('#c-k').value.trim();
    S.cfg.meta = Math.max(1, Math.round(num($('#c-m').value)) || 10);
    save(); toast('Ajustes guardados');
    if (S.cfg.url) pull(true);
  },
  sync() { pull(true); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || !A[b.dataset.a]) return;
  A[b.dataset.a](b.dataset.v, b);
  render();
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset && el.dataset.draft) ui.draft[el.dataset.draft] = el.value;
  if (el.dataset && el.dataset.live) { ui[el.dataset.live] = el.value; render(); }
});

/* ---------- arranque ---------- */
async function cargar() {
  try {
    const [f, r, p, a] = await Promise.all(['frases', 'retos', 'preguntas', 'aprender'].map(n => fetch(`./data/${n}.json`).then(x => x.json())));
    const temas = Object.keys(f), largo = Math.max(...temas.map(t => f[t].es.length));
    for (let i = 0; i < largo; i++) for (let pasada = 0; pasada < 2; pasada++) temas.forEach((t, ti) => {
      const l = (ti + pasada) % 2 === 0 ? 'es' : 'en';
      if (f[t][l][i]) D.frases.push({ t: f[t][l][i], tema: t, l });
    });
    D.retos = r; D.preguntas = p; D.ap = Object.assign(D.ap, a);
  } catch (e) { toast('No se pudo cargar el contenido'); }
  ui.q = rnd(40);
  const qs = new URLSearchParams(location.search);
  const destino = qs.get('ir') || (qs.has('enfoque') ? 'clases' : qs.has('mision') ? 'aburrido' : '');
  if (destino) ui.view = destino;
  evaluar();
  render();
}
render();
cargar();
pull();
document.addEventListener('visibilitychange', () => { if (!document.hidden) { evaluar(); render(); pull(); } });
window.addEventListener('online', flush);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
