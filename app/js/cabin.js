/* Interior em 3D: a camera entra na cabine da Ram e os mesmos estados das fotos (po, sujeira, mancha, ressecado, espuma)
   viram parametros do shader. O que o jogador esfrega e marcado numa mascara 3D que passa do estado antigo para o novo. */
import * as THREE from 'three';
import { BENCH } from './detail.js';

export const CABIN = {
  leather: { where: 'no couro do banco', cam: [.36, 1.17, -.56], look: [-.34, .76, .02], fov: 66,
    carpet: { where: 'no carpete', cam: [0, .95, -.05], look: [0, .15, .45], fov: 90 } }, /* o Vertex e so para carpete: a camera desce para o piso */
  fabric: { where: 'no banco de trás', cam: [0, 1.2, -.08], look: [0, .72, .52], fov: 74 },
  dash: { where: 'no painel e nos plásticos', cam: [.04, 1.17, .02], look: [-.06, .9, -.76], fov: 74 }
};
const CLEAN = { dust: 0, grime: 0, stain: 0, dry: 0, foam: 0 };
const WIPE = [{ t: 4, d: [1.6, 0, 0, 0] }];
const CARPET_Y = .62; /* abaixo desta altura (m) e piso/carpete; acima, bancos e painel */

export class Cabin {
  constructor(arena) { this.a = arena; this.key = null; this.st = CLEAN; this.tok = 0; this.is3d = true; }
  get regions() { const B = BENCH[this.key]; return !!(B && B.regions); }
  /* carpete e bancos tem estado proprio (so nas fases com `regions`): `c` guarda o do carpete */
  uniforms(from, to) {
    const U = this.a.car.U, fc = from.c || from, tc = to.c || to;
    U.uCabA.value.set(from.dust, from.grime, from.stain, from.dry); U.uCabB.value.set(to.dust, to.grime, to.stain, to.dry);
    U.uCabC.value.set(fc.dust, fc.grime, fc.stain, fc.dry); U.uCabD.value.set(tc.dust, tc.grime, tc.stain, tc.dry);
    U.uCabF.value.set(from.foam, to.foam); U.uCabG.value.set(fc.foam, tc.foam); U.uCabY.value = this.regions ? CARPET_Y : -99; this.a.dirty = true;
  }
  stepState(st, d) {
    if (!this.regions) return Object.assign({}, st, d);
    const c0 = st.c || st, ns = Object.assign({}, st, d.s || {}); ns.c = Object.assign({}, c0, d.c || {}); return ns;
  }
  /* o passo atua no carpete ('c') ou nos bancos ('s') e a camera vai para la */
  view(i) {
    const B = BENCH[this.key]; this.reg = B.regions && B.steps[i] && B.steps[i].c ? 'c' : 's';
    const v = this.reg === 'c' ? CABIN[this.key].carpet : CABIN[this.key];
    if (this.a.cab !== v) { this.a.cab = v; this.a.cmap = null; this.a.cabinView(); this.a.resizeView(); }
    return v;
  }
  inReg(p) { return !this.regions || (p.y < CARPET_Y) === (this.reg === 'c'); }
  wipeReset() { this.a.car.clearMasks([0, 0, 0, 0, 0].map(() => [0, 0, 0, 0])); }
  next(i, last) { this.view(i); return last ? CLEAN : this.stepState(this.st, BENCH[this.key].steps[i] || {}); }
  /* entra na cabine depois de `done` passos */
  async set(key, done = 0, clean = false) {
    const t = ++this.tok; await this.a.use('ram'); if (t !== this.tok) return;
    const B = BENCH[key]; this.key = key;
    this.st = B.regions ? Object.assign({}, B.start, { c: Object.assign({}, B.startC || B.start) }) : Object.assign({}, B.start);
    for (const d of B.steps.slice(0, done)) this.st = this.stepState(this.st, d);
    if (clean) this.st = CLEAN;
    this.a.enterCabin(CABIN[key]); this.view(Math.min(done, B.steps.length - 1)); this.wipeReset(); this.uniforms(this.st, this.st);
  }
  /* pontos visiveis da superficie (grade na tela), para saber quanto ja foi limpo */
  points() {
    const pts = [];
    for (let j = 0; j < 11; j++) for (let i = 0; i < 18; i++) {
      const sx = .14 + .72 * i / 17, sy = .18 + .56 * j / 10, hit = this.a.cabinHit(sx * this.a.W, sy * this.a.H);
      if (hit && this.inReg(hit.point)) pts.push({ p: hit.point.clone(), sx, on: false });
    }
    return pts;
  }
  stamp(at, r = .15) { this.a.car.stamp(WIPE, { c: at, r0: -1, r1: r, soft: r * .5 }, 1); this.a.dirty = true; }
  commit(next) { this.st = next; this.wipeReset(); this.uniforms(next, next); }
  /* aplicacao automatica: uma passada da esquerda para a direita */
  async apply(i, last) {
    const next = this.next(i, last), t = ++this.tok, pts = this.points().sort((a, b) => a.sx - b.sx);
    this.wipeReset(); this.uniforms(this.st, next);
    const t0 = performance.now(); let n = 0;
    await new Promise(res => {
      const step = now => {
        if (t !== this.tok) return res();
        const k = Math.min(1, (now - t0) / 1600);
        while (n < pts.length && n < k * pts.length) this.stamp(pts[n++].p);
        if (k < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    if (t === this.tok) this.commit(next);
  }
  /* o jogador esfrega o interior com o dedo ou o mouse */
  manual(i, last, name, hud) {
    const a = this.a, cv = a.cvGL, next = this.next(i, last), pts = this.points(), where = (this.reg === 'c' ? CABIN[this.key].carpet : CABIN[this.key]).where;
    this.tok++; this.wipeReset(); this.uniforms(this.st, next);
    let n = 0, down = false, finish;
    const done = new Promise(res => { finish = res; });
    const rub = e => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = a.cabinHit(x, y);
      a.ret.hidden = !hit || !this.inReg(hit.point); if (a.ret.hidden) return;
      a.ret.style.left = e.clientX + 'px'; a.ret.style.top = e.clientY + 'px';
      a.ret.style.width = a.ret.style.height = '96px'; a.ret.style.margin = '-48px 0 0 -48px';
      this.stamp(hit.point);
      for (const q of pts) if (!q.on && q.p.distanceTo(hit.point) < .15) { q.on = true; n++; }
      const pct = Math.min(100, Math.round(n / Math.max(1, pts.length) / .8 * 100));
      hud.set(pct, pct < 100 ? 'Passe o dedo ou o mouse ' + where + '.' : 'Pronto!');
      if (pct >= 100) { stop(); this.commit(next); setTimeout(() => finish('done'), 350); }
    };
    const pd = e => { down = true; rub(e); }, pm = e => { if (down) rub(e); }, pu = () => { down = false; a.ret.hidden = true; };
    const stop = () => { cv.removeEventListener('pointerdown', pd); window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu); window.removeEventListener('pointercancel', pu); a.ret.hidden = true; a.painting = false; cv.style.cursor = ''; };
    a.painting = true; cv.style.cursor = 'crosshair';
    cv.addEventListener('pointerdown', pd); window.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu); window.addEventListener('pointercancel', pu);
    hud.set(0, 'Passe o dedo ou o mouse ' + where + '.');
    hud.onSkip = () => { stop(); this.wipeReset(); this.uniforms(this.st, this.st); finish('auto'); };
    return { done, cancel: stop };
  }
}
