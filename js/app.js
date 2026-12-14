/* Garagem Vonixx (3D): fluxo (splash -> escolha -> lavagem -> resultado), interacao e simulacao sobre o Fusca em tempo real. */
import { Car3D, INIT } from './car3d.js';
import * as THREE from 'three';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const D = window.VX, P = D.P, byId = D.byId;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const BR = 1.9, RATE = 7, BRUSH_M = 1.75;
const LAB = { native: 'NATIVE', vlub: 'V-LUB + CLAY', jet: 'LAVADORA', towel: 'TOALHA', vpolish: 'V-POLISH' };
const FXR = { jet: 120, foam: 70, suds: 40, spray: 60, purple: 60, lube: 30, wipe: 40, polish: 55, wax: 26, dirtfoam: 50 };

const S = {
  screen: 'splash', color: 'orig', held: null, pressed: false, hoverApply: false, brushing: false,
  compare: { on: false, x: 0 }, show: 0, dirty: true, dpr: Math.min(window.devicePixelRatio || 1, 1.5), ready: false, t: 0
};
try { const sv = JSON.parse(localStorage.getItem('vx-garage3d') || '{}'); if (D.COLORS.find(c => c.code === sv.color)) S.color = sv.color; } catch (e) { }
const save = () => { try { localStorage.setItem('vx-garage3d', JSON.stringify({ color: S.color })); } catch (e) { } };

const cvGL = $('#gl'), cvBG = $('#bg'), cvFX = $('#fx');
let car, fx, snd = new window.VXSound();
const logoLarge = new Image(); logoLarge.src = 'assets/brand/logo-vonixx.svg'; logoLarge.onload = () => { try { drawBG(); } catch (e) { } };
let lay = { W: 1440, H: 900, s: 1 };

/* ---------- layout ---------- */
function layout() {
  const W = innerWidth, H = innerHeight, s = Math.min(W / 1440, H / 900);
  document.documentElement.style.fontSize = (16 * s) + 'px';
  lay = { W, H, s };
  S.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  cvBG.width = Math.round(W * S.dpr); cvBG.height = Math.round(H * S.dpr);
  fx.resize(W, H, S.dpr);
  if (car) car.resize(W, H, S.dpr);
  drawBG(); S.dirty = true; updateCompareX();
}
function drawBG() {
  const ctx = cvBG.getContext('2d'); ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
  window.drawGarage(ctx, lay.W, lay.H, { show: S.show, logo: logoLarge });
}

/* ---------- carga ---------- */
async function loadCar() {
  $('#loader').classList.remove('off'); $('#loadBar').style.width = '0%'; $('#loadTxt').textContent = 'Carregando o Fusca em 3D…';
  await car.load('models/fusca.glb', p => { $('#loadBar').style.width = (p * 90) + '%'; if (p >= 1) $('#loadTxt').textContent = 'Preparando pintura e efeitos…'; }, () => { car.resize(lay.W, lay.H, S.dpr); car.setView(0, true); S.dirty = true; $('#loadBar').style.width = '95%'; });
  car.resize(lay.W, lay.H, S.dpr); car.setView(0, true);
  initMirror(); applyColor(); S.ready = true; S.dirty = true;
  $('#loader').classList.add('off'); refreshChoose(); enterState();
}
function enterState() { const b = $('#btnEnter'); b.disabled = !S.ready; b.querySelector('span').textContent = S.ready ? 'Entrar na baia' : 'Preparando o carro…'; }
function applyColor() { const c = D.COLORS.find(q => q.code === S.color); car.setPaint(c.hex); S.dirty = true; }
function setColor(code) { S.color = code; applyColor(); save(); refreshChoose(); }

/* ---------- espelho CPU (pontos na superficie externa) ---------- */
let N = 0, ch = null, cov = {}, Z = null, PS = null;
function initMirror() {
  const sm = car.samples; N = sm.N; Z = sm.zone; PS = sm.pos;
  ch = new Float32Array(20 * N); for (let t = 0; t < 5; t++) for (let c = 0; c < 4; c++) ch.fill(INIT[t][c], (t * 4 + c) * N, (t * 4 + c + 1) * N);
  cov = {}; P.forEach(p => { cov[p.id] = new Float32Array(N); });
}
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function mirrorStamp(p, sh, scale) {
  const c = sh.c, r0 = sh.r0 ?? -1, r1 = sh.r1, soft = sh.soft ?? r1, cv = cov[p.id];
  for (let i = 0; i < N; i++) {
    const dx = PS[i * 3] - c.x, dy = PS[i * 3 + 1] - c.y, dz = PS[i * 3 + 2] - c.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d >= r1 || (r0 >= 0 && d <= r0)) continue;
    const b = (1 - ss(r1 - soft, r1, d)) * (r0 < 0 ? 1 : ss(r0, r0 + soft, d)); if (b <= 0) continue;
    cv[i] = Math.min(1, cv[i] + b * scale * 1.6);
    for (const e of p.act) {
      let mv = 1; if (e.m) { mv = ch[(e.m[0] * 4 + e.m[1]) * N + i]; if (e.m[2]) mv = 1 - mv; }
      for (let k = 0; k < 4; k++) { if (!e.d[k]) continue; const idx = (e.t * 4 + k) * N + i; ch[idx] = clamp(ch[idx] + e.d[k] * scale * b * mv); }
    }
  }
}
function applyShape(p, sh, scale) { car.stamp(p.act, sh, scale); mirrorStamp(p, sh, scale); S.dirty = true; }

const M = { clean: 0, paint: 0, glass: 0, rub: 0, gloss: 0, cov: {}, foam: 0, suds: 0, ironR: 0, wet: 0, used: 0 };
function metrics() {
  if (!S.ready || !ch) return;
  let wP = 1e-6, wG = 1e-6, wR = 1e-6, wB = 1e-6, dP = 0, dG = 0, dR = 0, gl = 0, fo = 0, su = 0, ir = 0, we = 0, glT = 0, rT = 0;
  for (let i = 0; i < N; i++) {
    const pw = Z.paint[i], gw = Z.glass[i], rw = Z.rub[i], bw = 1;
    const f = ch[i], mud = ch[N + i], tar = ch[2 * N + i], iron = ch[3 * N + i], grit = ch[4 * N + i], swirl = ch[5 * N + i], foamv = ch[6 * N + i], sudsv = ch[7 * N + i];
    const ironr = ch[8 * N + i], wetv = ch[9 * N + i], gd = ch[11 * N + i], wax = ch[12 * N + i], seal = ch[13 * N + i], hyd = ch[14 * N + i], td = ch[15 * N + i];
    const ts = ch[16 * N + i], pl = ch[17 * N + i], gt = ch[18 * N + i], pol = ch[19 * N + i];
    wB += bw; fo += foamv; su += sudsv; ir += ironr; we += wetv;
    if (pw > 0) { wP += pw; dP += pw * (f * .3 + mud * .28 + tar * .14 + iron * .14 + grit * .09 + sudsv * .05 + foamv * .03 + ironr * .04); const prot = Math.max(wax * .8, seal, hyd * .95); gl += pw * (prot * .5 + pol * .15 + (1 - grit) * .15 + (1 - swirl * (1 - pol)) * .1); }
    if (gw > 0) { wG += gw; dG += gw * gd; glT += gw * gt; }
    if (rw > 0) { wR += rw; dR += rw * (td * .85 + mud * .15); rT += rw * Math.max(ts, pl); }
  }
  M.paint = clamp(1 - dP / wP); M.glass = clamp(1 - dG / wG); M.rub = clamp(1 - dR / wR);
  M.gloss = clamp((gl / wP + .05 * (glT / wG) + .05 * (rT / wR)) * (.35 + .65 * M.paint));
  M.clean = .6 * M.paint + .2 * M.glass + .2 * M.rub;
  M.foam = fo / wB; M.suds = su / wB; M.ironR = ir / wB; M.wet = we / wB;
  let used = 0;
  for (const p of P) {
    const w = p.coverZone === 'glass' ? Z.glass : p.coverZone === 'rub' ? Z.rub : null, c = cov[p.id]; let a = 0, b = 1e-6;
    for (let i = 0; i < N; i++) { const ww = w ? w[i] : 1; a += ww * c[i]; b += ww; }
    M.cov[p.id] = a / b; if (M.cov[p.id] >= .25) used++;
  }
  M.used = used;
}
const stepDone = st => st.ids.some(id => (M.cov[id] || 0) >= .5);
function nextStep() { return D.STEPS.find(s => !s.opt && !stepDone(s)); }

/* ---------- HUD ---------- */
function buildSteps() {
  $('#stepList').innerHTML = D.STEPS.map(s => `<li data-n="${s.n}"><span class="n">${s.n}</span><div><b>${s.name}</b>${s.opt ? ' <span class="opt">opcional</span>' : ''}<small>${s.hint}</small></div><i class="ck"></i></li>`).join('');
}
function buildShelf() {
  $('#shelf').innerHTML = P.map(p => `<div class="it" data-id="${p.id}" role="button" tabindex="0" aria-label="${p.name}"><span class="i" data-info="${p.id}" title="Ver ficha">i</span><div class="pic"><img src="assets/prod/${p.img}" alt="${p.name}" draggable="false"></div><div class="nm">${LAB[p.id] || p.short || p.name}</div></div>`).join('');
}
function buildViews() {
  $('#vDots').innerHTML = car.views().map((v, i) => `<button class="vd" data-k="${i}" title="${v.name}">${i + 1}<u></u></button>`).join('');
}
function hud() {
  $('#mClean').textContent = Math.round(M.clean * 100); $('#mGloss').textContent = Math.round(M.gloss * 100); $('#mUsed').textContent = M.used;
  for (const [id, v] of [['Paint', M.paint], ['Glass', M.glass], ['Rub', M.rub]]) { $('#z' + id).style.width = (v * 100) + '%'; $('#z' + id + 'V').textContent = Math.round(v * 100) + '%'; }
  $('#gBar').style.width = (M.gloss * 100) + '%'; $('#btnApply').disabled = !S.held; $('#btnAll').disabled = !S.held;
  const nx = nextStep();
  $$('#stepList li').forEach(li => { const st = D.STEPS[+li.dataset.n - 1]; li.classList.toggle('done', stepDone(st)); li.classList.toggle('act', !!(nx && nx.n === st.n)); });
  $$('.it').forEach(el => { const id = el.dataset.id; el.classList.toggle('rec', !!(nx && nx.ids.includes(id)) && S.held?.id !== id && S.screen === 'wash'); el.classList.toggle('did', (M.cov[id] || 0) >= .25); el.classList.toggle('held', S.held?.id === id); });
  if (car && car.ready) { const idx = car.nearestView(); $$('.vd').forEach((b, i) => b.classList.toggle('on', i === idx)); }
  coachUpdate();
}
function coach(msg) { const c = $('#coach'); if (!msg) { c.classList.remove('on'); return; } $('#coachTxt').textContent = msg; c.classList.add('on'); }
function coachUpdate() {
  if (S.screen !== 'wash') { if (S.screen === 'choose') coach('O Fusca chegou sujo da estrada. Escolha a cor e arraste para girar em 360°.'); else if (S.screen === 'result') coach('Arraste a linha para comparar antes e depois, ou gire o carro no showroom.'); return; }
  const nx = nextStep(); let m;
  if (performance.now() < flashUntil) m = flashMsg;
  else if (!S.held && M.used === 0) m = 'Pegue um frasco na prateleira. A etapa 1 é a espuma ativa com V-FLOC.';
  else if (M.foam > .08) m = 'Há espuma sobre o carro. Deixe agir e enxágue com a Lavadora Pro.';
  else if (M.suds > .08) m = 'Sabão sobre a pintura. Enxágue com a Lavadora Pro.';
  else if (M.ironR > .06) m = 'O IZER reagiu (cor roxa). Enxágue com a Lavadora para remover a contaminação.';
  else if (S.held) m = S.held.toolLabel + ': clique no carro e o Vonixx faz o resto. Shift+clique dá a volta no carro.';
  else if (nx) m = 'Etapa ' + nx.n + ': ' + nx.hint;
  else m = 'Tudo coberto. Gire o carro e confira o resultado.';
  coach(m);
}
let flashMsg = '', flashUntil = 0;
function toast(msg, ms = 3200) { flashMsg = msg; flashUntil = performance.now() + ms; coach(msg); }

/* ---------- aplicacao manual (pincel arrastado) ---------- */
const ptr = { x: 0, y: 0, over: false, hit: null, lastHit: null };
function brushR(p) { return p.r * BR * BRUSH_M; }
function applyTool(dt) {
  if (AUTO) return; const p = S.held; if (!p || S.screen !== 'wash') { endApply(); return; }
  const active = S.brushing || (S.hoverApply && ptr.over);
  if (!active) { endApply(); ptr.lastHit = null; return; }
  const h = car.hit(ptr.x, ptr.y); if (!h) { ptr.lastHit = null; endApply(); return; }
  if (p.need === 'wet' && zoneAvg(9, 'paint') < .2 && performance.now() > flashUntil) toast(p.needMsg);
  if (p.need === 'tireclean' && zoneAvg(15, 'rub') > .5 && performance.now() > flashUntil) toast(p.needMsg);
  const r = brushR(p);
  const from = ptr.lastHit || h; const dist = from.distanceTo(h); const n = Math.max(1, Math.min(10, Math.ceil(dist / (r * .35))));
  for (let i = 1; i <= n; i++) { const c = from.clone().lerp(h, i / n); applyShape(p, { c, r1: r }, dt * RATE / n); }
  ptr.lastHit = h; S.applying = true;
  const s = lay.s; S.fxAcc = (S.fxAcc || 0) + dt * (FXR[p.fx] || 40);
  const cnt = Math.floor(S.fxAcc); if (cnt > 0) { S.fxAcc -= cnt; fx.spawn(p.fx, ptr.x + 34 * s, ptr.y - 46 * s, ptr.x, ptr.y, cnt); }
  snd.start(p.tool === 'foam' ? 'foam' : p.fx === 'jet' ? 'jet' : p.tool);
}
function endApply() { if (S.applying) { S.applying = false; snd.stop(); } }

/* ---------- aplicacao rapida (um clique = carro todo) ---------- */
let AUTO = null; const autoPt = { x: 0, y: 0 };
/* media de um canal do espelho na zona: ch index = textura*4+canal */
function zoneAvg(ci, zone) { const w = zone === 'body' ? null : Z[zone]; let a = 0, b = 1e-6; const o = ci * N; for (let i = 0; i < N; i++) { const ww = w ? w[i] : 1; a += ww * ch[o + i]; b += ww; } return a / b; }
function precheck(p) {
  const wet = zoneAvg(9, 'paint'), film = zoneAvg(0, 'paint'), tar = zoneAvg(2, 'paint'), iron = zoneAvg(3, 'paint'), lube = zoneAvg(10, 'paint'), suds = zoneAvg(7, 'body'), foam = zoneAvg(6, 'body'), ir = zoneAvg(8, 'body'), tdirt = zoneAvg(15, 'rub');
  switch (p.id) {
    case 'hydrox': if (wet < .3) return 'O HYDROX PRO é aplicado com o carro molhado. Enxágue com a Lavadora e tente de novo.'; break;
    case 'shiny': case 'restaurax': if (tdirt > .5) return 'Limpe os pneus e plásticos com o DELET antes. O ' + p.name + ' vai sobre superfície limpa.'; break;
    case 'izer': if (iron < .06) return 'Não sobrou contaminação ferrosa: o IZER só reage (roxo) onde há ferro.'; break;
    case 'strike': if (tar < .08) return 'Não sobrou piche no carro. Siga para a próxima etapa.'; break;
    case 'native': case 'v80': if (wet > .3) return 'Seque a pintura com a toalha antes de passar ' + p.name + '.'; if (film > .55) return 'Lave o carro antes da cera ou do selante. A pintura ainda está suja.'; break;
    case 'vlub': if (film > .55) return 'Lave o carro com o V-MOL antes da argila.'; break;
    case 'vpolish': if (film > .55) return 'Lave e seque o carro antes de polir.'; break;
    case 'towel': if (wet < .12 && lube < .12 && suds < .1) return 'A pintura já está seca. Siga para a próxima etapa.'; break;
    case 'jet': if (foam < .05 && suds < .05 && ir < .05 && wet > .6) return 'Nada para enxaguar: o carro já está molhado e sem produto.'; break;
  }
  return null;
}
function startAuto(p, all, at) {
  if (AUTO || !S.ready || S.screen !== 'wash' || !p) return;
  const msg = precheck(p); if (msg) { toast(msg, 4200); snd.ping(330); return; }
  flashUntil = 0; S.brushing = false;
  const b = car.box; let c = at;
  if (!c) { /* ponto do carro voltado para a camera */
    const ctr = b.getCenter(new THREE.Vector3()); const dir = car.cam.position.clone().sub(ctr); dir.y = 0; dir.normalize();
    c = ctr.clone().add(new THREE.Vector3(dir.x * car.size.x * .5, car.size.y * .15, dir.z * car.size.z * .5));
  }
  let rmax = 0; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) rmax = Math.max(rmax, c.distanceTo(new THREE.Vector3(x, y, z)));
  const Dt = (p.fx === 'jet' ? .75 : p.tool === 'foam' ? 1.0 : .8) * (all ? 1.9 : 1), tau = all ? .9 : .6;
  const speed = rmax / Dt, band = speed * tau;
  AUTO = { p, all, c, rmax, speed, band, t: 0, total: (rmax + band) / speed };
  if (all) car.spin(1, AUTO.total);
  const sb = car.screenBox(); autoPt.x = sb.x + sb.w * .3; autoPt.y = sb.y + sb.h * .5; moveHeld();
}
function runAuto(dt) {
  const A = AUTO; if (!A) return; const p = A.p;
  A.t += dt; const r1 = A.speed * A.t, r0 = r1 - A.band;
  applyShape(p, { c: A.c, r0: Math.max(r0, -1), r1: Math.max(r1, .05), soft: .18 }, dt * RATE);
  const f = clamp(A.t / A.total), top = p.tool === 'foam' || p.fx === 'jet', sb = car.screenBox();
  const u = top ? .5 + .38 * Math.sin(f * 12) : .12 + .76 * f, v = top ? .18 + .62 * f : .5 + .22 * Math.sin(f * 12);
  autoPt.x = sb.x + u * sb.w; autoPt.y = sb.y + v * sb.h; moveHeld();
  S.fxAcc = (S.fxAcc || 0) + dt * 2 * (FXR[p.fx] || 40);
  const cnt = Math.floor(S.fxAcc); if (cnt > 0) { S.fxAcc -= cnt; fx.spawn(p.fx, autoPt.x + 34 * lay.s, autoPt.y - 46 * lay.s, autoPt.x, autoPt.y, cnt); }
  snd.start(p.tool === 'foam' ? 'foam' : p.fx === 'jet' ? 'jet' : p.tool);
  if (r0 > A.rmax) { AUTO = null; endApply(); snd.stop(); snd.ping(990); metrics(); hud(); moveHeld(); }
}

/* ---------- selecao de frasco ---------- */
function pick(id) {
  const p = byId[id]; if (!p) return;
  if (S.held && S.held.id === id) { drop(); return; }
  S.held = p; const h = $('#held'); h.src = 'assets/prod/' + p.img; h.style.display = 'block'; moveHeld(); cvGL.classList.add('tool'); snd.ping(660); hud();
}
function drop() { S.held = null; $('#held').style.display = 'none'; cvGL.classList.remove('tool'); endApply(); hud(); }
function moveHeld() {
  const h = $('#held'); if (!S.held) return; const hh = h.offsetHeight || 120;
  const q = AUTO ? autoPt : ptr; h.style.transformOrigin = '0 100%'; h.style.transform = `translate(${q.x + 8}px,${q.y - hh}px) rotate(24deg)`;
}

/* ---------- ficha ---------- */
let ficha = null; const fr = { rx: 0, ry: 0, tx: 0, ty: 0, raf: 0 };
function openFicha(id) {
  const p = byId[id]; ficha = p; const f = $('#ficha');
  $('#fImg').src = 'assets/prod/' + p.img; const i2 = $('#fImg2'); if (p.img2) { i2.src = 'assets/prod/' + p.img2; i2.style.display = 'block'; $('#fImg').style.width = '70%'; $('#fImg').style.left = '0'; } else { i2.style.display = 'none'; $('#fImg').style.width = ''; }
  $('#fTags').innerHTML = [p.cat, ...(p.tags || [])].map(t => `<span>${t}</span>`).join('');
  $('#fName').textContent = p.name; $('#fKind').textContent = p.kind; $('#fAbout').textContent = p.about;
  $('#fHow').innerHTML = p.how.length ? `<h4>Modo de uso (segundo o site)</h4><ol>${p.how.map(h => `<li>${h}</li>`).join('')}</ol>` : '';
  const kv = []; if (p.dil) kv.push(['Diluição', p.dil]); if (p.sizes) kv.push(['Tamanhos', p.sizes]); if (p.acc) kv.push(['Acessório', p.acc]); if (p.note) kv.push(['Observação', p.note]);
  $('#fKv').innerHTML = kv.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
  $('#fSim').textContent = 'Na simulação: ' + p.toolLabel + '. O efeito visual é ilustrativo do conceito; as informações acima vêm da página oficial do produto.';
  $('#fLink').href = p.url; $('#fPick').style.display = S.screen === 'wash' ? '' : 'none';
  f.hidden = false; requestAnimationFrame(() => f.classList.add('on')); fr.raf = requestAnimationFrame(ficha3d);
}
function closeFicha() { const f = $('#ficha'); f.classList.remove('on'); setTimeout(() => { f.hidden = true; }, 300); cancelAnimationFrame(fr.raf); ficha = null; }
function ficha3d(t) {
  if (!ficha) return; const st = $('#stage3d');
  fr.rx += (fr.tx - fr.rx) * .12; fr.ry += (fr.ty - fr.ry) * .12; const auto = Math.sin(t / 1400) * 12;
  st.style.transform = `rotateY(${fr.ry + auto}deg) rotateX(${fr.rx}deg)`; fr.raf = requestAnimationFrame(ficha3d);
}

/* ---------- telas ---------- */
function showScreen(n) {
  S.screen = n; ['choose', 'wash', 'result'].forEach(s => $('#' + s).classList.toggle('on', s === n));
  $('#dock').style.display = n === 'wash' ? '' : 'none'; $('#views').style.display = n === 'wash' ? '' : 'none';
  if (n !== 'wash') drop();
  if (car) { car.ctl.autoRotate = n === 'result'; car.ctl.autoRotateSpeed = .7; }
  S.dirty = true; hud();
}
function refreshChoose() {
  $$('#swatches button').forEach(b => b.classList.toggle('on', b.dataset.c === S.color));
  $('#colName').textContent = D.COLORS.find(c => c.code === S.color).name;
}
function buildChoose() {
  $('#swatches').innerHTML = D.COLORS.map(c => `<button data-c="${c.code}" title="${c.name}" style="background:${c.sw || c.hex}"></button>`).join('');
}
function enterWash() {
  if (!S.ready) { toast('O carro ainda está carregando.'); return; }
  resetAll(); showScreen('wash'); car.setView(0); S.show = 0; drawBG(); toast('Bem-vindo à baia. Pegue um frasco na prateleira.', 3500);
}
function resetAll() { if (!car || !car.ready) return; car.clearMasks(); initMirror(); metrics(); S.dirty = true; fx.p.length = 0; }
function goResult() {
  drop(); metrics(); setCompare(true); showScreen('result');
  $('#rClean').textContent = Math.round(M.clean * 100); $('#rGloss').textContent = Math.round(M.gloss * 100); $('#rUsed').textContent = M.used;
  const used = P.filter(p => (M.cov[p.id] || 0) >= .25);
  $('#kitList').innerHTML = used.length ? used.map(p => `<a class="kc" href="${p.url}" target="_blank" rel="noopener"><img src="assets/prod/${p.img}" alt=""><div><b>${p.name}</b><span>${p.kind}</span></div><i class="arr"></i></a>`).join('') : '<p class="note">Nenhum produto foi aplicado ainda. Volte à garagem e comece a lavagem.</p>';
  const t0 = performance.now(); const tick = () => { const k = clamp((performance.now() - t0) / 1100); S.show = k * k * (3 - 2 * k); drawBG(); S.dirty = true; if (k < 1) requestAnimationFrame(tick); }; tick();
  snd.ping(880); setTimeout(() => snd.ping(1175), 160);
}
function backToWash() { showScreen('wash'); setCompare(false); S.show = 0; drawBG(); }

/* ---------- antes/depois ---------- */
function updateCompareX() {
  const cm = $('#compare'); if (!car || !car.ready) return;
  const sb = car.screenBox(); cm.style.setProperty('--ct', Math.max(60, sb.y) + 'px'); cm.style.setProperty('--cb', Math.max(0, lay.H - sb.y - sb.h * .96) + 'px');
  if (!S.compare.x) S.compare.x = lay.W / 2; cm.style.left = S.compare.x + 'px';
}
function setCompare(on) {
  S.compare.on = on; const c = $('#compare'); c.classList.toggle('on', on); S.dirty = true; S.compare.x = lay.W / 2;
  if (on && !c.querySelector('span')) c.insertAdjacentHTML('beforeend', '<span class="l">Antes</span><span class="r">Depois</span>');
  updateCompareX(); $('#btnCompare').setAttribute('aria-pressed', on);
}

/* ---------- exportar / compartilhar ---------- */
async function renderPNG() {
  const EW = 1600, EH = 900, c = document.createElement('canvas'); c.width = EW; c.height = EH; const x = c.getContext('2d');
  window.drawGarage(x, EW, EH, { show: 1, logo: logoLarge });
  const cw = 780, chh = 560, R = car.R, cam = car.cam;
  const keep = { w: lay.W, h: lay.H, dpr: S.dpr, aspect: cam.aspect, ar: car.ctl.autoRotate };
  const s0 = car.sph();
  R.setPixelRatio(1); R.setSize(cw, chh, false); cam.aspect = cw / chh; cam.updateProjectionMatrix(); car.W = cw; car.H = chh;
  car.setSph(s0.az, s0.pol, car.dist() * 1.02);
  car.floor.visible = false;
  for (const [i, before] of [[0, true], [1, false]]) {
    R.setRenderTarget(null); R.clear(); car.U.uBefore.value = before ? 1 : 0; R.render(car.scene, cam);
    x.drawImage(R.domElement, 10 + i * 800, EH * .74 - chh * .80, cw, chh);
  }
  car.U.uBefore.value = 0; car.floor.visible = true; car.setSph(s0.az, s0.pol, s0.r);
  car.resize(keep.w, keep.h, keep.dpr); S.dirty = true;
  x.textAlign = 'left'; x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, EW, 92); x.drawImage(logoLarge, 40, 30, 190, 36.7);
  x.fillStyle = '#9fc0ff'; x.font = '800 15px "General Sans"'; x.letterSpacing = '6px'; x.fillText('GARAGEM', 250, 56); x.letterSpacing = '0px';
  x.fillStyle = '#fff'; x.font = '800 24px "General Sans"'; x.textAlign = 'right'; x.fillText('FUSCA · ' + D.COLORS.find(q => q.code === S.color).name.toUpperCase(), EW - 40, 58);
  x.textAlign = 'center';
  for (const [lab, cxp] of [['ANTES', 400], ['DEPOIS', 1200]]) { const w = lab === 'DEPOIS' ? 150 : 130; x.fillStyle = lab === 'DEPOIS' ? '#2864ff' : '#02142f'; x.fillRect(cxp - w / 2, 700, w, 36); x.fillStyle = '#fff'; x.font = '800 16px "General Sans"'; x.letterSpacing = '3px'; x.fillText(lab, cxp + 1, 724); x.letterSpacing = '0px'; }
  x.textAlign = 'left';
  const used = P.filter(p => (M.cov[p.id] || 0) >= .25).map(p => p.name);
  x.fillStyle = 'rgba(0,10,30,.78)'; x.fillRect(0, EH - 110, EW, 110);
  x.fillStyle = '#fff'; x.font = '800 20px "General Sans"'; x.fillText(`Limpeza ${Math.round(M.clean * 100)}%   Brilho ${Math.round(M.gloss * 100)}%   ${used.length} produtos`, 40, EH - 72);
  x.fillStyle = '#b4c8e8'; x.font = '500 14px "General Sans"'; wrap(x, used.join(' · ') || 'Nenhum produto aplicado', 40, EH - 46, EW - 80, 18);
  x.fillStyle = '#8fa9d0'; x.font = '500 12px "General Sans"'; x.fillText(D.FOOT + ' ' + D.CREDIT, 40, EH - 14);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
function wrap(x, text, px, py, mw, lh) { let l = ''; for (const w of text.split(' ')) { const t = l + w + ' '; if (x.measureText(t).width > mw && l) { x.fillText(l, px, py); py += lh; l = w + ' '; } else l = t; } x.fillText(l, px, py); }
async function download() { const b = await renderPNG(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'garagem-vonixx-antes-depois.png'; a.click(); toast('Imagem antes/depois baixada.'); }
async function share() {
  const b = await renderPNG(); const file = new File([b], 'garagem-vonixx-antes-depois.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'Garagem Vonixx', text: 'Meu detalhamento na Garagem Vonixx (conceito de design).' }); return; } } catch (e) { }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'garagem-vonixx-antes-depois.png'; a.click(); toast('Compartilhamento não disponível neste navegador: a imagem foi baixada.');
}

/* ---------- eventos ---------- */
function bind() {
  window.addEventListener('resize', layout);
  window.addEventListener('pointermove', e => {
    ptr.x = e.clientX; ptr.y = e.clientY; if (S.held) moveHeld();
    if (car && car.ready) { const sb = car.screenBox(); ptr.over = e.clientX >= sb.x && e.clientX <= sb.x + sb.w && e.clientY >= sb.y && e.clientY <= sb.y + sb.h; }
    if (S.cmpDrag) { S.compare.x = clamp(e.clientX, 4, lay.W - 4); updateCompareX(); S.dirty = true; }
    if (S.tap && Math.hypot(e.clientX - S.tap.x, e.clientY - S.tap.y) >= 12) { S.brushing = true; }
  });
  /* captura antes do OrbitControls: com frasco na mao e clicando no carro, aplica em vez de girar */
  cvGL.addEventListener('pointerdown', e => {
    if (e.button === 2) { drop(); return; }
    ptr.x = e.clientX; ptr.y = e.clientY;
    if (S.held && S.screen === 'wash' && !AUTO) {
      const h = car.hit(e.clientX, e.clientY);
      if (h) { car.ctl.enabled = false; S.tap = { x: e.clientX, y: e.clientY, t: performance.now(), h }; ptr.lastHit = null; cvGL.setPointerCapture(e.pointerId); return; }
    }
    cvGL.classList.add('drag');
  }, { capture: true });
  const up = e => {
    if (S.tap && e.type === 'pointerup' && !S.brushing && performance.now() - S.tap.t < 600) startAuto(S.held, e.shiftKey, S.tap.h);
    S.tap = null; S.brushing = false; ptr.lastHit = null; car && (car.ctl.enabled = true); cvGL.classList.remove('drag');
  };
  cvGL.addEventListener('pointerup', up); cvGL.addEventListener('pointercancel', up);
  cvGL.addEventListener('contextmenu', e => e.preventDefault());
  $('#compare .handle').addEventListener('pointerdown', e => { S.cmpDrag = true; e.target.setPointerCapture?.(e.pointerId); e.stopPropagation(); });
  window.addEventListener('pointerup', () => { S.cmpDrag = false; });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (ficha) closeFicha(); else drop(); }
    if ((e.key === ' ' || e.key === 'Enter') && S.screen === 'wash' && S.held && !ficha && document.activeElement?.tagName !== 'BUTTON') { startAuto(S.held, e.shiftKey); e.preventDefault(); }
    if ((S.screen === 'wash' || S.screen === 'result') && car && car.ready) { if (e.key === 'ArrowRight' || e.key === 'd') goView(1); if (e.key === 'ArrowLeft' || e.key === 'a') goView(-1); }
  });
  $('#shelf').addEventListener('pointerdown', e => {
    const inf = e.target.closest('.i'); if (inf) { openFicha(inf.dataset.info); e.stopPropagation(); return; }
    const it = e.target.closest('.it'); if (it) { e.preventDefault(); pick(it.dataset.id); }
  });
  $('#shelf').addEventListener('keydown', e => { if (e.key === 'Enter') { const it = e.target.closest('.it'); if (it) pick(it.dataset.id); } });
  $('#shelf').addEventListener('dblclick', e => { const it = e.target.closest('.it'); if (it) openFicha(it.dataset.id); });
  $('#fClose').onclick = closeFicha; $('#ficha').addEventListener('pointerdown', e => { if (e.target.id === 'ficha') closeFicha(); });
  $('#ficha .fl').addEventListener('pointermove', e => { const b = e.currentTarget.getBoundingClientRect(); fr.ty = ((e.clientX - b.left) / b.width - .5) * 50; fr.tx = -((e.clientY - b.top) / b.height - .5) * 28; });
  $('#fPick').onclick = () => { const id = ficha.id; closeFicha(); pick(id); };
  $('#swatches').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.c !== S.color) setColor(b.dataset.c); });
  $('#btnEnter').onclick = enterWash;
  $('#vPrev').onclick = () => goView(-1); $('#vNext').onclick = () => goView(1);
  $('#vDots').addEventListener('click', e => { const b = e.target.closest('.vd'); if (b) car.setView(+b.dataset.k); });
  $('#btnCompare').onclick = () => setCompare(!S.compare.on);
  $('#btnHover').onclick = e => { S.hoverApply = !S.hoverApply; e.currentTarget.setAttribute('aria-pressed', S.hoverApply); };
  $('#btnReset').onclick = () => { resetAll(); toast('O carro voltou a ficar sujo.'); };
  $('#btnFinish').onclick = goResult;
  $('#btnApply').onclick = () => { if (!S.held) { toast('Pegue um frasco na prateleira e clique em Aplicar produto.'); return; } startAuto(S.held, false); };
  $('#btnAll').onclick = () => { if (!S.held) { toast('Pegue um frasco na prateleira primeiro.'); return; } startAuto(S.held, true); };
  $('#btnSound').onclick = e => { snd.on = !snd.on; e.currentTarget.setAttribute('aria-pressed', snd.on); e.currentTarget.querySelector('span').textContent = snd.on ? 'Som ligado' : 'Som desligado'; if (snd.on) { snd.init(); snd.ping(740); } else snd.stop(); };
  $('#btnPng').onclick = download; $('#btnShare').onclick = share;
  $('#btnBack').onclick = backToWash; $('#btnAgain').onclick = () => { setCompare(false); S.show = 0; drawBG(); showScreen('choose'); resetAll(); car.setView(0); };
}
function goView(d) { const n = car.views().length; car.setView((car.nearestView() + d + n) % n); }

/* ---------- laco principal ---------- */
let last = performance.now(), mT = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; S.t += dt;
  if (car && (car.ready || car.preview)) {
    if (car.update(dt)) S.dirty = true;
    if (car.ready) { if (AUTO) runAuto(dt); applyTool(dt); }
    if (S.dirty) { S.dirty = false; car.render(S.compare.on ? S.compare.x : null); if (S.compare.on) updateCompareX(); }
  }
  fx.update(dt);
  const hasFx = fx.p.length > 0 || S.held || AUTO;
  if (hasFx || S.fxWas) drawFX(); S.fxWas = hasFx;
  if (S.screen !== 'splash' && (mT += dt) > .25) { mT = 0; if (S.ready) { metrics(); if (S.screen === 'wash') hud(); } }
  requestAnimationFrame(loop);
}
function drawFX() {
  fx.draw(S.t, false);
  if (S.held && S.screen === 'wash' && ptr.over && !AUTO) {
    const c = fx.ctx, r = 26 * lay.s; c.save(); c.strokeStyle = S.brushing ? 'rgba(127,180,255,.95)' : 'rgba(255,255,255,.55)'; c.lineWidth = 1.5; c.setLineDash([6, 6]); c.beginPath(); c.arc(ptr.x, ptr.y, r, 0, 7); c.stroke(); c.restore();
  }
}

/* ---------- inicio ---------- */
async function init() {
  fx = new window.VXFX(cvFX);
  car = new Car3D(cvGL);
  buildChoose(); buildSteps(); buildShelf(); bind(); layout(); buildViews(); enterState();
  $('#dock').style.display = 'none'; $('#views').style.display = 'none';
  requestAnimationFrame(loop);
  try { await loadCar(); } catch (e) { console.warn(e); $('#loadTxt').textContent = 'Não foi possível carregar o modelo 3D.'; }
}
window.__vx = {
  S, M, get car() { return car; }, pick, drop, enterWash, goResult, backToWash, setColor, openFicha, closeFicha, setCompare, metrics, hud, layout,
  tap(id, all) { const p = byId[id]; if (S.held?.id !== id) pick(id); startAuto(p, !!all); }, get auto() { return !!AUTO; }, reset: resetAll, ptr,
  view(i) { car.setView(i, true); S.dirty = true; }, zoneAvg: (ci, z) => zoneAvg(ci, z)
};
/* splash (3 s) e controlado por um script inline no index.html; aqui so troca a tela */
function afterSplash() { if (S.screen === 'splash') showScreen('choose'); coachUpdate(); }
if (window.__splashDone) afterSplash(); else window.__onSplash = afterSplash;
init();
