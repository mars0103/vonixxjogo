/* Garagem Vonixx · jogo educativo. Conteudo vem da API (PHP/SQLite) ou, sem backend, de content.seed.json. Progresso e perfil ficam so no navegador. */
import { Arena, CLEAN, CARS, VEHICLES } from './arena.js';
import { manualHud, photoManual } from './manual.js';
import { Bench } from './detail.js';
import { CABIN } from './cabin.js';
import { imgKey } from './detail.js';
import { Audio_ } from './audio.js';
import { AVISO, REGULAMENTO } from './legal.js?v=2';
import { startPixel, trackRegistration, clearPixel } from './pixel.js';

const API = 'api/index.php';
const DATA_NOTE = 'Seus dados são armazenados em ambiente interno da <b>Vonixx</b> e usados para sua participação no jogo. Você pode apagar tudo quando quiser.';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'vx-garagem-v1';
const AV = ['#2864ff', '#e0332c', '#0aa6c8', '#7a4dff', '#e5a712', '#1fa37a', '#d94da0', '#5b6472'];
const XP_STEP = 10, XP_QUIZ = 5, XP_PERFECT = 30;
const GREEN = '#7dff9b';

/* sujeira inicial por fase do carro (5 mascaras RGBA do motor 3D) e cor da pintura */
const Z = [0, 0, 0, 0];
const DIRT = {
  1: [[1, .55, 0, .3], [1, .3, 0, 0], [0, 0, 0, .65], [0, 0, 0, 1], Z],
  2: [[1, 1, 1, 1], [1, 1, 0, 0], [0, 0, 0, 1], [0, 0, 0, 1], Z],
  3: [[1, 1, 0, 1], [1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 1], Z],
  4: [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0], Z], /* fase dos vidros: so os vidros */
  5: [[0, 0, 0, 0], [0, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], Z],
  6: [[1, 0, 0, 0], [1, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], Z]
};
DIRT[5].swirls = true; /* fase dos micro-riscos: defeito bem visivel a cada etapa */
DIRT[6].dusty = true; /* fase 6: poeira na pintura e plastico desbotado */
DIRT[2].ironWheels = true; /* fase 2: a contaminacao ferrosa fica nas rodas (Izer so la) */
DIRT[3].onlyWheels = true; /* fase das rodas: o carro ja esta lavado */
const BLUE = '#111e6c'; /* Royal da Vonixx em todos os carros */
const PAINT = { 1: BLUE, 2: BLUE, 3: BLUE, 4: BLUE, 5: BLUE, 6: BLUE };
const VIEW = { 3: 'side', 4: 'front' };
/* diagnostico mostrado na garagem: pintura, rodas, vidros, interior, motor (0-100) */
const DIAG = { 1: [45, 55, 30, 0, 0], 2: [95, 80, 60, 0, 0], 3: [0, 95, 0, 0, 0], 4: [0, 0, 90, 0, 0], 5: [80, 0, 0, 0, 0], 6: [40, 60, 0, 0, 0], 7: [0, 0, 0, 85, 0], 8: [0, 0, 0, 0, 90], 9: [0, 0, 0, 90, 0], 10: [0, 0, 0, 70, 0], 11: [0, 0, 0, 0, 95] };
const TIERS = ['B', 'A', 'A+', 'S', 'S+'];
const tierOf = id => TIERS[{ 1: 0, 2: 2, 3: 2, 4: 1, 5: 4, 6: 2, 7: 2, 8: 3, 9: 2, 10: 3, 11: 3 }[id] ?? 1];

/* equipamentos (nao sao produtos a venda) */
const TOOLS = {
  't-luva': { id: 't-luva', name: 'Luva de microfibra', kind: 'Acessório', img: 'img/luva.webp', about: 'Acessório, não é produto: serve para espalhar e esfregar o V-Floc, o V-Mol ou o Hydrox Wash. A Vonixx indica lavar sempre de cima para baixo.', how: [] },
  't-soprador': { id: 't-soprador', name: 'Soprador', kind: 'Equipamento', img: 'img/soprador.webp', about: 'Seca a água das frestas e da pintura sem encostar. Use, se tiver, no lugar da toalha.', how: [] },
  't-escova-pbt': { id: 't-escova-pbt', name: 'Escova de PBT', kind: 'Acessório', img: 'img/escova-pbt.webp', about: 'Escova de cerdas firmes de PBT, para esfregar o tecido e soltar a mancha.', how: [] },
  't-extratora': { id: 't-extratora', name: 'Extratora', kind: 'Equipamento', img: 'img/extratora.webp', about: 'Injeta e aspira a água, retirando o produto e a sujeira de dentro do tecido.', how: [] },
  't-protecao': { id: 't-protecao', name: 'Proteger a parte elétrica', kind: 'Cuidado', img: 'img/protecao.webp', about: 'Cobrir bateria, alternador e caixa de fusíveis antes de molhar o cofre (se for possível).', how: [] },
  't-lavadora': { id: 't-lavadora', name: 'Lavadora', kind: 'Enxágue', img: '../assets/prod/lavadora.webp', about: 'Lavadora de alta pressão para enxaguar, com cuidado nas partes elétricas.', how: [] },
  __jet: { id: '__jet', name: 'Lavadora', kind: 'Enxágue', img: '../assets/prod/lavadora.webp', about: 'Lavadora de alta pressão para enxaguar o carro.', how: [] },
  't-aspirador': { id: 't-aspirador', name: 'Aspirador', kind: 'Equipamento', img: 'img/aspirador.webp', about: 'Tira pó e farelos antes de qualquer produto.', how: [] },
  't-escova': { id: 't-escova', name: 'Escova macia', kind: 'Acessório', img: 'img/escova.webp', about: 'Solta a sujeira sem agredir a superfície.', how: [] },
  't-clay': { id: 't-clay', name: 'Luva Clay Bar', kind: 'Acessório', img: 'img/clay-luva.webp', about: 'Descontaminação física da pintura: passa-se a luva, lubrificada com V-Lub, em movimentos leves, até a superfície ficar lisa.', how: [] },
  't-clay-taco': { id: 't-clay-taco', name: 'Taco Clay Bar Pad', kind: 'Acessório', img: 'img/clay-taco.webp', about: 'Taco com clay para descontaminar a pintura, sempre com V-Lub e sem pressão.', how: [] },
  't-clay-toalha': { id: 't-clay-toalha', name: 'Toalha Clay Bar', kind: 'Acessório', img: 'img/clay-toalha.webp', about: 'Toalha com clay para descontaminar a pintura lubrificada com V-Lub, sem pressão.', how: [] },
  't-escova-roda': { id: 't-escova-roda', name: 'Escova para rodas', kind: 'Acessório', img: 'img/escova-roda.webp', about: 'Escova reta de microfibra para soltar a sujeira do aro e das aletas sem riscar a roda.', how: [] },
  't-escova-pneu': { id: 't-escova-pneu', name: 'Escova para pneus', kind: 'Acessório', img: 'img/escova-pneu.webp', about: 'Escova de cerdas firmes para esfregar o pneu depois do Delet.', how: [] },
  't-pincel': { id: 't-pincel', name: 'Pincel de cerdas médias', kind: 'Acessório', img: 'img/escova.webp', about: 'Alcança os cantos do cofre e solta a oleosidade sem agredir os plásticos.', how: [] },
  't-microfibra': { id: 't-microfibra', name: 'Toalha de microfibra', kind: 'Acessório', img: 'img/microfibra.webp', about: 'Limpeza a seco para tirar pó e partículas e, úmida, para remover o excesso de produto.', how: [] }
};
/* produtos sem equivalente no motor 3D usam um parecido */
const SIMMAP = { 't-luva': 'luva', 't-soprador': 'towel', rexer: 'shiny', 'sinergy-wheel': 'sinergy', focus: 'glazy', 'v-cut': 'vpolish', revelax: 'vpolish', 'v-paint': 'v80', sintra: 'restaurax', 't-clay': 'vlub', 't-clay-taco': 'vlub', 't-clay-toalha': 'vlub', 't-escova-roda': 'vexus', 't-escova-pneu': 'delet' };
const FOAMY = new Set(['foam', 'glove', 'brush']);
/* tambem pedem enxague: o que reage ou ativa com a agua */
const RINSE = new Set(['izer', 'strike', 'hydrox', 'hydroxfast']);
const needsRinse = sm => { const p = window.VX && window.VX.byId[sm]; return !!(p && (FOAMY.has(p.tool) || RINSE.has(sm))); };
const simOf = id => (P[id] && P[id].sim) || SIMMAP[id];

/* laboratorio: em quais superficies a ficha de cada produto indica o uso */
const SURF = [
  { id: 'pintura', name: 'Pintura', car: 2, view: 'hero', ok: ['v-mol', 'v-floc', 'toalha-maxx', 'native-paste-wax', 'v-cut', 'strike', 'izer', 'v-lub', 'v-paint', 'v-polish', 'revelax', 'blend-cleaner-wax', 'hydrox-pro', 'hydrox-wash', 'hydrox-fast'] },
  { id: 'vidro', name: 'Vidros', car: 5, view: 'front', ok: ['focus', 'prizm', 'glazy'] },
  { id: 'rodas', name: 'Rodas e pneus', car: 4, view: 'side', ok: ['izer', 'vexus', 'delet', 'rexer', 'acidus-fast', 'sinergy-wheel'] },
  { id: 'plastico', name: 'Painel e plásticos', photo: 'dash', ok: ['restaurax', 'sintra', 'intense'] },
  { id: 'couro', name: 'Couro', photo: 'leather', ok: ['higicouro', 'hidracouro', 'sintra'] },
  { id: 'tecido', name: 'Tecido', photo: 'fabric', ok: ['vertex', 'sintra'] },
  { id: 'motor', name: 'Motor', photo: 'engine', ok: ['impact', 'vexus', 'verom'] }
];

const MEDALS = [
  { id: 'first', name: 'Primeira lavagem', how: 'Conclua qualquer fase.', ok: s => doneCount(s) >= 1 },
  { id: 'clean', name: 'Mão de ouro', how: 'Termine uma fase sem nenhum erro.', ok: s => Object.values(s.progress).some(p => p.stars === 3) },
  { id: 'quiz', name: 'Mente afiada', how: 'Acerte todo o mini-quiz de uma fase.', ok: s => Object.values(s.progress).some(p => p.quizPerfect) },
  { id: 'streak', name: 'Garagem em dia', how: 'Jogue 3 dias seguidos.', ok: s => s.streak.count >= 3 },
  { id: 'half', name: 'Meio caminho', how: 'Conclua 5 fases.', ok: s => doneCount(s) >= 5 },
  { id: 'master', name: 'Mestre da Garagem', how: 'Conclua todas as fases.', ok: (s, C) => C && doneCount(s) >= C.phases.length }
];

let C = null, P = {}, S = load(), arena = null, run = null, modalOpen = false, sel = 0, lab = null, choice = 'corvette';
const thumbs = {};
const benches = {};
const bench = id => benches[id] || (benches[id] = new Bench(document.getElementById(id)));

/* interior em 3D (dentro da Ram); o motor continua em foto. Limpezas pesadas usam a Ram */
const inCab = model => !!arena && !!CABIN[model];
const surface = (id, model) => inCab(model) ? arena.cabin : bench(id);
const HEAVY = { 2: 'ram' };
const carFor = p => HEAVY[p.id] || myCar();
/* colecao: cada uma das primeiras fases vencidas poe um carro na garagem (fase -> carro) */
const REWARD = { 1: 'corvette', 2: 'ram', 3: 'mclaren', 4: 'ferrari', 5: 'temerario', 11: 'biz' };
const phaseOf = car => +Object.keys(REWARD).find(k => REWARD[k] === car);
const owned = () => Object.values(REWARD).filter(car => S.progress[phaseOf(car)]?.done);
/* carro em uso: o que o jogador marcou, se ja for dele; na fase 1 ainda e o Corvette */
const myCar = () => owned().includes(S.car) && CARS[S.car] ? S.car : 'corvette';

/* ---------- estado ---------- */
/* o progresso vive no navegador: guarda em localStorage e, de reserva, num cookie (alguns celulares limpam um e mantem o outro) */
var BK = 'vxbk';
function bkRead() { try { const m = document.cookie.match(new RegExp('(?:^|; )' + BK + '=([^;]*)')); return m ? JSON.parse(decodeURIComponent(escape(atob(m[1])))) : null; } catch (e) { return null; } }
function bkWrite(s) { try { if (s.player) { const { email, phone, guardian, ...p } = s.player; s = { ...s, player: p }; } document.cookie = BK + '=' + btoa(unescape(encodeURIComponent(JSON.stringify(s)))) + ';max-age=31536000;path=/;SameSite=Lax' + (location.protocol === 'https:' ? ';Secure' : ''); } catch (e) { } }
var storeOk = true, erasing = false;
function load() {
  const base = { v: 2, player: null, xp: 0, hearts: true, progress: {}, medals: {}, streak: { last: '', count: 0 } };
  let j = null;
  try { j = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  if (!(j && j.player)) j = bkRead(); /* localStorage vazio ou apagado: tenta o cookie de reserva */
  try {
    if (j && j.player) return j.v === 2 ? Object.assign(base, j) : Object.assign(base, { player: j.player, hearts: j.hearts !== false }); /* as fases mudaram: recomeca */
  } catch (e) { }
  return base;
}
const save = () => {
  if (erasing) return;
  try { localStorage.setItem(KEY, JSON.stringify(S)); storeOk = localStorage.getItem(KEY) !== null; } catch (e) { storeOk = false; }
  bkWrite(S);
  if (!storeOk) warnStore();
};
let warned = false;
function warnStore() {
  if (warned) return; warned = true;
  toast('Este navegador não está guardando seu progresso. Abra o jogo no Safari ou no Chrome (fora do WhatsApp/Instagram e sem aba anônima).', 7000, 'bad');
}
/* pede ao navegador para nao apagar os dados do jogo e salva ao sair da tela */
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { }
addEventListener('pagehide', () => { if (typeof S !== 'undefined' && S && S.player) save(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && typeof S !== 'undefined' && S && S.player) save(); });
const doneCount = s => Object.values(s.progress).filter(p => p.done).length;
const level = () => Math.floor(S.xp / 100) + 1;
const today = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function bumpStreak() {
  const t = today(), y = today(new Date(Date.now() - 864e5));
  if (S.streak.last === t) return;
  S.streak = { last: t, count: S.streak.last === y ? S.streak.count + 1 : 1 }; save();
}

/* ---------- estatisticas para a Vonixx (so quando existe o servidor PHP; sem ele tudo fica no navegador) ---------- */
var SYNC = { on: false, sid: Math.random().toString(36).slice(2, 12) + Date.now().toString(36), secs: 0, t: Date.now(), vid: '', pending: null, timer: 0 };
function uid() { return (crypto.randomUUID ? crypto.randomUUID() : 'x' + Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 40); }
try { SYNC.vid = localStorage.getItem('vx.vid') || ''; if (!SYNC.vid) { SYNC.vid = uid(); localStorage.setItem('vx.vid', SYNC.vid); } } catch (e) { SYNC.vid = SYNC.vid || uid(); }
function syncTick() { const n = Date.now(); if (!document.hidden) SYNC.secs += Math.min(10, (n - SYNC.t) / 1000); SYNC.t = n; }
function sync(play) {
  if (!SYNC.on || erasing) return;
  syncTick();
  const pl = S.player, body = { sid: SYNC.sid, vid: SYNC.vid, secs: Math.round(SYNC.secs), dev: matchMedia('(pointer:coarse)').matches ? 'm' : 'd' };
  if (pl) {
    if (!pl.id || !pl.synced) { pl.id = pl.id || uid(); pl.synced = true; save(); }
    body.player = { id: pl.id, name: pl.name, nick: pl.nick, email: pl.email || '', phone: pl.phone || '', age: pl.age || '', guardian: pl.guardian || '', avatar: pl.avatar, xp: S.xp, streak: S.streak.count, medals: Object.keys(S.medals).length, phases: Object.fromEntries(Object.entries(S.progress).filter(([, v]) => v.done).map(([k, v]) => [k, v.stars || 1])) };
  }
  if (play) body.play = play;
  try { fetch(API + '?r=ping', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true }).then(r => { if (r.status === 404 || r.status === 405) SYNC.on = false; }).catch(() => { }); } catch (e) { }
}
setInterval(() => { syncTick(); }, 5000);
setInterval(() => { if (!document.hidden) sync(); }, 30000);
document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });
addEventListener('pagehide', () => sync());

/* ---------- conteudo ---------- */
async function loadContent() {
  try {
    const r = await fetch(API + '?r=content', { cache: 'no-store' }); if (!r.ok) throw 0;
    const j = await r.json(); if (!j.products || !j.phases) throw 0; return j;
  } catch (e) {
    const s = await (await fetch('content.seed.json', { cache: 'no-cache' })).json();
    return {
      products: s.products.map(p => ({ id: p.id, name: p.name, kind: p.kind, img: p.img ? '../assets/prod/' + p.img : null, buy: 'https://www.vonixx.com.br/produto/' + p.slug + '/', dilution: p.dilution, about: p.about, how: p.how, sim: p.sim, active: 1 })),
      phases: s.phases.map(p => ({ ...p, early: p.early || {} })), offline: true
    };
  }
}
const prod = id => TOOLS[id] || P[id] || { id, name: String(id).toUpperCase(), kind: '', img: null, buy: '', how: [], about: '', active: 0 };
function track(pid, phase) { try { fetch(API + '?r=click', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product: pid, phase: phase || null }), keepalive: true }).catch(() => { }); } catch (e) { } }
function buy(pid, phase) { const p = prod(pid); if (!p.buy) return; track(pid, phase); window.open(p.buy, '_blank', 'noopener'); }

/* ---------- ui basica ---------- */
/* aplicacao manual em andamento (painel + cancelamento da foto) */
let man = null;
function manClose() { Audio_.stop(); if (!man) return; man.hud.close(); man.cancel?.(); man = null; $$('.photo').forEach(e => { e.style.paddingBottom = ''; }); if (arena) arena.frame(); }
const hudBottom = () => { const e = $('#s-' + document.body.dataset.screen + ' .shelf-wrap'); return e ? innerHeight - e.getBoundingClientRect().top + 6 : 90; };
/* aplica no carro: automatico (camera passeia) ou manual (o jogador pinta) */
const loopOf = sim => { const p = window.VX && window.VX.byId[sim]; return sim === 'jet' ? 'jet' : p ? (p.tool === 'foam' ? 'foam' : p.fx === 'jet' ? 'jet' : p.tool) : 'spray'; };
/* automatico: o som toca durante todo o passeio; manual: so enquanto o dedo ou o mouse esta apertado */
async function withSound(kind, job) { Audio_.loop(kind); try { return await job; } finally { Audio_.stop(); } }
let rubKind = '';
addEventListener('pointerdown', e => { if (man && rubKind && !e.target.closest('#man')) Audio_.loop(rubKind); });
addEventListener('pointerup', () => { if (man) Audio_.stop(); });
addEventListener('pointercancel', () => { if (man) Audio_.stop(); });
async function applyCar(simId, pid, phase, forceManual, where) {
  if (!forceManual && !S.manual) return withSound(loopOf(simId), arena.sweep(simId, pid, phase));
  manClose();
  const name = prod(pid).name, hud = manualHud(name, { bottom: hudBottom(), nozzle: simId === 'jet' }), mine = man = { hud };
  rubKind = loopOf(simId);
  const done = arena.manual(simId, pid, phase, name, hud, where); arena.frame();
  const how = await done;
  if (man !== mine) return new Promise(() => { });
  manClose();
  if (how === 'auto') return withSound(rubKind, arena.sweep(simId, pid, phase));
}
/* mesma coisa nas fotos do interior */
async function applyPhoto(b, i, last, pid, forceManual) {
  if (!forceManual && !S.manual) return withSound('glove', b.apply(i, last));
  manClose(); rubKind = 'glove';
  if (b.is3d) {
    const hud = manualHud(prod(pid).name, { bottom: hudBottom(), car: false }), mine = man = { hud };
    const r = b.manual(i, last, prod(pid).name, hud); mine.cancel = r.cancel;
    const how = await r.done;
    if (man !== mine) return new Promise(() => { });
    manClose();
    if (how === 'auto') return b.apply(i, last);
    return;
  }
  const hud = manualHud(prod(pid).name, { bottom: hudBottom(), car: false }), mine = man = { hud };
  if (!b.img) await b.set(b.key, i);
  b.cv.parentElement.style.paddingBottom = hud.el.offsetHeight + 8 + 'px';
  const [from, to, commit] = b.pair(i, last);
  const run_ = photoManual(b.cv, b.key, from, to, prod(pid).name, hud); mine.cancel = run_.cancel;
  const how = await run_.done;
  if (man !== mine) return new Promise(() => { });
  manClose();
  if (how === 'auto') return b.apply(i, last);
  commit();
}
function show(id) {
  manClose();
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === 's-' + id));
  document.body.dataset.screen = id; scrollTo(0, 0);
  document.body.classList.toggle('g3d', !!arena && id !== 'signup');
  requestAnimationFrame(() => arena && arena.frame());
}
let toastT = 0;
function toast(msg, ms = 2400, kind = '') { const t = $('#toast'); t.textContent = msg; t.className = 'on ' + kind; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', ms); }
function modal(html, cls = '') { const m = $('#modal'); $('#mbox').className = 'mbox ' + cls; $('#mbox').style.cssText = ''; $('#mbox').innerHTML = html; m.hidden = false; modalOpen = true; requestAnimationFrame(() => m.classList.add('on')); const f = $('#mbox [data-focus]'); if (f) f.focus(); }
function closeModal() { const m = $('#modal'); m.classList.remove('on'); modalOpen = false; setTimeout(() => { if (!modalOpen) m.hidden = true; }, 200); }
const avatar = (n = S.player, big = false) => `<span class="av${big ? ' big' : ''}" style="background:${AV[n.avatar % AV.length]}">${esc((n.nick || n.name || '?').trim().charAt(0).toUpperCase())}</span>`;
const stars = (n, max = 3) => Array.from({ length: max }, (_, i) => `<i class="star${i < n ? ' on' : ''}"></i>`).join('');
const pic = (p, cls = '') => p.img ? `<img class="${cls}" src="${esc(p.img)}" alt="" draggable="false">` : `<span class="mono ${cls}">${esc(p.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase())}</span>`;

/* ---------- area livre para o carro em cada tela ---------- */
function region() {
  const H = arena.H, W = arena.W, id = document.body.dataset.screen, wide = W >= 900;
  const rect = s => { const e = $(s); return e && e.offsetParent !== null ? e.getBoundingClientRect() : null; };
  if (id === 'pick') { const a = rect('#s-pick .hud'), b = rect('#pickBottom'); return { top: a ? a.bottom : H * .12, bot: b ? b.top - 16 : H * .75 }; }
  if (id === 'car') return { top: H * .22, bot: H };
  if (id === 'garage') {
    const top = rect('#s-garage .hud'), bot = rect('#gBottom');
    return { top: top ? top.bottom : H * .12, bot: bot ? bot.top - 30 : H * .7 };
  }
  const hud = document.getElementById('man'), over = hud ? hud.getBoundingClientRect().top : Infinity;
  if (id === 'play') { const a = rect('#slots'), b = rect('#s-play .shelf-wrap'); return { top: a ? a.bottom : H * .2, bot: Math.min(over, b ? b.top : H * .7) }; }
  if (id === 'lab') { const a = rect('#chips'), b = rect('#labBottom'); return { top: a ? a.bottom : H * .18, bot: Math.min(over, b ? b.top : H * .6) }; }
  if (id === 'result') { const c = rect('#resultCard'); return wide ? { top: H * .1, bot: H * .9, dx: c ? -(W - c.left) / 2 : 0 } : { top: 0, bot: c ? c.top : H * .34 }; }
  return { top: H * .2, bot: H * .75 };
}

/* ---------- splash ---------- */
let splashT = 0, splashRaf = 0;
function splashEl(k1, k2, kind, sub) {
  let el = $('#splash'); if (!el) { el = document.createElement('div'); el.id = 'splash'; document.body.appendChild(el); }
  cancelAnimationFrame(splashRaf); clearTimeout(splashT);
  el.className = 'on ' + kind;
  if (kind === 'boot') { el.innerHTML = `
    <div class="sp-bar"><p><em>Carregando</em><span>0%</span></p><div><i></i></div></div>`; return el; }
  el.innerHTML = `<div class="sp-img"></div><div class="sp-shade"></div>
    <div class="sp-title"><small>${esc(k1)}</small><b class="dots-txt">${esc(k2)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>
    <div class="sp-bar"><p><em>Carregando</em><span>0%</span></p><div><i></i></div></div>`;
  return el;
}
const splashPct = (el, k) => { const b = $('.sp-bar i', el), t = $('.sp-bar span', el); if (b) { b.style.width = (k * 100) + '%'; t.textContent = Math.round(k * 100) + '%'; } };
function splashOut(el, res) { el.classList.add('out'); splashT = setTimeout(() => { el.className = ''; res(); }, 380); }
function splash(k1, k2, kind = '', ms = 1200, sub = '') {
  Audio_.play('whoosh');
  return new Promise(res => {
    const el = splashEl(k1, k2, kind, sub), t0 = performance.now();
    (function tick(now) {
      const k = Math.max(0, Math.min(1, (now - t0) / ms)); splashPct(el, 1 - Math.pow(1 - k, 2.2));
      if (k < 1) splashRaf = requestAnimationFrame(tick); else splashOut(el, res);
    })(t0);
  });
}
function confetti() {
  const cv = document.createElement('canvas'); cv.id = 'confetti'; document.body.appendChild(cv);
  const c = cv.getContext('2d'), W = cv.width = innerWidth, H = cv.height = innerHeight, cols = ['#2864ff', '#ffffff', GREEN, '#ffd23f'];
  const ps = Array.from({ length: 90 }, () => ({ x: W / 2 + (Math.random() - .5) * 160, y: H * .3, vx: (Math.random() - .5) * 14, vy: -Math.random() * 13 - 4, s: 4 + Math.random() * 7, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[Math.random() * cols.length | 0] }));
  let n = 0; (function tick() { c.clearRect(0, 0, W, H); for (const p of ps) { p.vy += .38; p.x += p.vx; p.y += p.vy; p.r += p.vr; c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-p.s / 2, -p.s / 6, p.s, p.s / 3); c.restore(); } if (++n < 140) requestAnimationFrame(tick); else cv.remove(); })();
}

/* ---------- cadastro ---------- */
function buildSignup() {
  let av = 0; const box = $('#avatars'), form = $('#signup'), F = form.elements;
  /* menor de 12: pede o contato do responsavel e a autorizacao, e nao coleta o contato da crianca */
  const ageUI = () => {
    const kid = F.age.value === 'crianca';
    $('#guardianBox').hidden = !kid; $('#contactBox').hidden = kid; $('#teenNote').hidden = F.age.value !== 'adolescente';
    F.guardian.required = F.gemail.required = F.gok.required = kid; F.email.required = !kid;
  };
  F.age.onchange = ageUI; ageUI();
  box.innerHTML = AV.map((c, i) => `<button type="button" class="avopt${i === 0 ? ' on' : ''}" data-i="${i}" style="background:${c}" aria-label="Avatar ${i + 1}"></button>`).join('');
  box.onclick = e => { const b = e.target.closest('.avopt'); if (!b) return; av = +b.dataset.i; $$('.avopt', box).forEach(x => x.classList.toggle('on', x === b)); };
  $('#signup').onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target);
    const name = String(f.get('name')).trim(), nick = String(f.get('nick')).trim(); if (!name || !nick) return;
    const age = String(f.get('age')), kid = age === 'crianca';
    const email = String(f.get(kid ? 'gemail' : 'email') || '').trim(), phone = kid ? '' : String(f.get('phone') || '').trim(), guardian = kid ? String(f.get('guardian') || '').trim() : '';
    if (kid && !guardian) return toast('Informe o nome do responsável.', 2600, 'bad');
    if (document.activeElement) document.activeElement.blur();
    S.player = { name, nick, avatar: av, id: uid(), age, email, phone, guardian, accepted: new Date().toISOString() }; startPixel(S.player); trackRegistration(); save(); sync(); goPick(); toast('Bem-vindo à garagem, ' + nick + '!');
  };
}

/* ---------- escolha do carro ---------- */
const carName = p => isCar(p) ? p.car.replace('Corvette Stingray', CARS[carFor(p)].name) : p.car;
function goPick(fresh) {
  if (!arena) return goGarage();
  closeModal(); run = null; lab = null;
  const have = owned(), all = have.length === Object.keys(REWARD).length;
  choice = fresh || myCar();
  $('#pickCount').textContent = have.length + ' de ' + Object.keys(REWARD).length + ' veículos';
  $('#pickHint').textContent = all ? 'Garagem completa! Toque em um carro para lavar com ele.' : 'Passe de fase para completar sua garagem.';
  $('#pickList').innerHTML = Object.values(REWARD).map(id => {
    const mine = have.includes(id);
    return `<button data-car="${id}" class="${mine ? '' : 'lock'}"><img src="img/car-${id}.webp?v=4" alt="" draggable="false">${mine ? '' : '<i class="ic lockic"></i>'}<b>${esc(VEHICLES[id].short)}</b><small>${id === 'biz' ? 'A mais rara · ' : ''}${mine ? 'Na garagem' : 'Fase ' + phaseOf(id)}</small></button>`;
  }).join('');
  const i = currentIndex();
  $('#pickGo span').textContent = S.progress[C.phases[i].id]?.done ? 'Ir para as fases' : 'Jogar fase ' + C.phases[i].id;
  show('pick'); markChoice(fresh);
}
/* um carro da colecao de perto; ele passa a ser o das proximas lavagens */
let carFrom = 'garage';
async function openCar(id) {
  if (!owned().includes(id)) return toast('Vença a fase ' + phaseOf(id) + ' para desbloquear o ' + VEHICLES[id].short + '.', 2400);
  carFrom = document.body.dataset.screen; choice = id; if (CARS[id]) { S.car = id; save(); } selT++;
  $('#carName').textContent = VEHICLES[id].name; show('car'); Audio_.play('engine');
  if (CARS[id]) await arena.use(id);
  if (document.body.dataset.screen === 'car' && choice === id) arena.showcase(BLUE, id);
}
function markChoice(fresh) {
  const have = owned();
  $$('#pickList button').forEach(b => b.classList.toggle('on', have.length > 0 && b.dataset.car === choice));
  arena.lineup(true, choice, have, fresh);
}
async function confirmPick() {
  const b = $('#pickGo'); if (b.disabled) return; b.disabled = true;
  $('#pickGo span').textContent = 'Preparando…';
  await new Promise(r => setTimeout(r, 40));
  try {
    if (CARS[choice] && owned().includes(choice) && S.car !== choice) { S.car = choice; save(); }
    await makeThumbs(); goGarage();
  } finally { b.disabled = false; }
}
/* miniaturas das fases pesadas sao feitas com a Ram, antes de voltar para o carro do jogador */
async function makeThumbs() {
  if (thumbs.car !== myCar()) { for (const k in thumbs) delete thumbs[k]; thumbs.car = myCar(); }
  if (!thumbs[2]) {
    await arena.use('ram');
    for (const id in HEAVY) { thumbs[id] = arena.thumb(DIRT[id], PAINT[id]); thumbs[id + 'c'] = arena.thumb(CLEAN, PAINT[id]); }
  }
  await arena.use(myCar());
}
/* toque em cima de um carro escolhe (arrastar so gira a camera) */
let tap = null;
$('#gl').addEventListener('pointerdown', e => { tap = { x: e.clientX, y: e.clientY }; });
$('#gl').addEventListener('pointerup', e => {
  const sc = document.body.dataset.screen;
  if (!tap || (sc !== 'pick' && sc !== 'garage') || modalOpen || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 8) return;
  const id = arena.carAt(e.clientX, e.clientY); if (id) openCar(id);
});

/* ---------- garagem ---------- */
const unlocked = i => i === 0 || !!S.progress[C.phases[i - 1].id]?.done;
const currentIndex = () => { const i = C.phases.findIndex((p, k) => unlocked(k) && !S.progress[p.id]?.done); return i < 0 ? 0 : i; };
const isCar = p => p.mode === '3d';
function cardImg(p) {
  if (!isCar(p)) return 'img/' + imgKey(p.model) + '.webp';
  if (!arena) return 'img/splash-h.webp?v=25';
  const done = !!S.progress[p.id]?.done, key = p.id + (done ? 'c' : '');
  return thumbs[key] || (thumbs[key] = arena.thumb(done ? CLEAN : DIRT[p.id], PAINT[p.id]));
}
function renderCards() {
  $('#cards').innerHTML = C.phases.map((p, i) => {
    const pr = S.progress[p.id] || {}, lock = !unlocked(i);
    return `<button class="pc${i === sel ? ' on' : ''}${lock ? ' lock' : ''}${pr.done ? ' done' : ''}" data-card="${i}" aria-label="Fase ${p.id}: ${esc(p.title)}${lock ? ' (bloqueada)' : ''}">
      <span class="pc-img"><img src="${cardImg(p)}" alt="" draggable="false"><i class="tier">${tierOf(p.id)}<b>${String(p.id).padStart(2, '0')}</b></i></span>
      <span class="pc-foot">${pr.done ? `<em>Limpo</em><span class="stars">${stars(pr.stars)}</span>` : lock ? '<i class="ic lockic"></i><em>Bloqueado</em>' : '<em>Na fila</em>'}</span></button>`;
  }).join('');
  $('#gCount').textContent = (sel + 1) + ' de ' + C.phases.length;
}
let selT = 0;
async function select(i, fly = false) {
  const tok = ++selT; sel = i; const p = C.phases[i], done = !!S.progress[p.id]?.done;
  $$('#cards .pc').forEach((c, k) => c.classList.toggle('on', k === i));
  const card = $(`#cards [data-card="${i}"]`), box = $('#cards');
  if (card) box.scrollTo({ left: card.offsetLeft - box.clientWidth / 2 + card.clientWidth / 2, behavior: fly ? 'smooth' : 'auto' });
  $('#gCount').textContent = (i + 1) + ' de ' + C.phases.length;
  $('#gPhoto').hidden = !!arena;
  if (!arena) { bench('gBench').set(isCar(p) ? 'splash-h' : p.model, 0, done); return; }
  arena.cabin.tok++;
  if (tok !== selT || document.body.dataset.screen !== 'garage') return;
  arena.lineup(true, myCar(), owned()); arena.frame();
}
function goGarage(i) {
  closeModal(); run = null; lab = null;
  if (arena && thumbs.car !== myCar()) { makeThumbs().then(() => goGarage(i)); return; }
  $('#meAv').innerHTML = avatar(); $('#xpV').textContent = S.xp; $('#medalV').textContent = Object.keys(S.medals).length;
  sel = i ?? currentIndex(); show('garage');
  const have = owned(); $('#gCars').textContent = have.length ? have.length + ' de ' + Object.keys(REWARD).length + ' veículos na garagem' : 'Passe de fase para completar sua garagem';
  renderCards(); select(sel);
}

/* ---------- encaixe: nada rola, o conteudo se ajusta a viewport ---------- */
function fit(el) {
  if (!el || !el.isConnected) return;
  const stage = el.parentElement; if (!stage) return;
  el.style.maxHeight = 'none'; el.style.zoom = 1; const cs = getComputedStyle(stage), avail = stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 4; if (avail <= 0) return;
  const h0 = el.getBoundingClientRect().height; if (h0 <= avail) return;
  let z = Math.max(.5, avail / h0 - .01); el.style.zoom = z.toFixed(3);
  for (let k = 0; k < 6 && el.getBoundingClientRect().height > avail && z > .5; k++) { z = Math.max(.5, z - .04); el.style.zoom = z.toFixed(3); }
}
const FITS = ['#lessonCard', '#quizCard', '#resultCard', '#mbox:not(.legaldoc)'];
let fitT = 0; const fitSoon = () => { cancelAnimationFrame(fitT); fitT = requestAnimationFrame(() => FITS.forEach(s => fit($(s)))); };
new MutationObserver(fitSoon).observe(document.body, { childList: true, subtree: true, characterData: true });
addEventListener('resize', fitSoon);

function phaseSheet(i) {
  const p = C.phases[i], pr = S.progress[p.id] || {}, done = !!pr.done, t = tierOf(p.id);
  const d = DIAG[p.id] || [50, 0, 0, 0, 0], names = ['Pintura', 'Rodas', 'Vidros', 'Interior', 'Motor'], img = cardImg(p);
  if (arena) select(i);
  modal(`<button class="x" data-act="closeModal" aria-label="Fechar">×</button><div class="phase-pop">
    <div class="pp-side"><img src="${img}" alt="">
      <div class="st-tier"><span>Nível</span><div>${TIERS.map(x => `<i class="${x === t ? 'on' : ''}">${x}</i>`).join('')}</div></div>
      <div class="st-bars">${names.map((n, k) => d[k] ? `<div><em>${n}</em><s><i style="width:${done ? 0 : d[k]}%"></i></s><b>${done ? 0 : d[k]}%</b></div>` : '').join('')}</div></div>
    <div><p class="eyebrow">Fase ${p.id} · ${esc(carName(p))}</p><h2>${esc(p.title)}</h2>
      <p class="body">${esc(p.problem)}</p>
      <p class="muted">${p.steps.length} passos · ${p.quiz.length} perguntas · sem limite de tempo</p>
      ${done ? `<div class="row"><span class="stars big">${stars(pr.stars)}</span><span class="muted">Melhor resultado</span></div>` : ''}
      ${unlocked(i) ? `<button class="btn big" data-act="start" data-i="${i}" data-focus><span>${done ? 'Lavar de novo' : 'Lavar'}</span></button>` : `<p class="prob">Conclua a fase ${C.phases[i - 1].id} para liberar esta.</p>`}</div></div>`, 'wide');
}

/* ---------- fase: licao ---------- */
async function startPhase(i) {
  if (!C.phases[i] || !unlocked(i)) return;
  closeModal(); bumpStreak();
  const ph = C.phases[i]; splash('Fase ' + ph.id, ph.title, 'phase', 1300, carName(ph));
  run = { i, phase: ph, step: 0, errors: 0, hearts: 5, xp: 0, quizOk: 0, qi: 0, ci: 0, busy: false, ended: false };
  selT++; renderLesson();
  if (!arena) return;
  if (inCab(ph.model)) { await arena.cabin.set(ph.model, 0); return; }
  arena.cabin.tok++;
  if (isCar(ph)) { await arena.use(carFor(ph)); if (run && run.phase === ph) arena.show({ dirt: DIRT[ph.id], paint: PAINT[ph.id], view: VIEW[ph.id] || 'hero' }); }
  else arena.empty();
}
/* produtos citados no texto da licao */
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function mentioned(text) {
  const n = norm(text);
  return C.products.filter(p => {
    const nm = norm(p.name).trim(); if (nm.length < 3) return false;
    return new RegExp('(^|[^a-z0-9-])' + nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9-])').test(n);
  }).slice(0, 4);
}
function renderLesson(dir = 1) {
  const p = run.phase, c = p.lesson[run.ci]; show('lesson');
  $('#lessonCar').textContent = 'Fase ' + p.id;
  $('#lessonDots').innerHTML = p.lesson.map((_, k) => `<i class="${k === run.ci ? 'on' : k < run.ci ? 'past' : ''}"></i>`).join('');
  const last = run.ci === p.lesson.length - 1, list = mentioned(c.t + ' ' + c.b);
  $('#lessonCard').innerHTML = `<p class="eyebrow">Briefing ${run.ci + 1}/${p.lesson.length}</p><h2>${esc(c.t)}</h2><p class="body">${esc(c.b)}</p>
    ${run.ci === 0 ? `<p class="prob"><b>Problema:</b> ${esc(p.problem)}</p>` : ''}
    ${list.length ? `<div class="lprods">${list.map((x, k) => `<div class="lp" style="--d:${k * 80}ms">${pic(x)}<b>${esc(x.name)}</b><small>${esc(x.kind)}</small></div>`).join('')}</div>` : ''}
    <div class="actions">${run.ci ? '<button class="btn out" data-act="lessonPrev"><span>Voltar</span></button>' : ''}<button class="btn big" data-act="lessonNext" data-focus><span>${last ? 'Ir para a lavagem' : 'Próximo'}</span></button></div>`;
  const lc = $('#lessonCard'); lc.classList.remove('fwd', 'back'); void lc.offsetWidth; lc.classList.add(dir > 0 ? 'fwd' : 'back');
}

/* ---------- fase: desafio ---------- */
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
async function startChallenge() {
  const p = run.phase; if (p._o) p.steps = p._o.slice(); else p._o = p.steps.slice(); /* ordem original (passos livres podem trocar de lugar) */
  run.step = 0; run.errors = 0; run.hearts = 5; run.xp = 0; run.busy = false; run.ended = false; run.rinse = false; run.glove = false; run.t0 = Date.now(); sync({ phase: p.id, kind: 'start' });
  run.mode = isCar(p) && arena ? '3d' : 'bench';
  const stepIds = p.steps.map(s => s.p), decoys = p.wrong.map(w => w.p).filter(id => TOOLS[id] || (P[id] && P[id].active !== 0)).filter(id => !stepIds.includes(id));
  const alts = p.steps.flatMap(s => s.alt || []);
  run.shelf = shuffle([...new Set([...stepIds, ...alts, ...decoys])]);
  $('#plCar').textContent = 'Fase ' + p.id + ' · ' + carName(p); $('#plTitle').textContent = p.title;
  $('#bench').hidden = run.mode === '3d' || inCab(p.model);
  show('play'); renderPlay(); $('#shelf').scrollLeft = 0;
  if (run.mode === '3d') { await arena.use(carFor(p)); arena.show({ dirt: DIRT[p.id], paint: PAINT[p.id], view: VIEW[p.id] || 'hero', word: '' }); }
  else if (inCab(p.model)) await arena.cabin.set(p.model, 0);
  else { if (arena) arena.empty(''); await bench('pBench').set(isCar(p) ? 'splash-h' : p.model, 0); }
}
const heartsHtml = () => S.hearts ? Array.from({ length: 5 }, (_, i) => `<i class="heart${i < run.hearts ? ' on' : ''}"></i>`).join('') : '<span class="pill">Sem vidas</span>';
function renderPlay() {
  const p = run.phase, next = p.steps[run.step];
  $('#hearts').innerHTML = heartsHtml();
  $('#mode').innerHTML = `<span>Aplicação</span><button data-act="mode" data-m="0" class="${S.manual ? '' : 'on'}">Automática</button><button data-act="mode" data-m="1" class="${S.manual ? 'on' : ''}">Manual</button>`;
  $('#slots').innerHTML = p.steps.map((s, i) => `<li class="slot${i < run.step ? ' done' : i === run.step ? ' cur' : ''}"><span class="n">${i < run.step ? '✓' : i + 1}</span><b>${i < run.step ? esc(prod(s.p).name) : i === run.step ? 'Agora' : '—'}</b></li>`).join('');
  $('#s-play .shelf-wrap').classList.toggle('busy', run.busy);
  $('#plHint').innerHTML = run.busy ? `<b>${esc(run.doing || 'Aplicando')}</b> aguarde…` : run.rinse ? '<b>Enxágue!</b> Toque na Lavadora para tirar o produto.' : run.glove ? '<b>Agora a luva!</b> Pegue a luva de microfibra para esfregar o produto, de cima para baixo.' : run.ended ? '<b>Lavagem concluída.</b> Agora o mini-quiz.' : next ? `<b>Passo ${run.step + 1}/${p.steps.length}</b> Qual vem agora?` : '';
  const item = (id, extra = '') => {
    const pr = prod(id), k = p.steps.map(s => s.p).lastIndexOf(id), used = (k >= 0 && k < run.step) || p.steps.some((s, i) => i < run.step && (s.alt || []).includes(id));
    return `<div class="item${used ? ' used' : ''}${extra}" role="button" tabindex="0" data-id="${esc(id)}" aria-label="${esc(pr.name)}"><span class="ip">${pic(pr)}</span><b>${esc(pr.name)}</b><small>${esc(pr.kind)}</small>${id === '__jet' ? '' : `<button class="info" data-info="${esc(id)}" aria-label="Ver ficha de ${esc(pr.name)}">i</button>`}</div>`;
  };
  $('#shelf').innerHTML = (run.mode === '3d' ? item('__jet', ' tool' + (run.rinse ? ' need' : '')) : '') + run.shelf.map(id => item(id, run.glove && id === 't-luva' ? ' need' : '')).join('');
}
function choose(id) {
  if (!run || run.busy || run.ended || modalOpen) return;
  if (id === '__jet') return rinse();
  if (run.rinse) { toast('Antes de seguir, enxágue com a Lavadora.', 2600); const j = $('#shelf .item.tool'); if (j) { j.classList.remove('shake'); void j.offsetWidth; j.classList.add('shake'); $('#shelf').scrollTo({ left: 0, behavior: 'smooth' }); } return; }
  const p = run.phase, st = p.steps[run.step], idx = p.steps.findIndex(s => s.p === id), pr = prod(id);
  if (id === st.p || (st.alt || []).includes(id)) return correct(st, pr);
  if ((idx >= 0 && idx < run.step) || p.steps.some((s, i) => i < run.step && (s.alt || []).includes(id))) { toast('Você já usou ' + pr.name + ' nesta fase.', 2000); return; }
  /* passo livre (ex.: Strike ou Izer, Delet no pneu seco): pode vir antes, desde que so passe por cima de outros livres */
  const ix = p.steps.findIndex((s, i) => i > run.step && (s.p === id || (s.alt || []).includes(id)));
  if (ix > run.step && p.steps.slice(run.step, ix).every(s => s.free)) { const [mv] = p.steps.splice(ix, 1); p.steps.splice(run.step, 0, mv); renderPlay(); return correct(mv, pr); }
  run.errors++; Audio_.play('bad');
  const w = p.wrong.find(x => x.p === id);
  const why = idx > run.step ? (p.early && p.early[id]) || pr.name + ' faz parte desta fase, mas vem mais adiante. Pense no que precisa vir antes.' : w ? w.why : 'Esse não é indicado para este problema.';
  if (S.hearts) run.hearts = Math.max(0, run.hearts - 1);
  const el = $(`#shelf .item[data-id="${CSS.escape(id)}"]`); if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  $('#hearts').innerHTML = heartsHtml();
  if (S.hearts && run.hearts === 0) { out(); return; }
  modal(`<p class="eyebrow bad">Ainda não</p><h2>${esc(pr.name)}</h2><p class="body">${esc(why)}</p><button class="btn big" data-act="closeModal" data-focus><span>Entendi</span></button>`, 'err');
}
function finishWash() {
  run.ended = true; renderPlay(); Audio_.play('clean');
  if (arena) { if (run.mode === '3d') { arena.clean(); arena.word('LIMPO!', GREEN); arena.celebrate(); } else if (!inCab(run.phase.model)) arena.word('LIMPO!', GREEN); else toast('LIMPO!', 2200, 'ok'); }
  const r = run; setTimeout(() => { if (run === r && r.ended) startQuiz(); }, 2500);
}
async function correct(st, pr) {
  Audio_.play('ok'); const r = run; r.busy = true; r.doing = 'Aplicando ' + pr.name; r.xp += XP_STEP; r.step++; const last = r.step >= r.phase.steps.length;
  const gl = r.phase.steps[r.step] && r.phase.steps[r.step].p === 't-luva' && !last;
  toast(pr.name + ' · certo! +' + XP_STEP + ' XP' + (gl ? ' · agora pegue a luva de microfibra' : ''), gl ? 3200 : 2000, 'ok'); renderPlay();
  if (r.mode === '3d') {
    const sm = simOf(pr.id); arena.final = last; await applyCar(sm, pr.id, r.phase.id); arena.final = false;
    if (run !== r) return;
    /* produto de lavagem seguido da luva: o enxague so vem depois de esfregar com a luva */
    const nx = r.phase.steps[r.step]; r.glove = !last && !!nx && nx.p === 't-luva';
    r.rinse = (needsRinse(sm || '') && !r.glove && !st.norinse) || st.auto === 'jet';
    if (last) arena.clean();
  } else {
    /* interior em 3D: se a camera por algum motivo nao esta dentro do carro, volta para dentro antes de aplicar */
    if (inCab(r.phase.model) && (!arena.cab || arena.cabin.key !== r.phase.model)) { await arena.cabin.set(r.phase.model, r.step - 1); if (run !== r) return; }
    await applyPhoto(surface('pBench', r.phase.model), r.step - 1, last, pr.id);
  }
  if (run !== r) return;
  r.busy = false;
  if (r.rinse) { renderPlay(); return; }
  if (last) finishWash(); else renderPlay();
}
async function rinse() {
  const r = run;
  if (!r.rinse) { toast('Ainda não há produto para enxaguar.', 2000); return; }
  r.busy = true; r.doing = 'Enxaguando'; r.rinse = false; renderPlay(); toast('Enxaguando…', 1600, 'ok');
  await applyCar('jet', '__jet', r.phase.id);
  if (run !== r) return;
  r.busy = false;
  if (r.step >= r.phase.steps.length) finishWash(); else renderPlay();
}
function out() {
  Audio_.play('lose');
  modal(`<p class="eyebrow bad">Acabaram as vidas</p><h2>Tenta de novo</h2><p class="body">Sem limite de tentativas. Releia o briefing e jogue outra vez. No seu perfil dá para jogar sem vidas.</p>
    <div class="actions"><button class="btn out" data-act="relesson"><span>Reler</span></button><button class="btn" data-act="retry" data-focus><span>Tentar de novo</span></button></div>`, 'err');
}

/* ---------- quiz ---------- */
async function startQuiz() { const r = run; await splash('Mini-quiz', 'Valendo XP', 'quiz', 900); if (run !== r) return; r.qi = 0; r.quizOk = 0; renderQuiz(); }
function renderQuiz() {
  const p = run.phase, q = p.quiz[run.qi]; show('quiz'); closeModal();
  $('#quizDots').innerHTML = p.quiz.map((_, k) => `<i class="${k === run.qi ? 'on' : k < run.qi ? 'past' : ''}"></i>`).join(''); $('#quizSrc').textContent = (run.qi + 1) + '/' + p.quiz.length;
  delete $('#quizCard').dataset.done;
  $('#quizCard').innerHTML = `<p class="eyebrow">Pergunta ${run.qi + 1}</p><h2>${esc(q.q)}</h2><div class="opts">${q.o.map((o, k) => `<button class="opt" data-k="${k}"><span>${String.fromCharCode(65 + k)}</span>${esc(o)}</button>`).join('')}</div><div class="fb" id="qfb" aria-live="polite"></div>`;
}
function answer(k) {
  const p = run.phase, q = p.quiz[run.qi]; if ($('#quizCard').dataset.done) return; $('#quizCard').dataset.done = '1';
  const ok = k === q.a; Audio_.play(ok ? 'ok' : 'bad'); if (ok) { run.quizOk++; run.xp += XP_QUIZ; }
  $$('#quizCard .opt').forEach((b, i) => { b.disabled = true; b.classList.toggle('right', i === q.a); b.classList.toggle('wrong', i === k && !ok); });
  const last = run.qi === p.quiz.length - 1;
  $('#qfb').innerHTML = `<p class="${ok ? 'ok' : 'bad'}"><b>${ok ? 'Isso! +' + XP_QUIZ + ' XP' : 'Quase.'}</b> ${ok ? '' : 'A resposta certa é “' + esc(q.o[q.a]) + '”.'}${q.src ? ` <small>Fonte: ${esc(q.src)}</small>` : ''}</p><button class="btn big" data-act="quizNext" data-focus><span>${last ? 'Ver resultado' : 'Continuar'}</span></button>`;
}

/* ---------- resultado ---------- */
function finish() {
  const p = run.phase, st = run.errors === 0 ? 3 : run.errors <= 2 ? 2 : 1, bonus = st === 3 ? XP_PERFECT : 0;
  run.xp += bonus; const old = S.progress[p.id] || {}, perfect = run.quizOk === p.quiz.length;
  run.won = REWARD[p.id] && !old.done ? REWARD[p.id] : null;
  if (run.won && CARS[run.won]) { S.car = run.won; for (const k in thumbs) delete thumbs[k]; }
  S.progress[p.id] = { done: true, stars: Math.max(old.stars || 0, st), quizPerfect: !!(old.quizPerfect || perfect), plays: (old.plays || 0) + 1 };
  S.xp += run.xp; const newM = []; bumpStreak();
  for (const m of MEDALS) if (!S.medals[m.id] && m.ok(S, C)) { S.medals[m.id] = Date.now(); newM.push(m); }
  save(); sync({ phase: p.id, kind: 'done', stars: st, errors: run.errors, secs: Math.round((Date.now() - (run.t0 || Date.now())) / 1000), quiz: run.quizOk }); renderResult(st, bonus, newM);
}
function renderResult(st, bonus, newM) {
  if (st >= 2 || newM.length) setTimeout(confetti, 250);
  Audio_.play('win'); if (run.won) setTimeout(() => Audio_.play('engine'), 800);
  const p = run.phase, hasNext = run.i + 1 < C.phases.length;
  const photo = run.mode !== '3d';
  $('#rPhoto').hidden = !photo || inCab(p.model);
  const prods = [...new Set(p.steps.map(s => s.p))].filter(id => !TOOLS[id]).map(prod);
  $('#resultCard').innerHTML = `<p class="eyebrow">Fase ${p.id} concluída</p>
    <div class="r-head"><h2>${st === 3 ? 'Perfeito' : st === 2 ? 'Muito bem' : 'Concluída'}</h2><span class="stars big" aria-label="${st} de 3 estrelas">${stars(st)}</span></div>
    <div class="gain"><div><b>+${run.xp}</b><small>XP</small></div><div><b>${run.errors}</b><small>erros</small></div><div><b>${run.quizOk}/${p.quiz.length}</b><small>quiz</small></div></div>
    ${run.won ? `<div class="won"><img src="img/car-${run.won}.webp?v=4" alt=""><p><small>Novo carro na sua garagem</small><b>${esc(VEHICLES[run.won].name)}</b></p></div>` : ''}
    ${bonus ? `<p class="note ok">Bônus sem erros: +${bonus} XP</p>` : ''}
    ${newM.length ? `<div class="newmedals">${newM.map(m => `<span class="medal on"><i class="ic medal"></i><b>${esc(m.name)}</b></span>`).join('')}</div>` : ''}
    <h3>Usados nesta lavagem</h3>
    <div class="kit">${prods.map(x => `<div class="kc">${pic(x)}<div><b>${esc(x.name)}</b><small>${esc(x.kind)}</small></div>${x.buy && x.active !== 0 ? `<button class="btn sm" data-act="buy" data-id="${esc(x.id)}" data-ph="${p.id}"><span>Compre agora</span></button>` : ''}</div>`).join('')}</div>
    <div class="actions">${run.won ? '<button class="btn big" data-act="showCar" data-focus><span>Ver minha garagem</span></button>' : ''}${hasNext ? `<button class="btn ${run.won ? 'out' : 'big'}" data-act="next" ${run.won ? '' : 'data-focus'}><span>Próxima fase</span></button>` : ''}<button class="btn out" data-act="retryPhase"><span>De novo</span></button><button class="btn out" data-act="garage"><span>Garagem</span></button></div>`;
  show('result');
  if (inCab(p.model)) arena.cabin.set(p.model, 0, true);
  else if (photo) { bench('rBench').set(isCar(p) ? 'splash-h' : p.model, 0, true); if (arena) arena.empty(); }
  else arena.show({ paint: PAINT[p.id], view: 'hero', word: innerWidth >= 900 ? 'LIMPO!' : '', color: GREEN, spin: true });
  requestAnimationFrame(() => requestAnimationFrame(() => arena && arena.frame()));
}

/* ---------- laboratorio: qual produto vai onde ---------- */
function goLab(id = 'plastico') {
  closeModal(); run = null;
  const s = SURF.find(x => x.id === id) || SURF[0];
  lab = { s };
  $('#chips').innerHTML = SURF.map(x => `<button class="chip${x === s ? ' on' : ''}" data-surf="${x.id}">${esc(x.name)}</button>`).join('');
  /* ja mostra so os produtos indicados para a superficie, com o primeiro selecionado */
  const list = labList();
  $('#labShelf').innerHTML = list.map(p => `<div class="item" role="button" tabindex="0" data-lab="${esc(p.id)}" aria-label="${esc(p.name)}"><span class="ip">${pic(p)}</span><b>${esc(p.name)}</b><small>${esc(p.kind)}</small></div>`).join('');
  $('#labCount').textContent = list.length + (list.length === 1 ? ' produto' : ' produtos');
  if (list.length) labPick(list[0].id); else { $('#verdict').className = 'verdict'; $('#verdict').innerHTML = `<p><b>${esc(s.name)}</b> Nenhum produto cadastrado.</p>`; }
  $('#labPhoto').hidden = !!arena && (!s.photo || inCab(s.photo));
  show('lab'); $('#labShelf').scrollLeft = 0;
  const chip = $(`#chips [data-surf="${s.id}"]`), ch = $('#chips'); if (chip) ch.scrollLeft = chip.offsetLeft - ch.clientWidth / 2 + chip.clientWidth / 2;
  selT++;
  if (s.photo && inCab(s.photo)) arena.cabin.set(s.photo, 0);
  else if (s.photo) { bench('lBench').set(s.photo, 0); if (arena) { arena.cabin.tok++; arena.empty(); } }
  else if (arena) { arena.cabin.tok++; const mine = lab; arena.use(myCar()).then(() => { if (lab === mine) arena.show({ dirt: DIRT[s.car], paint: PAINT[s.car], view: s.view }); }); }
  else bench('lBench').set('splash-h', 0);
}
const labList = () => lab.s.ok.map(id => P[id]).filter(p => p && p.active !== 0);
function labPick(id) {
  if (!lab || modalOpen) return;
  const p = prod(id);
  $$('#labShelf .item').forEach(el => el.classList.toggle('yes', el.dataset.lab === id));
  const v = $('#verdict'); v.className = 'verdict yes';
  v.innerHTML = `<p><b>${esc(lab.s.name)}</b> <em>${esc(p.name)}</em>: ${esc(p.about)}</p>
    <div><button class="btn sm out" data-info="${esc(id)}"><span>Ficha</span></button>${p.buy ? `<button class="btn sm" data-act="buy" data-id="${esc(id)}" data-ph=""><span>Compre agora</span></button>` : ''}<button class="btn sm out" data-act="labApply" data-id="${esc(id)}"><span>Aplicar manualmente</span></button></div>`;
}
async function labApply(id) {
  if (!lab) return;
  const s = lab.s, mine = lab;
  if (s.photo || !arena) {
    const b = surface('lBench', s.photo); await b.set(s.photo || 'splash-h', 0); if (lab !== mine || !(b.img || b.is3d) || !s.photo) return;
    await applyPhoto(b, 0, true, id, true);
  } else {
    arena.show({ dirt: DIRT[s.car], paint: PAINT[s.car], view: s.view });
    const wash = id === 'v-floc' || id === 'v-mol' || id === 'toalha-maxx';
    const where = s.id === 'vidro' ? 'glass' : s.id === 'rodas' ? (id === 'delet' || id === 'rexer' ? 'wheels' : 'rims') : wash ? 'wash' : 'paint';
    await applyCar(simOf(id), id, s.id === 'rodas' ? 3 : 0, true, where);
  }
  if (lab === mine) toast('Aplicação concluída: ' + prod(id).name + '!', 2600, 'ok');
}

/* ---------- ficha de produto ---------- */
function sheet(id) {
  const p = prod(id), phase = run?.phase?.id || null;
  modal(`<button class="x" data-act="closeModal" aria-label="Fechar">×</button><div class="sheet"><div class="simg">${pic(p)}</div><div><p class="eyebrow">${esc(p.kind)}</p><h2>${esc(p.name)}</h2>
    <p class="body">${esc(p.about)}</p>${p.how && p.how.length ? `<h4>Modo de uso</h4><ol>${p.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol>` : ''}
    ${p.dilution ? `<p class="kv"><b>Diluição</b> ${esc(p.dilution)}</p>` : ''}
    ${p.buy && p.active !== 0 ? `<button class="btn big" data-act="buy" data-id="${esc(p.id)}" data-ph="${phase || ''}" data-focus><span>Compre agora</span></button>` : ''}</div></div>`, 'wide');
}

/* ---------- perfil e medalhas ---------- */
function profile() {
  modal(`<button class="x" data-act="closeModal" aria-label="Fechar">×</button><div class="prof">${avatar(S.player, true)}<div><h2>${esc(S.player.nick)}</h2><p class="muted">${esc(S.player.name)} · Nível ${level()} · ${S.streak.count} ${S.streak.count === 1 ? 'dia seguido' : 'dias seguidos'}</p><div class="pbar"><i style="width:${S.xp % 100}%"></i></div><small class="muted">${S.xp % 100}/100 XP para o nível ${level() + 1}</small></div></div>
    <label class="sw"><input type="checkbox" id="optHearts" ${S.hearts ? 'checked' : ''}><span></span><div><b>Vidas</b><small>Cada erro tira uma. Desligue para jogar sem pressão.</small></div></label>
    <div class="snd"><label class="sw"><input type="checkbox" data-snd="music" ${Audio_.pref.music ? 'checked' : ''}><span></span><div><b>Música</b></div></label><label class="sw"><input type="checkbox" data-snd="sfx" ${Audio_.pref.sfx ? 'checked' : ''}><span></span><div><b>Efeitos</b></div></label></div>
    <div class="legal aviso">${AVISO}</div><p class="legal">${legalLinks()}</p><p class="legal">Modelos 3D: “Corvette Stingray” por Harri3D (CC BY 4.0), “2023 McLaren Artura” (CC BY 4.0) “2023 Ferrari 296 GTS” e “2021 Ram 1500 TRX” (CC BY-NC-SA 4.0) por Ddiaz Design, “Lamborghini Temerario” por Anatolian Studios (CC BY 4.0), adaptados para o jogo. Marcas e imagens pertencem aos seus titulares.</p>
    <button class="btn big danger" data-act="erase"><span>Apagar meus dados</span></button>`, 'legaldoc');
}
const legalLinks = () => `<a class="lk" href="privacidade.html" target="_blank">Política de Privacidade</a> · <button type="button" class="lk" data-legal="kids">Regulamento para crianças e adolescentes</button>`;
function legal() {
  modal(`<button class="x" data-act="closeModal" aria-label="Fechar">×</button><div class="doc">${REGULAMENTO}</div><button class="btn big" data-act="closeModal"><span>Fechar</span></button>`, 'wide legaldoc');
  $('#mbox').scrollTop = 0;
}
function askErase() {
  modal(`<p class="eyebrow bad">Apagar meus dados</p><h2>Apagar tudo de verdade?</h2><p class="body">Seu cadastro, progresso, XP, medalhas e carros serão excluídos${SYNC.on || S.player?.synced ? ' deste aparelho e do servidor da Vonixx' : ' deste aparelho'}. Não dá para desfazer.</p><div class="actions"><button class="btn danger" data-act="eraseYes"><span>Sim, apagar</span></button><button class="btn out" data-act="closeModal" data-focus><span>Cancelar</span></button></div>`, 'err');
}
/* primeiro apaga no servidor; so limpa o aparelho se der certo, senao o identificador se perde e nao da para tentar de novo */
async function eraseData(btn) {
  if (erasing) return; erasing = true; btn.disabled = true;
  if (SYNC.on || S.player?.synced) {
    try {
      const r = await fetch(API + '?r=forget', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: S.player?.id || '', vid: SYNC.vid }) });
      if ((await r.json()).ok !== true) throw 0;
    } catch (e) { erasing = false; btn.disabled = false; return toast('Não foi possível apagar no servidor. Confira a internet e tente de novo.', 5000, 'bad'); }
  }
  try { localStorage.removeItem(KEY); localStorage.removeItem('vx.vid'); localStorage.removeItem('vx.audio'); } catch (e) { }
  document.cookie = BK + '=;max-age=0;path=/;SameSite=Lax';
  clearPixel();
  try { sessionStorage.setItem('vx.erased', '1'); } catch (e) { }
  location.reload();
}
/* apagou em outra aba: esta tambem recomeca, sem regravar os dados */
addEventListener('storage', e => { if (e.key === KEY && e.newValue === null) { erasing = true; location.reload(); } });
function medals() {
  modal(`<button class="x" data-act="closeModal" aria-label="Fechar">×</button><h2>Medalhas</h2><div class="medalgrid">${MEDALS.map(m => `<div class="medal${S.medals[m.id] ? ' on' : ''}"><i class="ic medal"></i><b>${esc(m.name)}</b><small>${esc(m.how)}</small></div>`).join('')}</div>`);
}

/* ---------- eventos ---------- */
document.addEventListener('click', async e => {
  if (e.target.closest('button, .item') && !e.target.closest('.opt, #s-play .item')) Audio_.play('click');
  const lg = e.target.closest('[data-legal]'); if (lg) { e.preventDefault(); legal(); return; }
  const inf = e.target.closest('[data-info]'); if (inf) { e.stopPropagation(); sheet(inf.dataset.info); return; }
  const cb = e.target.closest('[data-car]'); if (cb) { openCar(cb.dataset.car); return; }
  const card = e.target.closest('[data-card]'); if (card) { const i = +card.dataset.card; select(i, true); phaseSheet(i); return; }
  const lp = e.target.closest('[data-lab]'); if (lp) { labPick(lp.dataset.lab); return; }
  const su = e.target.closest('[data-surf]'); if (su) { goLab(su.dataset.surf); return; }
  const it = e.target.closest('.item'); if (it && $('#s-play').classList.contains('on')) { choose(it.dataset.id); return; }
  const op = e.target.closest('.opt'); if (op) { answer(+op.dataset.k); return; }
  if (e.target.id === 'modal') { closeModal(); return; }
  if (e.target.closest('#btnMe')) { profile(); return; }
  if (e.target.closest('#btnMedals')) { medals(); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  switch (a.dataset.act) {
    case 'closeModal': closeModal(); break;
    case 'start': startPhase(a.dataset.i != null ? +a.dataset.i : sel); break;
    case 'lab': goLab(); break;
    case 'cars': goPick(); break;
    case 'pick': confirmPick(); break;
    case 'showCar': goPick(run.won); break;
    case 'carBack': if (carFrom === 'pick') goPick(); else goGarage(sel); break;
    case 'lessonNext': if (run.ci < run.phase.lesson.length - 1) { run.ci++; renderLesson(1); } else if (!run.going) { const r = run; r.going = true; await splash('Fase ' + r.phase.id, 'Lavagem', 'go', 900, 'Qual a ordem certa?'); r.going = false; if (run === r) startChallenge(); } break;
    case 'lessonPrev': run.ci = Math.max(0, run.ci - 1); renderLesson(-1); break;
    case 'quizNext': if (run.qi < run.phase.quiz.length - 1) { run.qi++; renderQuiz(); } else finish(); break;
    case 'buy': buy(a.dataset.id, +a.dataset.ph || null); break;
    case 'next': { const i = run.i + 1; startPhase(i); break; }
    case 'retryPhase': startPhase(run.i); break;
    case 'retry': closeModal(); startChallenge(); break;
    case 'relesson': closeModal(); run.ci = 0; if (arena && isCar(run.phase)) arena.show({ dirt: DIRT[run.phase.id], paint: PAINT[run.phase.id] }); renderLesson(); break;
    case 'garage': {
      const sc = document.body.dataset.screen;
      if (run && (sc === 'quiz' || (sc === 'play' && run.step > 0))) modal(`<p class="eyebrow">Sair da fase?</p><h2>Você vai perder este progresso</h2><p class="body">A lavagem recomeça do zero na próxima vez.</p><div class="actions"><button class="btn big" data-act="closeModal" data-focus><span>Continuar jogando</span></button><button class="btn out" data-act="leave"><span>Sair</span></button></div>`);
      else goGarage(run ? run.i : undefined);
      break;
    }
    case 'leave': goGarage(run ? run.i : undefined); break;
    case 'mode': S.manual = a.dataset.m === '1'; save(); if (run) renderPlay(); toast(S.manual ? 'Manual: no próximo produto, você aplica.' : 'Automática: a câmera aplica sozinha.', 2200); break;
    case 'labApply': labApply(a.dataset.id); break;
    case 'erase': askErase(); break;
    case 'eraseYes': eraseData(a); break;
  }
});
document.addEventListener('change', e => { if (e.target.dataset?.snd) Audio_.set(e.target.dataset.snd, e.target.checked); if (e.target.id === 'optHearts') { S.hearts = e.target.checked; save(); if (run && $('#s-play').classList.contains('on')) renderPlay(); } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalOpen) closeModal();
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const t = e.target; if (t.classList?.contains('item')) { e.preventDefault(); if (t.dataset.lab) labPick(t.dataset.lab); else choose(t.dataset.id); }
});
addEventListener('resize', () => requestAnimationFrame(() => arena && arena.frame()));

/* ---------- listas horizontais: roda do mouse e aviso de que ha mais itens ---------- */
const ROWS = '.cards,.shelf,.chips';
function edges(el) { el.classList.toggle('more-l', el.scrollLeft > 4); el.classList.toggle('more-r', el.scrollLeft + el.clientWidth < el.scrollWidth - 4); }
let edgeT = 0; const edgesSoon = () => { cancelAnimationFrame(edgeT); edgeT = requestAnimationFrame(() => $$(ROWS).forEach(edges)); };
new MutationObserver(edgesSoon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-screen'] });
addEventListener('resize', edgesSoon);
document.addEventListener('scroll', e => { if (e.target.matches?.(ROWS)) edges(e.target); }, true);
document.addEventListener('wheel', e => {
  const row = e.target.closest?.(ROWS); if (!row || row.scrollWidth <= row.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
  e.preventDefault(); row.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 32 : 1);
}, { passive: false });

/* ---------- inicio ---------- */
(async function init() {
  buildSignup();
  const el = splashEl('Aprenda jogando', '', 'boot', 'Garagem · car detailing');
  const t0 = performance.now(); let loaded = 0, shown = 0;
  (function tick() {
    shown += (Math.min(.97, Math.min(loaded * .9 + .08, (performance.now() - t0) / 3100)) - shown) * .12; splashPct(el, shown);
    splashRaf = requestAnimationFrame(tick);
  })();
  try { C = await loadContent(); } catch (e) { el.remove(); document.body.insertAdjacentHTML('beforeend', '<p class="fatal">Não foi possível carregar o conteúdo do jogo.</p>'); return; }
  if (!C.offline) { /* ha servidor: o jogo manda acessos, tempo e progresso para o painel da Vonixx */
    SYNC.on = true; const lg = $('#dataNote'); if (lg) lg.innerHTML = DATA_NOTE;
    sync();
  }
  P = Object.fromEntries(C.products.map(p => [p.id, p]));
  try {
    const a = new Arena(); await a.init(k => { loaded = k; }, myCar()); a.region = region; arena = a;
  } catch (e) { console.warn('sem 3D', e); document.body.classList.add('no3d'); }
  loaded = 1;
  startPixel(S.player);
  if (S.player) goPick(); else show('signup');
  try { if (sessionStorage.getItem('vx.erased')) { sessionStorage.removeItem('vx.erased'); toast('Seus dados foram apagados.', 4000, 'ok'); } } catch (e) { }
  await new Promise(r => setTimeout(r, Math.max(0, 3000 - (performance.now() - t0))));
  cancelAnimationFrame(splashRaf); splashPct(el, 1); splashOut(el, () => { });
  if (arena && !window.__nowarm) arena.warm(owned());
  window.__vx = { splash, get S() { return S; }, get run() { return run; }, get C() { return C; }, get arena() { return arena; }, choose, startPhase, startChallenge, answer, finish, goGarage, goPick, goLab, select, labPick };
})();
