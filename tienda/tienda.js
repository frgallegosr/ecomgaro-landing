/* Diseño tienda · la persiana sube con el scroll y el tablero rellena el mensaje */
(function () {
  var doc = document;
  var cab = doc.querySelector('.rotulo');

  /* Móvil: menú hamburguesa. Sin JavaScript, los enlaces se quedan a la vista. */
  var nav = cab && cab.querySelector('.rotulo-nav');
  if (nav) {
    var boton = doc.createElement('button');
    boton.type = 'button';
    boton.className = 'rotulo-toggle';
    boton.setAttribute('aria-label', 'Menú');
    boton.setAttribute('aria-expanded', 'false');
    boton.innerHTML = '<span></span>';
    var abrir = function (si) {
      cab.classList.toggle('menu-abierto', si);
      boton.setAttribute('aria-expanded', si ? 'true' : 'false');
    };
    boton.addEventListener('click', function () { abrir(!cab.classList.contains('menu-abierto')); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) abrir(false); });
    doc.addEventListener('click', function (e) { if (!cab.contains(e.target)) abrir(false); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && cab.classList.contains('menu-abierto')) { abrir(false); boton.focus(); }
    });
    cab.insertBefore(boton, nav);
    cab.classList.add('con-menu');
  }

  /* Botón flotante de WhatsApp (el mismo de la landing). El clic lo mide site.js. */
  var wa = doc.createElement('a');
  wa.className = 'wa-flotante';
  wa.href = 'https://wa.me/34613832708?text=' + encodeURIComponent('Hola Fran, vengo de tu web. Quiero contarte lo que necesita mi negocio.');
  wa.target = '_blank';
  wa.rel = 'noopener noreferrer';
  wa.setAttribute('data-cta', 'flotante');
  wa.setAttribute('aria-label', 'Escríbeme por WhatsApp');
  wa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.46 1.32 4.96L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2zm5.8 14.09c-.24.68-1.4 1.32-1.93 1.4-.5.08-1.12.11-1.8-.11a16.5 16.5 0 0 1-1.6-.59c-2.82-1.22-4.66-4.06-4.8-4.25-.14-.19-1.15-1.53-1.15-2.92s.72-2.07.98-2.35c.26-.28.56-.35.75-.35s.38 0 .54.01c.18.01.4-.07.63.48.24.57.8 1.97.87 2.11.07.14.12.31.02.5-.1.19-.15.31-.29.48-.14.17-.3.37-.43.5-.14.14-.29.29-.13.57.17.28.75 1.24 1.61 2.01 1.11 1 2.04 1.3 2.32 1.45.28.14.44.12.6-.07.17-.19.71-.83.9-1.11.19-.28.38-.24.63-.14.26.1 1.65.78 1.93.92.28.14.47.21.54.33.07.12.07.68-.17 1.36z"/></svg>';
  doc.body.appendChild(wa);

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

  /* Puntos del escaparate: marcan qué trabajo se ve al deslizar */
  (function () {
    var vit = doc.querySelector('.escaparate .vitrina');
    var pts = doc.querySelectorAll('.escaparate .puntos span');
    var hint = doc.querySelector('.escaparate .desliza');
    if (!vit || !pts.length) return;
    var piezas = vit.children;
    vit.addEventListener('scroll', function () {
      var max = vit.scrollWidth - vit.clientWidth;
      var i = max > 0 ? Math.round(vit.scrollLeft / max * (piezas.length - 1)) : 0;
      for (var k = 0; k < pts.length; k++) pts[k].classList.toggle('on', k === i);
      if (hint && vit.scrollLeft > 20) hint.style.opacity = '.45';
    }, { passive: true });
  })();
})();
