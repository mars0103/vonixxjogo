/* Dissuasao leve contra copia casual do codigo. Nao e seguranca real: o navegador precisa receber o codigo para executa-lo.
   So atua no site publicado (nao em localhost) e nunca bloqueia campos de texto. */
(function () {
  var h = location.hostname;
  if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]') return;
  var editable = function (t) { return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)); };
  document.addEventListener('contextmenu', function (e) { if (!editable(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', function (e) { if (e.target.tagName === 'IMG') e.preventDefault(); });
  document.addEventListener('keydown', function (e) {
    var k = (e.key || '').toLowerCase(), c = e.ctrlKey || e.metaKey;
    if (k === 'f12' || (c && e.shiftKey && 'ijc'.indexOf(k) > -1) || (c && (k === 'u' || k === 's'))) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  try { console.log('%cGaragem Vonixx', 'font:700 20px sans-serif;color:#2864ff', '\nCódigo e imagens protegidos por direitos autorais. Uso não autorizado é proibido.'); } catch (e) { }
})();
