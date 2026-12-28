/* Meta Pixel. So carrega para quem informou 18 anos ou mais: criancas e adolescentes nao sao rastreados para anuncios. */
const PIXEL_ID = '1918338955026388';
let on = false;

export function startPixel(player) {
  if (on || !player || player.age !== 'adulto') return;
  on = true;
  if (!window.fbq) {
    const q = window.fbq = function () { q.callMethod ? q.callMethod.apply(q, arguments) : q.queue.push(arguments); };
    window._fbq = q; q.push = q; q.loaded = true; q.version = '2.0'; q.queue = [];
    const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.appendChild(s);
  }
  window.fbq('set', 'autoConfig', false, PIXEL_ID); /* nao le campos de formulario nem cliques sozinho */
  window.fbq('init', PIXEL_ID);
  window.fbq('track', 'PageView');
}
export function trackRegistration() { if (on) window.fbq('track', 'CompleteRegistration'); }

/* apagar meus dados: remove tambem os cookies do pixel neste site */
export function clearPixel() {
  const parts = location.hostname.split('.');
  for (const name of ['_fbp', '_fbc']) {
    document.cookie = name + '=;max-age=0;path=/';
    for (let i = 0; i < parts.length - 1; i++) document.cookie = name + '=;max-age=0;path=/;domain=.' + parts.slice(i).join('.');
  }
}
