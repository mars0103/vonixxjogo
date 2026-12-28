/* Musica de fundo + efeitos sonoros (sintetizados com Web Audio, sem arquivos). Os ruidos de aplicacao vem do VXSound (js/fx.js). */
const KEY = 'vx.audio';
const pref = { music: true, sfx: true };
try { Object.assign(pref, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }

const snd = window.VXSound ? new window.VXSound() : null;
let el = null, unlocked = false;

/* o navegador so deixa tocar som depois de um toque ou clique */
function unlock() {
  if (!snd) return;
  try {
    snd.init(); if (snd.ctx.state !== 'running') snd.ctx.resume();
    if (!el) {
      el = new Audio('audio/musica.mp3'); el.loop = true; el.preload = 'none';
      const g = snd.ctx.createGain(); g.gain.value = .22; /* pelo Web Audio o volume tambem vale no iPhone */
      snd.ctx.createMediaElementSource(el).connect(g); g.connect(snd.ctx.destination);
    }
    unlocked = true; apply();
  } catch (e) { }
}
function apply() {
  if (snd) { snd.on = pref.sfx; if (!pref.sfx) snd.stop(); }
  if (!el || !unlocked) return;
  if (pref.music && !document.hidden) el.play().catch(() => { }); else el.pause();
}

/* nota curta: frequencia, atraso, duracao, forma de onda, volume e frequencia final */
function note(f, at = 0, len = .12, type = 'sine', vol = .16, to = 0) {
  if (!pref.sfx || !unlocked) return;
  const A = snd.ctx, t = A.currentTime + at, o = A.createOscillator(), g = A.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g); g.connect(snd.master); o.start(t); o.stop(t + len + .02);
}
const FX = {
  click: () => note(520, 0, .06, 'triangle', .1, 320),
  ok: () => { note(660, 0, .12, 'triangle'); note(990, .09, .2, 'triangle'); },
  bad: () => { note(200, 0, .18, 'sawtooth', .09, 140); note(150, .14, .24, 'sawtooth', .09, 100); },
  whoosh: () => note(180, 0, .35, 'sine', .14, 900),
  clean: () => [1047, 1319, 1568, 2093].forEach((f, i) => note(f, i * .07, .3, 'sine', .11)),
  win: () => { [523, 659, 784].forEach((f, i) => note(f, i * .12, .2, 'triangle')); note(1047, .36, .6, 'triangle', .2); },
  lose: () => [392, 330, 262].forEach((f, i) => note(f, i * .18, .3, 'triangle')),
  engine: () => { note(55, 0, .9, 'sawtooth', .14, 190); note(82, 0, .9, 'square', .05, 280); }
};

export const Audio_ = {
  pref,
  play(name) { FX[name] && FX[name](); },
  /* ruido continuo enquanto o produto e aplicado */
  loop(kind) { if (snd && unlocked && pref.sfx) snd.start(kind); },
  stop() { if (snd && snd.cur) snd.stop(); },
  set(key, on) { pref[key] = on; try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) { } unlock(); }
};

addEventListener('pointerdown', unlock, true);
addEventListener('keydown', unlock, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) Audio_.stop(); apply(); });
