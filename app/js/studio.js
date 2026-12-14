/* Estudio de detalhamento em 3D: sala escura, teto com LEDs em colmeia, piso modular com retangulo azul,
   paredes com produtos e a palavra gigante pontilhada atras do carro. Tudo com MeshBasic (barato no celular). */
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

/* piso modular: placas escuras com trama em losango */
function tileDraw(base, line) {
  return (x, w) => {
    x.fillStyle = base; x.fillRect(0, 0, w, w);
    x.strokeStyle = line; x.lineWidth = 2;
    for (let k = -w; k < w * 2; k += 21.33) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + w, w); x.stroke(); x.beginPath(); x.moveTo(k, 0); x.lineTo(k - w, w); x.stroke(); }
    x.strokeStyle = 'rgba(0,0,0,.75)'; x.lineWidth = 6; x.strokeRect(0, 0, w, w);
  };
}

/* hexagonos de LED como barras instanciadas */
function hexBars(mat, y, sc = 1) {
  const R = 1.25 * sc, cells = [];
  const dx = Math.sqrt(3) * R, dz = 1.5 * R;
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
    const x = c * dx + (r & 1 ? dx / 2 : 0); if (Math.abs(x) > dx * 1.6) continue; cells.push([x, r * dz]);
  }
  const edges = new Map();
  for (const [cx, cz] of cells) for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3, b = a + Math.PI / 3;
    const p = [cx + R * Math.cos(a), cz + R * Math.sin(a)], q = [cx + R * Math.cos(b), cz + R * Math.sin(b)];
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    edges.set(mx.toFixed(1) + ',' + mz.toFixed(1), [mx, mz, Math.atan2(q[1] - p[1], q[0] - p[0])]);
  }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(R + .06, .05, .17), mat, edges.size);
  const d = new THREE.Object3D(); let i = 0;
  for (const [mx, mz, ang] of edges.values()) { d.position.set(mx, y, mz); d.rotation.set(0, -ang, 0); d.updateMatrix(); im.setMatrixAt(i++, d.matrix); }
  const g = new THREE.Group(); g.add(im);
  const fw = dx * 4.2 * 1, fd = dz * 5.6;
  for (const s of [-1, 1]) { g.add(box(fw, .06, .16, mat, 0, y, s * fd / 2)); g.add(box(.16, .06, fd, mat, s * fw / 2, y, 0)); }
  return g;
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
      x.fillStyle = '#0c0d11'; x.fillRect(0, 0, W, Hh);
      rows.forEach((row, r) => {
        const base = 214 + r * 226;
        /* luz de LED atras dos frascos */
        const gr = x.createLinearGradient(0, base - 205, 0, base); gr.addColorStop(0, '#aab4c8'); gr.addColorStop(.35, '#4a5061'); gr.addColorStop(1, '#232733');
        x.fillStyle = gr; x.fillRect(16, base - 205, W - 32, 205);
        x.fillStyle = '#3a3d46'; x.fillRect(0, base, W, 16); x.fillStyle = '#2864ff'; x.fillRect(0, base + 16, W, 4);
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

/* letreiro com a logo */
function logoTexture(ready) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 240;
  const x = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const back = () => { x.fillStyle = '#0c0d11'; x.fillRect(0, 0, 1024, 240); x.fillStyle = '#2864ff'; x.fillRect(0, 228, 1024, 12); };
  back();
  loadImg('../assets/brand/logo-vonixx.svg', i => { back(); const w = 880, h = w * 28 / 145; x.drawImage(i, (1024 - w) / 2, (228 - h) / 2, w, h); t.needsUpdate = true; ready(); });
  return t;
}

/* um movel: fundo, prateleiras com produtos e a logo em cima */
function shelfUnit(shelf, logo) {
  const g = new THREE.Group();
  g.add(box(7.2, 3.02, .1, basic(0x101116), 0, 1.56, 0));
  const p = plane(7, 2.9, basic({ map: shelf })); p.position.set(0, 1.56, .065); g.add(p);
  const l = plane(3.1, 3.1 * 240 / 1024, basic({ map: logo })); l.position.set(0, 3.47, .05); g.add(l);
  return g;
}

/* ambiente para os reflexos da pintura */
function makeEnv(renderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(22, 9, 22), new THREE.MeshBasicMaterial({ color: 0x26282e, side: THREE.BackSide }));
  room.position.y = 3.5; s.add(room);
  const hex = hexBars(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(14) }), 5.2, 1.35);
  s.add(hex);
  const panel = (w, h, x, y, z, ry, col, k) => { const m = plane(w, h, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.y = ry; s.add(m); };
  panel(7, 3, -10.8, 3, 2, Math.PI / 2, 0xffffff, 2.6);
  panel(7, 3, 10.8, 3, -2, Math.PI / 2, 0xdfe8ff, 1.8);
  panel(12, .5, 0, 2.2, 10.8, 0, 0xffffff, 3);
  panel(12, .5, 0, 2.2, -10.8, 0, 0xffffff, 2);
  for (const x of [-3.2, 3.2]) { const m = plane(.4, 9, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2864ff).multiplyScalar(2) })); m.rotation.x = -Math.PI / 2; m.position.set(x, -.9, 0); s.add(m); }
  const pm = new THREE.PMREMGenerator(renderer); const tex = pm.fromScene(s, .02).texture; pm.dispose();
  return tex;
}

export function buildStudio(scene, renderer, ready = () => { }) {
  const g = new THREE.Group(); scene.add(g);
  const shelves = shelfTextures(ready), logo = logoTexture(ready);

  /* piso */
  const floor = plane(HALF * 4, HALF * 4, basic({ map: canvasTex(128, 128, tileDraw('#141519', '#23252c'), 64) }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.012; floor.renderOrder = -10; g.add(floor);
  const redTex = canvasTex(128, 128, tileDraw('#1546c8', '#3f7bff'));
  const strip = (w, d, x, z) => {
    const t = redTex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / .8, d / .8);
    const m = plane(w, d, basic({ map: t })); m.rotation.x = -Math.PI / 2; m.position.set(x, -.008, z); g.add(m);
  };
  const RW = 4.8, RL = 7.2, B = .42;
  strip(RW, B, 0, RL / 2 - B / 2); strip(RW, B, 0, -RL / 2 + B / 2); strip(B, RL - B * 2, RW / 2 - B / 2, 0); strip(B, RL - B * 2, -RW / 2 + B / 2, 0);

  /* paredes (some a que estiver entre a camera e o carro) */
  const wallTex = canvasTex(8, 256, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#121317'); gr.addColorStop(.45, '#3b3d44'); gr.addColorStop(1, '#2a2c32'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  const walls = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([nx, nz], i) => {
    const w = new THREE.Group();
    const p = plane(HALF * 2, H, basic({ map: wallTex })); p.position.y = H / 2; w.add(p);
    for (const s of [-1, 1]) { const c = shelfUnit(shelves[(i + (s > 0 ? 1 : 0)) % 2], logo); c.position.set(s * 5.4, 0, .06); w.add(c); }
    const base = box(HALF * 2, .14, .06, basic(0x0a0a0c), 0, .07, .04); w.add(base);
    w.add(box(HALF * 2, .05, .05, basic(0x2864ff), 0, .2, .06));
    w.position.set(nx * HALF, 0, nz * HALF); w.rotation.y = Math.atan2(-nx, -nz); w.userData.n = [nx, nz]; g.add(w); return w;
  });

  /* teto */
  const ceil = new THREE.Group(); g.add(ceil);
  const grid = canvasTex(64, 64, (x, w) => { x.fillStyle = '#08090b'; x.fillRect(0, 0, w, w); x.strokeStyle = '#24262c'; x.lineWidth = 8; x.strokeRect(0, 0, w, w); }, 46);
  const cp = plane(HALF * 2, HALF * 2, basic({ map: grid })); cp.rotation.x = Math.PI / 2; cp.position.y = H; ceil.add(cp);
  ceil.add(hexBars(basic(0xffffff), H - .1, 1.15));

  /* palavra gigante */
  const wc = document.createElement('canvas'); wc.width = 2048; wc.height = 680;
  const wtex = new THREE.CanvasTexture(wc); wtex.colorSpace = THREE.SRGBColorSpace;
  const word = plane(1, 340 / 1024, basic({ map: wtex, transparent: true, depthWrite: false })); word.visible = false; word.renderOrder = -1; g.add(word);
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
    /* textura de painel de LED bem fina: so um risco leve entre os pontinhos */
    x.setTransform(1, 0, 0, 1, 0, 0);
    const dot = document.createElement('canvas'); dot.width = dot.height = 7; const d = dot.getContext('2d'); d.fillStyle = '#000'; d.fillRect(0, 0, 7, 1); d.fillRect(0, 0, 1, 7);
    x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .28; x.fillStyle = x.createPattern(dot, 'repeat'); x.fillRect(0, 0, 2048, 680); x.globalAlpha = 1;
    /* fundo sob as letras: a parede nao atravessa */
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

  return { group: g, word, setWord, update, env: makeEnv(renderer), redraw: () => { const k = last; last = ''; return k; } };
}
