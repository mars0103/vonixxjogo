/* Showroom Vonixx em 3D: paredes azuis, parede de onix retroiluminada com a logo cromada, teto azul com spots e frisos de LED,
   piso modular cinza com faixas azuis e prateleiras com os produtos. Tudo com MeshBasic (barato no celular). */
import * as THREE from 'three';

const HALF = 10.5, H = 3.9;

const canvasTex = (w, h, draw, repeat) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
};
const basic = (o) => new THREE.MeshBasicMaterial(Object.assign({ toneMapped: false }, typeof o === 'number' ? { color: o } : o));
const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };
const plane = (w, h, mat) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* piso modular: placas com trama em losango, a direcao alterna de placa em placa */
function tileDraw(base, line, gap = 'rgba(0,0,0,.85)') {
  return (x, w) => {
    const q = w / 2;
    for (let i = 0; i < 4; i++) {
      const ox = (i % 2) * q, oy = (i >> 1) * q, flip = (i % 2) ^ (i >> 1);
      x.save(); x.beginPath(); x.rect(ox, oy, q, q); x.clip();
      x.fillStyle = base; x.fillRect(ox, oy, q, q);
      x.strokeStyle = line; x.lineWidth = 2.4;
      for (let k = -q; k < q * 2; k += 9) { x.beginPath(); if (flip) { x.moveTo(ox + k, oy); x.lineTo(ox + k + q, oy + q); } else { x.moveTo(ox + k, oy + q); x.lineTo(ox + k + q, oy); } x.stroke(); }
      x.restore();
      x.strokeStyle = gap; x.lineWidth = 4; x.strokeRect(ox, oy, q, q);
    }
  };
}

/* prateleiras com os produtos Vonixx (fotos) numa textura so por movel: barato no celular */
const SETS = [
  [['v-floc', 'v-mol', 'snow-foam-pro', 'hydrox-wash', 'v80'], ['delet', 'izer', 'strike', 'v-lub', 'glazy'], ['shiny', 'restaurax', 'hydrox-pro', 'v-polish', 'native']],
  [['izer', 'glazy', 'delet', 'strike', 'v-lub'], ['hydrox-pro', 'v-floc', 'restaurax', 'shiny', 'v80'], ['lavadora', 'v-mol', 'hydrox-wash', 'toalha', 'clay']]
];
function loadImg(src, then) { const i = new Image(); i.onload = () => then(i); i.src = src; return i; }

function shelfTextures(ready) {
  const W = 1680, Hh = 696;
  return SETS.map(rows => {
    const c = document.createElement('canvas'); c.width = W; c.height = Hh;
    const x = c.getContext('2d'), imgs = {};
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const draw = () => {
      x.fillStyle = '#0a1550'; x.fillRect(0, 0, W, Hh);
      rows.forEach((row, r) => {
        const base = 214 + r * 226;
        /* luz azul de LED atras dos frascos */
        const gr = x.createLinearGradient(0, base - 205, 0, base); gr.addColorStop(0, '#8fbaff'); gr.addColorStop(.4, '#2f63ee'); gr.addColorStop(1, '#16309a');
        x.fillStyle = gr; x.fillRect(16, base - 205, W - 32, 205);
        x.fillStyle = '#2a2d38'; x.fillRect(0, base, W, 16); x.fillStyle = '#5b95ff'; x.fillRect(0, base + 16, W, 5);
        const n = 13, step = (W - 60) / n;
        for (let i = 0; i < n; i++) {
          const im = imgs[row[Math.floor(i * row.length / n)]]; if (!im) continue;
          const k = Math.min(190 / im.height, (step - 8) / im.width), w = im.width * k, h = im.height * k;
          x.drawImage(im, 30 + i * step + (step - w) / 2, base - h, w, h);
        }
      });
      t.needsUpdate = true;
    };
    draw();
    new Set(rows.flat()).forEach(id => loadImg('../assets/prod/' + id + '.webp', i => { imgs[id] = i; draw(); ready(); }));
    return t;
  });
}

/* um movel: fundo e prateleiras com produtos */
function shelfUnit(shelf) {
  const g = new THREE.Group();
  g.add(box(7.2, 3.02, .1, basic(0x0a1550), 0, 1.56, 0));
  const p = plane(7, 2.9, basic({ map: shelf })); p.position.set(0, 1.56, .065); g.add(p);
  g.scale.setScalar(.74);
  return g;
}

/* brilho suave (neon, parede) */
const glowTex = canvasTex(128, 128, (x, w) => { const g = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(120,170,255,.95)'); g.addColorStop(.35, 'rgba(60,110,255,.45)'); g.addColorStop(1, 'rgba(20,60,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); });
const glow = (w, h, x, y, z, k = 1) => { const m = plane(w, h, basic({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: k })); m.position.set(x, y, z); return m; };

/* parede de onix azul retroiluminada, moldura cromada e logo em cromado escuro */
const OW = 2048, OH = 900;
function drawOnyx(c, logo) {
  const x = c.getContext('2d'), R = rng(7);
  x.clearRect(0, 0, OW, OH);
  const outer = [[150, 30], [1898, 30], [1700, 870], [348, 870]], inner = [[196, 48], [1852, 48], [1686, 852], [362, 852]];
  const path = pts => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); };
  path(outer); const ch = x.createLinearGradient(0, 0, OW, 0); ch.addColorStop(0, '#f4f7ff'); ch.addColorStop(.25, '#7d88a6'); ch.addColorStop(.5, '#dfe6f7'); ch.addColorStop(.75, '#6b7694'); ch.addColorStop(1, '#f1f4fc'); x.fillStyle = ch; x.fill();
  x.save(); path(inner); x.clip();
  const bg = x.createLinearGradient(0, 0, 0, OH); bg.addColorStop(0, '#1850f0'); bg.addColorStop(.5, '#3f95ff'); bg.addColorStop(1, '#1646e0'); x.fillStyle = bg; x.fillRect(0, 0, OW, OH);
  for (let i = 0; i < 160; i++) {
    const px = R() * OW, py = R() * OH, r = 50 + R() * 230, g = x.createRadialGradient(px, py, 0, px, py, r), lite = R() > .45;
    g.addColorStop(0, lite ? 'rgba(190,226,255,.3)' : 'rgba(10,40,200,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  x.lineCap = 'round'; x.lineJoin = 'round';
  const vein = (col, w, blur, a, n) => {
    x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = blur; x.globalAlpha = a;
    for (let i = 0; i < n; i++) {
      let px = R() * OW, py = R() * OH, ang = R() * Math.PI * 2; x.lineWidth = w * (.6 + R() * .9); x.beginPath(); x.moveTo(px, py);
      for (let s = 0; s < 14; s++) { ang += (R() - .5) * 1.5; px += Math.cos(ang) * (26 + R() * 50); py += Math.sin(ang) * (26 + R() * 50); x.lineTo(px, py); }
      x.stroke();
    }
    x.shadowBlur = 0; x.globalAlpha = 1;
  };
  vein('#07218a', 2.4, 0, .6, 34); vein('#e8872c', 7, 14, .55, 12); vein('#f39a40', 4.6, 10, 1, 30); vein('#ffd596', 1.8, 4, .9, 18);
  const hot = x.createRadialGradient(OW / 2, OH / 2, 80, OW / 2, OH / 2, OW * .5); hot.addColorStop(0, 'rgba(130,190,255,.3)'); hot.addColorStop(1, 'rgba(0,15,140,.3)'); x.fillStyle = hot; x.fillRect(0, 0, OW, OH);
  x.restore();
  if (!logo) return;
  const lw = 1240, lh = lw * 28 / 145, lx = (OW - lw) / 2, ly = (OH - lh) / 2 + 8;
  const L = document.createElement('canvas'); L.width = OW; L.height = OH; const l = L.getContext('2d');
  l.drawImage(logo, lx, ly, lw, lh);
  l.globalCompositeOperation = 'source-in';
  const fill = l.createLinearGradient(0, ly, 0, ly + lh); fill.addColorStop(0, '#0a1030'); fill.addColorStop(.45, '#2b3f86'); fill.addColorStop(.55, '#050816'); fill.addColorStop(1, '#16224f'); l.fillStyle = fill; l.fillRect(0, 0, OW, OH);
  l.globalCompositeOperation = 'source-atop'; const sh = l.createLinearGradient(lx, 0, lx + lw, 0);
  for (let i = 0; i <= 9; i++) { const a = i % 2 ? .0 : .5; sh.addColorStop(i / 9, `rgba(255,255,255,${a})`); } l.fillStyle = sh; l.globalAlpha = .55; l.fillRect(0, ly, OW, lh * .45); l.globalAlpha = 1;
  x.save(); x.shadowColor = '#2c7dff'; x.shadowBlur = 46; x.drawImage(L, 0, 0); x.shadowBlur = 20; x.drawImage(L, 0, 0); x.restore();
  x.drawImage(L, 0, 0);
}

/* janela do escritorio: vidro com luz quente e lustres */
function officeTex() {
  return canvasTex(512, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffc477'); g.addColorStop(1, '#ff9d3d'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { const px = 20 + (i * 37) % (w - 40), py = 24 + (i * 53) % 70; const gr = x.createRadialGradient(px, py, 0, px, py, 24); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = gr; x.fillRect(px - 24, py - 24, 48, 48); }
    x.fillStyle = 'rgba(40,20,10,.8)'; for (const cx of [90, 210, 330, 440]) { x.fillRect(cx, 172, 34, 8); x.fillRect(cx + 14, 180, 6, 40); x.beginPath(); x.arc(cx + 17, 160, 20, Math.PI, 0); x.fill(); }
    x.fillStyle = '#10141f'; for (const m of [0, 128, 256, 384, 508]) x.fillRect(m - 3, 0, 8, h); x.fillRect(0, 0, w, 6); x.fillRect(0, h - 8, w, 8);
  });
}

/* teto azul: spots embutidos em fileiras e frisos de LED brancos */
function ceilingTex() {
  return canvasTex(1536, 1536, (x, w) => {
    const c = w / 2, u = w / (HALF * 2);
    const bg = x.createRadialGradient(c, c, 0, c, c, w * .75); bg.addColorStop(0, '#1a48e8'); bg.addColorStop(.6, '#1236c8'); bg.addColorStop(1, '#0b249c'); x.fillStyle = bg; x.fillRect(0, 0, w, w);
    /* frisos duplos perto das paredes */
    x.strokeStyle = '#ffffff'; x.shadowColor = '#8ab4ff'; x.shadowBlur = 20;
    for (const [m, lw] of [[1.0, 9], [1.45, 5]]) { x.lineWidth = lw; x.strokeRect(m * u, m * u, w - 2 * m * u, w - 2 * m * u); }
    x.shadowBlur = 0;
    const spot = (px, py) => { const gr = x.createRadialGradient(px, py, 0, px, py, 26); gr.addColorStop(0, 'rgba(255,250,232,1)'); gr.addColorStop(.26, 'rgba(255,242,205,.95)'); gr.addColorStop(1, 'rgba(255,230,170,0)'); x.fillStyle = gr; x.beginPath(); x.arc(px, py, 26, 0, 7); x.fill(); };
    for (let px = -8.4; px <= 8.4; px += 1.2) for (let py = -8.4; py <= 8.4; py += 1.2) if (Math.abs(px) > 3.2 || Math.abs(py) > 3.6) spot(c + px * u, c + py * u);
  });
}

/* sanca do teto com o simbolo da Vonixx aceso, como no showroom */
function emblem(ready) {
  const g = new THREE.Group();
  const shape = pts => { const s = new THREE.Shape(); pts.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); return s; };
  const flat = (pts, color, y) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(shape(pts)), basic({ color, side: THREE.DoubleSide })); m.rotation.x = Math.PI / 2; m.position.y = y; g.add(m); return m; };
  const oct = k => [[-2.5 * k, -2.7 * k], [2.5 * k, -2.7 * k], [3.2 * k, -1.4 * k], [3.2 * k, 1.4 * k], [2.5 * k, 2.7 * k], [-2.5 * k, 2.7 * k], [-3.2 * k, 1.4 * k], [-3.2 * k, -1.4 * k]];
  flat(oct(1.07), 0x9fc4ff, H - .02); flat(oct(1), 0x06146e, H - .05);
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6 * 362 / 536), basic({ color: 0xf2f6ff, transparent: true, depthWrite: false }));
  mark.rotation.x = Math.PI / 2; mark.position.y = H - .08; mark.visible = false; g.add(mark);
  new THREE.TextureLoader().load('img/vx-capo.png', tx => { mark.material.alphaMap = tx; mark.material.needsUpdate = true; mark.visible = true; ready(); });
  return g;
}

/* ambiente para os reflexos da pintura: sala azul, spots e frisos brancos no teto, paineis de neon */
function makeEnv(renderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(22, 9, 22), new THREE.MeshBasicMaterial({ color: 0x051a70, side: THREE.BackSide }));
  room.position.y = 3.5; s.add(room);
  const white = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .96, .85).multiplyScalar(30) });
  const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(.11, 12), white, 150), d = new THREE.Object3D(); let n = 0;
  for (let r = -6; r <= 6; r++) for (let c = -6; c <= 6; c++) { const px = c * 1.6 + (r & 1) * .8, pz = r * 1.6; if (n >= 150 || Math.hypot(px / 5.2, pz / 3.4) < 1) continue; d.position.set(px, 7.9, pz); d.rotation.set(Math.PI / 2, 0, 0); d.updateMatrix(); dots.setMatrixAt(n++, d.matrix); }
  dots.count = n; s.add(dots);
  for (const [rx, rz, lw] of [[6.4, 4.4, .045], [7.3, 5.2, .035], [8.2, 6.0, .028]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1 - lw / 2, 1 + lw / 2, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(12), side: THREE.DoubleSide }));
    ring.rotation.x = Math.PI / 2; ring.scale.set(rx, rz, 1); ring.position.y = 7.85; s.add(ring);
  }
  const panel = (w, h, x, y, z, ry, col, k) => { const m = plane(w, h, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; s.add(m); };
  panel(7, 3, -10.8, 2.2, 0, Math.PI / 2, 0x2f84ff, 1.1);
  panel(7, 3, 10.8, 2.2, 0, Math.PI / 2, 0x2f84ff, 1.1);
  panel(7, 3, 0, 2.2, 10.8, 0, 0x2f84ff, 1.1);
  panel(7, 3, 0, 2.2, -10.8, 0, 0x2f84ff, 1.1);
  panel(.14, 3.4, -4.6, 2.2, -10.7, 0, 0x9cc8ff, 4); panel(.14, 3.4, 4.6, 2.2, -10.7, 0, 0x9cc8ff, 4);
  panel(.14, 3.4, -4.6, 2.2, 10.7, 0, 0x9cc8ff, 4); panel(.14, 3.4, 4.6, 2.2, 10.7, 0, 0x9cc8ff, 4);
  for (const x of [-3.2, 3.2]) { const m = plane(.14, 9, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2864ff).multiplyScalar(3) })); m.rotation.x = -Math.PI / 2; m.position.set(x, -.9, 0); s.add(m); }
  const pm = new THREE.PMREMGenerator(renderer); const tex = pm.fromScene(s, .006).texture; pm.dispose();
  return tex;
}

export function buildStudio(scene, renderer, ready = () => { }) {
  const g = new THREE.Group(); scene.add(g);
  const shelves = shelfTextures(ready);

  /* piso cinza com trama e faixas azuis vivas */
  const floor = plane(HALF * 4, HALF * 4, basic({ map: canvasTex(256, 256, tileDraw('#8d919d', '#d9dce4', 'rgba(30,34,48,.75)'), HALF * 4 / 1.6) }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.012; floor.renderOrder = -10; g.add(floor);
  const blueTex = canvasTex(256, 256, tileDraw('#1a38ff', '#6b8dff', 'rgba(0,10,80,.9)'));
  const one = new THREE.Group(), three = new THREE.Group(); g.add(one, three); three.visible = false;
  let lane = one;
  const strip = (w, d, x, z) => {
    const t = blueTex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 1.6, d / 1.6);
    const m = plane(w, d, basic({ map: t })); m.rotation.x = -Math.PI / 2; m.position.set(x, -.008, z); lane.add(m);
  };
  const B = .5;
  for (const x of [-4.3, -2.1, 2.1, 4.3]) strip(.8, 13, x, 0);
  /* vagas da fileira da frente da colecao (a de tras fica no palco) */
  lane = three;
  strip(9.6, B / 2, 0, .2); strip(9.6, B / 2, 0, -4.4);
  for (const x of [-4.55, -1.5, 1.5, 4.55]) strip(B / 2, 4.35, x, -2.1);
  const bays = v => { one.visible = !v; three.visible = v; };

  /* parede de onix (logo carrega depois) */
  const oc = document.createElement('canvas'); oc.width = OW; oc.height = OH; drawOnyx(oc, null);
  const onyxMap = new THREE.CanvasTexture(oc); onyxMap.colorSpace = THREE.SRGBColorSpace; onyxMap.anisotropy = 8;
  loadImg('../assets/brand/logo-vonixx.svg', i => { drawOnyx(oc, i); onyxMap.needsUpdate = true; ready(); });
  const office = officeTex();

  /* paredes azuis (some a que estiver entre a camera e o carro) */
  const wallTex = canvasTex(8, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1034c4'); gr.addColorStop(.5, '#2460ff'); gr.addColorStop(1, '#1848e4'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  const walls = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([nx, nz], i) => {
    const w = new THREE.Group();
    const p = plane(HALF * 2, H, basic({ map: wallTex })); p.position.y = H / 2; w.add(p);
    w.add(glow(13, 6.2, 0, 1.95, .02, .9));
    const on = plane(8.4, 8.4 * OH / OW, basic({ map: onyxMap, transparent: true })); on.position.set(0, 2.0, .05); w.add(on);
    for (const s of [-1, 1]) {
      w.add(box(.09, 3.5, .06, basic(0x8fbaff), s * 4.9, 1.85, .06)); w.add(glow(1.5, 4.6, s * 4.9, 1.85, .05, .8));
      const side = s < 0 && (i & 1) ? null : shelfUnit(shelves[(i + (s > 0 ? 1 : 0)) % 2]);
      if (side) { side.position.set(s * 7.75, 0, .06); w.add(side); }
    }
    if (i & 1) { w.add(box(5.5, 2.9, .12, basic(0x0b1233), -7.75, 1.75, .07)); const o = plane(5.3, 2.65, basic({ map: office })); o.position.set(-7.75, 1.75, .14); w.add(o); w.add(glow(7, 4.2, -7.75, 1.75, .04, .5)); }
    w.add(box(HALF * 2, .14, .06, basic(0x070b24), 0, .07, .04));
    w.add(box(HALF * 2, .05, .05, basic(0x5b95ff), 0, .2, .06));
    w.add(box(HALF * 2, .05, .05, basic(0xe6eeff), 0, H - .12, .05));
    w.position.set(nx * HALF, 0, nz * HALF); w.rotation.y = Math.atan2(-nx, -nz); w.userData.n = [nx, nz]; g.add(w); return w;
  });

  /* teto */
  const ceil = new THREE.Group(); g.add(ceil);
  const cp = plane(HALF * 2, HALF * 2, basic({ map: ceilingTex() })); cp.rotation.x = Math.PI / 2; cp.position.y = H; ceil.add(cp);
  const mark3d = emblem(ready); mark3d.position.z = .9; ceil.add(mark3d);

  /* palavra (so aparece o "LIMPO!" no fim da lavagem) */
  const wc = document.createElement('canvas'); wc.width = 2048; wc.height = 680;
  const wtex = new THREE.CanvasTexture(wc); wtex.colorSpace = THREE.SRGBColorSpace;
  const word = plane(1, 340 / 1024, basic({ map: wtex, transparent: true, depthWrite: false })); word.visible = false; word.renderOrder = 1; /* depois da parede de onix (0), senao ela cobre a palavra; antes dos vidros do carro (2) */ g.add(word);
  let last = '';
  function setWord(text, color = '#f4f5f7') {
    const key = text + color; if (key === last) return; last = key;
    const x = wc.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 2048, 680);
    if (!text) { word.visible = false; wtex.needsUpdate = true; return; }
    x.scale(2, 2);
    x.font = 'italic 900 300px "Barlow Condensed", "Arial Narrow", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const m = x.measureText(text).width, k = Math.min(1.35, 960 / m);
    const text2 = (fill, a) => { x.save(); x.translate(512, 180); x.scale(k, 1); x.globalAlpha = a; x.fillStyle = fill; x.fillText(text, 0, 0); x.restore(); };
    text2(color, 1);
    x.setTransform(1, 0, 0, 1, 0, 0);
    const dot = document.createElement('canvas'); dot.width = dot.height = 7; const d = dot.getContext('2d'); d.fillStyle = '#000'; d.fillRect(0, 0, 7, 1); d.fillRect(0, 0, 1, 7);
    x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .28; x.fillStyle = x.createPattern(dot, 'repeat'); x.fillRect(0, 0, 2048, 680); x.globalAlpha = 1;
    x.scale(2, 2); x.globalCompositeOperation = 'destination-over'; text2('#8b8f98', color === '#f4f5f7' ? 1 : 0); text2('#0c0d10', 1);
    x.shadowColor = 'rgba(0,0,0,.9)'; x.shadowBlur = 60; text2('#0c0d10', 1); x.shadowBlur = 0; x.globalCompositeOperation = 'source-over';
    wtex.needsUpdate = true; word.visible = true;
  }

  const dir = new THREE.Vector3(), up = new THREE.Vector3();
  function update(cam, target) {
    for (const w of walls) { const [nx, nz] = w.userData.n; w.visible = cam.position.x * nx + cam.position.z * nz < HALF - .6; }
    ceil.visible = cam.position.y < H - .2;
    if (word.visible || last) {
      dir.copy(target).sub(cam.position); dir.y = 0; dir.normalize();
      const back = 3.8;
      up.copy(target).addScaledVector(dir, back); up.y = target.y + 1.15;
      word.position.copy(up);
      const d = cam.position.distanceTo(word.position), vis = 2 * d * Math.tan(cam.fov * Math.PI / 360) * cam.aspect;
      const s = cam.aspect < 1 ? Math.min(vis * .96, 10) : Math.min(vis * .46, 7.5); word.scale.set(s, s, 1);
      word.lookAt(cam.position.x, word.position.y, cam.position.z);
    }
  }

  return { group: g, bays, word, setWord, update, env: makeEnv(renderer), redraw: () => { const k = last; last = ''; return k; } };
}
