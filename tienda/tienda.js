/* Diseño tienda · la persiana sube con el scroll y el tablero rellena el mensaje */
(function () {
  var doc = document;
  var cab = doc.querySelector('.rotulo');
  function alturaCab() { if (cab) doc.body.style.setProperty('--cab', cab.offsetHeight + 'px'); }
  alturaCab();
  window.addEventListener('resize', alturaCab, { passive: true });

  /* Persiana: --roll va de 0 (bajada) a 1 (subida) mientras se recorre la fachada */
  var fachada = doc.querySelector('.fachada');
  var persiana = doc.getElementById('persiana');
  var mq = window.matchMedia('(min-height: 560px) and (prefers-reduced-motion: no-preference)');
  var pendiente = false;

  function medir() {
    pendiente = false;
    if (!mq.matches) { fachada.style.removeProperty('--roll'); return; }
    var r = fachada.getBoundingClientRect();
    var recorrido = r.height - window.innerHeight;
    var p = recorrido > 0 ? Math.min(1, Math.max(0, -r.top / (recorrido * 0.8))) : 0;
    var suave = p * p * (3 - 2 * p); /* acompaña al dedo, sin saltos */
    fachada.style.setProperty('--roll', suave.toFixed(4));
    persiana.setAttribute('aria-hidden', suave > 0.98 ? 'true' : 'false');
    persiana.inert = suave > 0.98;
  }
  function pedir() { if (!pendiente) { pendiente = true; requestAnimationFrame(medir); } }
  if (fachada && persiana) {
    window.addEventListener('scroll', pedir, { passive: true });
    window.addEventListener('resize', pedir, { passive: true });
    if (mq.addEventListener) mq.addEventListener('change', pedir);
    medir();
  }

  /* Tablero: la frase elegida llega escrita al formulario */
  var mensaje = doc.getElementById('f-mensaje');
  doc.querySelectorAll('[data-necesidad]').forEach(function (a) {
    a.addEventListener('click', function () {
      if (mensaje && !mensaje.value.trim()) mensaje.value = a.getAttribute('data-necesidad') + ' ';
      setTimeout(function () { if (mensaje) mensaje.focus({ preventScroll: true }); }, 450);
    });
  });
})();
