/* Particulas 2D (espuma, agua, bolhas, roxo do ferroso, brilho) + audio opcional via Web Audio. */
(function () {
  const rnd = (a, b) => a + Math.random() * (b - a);
  class FX {
    constructor(cv) { this.cv = cv; this.ctx = cv.getContext('2d'); this.p = []; this.W = 0; this.H = 0; this.dpr = 1; this.motes = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), s: rnd(.5, 1.8), v: rnd(2, 8), a: rnd(.15, .5) })); }
    resize(W, H, dpr) { this.W = W; this.H = H; this.dpr = dpr; this.cv.width = Math.round(W * dpr); this.cv.height = Math.round(H * dpr); this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    spawn(type, ox, oy, tx, ty, n) {
      const P = this.p; if (P.length > 520) return;
      for (let i = 0; i < n; i++) {
        const dx = tx - ox, dy = ty - oy, d = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx) + rnd(-.22, .22);
        let sp = rnd(180, 330), life = rnd(.35, .7), r = rnd(2, 5), g = 360, col = '255,255,255', kind = 'dot';
        switch (type) {
          case 'foam': sp = rnd(140, 260); life = rnd(.6, 1.3); r = rnd(4, 10); g = 140; kind = 'bub'; break;
          case 'dirtfoam': sp = rnd(120, 220); life = rnd(.6, 1.1); r = rnd(3, 8); g = 140; kind = 'bub'; col = '170,150,125'; break;
          case 'suds': sp = rnd(60, 160); life = rnd(.6, 1.2); r = rnd(2, 6); g = 60; kind = 'bub'; break;
          case 'jet': sp = rnd(520, 760); life = rnd(.22, .42); r = rnd(1.4, 3.2); g = 620; kind = 'drop'; col = '190,225,255'; break;
          case 'purple': sp = rnd(160, 280); life = rnd(.4, .8); r = rnd(2, 4.5); g = 520; kind = 'drop'; col = '160,70,230'; break;
          case 'spray': sp = rnd(220, 380); life = rnd(.25, .5); r = rnd(6, 14); g = 40; kind = 'mist'; col = '210,230,255'; break;
          case 'lube': sp = rnd(140, 250); life = rnd(.3, .6); r = rnd(5, 11); g = 60; kind = 'mist'; col = '170,210,255'; break;
          case 'wax': sp = rnd(30, 90); life = rnd(.3, .6); r = rnd(4, 9); g = 0; kind = 'mist'; col = '255,238,200'; break;
          case 'wipe': sp = rnd(10, 90); life = rnd(.35, .7); r = rnd(2, 5); g = 0; kind = 'spark'; col = '200,230,255'; break;
          case 'polish': sp = rnd(30, 150); life = rnd(.25, .5); r = rnd(1.5, 3.5); g = 0; kind = 'spark'; col = '255,255,255'; break;
        }
        const sx = type === 'wipe' || type === 'polish' || type === 'wax' ? tx + rnd(-26, 26) : ox, sy = type === 'wipe' || type === 'polish' || type === 'wax' ? ty + rnd(-18, 18) : oy;
        const a2 = (sx === ox) ? ang : rnd(0, 6.28);
        P.push({ x: sx, y: sy, vx: Math.cos(a2) * sp, vy: Math.sin(a2) * sp, life, max: life, r, g, col, kind, rot: rnd(0, 3) });
      }
    }
    update(dt) {
      const P = this.p;
      for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; q.life -= dt; if (q.life <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; } q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= (1 - 1.5 * dt); }
    }
    draw(t, showMotes) {
      const c = this.ctx; c.clearRect(0, 0, this.W, this.H);
      if (showMotes) { c.fillStyle = '#9ec2ff'; for (const m of this.motes) { const y = (m.y * this.H + t * m.v) % this.H; c.globalAlpha = m.a * (.6 + .4 * Math.sin(t * .8 + m.x * 20)); c.beginPath(); c.arc(m.x * this.W + Math.sin(t * .3 + m.y * 9) * 12, y, m.s, 0, 7); c.fill(); } c.globalAlpha = 1; }
      for (const q of this.p) {
        const k = q.life / q.max; c.globalAlpha = Math.min(1, k * 1.8);
        if (q.kind === 'bub') {
          c.fillStyle = `rgba(${q.col},.82)`; c.beginPath(); c.arc(q.x, q.y, q.r * (1.1 - k * .2), 0, 7); c.fill();
          c.strokeStyle = 'rgba(150,200,255,.6)'; c.lineWidth = 1; c.stroke();
          c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(q.x - q.r * .3, q.y - q.r * .3, q.r * .25, 0, 7); c.fill();
        } else if (q.kind === 'drop') {
          c.strokeStyle = `rgba(${q.col},.9)`; c.lineWidth = q.r; c.lineCap = 'round'; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * .02, q.y - q.vy * .02); c.stroke();
        } else if (q.kind === 'mist') {
          const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.r * (2 - k)); g.addColorStop(0, `rgba(${q.col},.5)`); g.addColorStop(1, `rgba(${q.col},0)`); c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, q.r * 2, 0, 7); c.fill();
        } else { /* faisca em cruz */
          c.strokeStyle = `rgba(${q.col},.95)`; c.lineWidth = 1.4; const s = q.r * (1.6 - k * .6) * 2; c.beginPath(); c.moveTo(q.x - s, q.y); c.lineTo(q.x + s, q.y); c.moveTo(q.x, q.y - s); c.lineTo(q.x, q.y + s); c.stroke();
        }
      }
      c.globalAlpha = 1;
    }
  }
  /* audio: ruidos filtrados, desligado por padrao */
  class Sound {
    constructor() { this.on = false; this.ctx = null; this.cur = null; }
    init() {
      if (this.ctx) return; const A = new (window.AudioContext || window.webkitAudioContext)(); this.ctx = A;
      const b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = b; this.master = A.createGain(); this.master.gain.value = .55; this.master.connect(A.destination);
    }
    start(kind) {
      if (!this.on) return; this.init(); if (this.ctx.state === 'suspended') this.ctx.resume(); if (this.cur && this.cur.kind === kind) return; this.stop();
      const A = this.ctx, s = A.createBufferSource(); s.buffer = this.noise; s.loop = true;
      const f = A.createBiquadFilter(), g = A.createGain(); let lfo = null;
      const cfg = { jet: ['lowpass', 5200, .5, .32], foam: ['bandpass', 2600, .6, .22], spray: ['bandpass', 4200, 1.1, .16], suds: ['bandpass', 1500, .8, .16], glove: ['bandpass', 1300, 1.2, .2], wipe: ['bandpass', 800, .7, .14], clay: ['bandpass', 900, 1, .16], polish: ['bandpass', 2000, 1.4, .18], applicator: ['bandpass', 1100, .8, .12], brush: ['bandpass', 1800, 1.3, .2], towel: ['bandpass', 800, .7, .14] };
      const c = cfg[kind] || cfg.spray; f.type = c[0]; f.frequency.value = c[1]; f.Q.value = c[2]; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(this.master); s.start();
      if (['glove', 'brush', 'clay', 'polish', 'towel', 'wipe', 'applicator'].includes(kind)) { lfo = A.createOscillator(); const lg = A.createGain(); lfo.frequency.value = 5.5; lg.gain.value = c[3] * .6; lfo.connect(lg); lg.connect(g.gain); lfo.start(); }
      g.gain.linearRampToValueAtTime(c[3] * (lfo ? .6 : 1), A.currentTime + .08);
      this.cur = { kind, s, g, lfo };
    }
    stop() {
      if (!this.cur) return; const { s, g, lfo } = this.cur, t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.linearRampToValueAtTime(0, t + .1); s.stop(t + .15); if (lfo) lfo.stop(t + .15); this.cur = null;
    }
    ping(f = 880) { if (!this.on) return; this.init(); const A = this.ctx, o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.value = .0001; g.gain.exponentialRampToValueAtTime(.08, A.currentTime + .02); g.gain.exponentialRampToValueAtTime(.0001, A.currentTime + .35); o.connect(g); g.connect(this.master); o.start(); o.stop(A.currentTime + .4); }
  }
  window.VXFX = FX; window.VXSound = Sound;
})();
