/* Bancada com foto real: a sujeira e desenhada por camadas sobre a foto limpa e cada passo remove as suas. */
const W = 800, H = 600;
const imgs = {};
export const imgKey = k => (BENCH[k] && BENCH[k].img) || k;
const load = key => imgs[key] || (imgs[key] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'img/' + imgKey(key) + '.webp'; }));

/* sujeira inicial e estado depois de cada passo (indices na ordem dos passos da fase) */
export const BENCH = {
  leather: { regions: true, start: { dust: .7, grime: 1, stain: .6, dry: 1, foam: 0 }, startC: { dust: 1, grime: 1, stain: 1, dry: .2, foam: 0 }, steps: [{ c: { foam: 1, grime: .25, stain: .3, dust: .1 } }, { s: { foam: 1, grime: .55, stain: .4, dust: .2 } }, { s: { foam: 0, grime: 0, stain: 0, dry: 0 } }] },
  fabric: { start: { dust: 1, grime: .7, stain: 1, dry: .4, foam: 0 }, steps: [{ dust: 0 }, { foam: 1, stain: .7 }, { stain: .15, grime: .2 }, { foam: 0, stain: 0, grime: 0, dry: 0 }] },
  dash: { start: { dust: 1, grime: .9, stain: .5, dry: 1, foam: 0 }, steps: [{ dust: .15 }, { foam: 1, grime: .4 }, { foam: 0, grime: 0, stain: 0, dust: 0 }, { dry: 0 }] },
  engine3: { img: 'engine', start: { dust: .9, grime: 1, stain: 1, dry: .9, foam: 0 }, steps: [{ foam: 1, grime: .5 }, { foam: 0, grime: .15, stain: .25, dust: 0 }, { foam: 0, dust: 0, stain: 0, grime: 0, dry: 0 }] },
  engine: { start: { dust: .9, grime: 1, stain: 1, dry: .9, foam: 0 }, steps: [{}, { foam: 1, grime: .6 }, { grime: .1, stain: .2, foam: .5 }, { foam: 0, dust: 0, stain: 0, grime: 0 }, { dry: 0 }] }
};

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function blob(x, cx, cy, r, color) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, color); g.addColorStop(.6, color.replace(/[\d.]+\)$/, m => (parseFloat(m) * .6) + ')')); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
}
let layers = null;
function makeLayers() {
  if (layers) return layers; seed = 7;
  const mk = draw => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d')); return c; };
  layers = {
    dust: mk(x => {
      for (let i = 0; i < 90; i++) blob(x, rnd() * W, H * (.25 + .75 * rnd()), 30 + rnd() * 90, 'rgba(186,164,128,0.16)');
      for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(${200 + rnd() * 40 | 0},${185 + rnd() * 35 | 0},150,${.25 + rnd() * .55})`; x.beginPath(); x.arc(rnd() * W, rnd() * H, rnd() * rnd() * 2.6 + .4, 0, 7); x.fill(); }
      x.lineWidth = 1; for (let i = 0; i < 90; i++) { const px = rnd() * W, py = rnd() * H; x.strokeStyle = 'rgba(222,212,190,.5)'; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + rnd() * 20 - 10, py + rnd() * 20 - 10, px + rnd() * 30 - 15, py + rnd() * 30 - 15); x.stroke(); }
    }),
    grime: mk(x => {
      for (let i = 0; i < 60; i++) { const cx = W * (.12 + .76 * rnd()), cy = H * (.2 + .75 * rnd()); for (let k = 0; k < 7; k++) blob(x, cx + rnd() * 70 - 35, cy + rnd() * 50 - 25, 14 + rnd() * 42, 'rgba(92,70,42,0.2)'); }
    }),
    stain: mk(x => {
      for (let i = 0; i < 15; i++) {
        const cx = W * (.2 + .6 * rnd()), cy = H * (.25 + .65 * rnd()), r = 18 + rnd() * 44;
        for (let k = 0; k < 9; k++) blob(x, cx + (rnd() - .5) * r, cy + (rnd() - .5) * r, r * (.45 + rnd() * .5), 'rgba(84,52,24,0.26)');
        x.strokeStyle = 'rgba(70,42,18,.45)'; x.lineWidth = 1.6; x.beginPath(); x.ellipse(cx, cy, r * .95, r * .7, rnd() * 3, 0, 7); x.stroke();
        for (let k = 0; k < 14; k++) blob(x, cx + (rnd() - .5) * r * 3.4, cy + (rnd() - .5) * r * 3.4, 2 + rnd() * 5, 'rgba(78,48,22,0.75)');
      }
    }),
    foam: mk(x => {
      for (let i = 0; i < 46; i++) {
        const cx = W * (.12 + .76 * rnd()), cy = H * (.18 + .7 * rnd());
        for (let k = 0; k < 46; k++) {
          const px = cx + (rnd() - .5) * 90 * (1 + rnd() * .4), py = cy + (rnd() - .5) * 56, r = 3 + rnd() * rnd() * 17;
          const g = x.createRadialGradient(px - r * .3, py - r * .3, r * .1, px, py, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.75, 'rgba(226,234,244,.8)'); g.addColorStop(1, 'rgba(190,205,224,.25)');
          x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
        }
      }
    })
  };
  return layers;
}

function paintState(x, img, st) {
  const L = makeLayers();
  x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  const k = Math.max(W / img.width, H / img.height);
  x.drawImage(img, (W - img.width * k) / 2, (H - img.height * k) / 2, img.width * k, img.height * k);
  if (st.dry > 0) { /* ressecado: sem cor, sem contraste */
    x.globalCompositeOperation = 'saturation'; x.globalAlpha = .85 * st.dry; x.fillStyle = '#808080'; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'screen'; x.globalAlpha = .13 * st.dry; x.fillStyle = '#b9ad9c'; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'source-over';
  }
  for (const n of ['grime', 'stain', 'dust', 'foam']) if (st[n] > 0) { x.globalAlpha = Math.min(1, st[n]); x.drawImage(L[n], 0, 0); }
  x.globalAlpha = 1;
}

export class Bench {
  constructor(canvas) { this.cv = canvas; canvas.width = W; canvas.height = H; this.x = canvas.getContext('2d'); this.a = document.createElement('canvas'); this.b = document.createElement('canvas'); for (const c of [this.a, this.b]) { c.width = W; c.height = H; } this.tok = 0; }
  /* mostra a fase `key` depois de `done` passos (sem animar) */
  async set(key, done = 0, clean = false) {
    const t = ++this.tok, img = await load(key); if (t !== this.tok) return;
    const B = BENCH[key]; this.key = key; this.img = img;
    this.st = clean ? { dust: 0, grime: 0, stain: 0, dry: 0, foam: 0 } : Object.assign({}, B.start, ...B.steps.slice(0, done));
    paintState(this.x, img, this.st);
  }
  /* imagens antes/depois do passo i, para a aplicacao manual; commit() grava o novo estado */
  pair(i, last) {
    const B = BENCH[this.key], next = last ? { dust: 0, grime: 0, stain: 0, dry: 0, foam: 0 } : Object.assign({}, this.st, B.steps[i] || {});
    paintState(this.a.getContext('2d'), this.img, this.st); paintState(this.b.getContext('2d'), this.img, next);
    this.tok++;
    return [this.a, this.b, () => { this.st = next; }];
  }
  /* aplica o passo i com uma varredura diagonal */
  async apply(i, last) {
    if (!this.img) await this.set(this.key, i);
    const B = BENCH[this.key], next = last ? { dust: 0, grime: 0, stain: 0, dry: 0, foam: 0 } : Object.assign({}, this.st, B.steps[i] || {});
    paintState(this.a.getContext('2d'), this.img, this.st); paintState(this.b.getContext('2d'), this.img, next); this.st = next;
    const t = ++this.tok, t0 = performance.now(), x = this.x, sk = 180;
    await new Promise(res => {
      const step = now => {
        if (t !== this.tok) return res();
        const k = Math.min(1, (now - t0) / 1100), p = -40 + (W + sk + 80) * (k * k * (3 - 2 * k));
        x.drawImage(this.a, 0, 0);
        x.save(); x.beginPath(); x.moveTo(-1, -1); x.lineTo(p, -1); x.lineTo(p - sk, H + 1); x.lineTo(-1, H + 1); x.closePath(); x.clip(); x.drawImage(this.b, 0, 0); x.restore();
        if (k < 1) { x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 5; x.shadowColor = '#fff'; x.shadowBlur = 24; x.beginPath(); x.moveTo(p, -10); x.lineTo(p - sk, H + 10); x.stroke(); x.shadowBlur = 0; requestAnimationFrame(step); }
        else { x.drawImage(this.b, 0, 0); res(); }
      };
      requestAnimationFrame(step);
    });
  }
}
