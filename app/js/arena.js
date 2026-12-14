/* Garagem 3D do jogo: motor do simulador (Car3D) dentro do estudio, aplicando um produto por vez em frente que varre o carro. */
import { Car3D } from '../../js/car3d.js';
import { buildStudio } from './studio.js';
import * as THREE from 'three';

const RATE = 10, AMOUNT = 3.6;
/* onde cada produto vai (o que nao esta aqui vai na pintura toda) */
const TARGET = { 'v-floc': 'wash', 'v-mol': 'wash', 'toalha-maxx': 'wash', delet: 'wheels', rexer: 'wheels', shiny: 'wheels', 'sinergy-wheel': 'rims', focus: 'glass', glazy: 'glass', restaurax: 'plastic' };
/* produtos sem efeito proprio no motor usam o efeito de um parecido */
const VISUAL = { rexer: 'shiny', 'sinergy-wheel': 'delet', focus: 'glazy', 'v-cut': 'vpolish', 'v-paint': 'vpolish' };
const wrap = d => { d = ((d + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return d > Math.PI - .01 ? d - 2 * Math.PI : d; };
const ease = k => k * k * (3 - 2 * k);
const FXR = { jet: 120, foam: 70, suds: 40, spray: 60, purple: 60, lube: 30, wipe: 40, polish: 55, wax: 26, dirtfoam: 50 };
/* Porsche 911: cada material do modelo pertence a uma zona (pintura, borracha/plastico, metal, vidro ou interior) */
const ZONES = { SMI_1228010001_002: 'paint', SMI_Tyre1: 'rubber', SMI_Exhaust1: 'rubber', SMI_Rim1: 'metal', SMI_Brake1: 'metal', SMI_Mirror1: 'metal', SMI_Logo1: 'metal', SMI_Glass1: 'glass', SMI_Glass_Light1: 'glass', SMI_Glass_006: 'glass' };
const MODEL = { url: '../models/porsche.glb', zoneOf: name => ZONES[name] || 'other', paint: '#c9ccd2' };
export const CLEAN = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
const VIEWS = { hero: [-2.45, 1.47], side: [-1.62, 1.48], rear: [-.7, 1.46], front: [-2.95, 1.48] };

export class Arena {
  constructor() {
    this.cvGL = document.getElementById('gl'); this.cvFX = document.getElementById('fx');
    this.fx = new window.VXFX(this.cvFX); this.car = null; this.job = null; this.dirty = true; this.t = 0; this.last = performance.now();
    this.region = null; this.hidden = false; this.W = innerWidth; this.H = innerHeight; this.dpr = 1;
    window.addEventListener('resize', () => this.resize());
    const app = document.getElementById('app'), mk = (id, html) => { const e = document.createElement('div'); e.id = id; e.innerHTML = html; e.hidden = true; app.appendChild(e); return e; };
    this.tag = mk('spot', '<b></b><small></small>'); this.ret = mk('ret', '<i></i>');
  }
  async init(onProg) {
    const car = new Car3D(this.cvGL); car.zoneOf = MODEL.zoneOf; car.defaultPaint = MODEL.paint;
    car.dist = () => { const a = car.cam.aspect, t = Math.tan(car.cam.fov * Math.PI / 360); return Math.max(a < 1 ? 9 : 10.5, 2.2 / (t * a)); };
    car.views = () => Object.values(VIEWS).map(([az, pol]) => ({ az, pol: pol + (car.cam.aspect > 1 ? .045 : 0) }));
    car.cam.fov = innerWidth < innerHeight ? 40 : 30;
    car.resize(innerWidth, innerHeight, 1);
    await car.load(MODEL.url, onProg);
    try { await document.fonts.load('italic 900 100px "Barlow Condensed"'); } catch (e) { }
    this.studio = buildStudio(car.scene, car.R, () => { this.dirty = true; });
    car.scene.environment = this.studio.env;
    Object.assign(car.ctl, { minPolarAngle: 1.16, maxPolarAngle: 1.54, enableZoom: true, zoomSpeed: .9 });
    /* o estudio nao entra no passe de reflexo (o piso taparia o carro espelhado) */
    const refl = car.renderRefl.bind(car);
    car.renderRefl = () => {
      if (this.hidden) return;
      const v = this.studio.group.visible; this.studio.group.visible = false; refl(); this.studio.group.visible = v;
    };
    car.ctl.addEventListener('change', () => { this.dirty = true; });
    this.car = car; this.findWheels(); this.resize();
    requestAnimationFrame(n => this.loop(n));
  }
  resize() {
    this.W = innerWidth; this.H = document.getElementById('app').clientHeight || innerHeight; this.dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    this.fx.resize(this.W, this.H, this.dpr);
    if (!this.car) return;
    this.car.cam.fov = this.W < this.H ? 40 : 30;
    /* o resize do motor limita a distancia; aqui o jogador pode aproximar bem mais, entao preserva o zoom dele */
    const car = this.car, before = car.ready && !this.job ? car.sph() : null;
    car.resize(this.W, this.H, this.dpr);
    const d = car.dist(); car.ctl.minDistance = d * .3; car.ctl.maxDistance = d * 1.15;
    if (before) car.setSph(before.az, before.pol, Math.min(Math.max(before.r, d * .3), d * 1.15));
    this.frame(); this.dirty = true;
  }
  /* centraliza o carro na area livre da tela atual */
  frame() {
    const car = this.car; if (!car) return;
    const r = (this.region && this.region()) || { top: this.H * .2, bot: this.H * .75 };
    const dx = (r.dx || 0), dy = (r.top + r.bot) / 2 - this.H / 2;
    car.cam.setViewOffset(this.W, this.H, -dx, -dy, this.W, this.H);
    car.cam.updateProjectionMatrix(); this.dirty = true;
  }
  /* estado do carro em exibicao */
  show({ dirt = CLEAN, paint = null, view = 'hero', word = '', color, spin = false, fly = false } = {}) {
    const car = this.car; if (!car) return;
    this.endTour(); this.fx.p.length = 0; this.showCar(true); car.U.uFoamGate.value = 0;
    car.clearMasks(dirt); car.setPaint(paint);
    car.setView(Math.max(0, Object.keys(VIEWS).indexOf(view)), !fly);
    car.ctl.autoRotate = spin; car.ctl.autoRotateSpeed = .55;
    this.studio.setWord(word, color); this.frame();
  }
  /* so o estudio (fases de interior usam fotos) */
  empty(word = '', color) { if (!this.car) return; this.endTour(); this.fx.p.length = 0; this.showCar(false); this.car.ctl.autoRotate = false; this.studio.setWord(word, color); this.frame(); }
  showCar(v) { const c = this.car; this.hidden = !v; c.root.visible = v; c.shadow.visible = v; c.floor.visible = v; this.dirty = true; }
  word(text, color) { if (!this.car) return; this.studio.setWord(text, color); this.dirty = true; }
  clean() { if (this.car) { this.car.clearMasks(CLEAN); this.dirty = true; } }

  /* miniatura do carro para os cartoes da garagem */
  thumb(dirt, paint) {
    const car = this.car, s = car.sph(), wv = this.studio.word.visible;
    car.clearMasks(dirt); car.setPaint(paint); car.cam.clearViewOffset(); car.setSph(-2.7, 1.43, car.dist());
    this.studio.update(car.cam, car.ctl.target); this.studio.word.visible = false; car.render(null);
    const b = car.screenBox(), k = this.cvGL.width / this.W;
    const w = b.w * 1.04, h = w * .64, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const c = document.createElement('canvas'); c.width = 260; c.height = 166;
    c.getContext('2d').drawImage(this.cvGL, (cx - w / 2) * k, (cy - h / 2) * k, w * k, h * k, 0, 0, 260, 166);
    car.setSph(s.az, s.pol, s.r); this.studio.word.visible = wv; this.frame();
    return c.toDataURL('image/jpeg', .85);
  }

  /* centro de cada roda, na ordem do passeio: dianteira e traseira de um lado, traseira e dianteira do outro */
  findWheels() {
    const b = [0, 1, 2, 3].map(() => new THREE.Box3()), v = new THREE.Vector3();
    for (const o of this.car.meshes) {
      if (!/Tyre/i.test(o.userData.mat)) continue;
      const P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); b[v.x < 0 ? (v.z < 0 ? 0 : 1) : (v.z > 0 ? 2 : 3)].expandByPoint(v); }
    }
    this.wheels = b.map((x, i) => { const c = x.getCenter(new THREE.Vector3()); c.x = i < 2 ? x.min.x : x.max.x; return c; });
  }
  /* as pecas do carro. Cada uma tem a sua caixa; as da pintura dividem o carro sem sobrar nem repetir */
  parts(list) {
    const b = this.car.box, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), far = 3;
    const [fw, , , rw] = [this.wheels[0].z, 0, 0, this.wheels[1].z];
    /* axis/dir: para onde o preenchimento anda (de cima para baixo nas laterais, da frente para tras em cima) */
    const P = (label, x0, x1, y0, y1, z0, z1, az, pol, axis = 'y', dir = -1) => ({ label, box: new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1)), az, pol, axis, dir });
    const SX = .55, ZF = -1.62, ZA = -.62, ZB = .76, ZR = 1.62, L = -PI / 2, R = PI / 2;
    const all = {
      teto: P('Capota e vidros', -SX, SX, -far, far, ZA, ZB, PI, .72, 'z', 1),
      capo: P('Capô', -SX, SX, -far, far, ZF, ZA, PI, .92, 'z', 1),
      pcf: P('Para-choque dianteiro', -far, far, -far, far, -far, ZF, PI, 1.3),
      plfe: P('Para-lama dianteiro esquerdo', -far, -SX, -far, far, ZF, ZA, L - .25, 1.3),
      pe: P('Porta esquerda', -far, -SX, -far, far, ZA, ZB, L, 1.3),
      plte: P('Para-lama traseiro esquerdo', -far, -SX, -far, far, ZB, ZR, L + .25, 1.3),
      tampa: P('Tampa do motor', -SX, SX, -far, far, ZB, ZR, 0, .92, 'z', 1),
      pct: P('Para-choque traseiro', -far, far, -far, far, ZR, far, 0, 1.3),
      pltd: P('Para-lama traseiro direito', SX, far, -far, far, ZB, ZR, R - .25, 1.3),
      pd: P('Porta direita', SX, far, -far, far, ZA, ZB, R, 1.3),
      plfd: P('Para-lama dianteiro direito', SX, far, -far, far, ZF, ZA, R + .25, 1.3),
      /* vidros */
      parabrisa: P('Para-brisa', -.72, .72, .74, far, -1.0, -.2, PI, .95, 'x', 1),
      vidroE: P('Vidros do lado esquerdo', -far, -.45, .78, far, -.45, 1.0, L, 1.2, 'z', 1),
      vidroT: P('Vidro traseiro', -.6, .6, .78, far, .55, 1.35, 0, .95, 'x', 1),
      vidroD: P('Vidros do lado direito', .45, far, .78, far, -.45, 1.0, R, 1.2, 'z', -1),
      /* plasticos externos: so a parte baixa */
      grade: P('Grade e para-choque dianteiro', -far, far, -far, .47, -far, ZF + .1, PI, 1.35, 'x', 1),
      saiaE: P('Saia lateral esquerda', -far, -.6, -far, .34, fw + .42, rw - .42, L, 1.42, 'z', 1),
      difusor: P('Difusor e para-choque traseiro', -far, far, -far, .55, ZR - .1, far, 0, 1.35, 'x', 1),
      saiaD: P('Saia lateral direita', .6, far, -far, .34, fw + .42, rw - .42, R, 1.42, 'z', -1)
    };
    return list.map(k => all[k]);
  }
  wheelStops() {
    const PI = Math.PI, n = ['Pneu dianteiro esquerdo', 'Pneu traseiro esquerdo', 'Pneu traseiro direito', 'Pneu dianteiro direito'], az = [-PI / 2 - .34, -PI / 2 + .34, PI / 2 - .34, PI / 2 + .34];
    return this.wheels.map((p, i) => ({ label: n[i], wheel: p, az: az[i], pol: 1.45 }));
  }
  stops(target) {
    const wash = ['teto', 'capo', 'pcf', 'plfe', 'pe', 'plte', 'tampa', 'pct', 'pltd', 'pd', 'plfd'];
    if (target === 'wheels') return this.wheelStops();
    if (target === 'rims') return this.wheelStops().map(s => ({ ...s, label: s.label.replace('Pneu', 'Roda') }));
    if (target === 'glass') return this.parts(['parabrisa', 'vidroE', 'vidroT', 'vidroD']);
    if (target === 'plastic') return this.parts(['grade', 'saiaE', 'difusor', 'saiaD']);
    const paint = this.parts(wash.slice(1));
    if (target === 'paint') return paint;
    if (target === 'paint+wheels') return [...paint, ...this.stops('rims')];
    return this.parts(wash);
  }
  /* passeia com a camera pelo carro aplicando o produto peca por peca. Resolve quando termina. */
  sweep(simId, pid, phase) {
    if (!this.car || !this.car.ready) return Promise.resolve();
    const { p, target, jet } = this.prepare(simId, pid, phase);
    return new Promise(res => {
      const car = this.car, s = car.sph();
      const home = { az: s.az, pol: s.pol, r: s.r, tg: car.ctl.target.clone() };
      car.ctl.enabled = false; car.ctl.autoRotate = false;
      this.job = { p, target, stops: this.stops(target), i: 0, t: 0, fxAcc: 0, res, home, fast: jet || p.fx === 'wipe', cur: { ...home, tg: home.tg.clone() } };
      this.leg(this.job);
    });
  }
  /* qual efeito usar e onde ele vai; tambem limpa o que estiver em andamento */
  prepare(simId, pid, phase, where) {
    const own = simId && window.VX.byId[simId], like = !own && window.VX.byId[VISUAL[pid]];
    const p = own || like || { act: [], fx: 'spray', tool: 'spray' }, jet = simId === 'jet';
    /* o enxague repete o caminho do produto que acabou de ser aplicado */
    const target = where || (jet ? this.lastTarget || 'wash' : pid === 'izer' ? (phase === 4 ? 'rims' : 'paint+wheels') : TARGET[pid] || 'paint');
    this.lastTarget = target;
    this.endTour();
    if (!jet) this.car.U.uFoamGate.value = p.fx !== 'dirtfoam' ? 0 : target === 'rims' ? 2 : 1;
    return { p, target, jet };
  }

  /* ---------------- aplicacao manual ---------------- */
  inWheel(p) { return this.wheels.some(w => Math.hypot(p.y - w.y, p.z - w.z) < .38 && Math.abs(p.x - w.x) < .28); }
  /* este ponto (e o material dele) faz parte do alvo? */
  fits(target, p, z) {
    const h = this.car.size.y;
    switch (target) {
      case 'wash': return true;
      case 'paint': return z === 'paint';
      case 'paint+wheels': return z === 'paint' || (z !== 'rubber' && this.inWheel(p));
      case 'wheels': return z === 'rubber' && this.inWheel(p);
      case 'rims': return z !== 'paint' && z !== 'rubber' && z !== 'glass' && this.inWheel(p);
      case 'glass': return z === 'glass' && p.y > h * .62;
      case 'plastic': return z === 'rubber' && !this.inWheel(p) && p.y < h * .5;
      default: return true;
    }
  }
  /* o jogador passa o dedo no carro. Resolve 'done' (100%) ou 'auto' (pediu para concluir sozinho) */
  manual(simId, pid, phase, name, hud, where) {
    if (!this.car || !this.car.ready) return Promise.resolve('auto');
    const { p, target } = this.prepare(simId, pid, phase, where);
    const car = this.car, S = car.samples, stops = this.stops(target);
    const pts = [];
    for (let i = 0; i < S.N; i++) {
      const v = new THREE.Vector3(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]);
      const z = S.zone.glass[i] ? 'glass' : S.zone.rub[i] > .5 ? 'rubber' : S.zone.paint[i] > .5 ? 'paint' : 'metal';
      if (!this.fits(target, v, z)) continue;
      /* a que peca pertence (para dizer o que falta) */
      const at = stops.findIndex(st => st.wheel ? Math.hypot(v.y - st.wheel.y, v.z - st.wheel.z) < .38 && Math.abs(v.x - st.wheel.x) < .28 : st.box.containsPoint(v));
      pts.push({ v, at, on: false });
    }
    if (!pts.length) return Promise.resolve('auto');
    const R = { wash: .4, paint: .38, 'paint+wheels': .32, wheels: .2, rims: .2, glass: .28, plastic: .22 }[target];
    const WHERE = { wash: 'no carro todo', paint: 'só na pintura', 'paint+wheels': 'na pintura e nas rodas', wheels: 'só nos pneus', rims: 'só nas rodas', glass: 'só nos vidros', plastic: 'só nos plásticos de baixo' }[target];
    const HERE = { paint: 'na pintura', rubber: 'na borracha ou no plástico', metal: 'no metal', glass: 'no vidro', other: 'na capota ou no interior' };
    car.ctl.autoRotate = false;
    /* quanto precisa cobrir para valer 100% (ha pontos que o dedo nao alcanca) */
    const NEED = { wash: .84, paint: .84, 'paint+wheels': .8, wheels: .78, rims: .78, glass: .82, plastic: .75 }[target];
    return new Promise(res => {
      const cv = this.cvGL, ray = car.ray, v2 = new THREE.Vector2();
      const M = this.man = { p, target, pts, R, n: 0, pointer: null, down: null, last: null, fxAcc: 0, queue: [] };
      const locate = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      const cast = pt => { v2.set(pt.x / car.W * 2 - 1, -(pt.y / car.H) * 2 + 1); car.cam.updateMatrixWorld(); ray.setFromCamera(v2, car.cam); return ray.intersectObjects(car.meshes, false)[0]; };
      /* comecou em cima do carro: pinta. Comecou fora: gira a camera normalmente */
      const pd = e => {
        if (M.down != null) { up(); return; } /* segundo dedo: deixa a camera livre */
        const pt = locate(e); if (!cast(pt)) return;
        M.down = e.pointerId; M.pointer = pt; M.queue.push(pt); car.ctl.enabled = false;
      };
      /* guarda o caminho do dedo (inclusive entre um quadro e outro), preenchendo os saltos */
      const pm = e => {
        if (M.down !== e.pointerId) return;
        const to = locate(e), a = M.pointer || to, n = Math.min(12, Math.ceil(Math.hypot(to.x - a.x, to.y - a.y) / 34));
        for (let i = 1; i <= n; i++) M.queue.push({ x: a.x + (to.x - a.x) * i / n, y: a.y + (to.y - a.y) * i / n });
        if (M.queue.length > 48) M.queue.splice(0, M.queue.length - 48);
        M.pointer = to;
      };
      const up = () => { M.down = null; M.pointer = null; car.ctl.enabled = true; };
      cv.addEventListener('pointerdown', pd, { capture: true }); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
      M.stop = () => { cv.removeEventListener('pointerdown', pd, { capture: true }); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); car.ctl.enabled = true; this.ret.hidden = true; this.ret.classList.remove('bad'); };
      const missing = () => {
        let best = null, frac = .15;
        stops.forEach((st, i) => { let t = 0, m = 0; for (const q of pts) if (q.at === i) { t++; if (!q.on) m++; } if (t > 5 && m / t > frac) { frac = m / t; best = st.label; } });
        return best ? 'Falta: ' + best : 'Continue passando ' + WHERE + '.';
      };
      const complete = () => {
        M.stop(); this.man = null;
        /* acerta as sobras para o efeito ficar uniforme */
        for (const st of stops) {
          const shape = st.wheel ? { c: st.wheel, r1: target === 'wheels' ? .37 : .3, cyl: true } : { box: st.box };
          car.stamp(p.act, shape, st.wheel ? 1.5 : 1);
          if (p.fx === 'dirtfoam') car.stamp([{ t: 1, d: [0, 0, 1.2, 0] }], shape, 1);
        }
        this.dirty = true; setTimeout(() => res('done'), 400);
      };
      /* chamado a cada quadro enquanto o dedo esta no carro */
      M.step = dt => {
        if (!M.queue.length && !M.pointer) { this.ret.hidden = true; M.last = null; return; }
        for (let i = Math.min(3, M.queue.length) || 1; i > 0 && this.man === M; i--) paintAt(M.queue.shift() || M.pointer, dt);
      };
      const paintAt = (pt, dt) => {
        if (!pt) return;
        const hit = cast(pt);
        if (!hit) { this.ret.hidden = true; return; }
        const at = hit.point, zone = hit.object.userData.zone || 'other', tol = Math.min(R * .4, .08);
        const good = this.fits(target, at, zone) || pts.some(q => q.v.distanceTo(at) < tol);
        const d = Math.round(Math.abs(car.project(at.clone().setY(at.y + R * .7)).y - car.project(at).y) * 2);
        this.ret.hidden = false; this.ret.classList.toggle('bad', !good);
        this.ret.style.left = pt.x + 'px'; this.ret.style.top = pt.y + 'px';
        this.ret.style.width = this.ret.style.height = d + 'px'; this.ret.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px';
        if (!good) { hud.wrong(name + ' vai ' + WHERE + '. Aqui você está ' + (HERE[zone] || 'fora da área') + '.'); M.last = null; return; }
        hud.ok();
        M.fxAcc += dt * (FXR[p.fx] || 40) * .8;
        const k = Math.floor(M.fxAcc); if (k > 0) { M.fxAcc -= k; this.fx.spawn(p.fx, pt.x + 36, pt.y - 58, pt.x, pt.y, k); }
        if (M.last && M.last.distanceTo(at) < R * .15) return;
        M.last = at.clone();
        const shape = { c: at, r0: -1, r1: R, soft: R * .45 };
        car.stamp(p.act, shape, 1.4);
        if (p.fx === 'dirtfoam') car.stamp([{ t: 1, d: [0, 0, 1.2, 0] }], shape, 1.4);
        for (const q of pts) if (!q.on && q.v.distanceTo(at) < R) { q.on = true; M.n++; }
        const pct = Math.min(100, Math.round(M.n / pts.length / NEED * 100));
        hud.set(pct, pct < 100 ? missing() : 'Pronto!');
        this.dirty = true;
        if (pct >= 100) complete();
      };
      hud.set(0, 'Passe o dedo ou o mouse ' + WHERE + '.');
      hud.onSkip = () => { this.endManual(); res('auto'); };
      hud.onView = k => {
        const s = car.sph(), d = car.dist();
        if (k === 'left' || k === 'right') car.flyTo(s.az + (k === 'left' ? -1 : 1) * Math.PI / 3, s.pol, s.r, .35);
        else car.setSph(s.az, s.pol, Math.min(d * 1.15, Math.max(d * .3, s.r * (k === 'in' ? .8 : 1.25))));
        this.dirty = true;
      };
    });
  }
  endManual() { if (!this.man) return; this.man.stop(); this.man = null; this.dirty = true; }

  /* prepara o voo ate a peca atual (ou a volta para a vista inicial) */
  leg(J) {
    const st = J.stops[J.i], from = { ...J.cur, tg: J.cur.tg.clone() }, portrait = this.car.cam.aspect < 1;
    let to = J.home;
    if (st) {
      const wheel = st.wheel, tg = wheel ? wheel.clone() : st.box.clone().intersect(this.car.box).getCenter(new THREE.Vector3());
      to = { az: st.az, pol: st.pol, tg, r: this.car.dist() * (wheel ? (portrait ? .42 : .3) : (portrait ? .62 : .46)) };
      st.tg = tg;
    }
    const da = wrap(to.az - from.az);
    Object.assign(J, { st, from, to, da, mode: 'fly', t: 0, dur: (J.fast ? .24 : .34) + Math.abs(da) * .1, done: null });
    this.tag.hidden = !st; this.ret.hidden = true;
    if (st) {
      this.tag.querySelector('b').textContent = st.label;
      this.tag.querySelector('small').textContent = (J.i + 1) + ' de ' + J.stops.length;
      const r = (this.region && this.region()) || { top: this.H * .2 };
      this.tag.style.top = Math.round(r.top + 6) + 'px'; this.tag.style.marginLeft = Math.round(r.dx || 0) + 'px';
    }
  }
  tour(J, dt) {
    const car = this.car; J.t += dt; this.dirty = true;
    if (J.mode === 'fly') {
      const k = ease(Math.min(1, J.t / J.dur)), A = J.from, B = J.to, c = J.cur;
      c.az = A.az + J.da * k; c.pol = A.pol + (B.pol - A.pol) * k; c.r = A.r + (B.r - A.r) * k; c.tg.lerpVectors(A.tg, B.tg, k);
      this.place(c);
      if (J.t >= J.dur) {
        if (!J.st) { const res = J.res; this.endTour(); res(); return; }
        J.mode = 'fill'; J.t = 0; this.ret.hidden = false;
      }
      return;
    }
    this.place(J.cur);
    const st = J.st, k = Math.min(1, J.t / (J.fast ? .34 : st.wheel ? .9 : .7)), point = st.tg.clone();
    if (st.wheel) {
      const shape = { c: st.wheel, r1: J.target === 'wheels' ? .37 : .3, cyl: true }, q = dt * RATE * .8;
      car.stamp(J.p.act, shape, q);
      /* limpador de pneu: a espuma aparece na borracha ate o enxague */
      if (J.p.fx === 'dirtfoam') car.stamp([{ t: 1, d: [0, 0, 1.2, 0] }], shape, q);
      const a = J.t * 9; point.y += Math.sin(a) * .22; point.z += Math.cos(a) * .22;
    } else {
      /* preenche a peca aos poucos: so a fatia nova recebe o produto */
      const ax = st.axis, lim = car.box.clone().expandByScalar(.1).intersect(st.box);
      const a = st.dir > 0 ? lim.min[ax] : lim.max[ax], z = st.dir > 0 ? lim.max[ax] : lim.min[ax], now = a + (z - a) * k;
      const before = J.done == null ? a - st.dir * .1 : J.done, edge = k >= 1 ? z + st.dir * .1 : now;
      const slab = st.box.clone(); slab.min[ax] = Math.max(st.box.min[ax], Math.min(before, edge)); slab.max[ax] = Math.min(st.box.max[ax], Math.max(before, edge));
      if (k >= 1) { if (st.dir > 0) slab.max[ax] = st.box.max[ax]; else slab.min[ax] = st.box.min[ax]; }
      if (J.done == null) { if (st.dir > 0) slab.min[ax] = st.box.min[ax]; else slab.max[ax] = st.box.max[ax]; }
      if (J.filled !== st || Math.abs(edge - before) > .001) car.stamp(J.p.act, { box: slab }, AMOUNT);
      J.done = edge; J.filled = st;
      point[ax] = now;
      if (ax === 'y') point.z += Math.sin(J.t * 14) * (lim.max.z - lim.min.z) * .3;
      else if (ax === 'z') point.x += Math.sin(J.t * 14) * .18;
      /* ponto na face visivel da peca */
      if (Math.abs(Math.sin(st.az)) > .8) point.x = Math.sign(Math.sin(st.az)) * car.box.max.x * .92;
    }
    car.cam.updateMatrixWorld();
    const q = car.project(point);
    const d = st.wheel ? Math.round(Math.abs(car.project(st.wheel.clone().setY(st.wheel.y + .36)).y - car.project(st.wheel).y) * 2) : 74;
    const at = st.wheel ? car.project(st.wheel) : q;
    this.ret.style.left = at.x + 'px'; this.ret.style.top = at.y + 'px';
    this.ret.style.width = this.ret.style.height = d + 'px'; this.ret.style.margin = (-d / 2) + 'px 0 0 ' + (-d / 2) + 'px';
    J.fxAcc += dt * 1.4 * (FXR[J.p.fx] || 40);
    const n = Math.floor(J.fxAcc); if (n > 0) { J.fxAcc -= n; this.fx.spawn(J.p.fx, q.x + 36, q.y - 58, q.x, q.y, n); }
    if (k >= 1) { J.i++; J.filled = null; this.leg(J); }
  }
  place(c) { const car = this.car, t = car.cam.position; t.set(c.tg.x + c.r * Math.sin(c.pol) * Math.sin(c.az), c.tg.y + c.r * Math.cos(c.pol), c.tg.z + c.r * Math.sin(c.pol) * Math.cos(c.az)); car.cam.lookAt(c.tg); }
  endTour() {
    this.endManual();
    this.tag.hidden = true; this.ret.hidden = true;
    const J = this.job; if (!J) return;
    this.job = null; this.car.ctl.enabled = true; this.car.setSph(J.home.az, J.home.pol, J.home.r); this.dirty = true;
  }
  celebrate() { if (!this.car) return; this.car.ctl.autoRotate = true; this.car.ctl.autoRotateSpeed = 1.1; this.dirty = true; }
  loop(now) {
    const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.t += dt;
    if (document.body.classList.contains('g3d') && this.car && this.car.ready) {
      if (this.job) this.tour(this.job, dt); else if (this.car.update(dt)) this.dirty = true;
      if (this.man) this.man.step(dt);
      if (this.dirty) { this.dirty = false; this.studio.update(this.car.cam, this.car.ctl.target); this.car.render(null); }
      this.fx.update(dt); if (this.fx.p.length || this.job) this.fx.draw(this.t, false); else if (this.fxWas) this.fx.draw(this.t, false);
      this.fxWas = this.fx.p.length > 0;
    }
    requestAnimationFrame(n => this.loop(n));
  }
}
