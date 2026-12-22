/* Aplicacao manual: painel com barra de progresso e aviso de lugar errado, e a versao para as fotos do interior. */

/* painel da aplicacao. resolve `onSkip` quando o jogador pede para concluir sozinho */
export function manualHud(name, { bottom = 90, car = true, nozzle = false } = {}) {
  const el = document.createElement('div'); el.id = 'man';
  el.innerHTML = `<div class="mh"><b></b><em>0%</em></div><div class="mbar"><i></i></div><p></p>
    <div class="mbtns">${car ? '<button data-m="left" aria-label="Girar para a esquerda">◀ Girar</button><button data-m="right" aria-label="Girar para a direita">Girar ▶</button><button data-m="out" aria-label="Afastar">−</button><button data-m="in" aria-label="Aproximar">+</button>' : ''}${nozzle ? '<button data-m="nzm" aria-label="Bico mais fino">Bico −</button><button data-m="nzp" aria-label="Bico mais largo">Bico +</button>' : ''}<button data-m="skip">Concluir sozinho</button></div>`;
  el.querySelector('b').textContent = name;
  el.style.bottom = Math.max(8, Math.round(bottom)) + 'px';
  const warn = document.createElement('div'); warn.id = 'warn'; warn.setAttribute('role', 'alert'); warn.hidden = true;
  document.body.append(el, warn);
  let timer = 0;
  const hud = {
    el, onSkip: null, onView: null,
    hint(text) { el.querySelector('p').textContent = text; },
    set(pct, missing) {
      el.querySelector('em').textContent = pct + '%';
      el.querySelector('.mbar i').style.width = pct + '%';
      if (missing !== undefined) hud.hint(missing);
    },
    wrong(text) {
      warn.innerHTML = '<b>Lugar errado!</b><span></span>'; warn.querySelector('span').textContent = text;
      warn.hidden = false; clearTimeout(timer); timer = setTimeout(() => { warn.hidden = true; }, 2200);
    },
    ok() { warn.hidden = true; },
    close() { clearTimeout(timer); el.remove(); warn.remove(); }
  };
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    if (b.dataset.m === 'skip') hud.onSkip && hud.onSkip(); else hud.onView && hud.onView(b.dataset.m);
  });
  return hud;
}

/* ---------------- fotos do interior ---------------- */
/* area da superficie em cada foto (coordenadas da imagem 1100 x 825) */
const AREA = {
  leather: [[230, 0], [462, 0], [465, 90], [560, 140], [700, 350], [720, 420], [690, 540], [900, 500], [1000, 510], [1060, 590], [1040, 700], [860, 790], [740, 825], [440, 700], [385, 660], [270, 560], [180, 330], [165, 130], [225, 90]],
  fabric: [[245, 0], [510, 0], [505, 35], [560, 45], [660, 180], [780, 390], [760, 520], [900, 495], [990, 520], [1040, 590], [1030, 660], [940, 740], [790, 825], [560, 825], [350, 700], [345, 660], [290, 590], [170, 240], [160, 60], [240, 30]],
  dash: [[0, 250], [580, 150], [600, 110], [950, 90], [975, 130], [880, 250], [840, 330], [830, 500], [860, 620], [600, 640], [520, 700], [470, 825], [0, 825]],
  engine3: [[40, 40], [1060, 50], [1095, 300], [1095, 760], [1000, 825], [100, 825], [5, 720], [5, 120]],
  engine: [[40, 40], [1060, 50], [1095, 300], [1095, 760], [1000, 825], [100, 825], [5, 720], [5, 120]]
};
const WHERE = { leather: 'no couro do banco', fabric: 'no tecido do banco', dash: 'no painel e nos plásticos', engine: 'no cofre do motor', engine3: 'no cofre do motor' };

/* o jogador esfrega a foto: `from` e o estado atual e `to` o estado com o produto. Devolve { done: Promise, cancel } */
export function photoManual(cv, key, from, to, name, hud) {
  const W = cv.width, H = cv.height, x = cv.getContext('2d'), R = 62, STEP = 20;
  const poly = new Path2D(); (AREA[key] || [[0, 0], [1100, 0], [1100, 825], [0, 825]]).forEach(([px, py], i) => poly[i ? 'lineTo' : 'moveTo'](px * W / 1100, py * H / 825)); poly.closePath();
  const probe = document.createElement('canvas').getContext('2d');
  const cells = [];
  for (let cy = STEP / 2; cy < H; cy += STEP) for (let cx = STEP / 2; cx < W; cx += STEP) if (probe.isPointInPath(poly, cx, cy)) cells.push({ x: cx, y: cy, on: false });
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  const mask = mk(), tmp = mk(), mx = mask.getContext('2d'), tx = tmp.getContext('2d');
  let n = 0, down = false, finish;
  const done = new Promise(res => { finish = res; });
  const draw = (px, py) => {
    x.drawImage(from, 0, 0);
    tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, W, H); tx.drawImage(to, 0, 0);
    tx.globalCompositeOperation = 'destination-in'; tx.drawImage(mask, 0, 0); x.drawImage(tmp, 0, 0);
    if (px != null) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(px, py, R, 0, 7); x.stroke(); }
  };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  const rub = e => {
    const [px, py] = at(e);
    if (!probe.isPointInPath(poly, px, py)) { hud.wrong(name + ' vai só ' + (WHERE[key] || 'na área indicada') + '.'); draw(); return; }
    hud.ok();
    mx.save(); mx.clip(poly);
    const g = mx.createRadialGradient(px, py, R * .5, px, py, R); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
    mx.fillStyle = g; mx.beginPath(); mx.arc(px, py, R, 0, 7); mx.fill(); mx.restore();
    for (const c of cells) if (!c.on && (c.x - px) ** 2 + (c.y - py) ** 2 < (R * .85) ** 2) { c.on = true; n++; }
    const pct = Math.min(100, Math.round(n / cells.length / .9 * 100));
    hud.set(pct, pct < 100 ? 'Passe o dedo ou o mouse ' + (WHERE[key] || '') + '.' : 'Pronto!');
    draw(px, py);
    if (pct >= 100) { stop(); x.drawImage(to, 0, 0); setTimeout(() => finish('done'), 350); }
  };
  const pd = e => { down = true; try { cv.setPointerCapture(e.pointerId); } catch (err) { } rub(e); };
  const pm = e => { if (down) rub(e); };
  const pu = () => { down = false; draw(); };
  const stop = () => { cv.removeEventListener('pointerdown', pd); cv.removeEventListener('pointermove', pm); cv.removeEventListener('pointerup', pu); cv.removeEventListener('pointercancel', pu); cv.style.touchAction = ''; cv.style.cursor = ''; };
  cv.style.touchAction = 'none'; cv.style.cursor = 'crosshair';
  cv.addEventListener('pointerdown', pd); cv.addEventListener('pointermove', pm); cv.addEventListener('pointerup', pu); cv.addEventListener('pointercancel', pu);
  hud.set(0, 'Passe o dedo ou o mouse ' + (WHERE[key] || '') + '.');
  draw();
  hud.onSkip = () => { stop(); x.drawImage(from, 0, 0); finish('auto'); };
  return { done, cancel: stop };
}
