/* Interior em 3D: a camera entra na cabine da Ram e os mesmos estados das fotos (po, sujeira, mancha, ressecado, espuma)
   viram parametros do shader. O que o jogador esfrega e marcado numa mascara 3D que passa do estado antigo para o novo. */
import * as THREE from 'three';
import { BENCH } from './detail.js';

export const CABIN = {
  leather: { where: 'no couro do banco', cam: [.36, 1.17, -.56], look: [-.34, .76, .02], fov: 66 },
  fabric: { where: 'no banco de trás', cam: [0, 1.2, -.08], look: [0, .72, .52], fov: 74 },
  dash: { where: 'no painel e nos plásticos', cam: [.04, 1.17, .02], look: [-.06, .9, -.76], fov: 74 }
};
const CLEAN = { dust: 0, grime: 0, stain: 0, dry: 0, foam: 0 };
const WIPE = [{ t: 4, d: [1.6, 0, 0, 0] }];

export class Cabin {
  constructor(arena) { this.a = arena; this.key = null; this.st = CLEAN; this.tok = 0; this.is3d = true; }
  uniforms(from, to) {
    const U = this.a.car.U;
    U.uCabA.value.set(from.dust, from.grime, from.stain, from.dry); U.uCabB.value.set(to.dust, to.grime, to.stain, to.dry);
    U.uCabF.value.set(from.foam, to.foam); this.a.dirty = true;
  }
  wipeReset() { this.a.car.clearMasks([0, 0, 0, 0, 0].map(() => [0, 0, 0, 0])); }
  next(i, last) { return last ? CLEAN : Object.assign({}, this.st, BENCH[this.key].steps[i] || {}); }
  /* entra na cabine depois de `done` passos */
  async set(key, done = 0, clean = false) {
    const t = ++this.tok; await this.a.use('ram'); if (t !== this.tok) return;
    const B = BENCH[key]; this.key = key;
    this.st = clean ? CLEAN : Object.assign({}, B.start, ...B.steps.slice(0, done));
    this.a.enterCabin(CABIN[key]); this.wipeReset(); this.uniforms(this.st, this.st);
  }
  /* pontos visiveis da superficie (grade na tela), para saber quanto ja foi limpo */
  points() {
    const pts = [];
    for (let j = 0; j < 11; j++) for (let i = 0; i < 18; i++) {
      const sx = .14 + .72 * i / 17, sy = .18 + .56 * j / 10, hit = this.a.cabinHit(sx * this.a.W, sy * this.a.H);
      if (hit) pts.push({ p: hit.point.clone(), sx, on: false });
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
    const a = this.a, cv = a.cvGL, next = this.next(i, last), pts = this.points(), where = CABIN[this.key].where;
    this.tok++; this.wipeReset(); this.uniforms(this.st, next);
    let n = 0, down = false, finish;
    const done = new Promise(res => { finish = res; });
    const rub = e => {
      const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, hit = a.cabinHit(x, y);
      a.ret.hidden = !hit; if (!hit) return;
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
