/* Cenario da garagem (canvas 2D estatico): parede de LED azul, painel com logo, piso epoxi reflexivo, balde, mangueira e toalhas. */
window.drawGarage = function (ctx, W, H, o) {
  const show = o.show || 0, logo = o.logo, floorY = H * (o.props === false && W < 700 ? 0.43 : 0.58), cx = W / 2;
  const G = o.props === false, BL = G ? '#00d4ff' : '#2864ff', BL2 = G ? '#ff6a1a' : '#0082f3', NAVY = '#002e5d';
  ctx.clearRect(0, 0, W, H);
  /* parede */
  let g = ctx.createLinearGradient(0, 0, 0, floorY);
  if (G) { g.addColorStop(0, '#04060b'); g.addColorStop(.55, '#0a1220'); g.addColorStop(1, show ? '#16294a' : '#101d36'); } else { g.addColorStop(0, show ? '#1d3d70' : '#17325c'); g.addColorStop(.55, show ? '#2c5390' : '#264a80'); g.addColorStop(1, show ? '#3d68a8' : '#36609a'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, floorY);
  /* paineis verticais */
  const pw = W / 9;
  for (let i = 0; i <= 9; i++) {
    const x = i * pw;
    const gg = ctx.createLinearGradient(x, 0, x + pw, 0); gg.addColorStop(0, 'rgba(255,255,255,.035)'); gg.addColorStop(.5, 'rgba(255,255,255,0)'); gg.addColorStop(1, 'rgba(0,0,0,.25)');
    ctx.fillStyle = gg; ctx.fillRect(x, 0, pw, floorY);
    ctx.fillStyle = 'rgba(5,15,35,.45)'; ctx.fillRect(x - 1, 0, 2, floorY);
  }
  /* luz difusa central */
  g = ctx.createRadialGradient(cx, floorY * .55, 10, cx, floorY * .55, W * .55);
  g.addColorStop(0, G ? `rgba(0,190,255,${.16 + show * .2})` : `rgba(150,190,255,${.30 + show * .2})`); g.addColorStop(1, G ? 'rgba(0,120,255,0)' : 'rgba(90,140,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, floorY);
  /* barras de LED no teto */
  const led = (x, y, w, h, a) => {
    ctx.save(); ctx.shadowColor = BL; ctx.shadowBlur = 28;
    const lg = ctx.createLinearGradient(x, 0, x + w, 0); lg.addColorStop(0, 'rgba(120,170,255,0)'); lg.addColorStop(.15, `rgba(190,215,255,${a})`); lg.addColorStop(.85, `rgba(190,215,255,${a})`); lg.addColorStop(1, 'rgba(120,170,255,0)');
    ctx.fillStyle = lg; ctx.fillRect(x, y, w, h); ctx.restore();
  };
  led(W * .06, H * .008, W * .26, 6, 1); led(W * .37, H * .008, W * .26, 6, 1); led(W * .68, H * .008, W * .26, 6, 1);
  /* luz geral do teto lavando a parede */
  { const tg = ctx.createLinearGradient(0, 0, 0, floorY * .6); tg.addColorStop(0, 'rgba(210,225,255,.30)'); tg.addColorStop(1, 'rgba(210,225,255,0)'); ctx.fillStyle = tg; ctx.fillRect(0, 0, W, floorY * .6); }
  /* linhas verticais de neon */
  ctx.save(); ctx.shadowColor = BL; ctx.shadowBlur = 22; ctx.fillStyle = G ? '#ff6a1a' : '#6f9bff';
  for (const x of [W * .045, W * .955]) { ctx.fillRect(x - 2, H * .09, 4, floorY - H * .09); }
  ctx.restore();
  /* painel LED com logo (no jogo nao desenha: Safari iOS ignora globalAlpha nas sombras) */
  if (!G) {
  const sw = G ? Math.min(W * (W < 700 ? .38 : .17), 250) : Math.min(W * .34, 560), sh = sw * .28, sx = G ? W * .075 : cx - sw / 2, sy = G ? H * (W < 700 ? .105 : .12) : H * .075;
  const lx = G ? sx + sw / 2 : cx;
  ctx.save(); ctx.shadowColor = BL; ctx.shadowBlur = 40;
  ctx.fillStyle = '#020a18'; ctx.strokeStyle = BL; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(sx + 26, sy); ctx.lineTo(sx + sw, sy); ctx.lineTo(sx + sw - 26, sy + sh); ctx.lineTo(sx, sy + sh); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  /* grade de leds do painel */
  ctx.save(); ctx.beginPath(); ctx.moveTo(sx + 26, sy); ctx.lineTo(sx + sw, sy); ctx.lineTo(sx + sw - 26, sy + sh); ctx.lineTo(sx, sy + sh); ctx.closePath(); ctx.clip();
  ctx.fillStyle = 'rgba(40,100,255,.10)'; for (let yy = sy + 3; yy < sy + sh; yy += 6) for (let xx = sx + 3; xx < sx + sw; xx += 6) ctx.fillRect(xx, yy, 2, 2);
  ctx.restore();
  if (logo && logo.complete) {
    const lw = sw * .56, lh = lw * 28 / 145;
    ctx.save(); ctx.shadowColor = '#7fa8ff'; ctx.shadowBlur = 24; ctx.drawImage(logo, lx - lw / 2, sy + sh * .26, lw, lh); ctx.restore();
    ctx.font = `700 ${Math.round(sh * .13)}px "General Sans", sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#9fc0ff'; ctx.letterSpacing = '0.4em';
    ctx.fillText('GARAGEM', lx + 0.2 * sh * .13, sy + sh * .26 + lh + sh * .22);
  }
  }
  /* prateleira de parede com escovas (silhuetas) */
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  if (!G) for (let i = 0; i < 7; i++) { const x = W * .075 + i * 18; ctx.fillRect(x, H * .20, 5, 70 + (i % 3) * 14); ctx.fillStyle = i % 2 ? '#0f4aa8' : '#0a2c60'; ctx.fillRect(x - 1, H * .20 + 56 + (i % 3) * 14, 7, 20); ctx.fillStyle = 'rgba(0,0,0,.35)'; }
  /* piso epoxi */
  g = ctx.createLinearGradient(0, floorY, 0, H);
  if (G) { g.addColorStop(0, show ? '#24344f' : '#1b283e'); g.addColorStop(.3, '#101a2c'); g.addColorStop(1, '#04060b'); } else { g.addColorStop(0, show ? '#6a82a8' : '#5f7698'); g.addColorStop(.3, '#43597c'); g.addColorStop(1, '#1f2d45'); }
  ctx.fillStyle = g; ctx.fillRect(0, floorY, W, H - floorY);
  /* rodape LED */
  ctx.save(); ctx.shadowColor = BL2; ctx.shadowBlur = 30; ctx.fillStyle = G ? '#ff6a1a' : '#7fb4ff'; ctx.fillRect(0, floorY - 2, W, 4); ctx.restore();
  /* piso epoxi: reflexo difuso das barras de LED do teto */
  for (const [x0, w0] of [[.06, .26], [.37, .26], [.68, .26]]) { const yy = floorY + (H - floorY) * .62; const eg = ctx.createLinearGradient(0, yy - 24, 0, yy + 24); eg.addColorStop(0, 'rgba(230,240,255,0)'); eg.addColorStop(.5, 'rgba(230,240,255,.10)'); eg.addColorStop(1, 'rgba(230,240,255,0)'); ctx.fillStyle = eg; ctx.fillRect(W * x0, yy - 24, W * w0, 48); }
  /* reflexos verticais das luzes no piso */
  for (const x of [W * .045, W * .955, W * .2, W * .5, W * .8]) {
    const rg = ctx.createLinearGradient(0, floorY, 0, H); rg.addColorStop(0, G ? 'rgba(0,212,255,.3)' : 'rgba(170,200,255,.38)'); rg.addColorStop(1, G ? 'rgba(0,212,255,0)' : 'rgba(170,200,255,0)');
    ctx.fillStyle = rg; ctx.fillRect(x - 6, floorY, 12, (H - floorY) * .85);
  }
  /* linhas de vaga em perspectiva */
  ctx.strokeStyle = 'rgba(220,235,255,.16)'; ctx.lineWidth = 2;
  for (const k of [-1.9, -1, 1, 1.9]) { ctx.beginPath(); ctx.moveTo(cx + k * W * .05, floorY + 2); ctx.lineTo(cx + k * W * .55, H); ctx.stroke(); }
  /* holofote no piso, sob o carro */
  const gy = H * (o.props === false && W < 700 ? .6 : .745);
  g = ctx.createRadialGradient(cx, gy, 10, cx, gy, W * .36); g.addColorStop(0, `rgba(190,215,255,${.30 + show * .2})`); g.addColorStop(.6, 'rgba(120,160,255,.10)'); g.addColorStop(1, 'rgba(120,160,255,0)');
  ctx.save(); ctx.translate(0, gy); ctx.scale(1, .26); ctx.translate(0, -gy); ctx.fillStyle = g; ctx.fillRect(0, gy - W * .4, W, W * .8); ctx.restore();
  if (show) { /* cone de luz do showroom */
    const cg = ctx.createLinearGradient(0, 0, 0, gy); cg.addColorStop(0, 'rgba(120,170,255,.28)'); cg.addColorStop(1, 'rgba(120,170,255,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(cx - W * .12, 0); ctx.lineTo(cx + W * .12, 0); ctx.lineTo(cx + W * .42, gy); ctx.lineTo(cx - W * .42, gy); ctx.closePath(); ctx.fill();
  }
  if (o.props === false) { g = ctx.createRadialGradient(cx, H * .5, H * .4, cx, H * .5, H * .95); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(3,10,25,.42)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); return; }
  /* props: balde, toalhas, mangueira */
  const bx = W * .125, by = H * .715;
  ctx.fillStyle = '#0a3a82'; ctx.beginPath(); ctx.moveTo(bx - 34, by - 52); ctx.lineTo(bx + 34, by - 52); ctx.lineTo(bx + 27, by); ctx.lineTo(bx - 27, by); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2864ff'; ctx.fillRect(bx - 34, by - 52, 68, 7);
  ctx.strokeStyle = '#8fb2ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bx, by - 52, 30, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = 'rgba(150,200,255,.55)'; ctx.beginPath(); ctx.ellipse(bx, by - 50, 30, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8f1ff'; ctx.font = '800 10px "General Sans"'; ctx.textAlign = 'center'; ctx.fillText('VONIXX', bx, by - 22);
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#0b4aa6' : '#e9f0fb'; ctx.beginPath(); ctx.roundRect(bx + 52, by - 12 - i * 11, 54, 11, 4); ctx.fill(); }
  const hx = W * .895, hy = H * .70;
  ctx.strokeStyle = '#0a3a82'; ctx.lineWidth = 9; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(hx, hy, 40 + i * 5, 14 + i * 2, 0, 0, 7); ctx.stroke(); }
  ctx.strokeStyle = '#2864ff'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(hx, hy - 3, 40 + i * 5, 14 + i * 2, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  /* vinheta */
  g = ctx.createRadialGradient(cx, H * .5, H * .4, cx, H * .5, H * .95); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(3,10,25,.42)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
};
