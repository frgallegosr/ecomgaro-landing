/* Calculadoras de /recursos/: todo se calcula en el navegador, no se envía nada. */
(function () {
  var form = document.querySelector('[data-calc]');
  if (!form) return;
  var tipo = form.getAttribute('data-calc');
  var eur = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 });
  var num = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
  function v(id) { var x = parseFloat(String(document.getElementById(id).value).replace(',', '.')); return isFinite(x) && x >= 0 ? x : NaN; }
  function put(id, t) { document.getElementById(id).textContent = t; }
  function reset(ids, frase) { ids.forEach(function (i) { put(i, '–'); }); put('r-frase', frase); }

  function descuentos() {
    var p = v('c-precio'), c = v('c-coste'), d = v('c-desc') / 100, u = v('c-uds');
    var ids = ['r-margen', 'r-margen-d', 'r-uds', 'r-extra'];
    if (!(p > 0) || isNaN(c) || isNaN(d) || d > 1) return reset(ids, 'Rellena precio, coste y descuento para ver el resultado.');
    var m = p - c, md = p * (1 - d) - c;
    put('r-margen', eur.format(m));
    put('r-margen-d', eur.format(md));
    if (m <= 0) { put('r-uds', '–'); put('r-extra', '–'); return put('r-frase', 'Ahora mismo ya no ganas dinero con cada venta: revisa precio y costes antes de pensar en descuentos.'); }
    if (md <= 0) { put('r-uds', 'Imposible'); put('r-extra', '–'); return put('r-frase', 'Con este descuento pierdes dinero en cada venta. Vendas lo que vendas, no te compensa.'); }
    var factor = m / md, extra = (factor - 1) * 100;
    put('r-extra', '+' + num.format(extra) + ' %');
    if (u > 0) {
      var need = Math.ceil(u * factor - 1e-9);
      put('r-uds', num.format(need) + ' uds.');
      put('r-frase', 'Para ganar lo mismo que con ' + num.format(u) + ' ventas, con un ' + num.format(d * 100) + ' % de descuento necesitas ' + num.format(need) + ' (' + num.format(need - u) + ' más).');
    } else {
      put('r-uds', '–');
      put('r-frase', 'Con un ' + num.format(d * 100) + ' % de descuento tienes que vender un ' + num.format(extra) + ' % más solo para quedarte igual.');
    }
  }

  function cliente() {
    var t = v('c-ticket'), mg = v('c-margen') / 100, n = v('c-compras'), g = v('c-guardar') / 100, cv = v('c-conv') / 100;
    var ids = ['r-valor', 'r-obj', 'r-lead'];
    if (!(t > 0) || !(mg > 0) || !(n > 0) || isNaN(g) || g > 1 || mg > 1) return reset(ids, 'Rellena ticket, margen y compras para ver el resultado.');
    var valor = t * mg * n, obj = valor * (1 - g);
    put('r-valor', eur.format(valor));
    put('r-obj', eur.format(obj));
    if (cv > 0 && cv <= 1) {
      put('r-lead', eur.format(obj * cv));
      put('r-frase', 'Puedes invertir hasta ' + eur.format(obj) + ' por cliente nuevo, o ' + eur.format(obj * cv) + ' por cada interesado, y aun así guardar el ' + num.format(g * 100) + ' % de lo que te deja.');
    } else {
      put('r-lead', '–');
      put('r-frase', 'Puedes invertir hasta ' + eur.format(obj) + ' por cliente nuevo y aun así guardar el ' + num.format(g * 100) + ' % de lo que te deja.');
    }
  }

  var calc = tipo === 'descuentos' ? descuentos : cliente;
  var enviado = false;
  form.addEventListener('input', function () {
    calc();
    if (!enviado && typeof window.gtag === 'function') { enviado = true; window.gtag('event', 'calculadora_uso', { calculadora: tipo }); }
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); calc(); });
  calc();
})();
