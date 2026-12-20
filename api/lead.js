// Puente entre el formulario de la web y el CRM (GoHighLevel).
//
// El navegador solo habla con esta funcion, en el propio dominio. El token vive
// como variable de entorno en Vercel: no esta en el repositorio ni llega nunca
// al navegador. La funcion solo sabe CREAR un contacto y, si el formulario trae
// un mensaje, ANADIRLE una nota: no lee, no lista y no borra, asi que aunque
// alguien la llame a proposito no puede sacar datos.

const API = 'https://services.leadconnectorhq.com/contacts/';
const VERSION = '2021-07-28';

// Freno sencillo por IP (se reinicia con cada instancia; evita el abuso tonto).
const ultimos = new Map();
const VENTANA_MS = 60_000;
const MAX_POR_VENTANA = 5;

function frenado(ip) {
  const ahora = Date.now();
  const marcas = (ultimos.get(ip) || []).filter((t) => ahora - t < VENTANA_MS);
  marcas.push(ahora);
  ultimos.set(ip, marcas);
  if (ultimos.size > 500) ultimos.clear();
  return marcas.length > MAX_POR_VENTANA;
}

const emailValido = (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'metodo no permitido' });
  }

  // Solo se aceptan envios hechos desde la propia web. Un navegador manda siempre
  // la cabecera Origin en un POST: si viene de otro dominio, se rechaza, y asi
  // ninguna pagina ajena puede usar a sus visitantes para llenar el CRM. Quien
  // llame sin navegador puede omitirla; para eso estan el freno por IP y los limites.
  const cabeceraOrigen = req.headers.origin;
  if (cabeceraOrigen) {
    let hostOrigen = '';
    try { hostOrigen = new URL(cabeceraOrigen).host; } catch (e) {}
    const hostPropio = req.headers['x-forwarded-host'] || req.headers.host || '';
    if (!hostOrigen || hostOrigen !== hostPropio) {
      return res.status(403).json({ ok: false, error: 'origen no permitido' });
    }
  }

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'desconocida';
  if (frenado(ip)) return res.status(429).json({ ok: false, error: 'demasiados envios' });

  const token = process.env.GHL_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  if (!token || !locationId) {
    console.error('Faltan GHL_TOKEN o GHL_LOCATION_ID');
    return res.status(500).json({ ok: false, error: 'sin configurar' });
  }

  let datos;
  try {
    datos = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch (e) {
    return res.status(400).json({ ok: false, error: 'formato no valido' });
  }
  if (!datos || typeof datos !== 'object') {
    return res.status(400).json({ ok: false, error: 'formato no valido' });
  }
  // Campo trampa: las personas no lo ven; si llega relleno es un bot. Se responde
  // como si todo hubiera ido bien para no darle pistas, y no se crea nada.
  if (String(datos.web || '').trim()) return res.status(200).json({ ok: true });

  const nombre = String(datos.first_name || '').trim().slice(0, 80);
  const mensaje = String(datos.mensaje || '').trim().slice(0, 1500);
  const email = String(datos.email || '').trim().toLowerCase().slice(0, 120);

  if (!nombre || !emailValido(email)) {
    return res.status(400).json({ ok: false, error: 'nombre o email no validos' });
  }

  const limpio = (v) => String(v || '').trim().slice(0, 200);

  // Recursos descargables (lead magnets). Cada recurso tiene un slug y sus
  // propias etiquetas en GHL, asi un recurso nuevo no dispara los flujos de otro:
  //   lm-<slug>         descargo ese recurso (se queda para siempre)
  //   entregar-<slug>   dispara el email con el enlace; el flujo la quita al terminar,
  //                     para que una segunda descarga vuelva a dispararlo
  //   secuencia-<slug>  solo si marco la casilla opcional: dispara la secuencia de ese recurso
  //   marketing-ok      general: acepto emails de marketing (la quita el flujo de baja)
  // Recurso nuevo = anadir su slug aqui (y crear las etiquetas y flujos en GHL).
  const RECURSOS = {
    'plantillas-whatsapp': 'las Plantillas de WhatsApp',
    'checklist-web': 'el checklist Tu web en 10 puntos',
    'diccionario-ia': 'el Diccionario de IA',
    'diccionario-marketing': 'el Diccionario de marketing',
    'kit-recompra': 'el Kit de recompra',
    'prompts-negocio': 'Prompts para tu negocio',
    'test-automatizar': 'el test ¿Qué puedo automatizar?'
  };
  const fuente = limpio(datos.source);
  const slugRecurso = fuente.startsWith('lm-') ? fuente.slice(3) : '';
  const esRecurso = Object.prototype.hasOwnProperty.call(RECURSOS, slugRecurso);
  if (fuente.startsWith('lm-') && !esRecurso) {
    return res.status(400).json({ ok: false, error: 'recurso desconocido' });
  }
  const NICHOS = {
    joyeria: 'nicho-joyeria', salud: 'nicho-salud', tienda: 'nicho-tienda',
    centro: 'nicho-centro', servicios: 'nicho-servicios', otro: 'nicho-otro'
  };
  const nicho = NICHOS[limpio(datos.nicho)] ? limpio(datos.nicho) : 'otro';
  const conMarketing = limpio(datos.marketing) === 'si';
  const etiquetasRecurso = esRecurso
    ? ['lm-' + slugRecurso, NICHOS[nicho], 'entregar-' + slugRecurso]
        .concat(conMarketing ? ['marketing-ok', 'secuencia-' + slugRecurso] : [])
    : [];

  const cuerpo = {
    locationId,
    firstName: nombre,
    email,
    source: limpio(datos.source) || 'web-frangallegosr',
    tags: limpio(datos.source) === 'web-contacto' ? ['lead-web', 'contacto-web'] : ['lead-web'].concat(etiquetasRecurso),
    customFields: [],
    // Los UTM van en las notas del contacto: asi se ve el origen sin crear campos a mano.
    companyName: undefined
  };

  const origen = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
    .map((k) => (datos[k] ? k + '=' + limpio(datos[k]) : null))
    .filter(Boolean)
    .join(' · ');

  try {
    const r = await fetch(API, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + token,
        Version: VERSION,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(cuerpo)
    });

    const texto = await r.text();

    // Si el contacto ya existe, el CRM responde 400: para nosotros no es un fallo.
    if (!r.ok) {
      const duplicado = r.status === 400 && /duplicat/i.test(texto);
      if (!duplicado) {
        console.error('El CRM respondio', r.status, texto.slice(0, 300));
        return res.status(502).json({ ok: false, error: 'el crm rechazo el contacto' });
      }
    }

    // El mensaje del formulario de contacto se guarda como nota del contacto.
    // Si la nota falla, el contacto ya existe en el CRM pero el mensaje no: se
    // responde con error para que la web le diga al visitante que use WhatsApp,
    // en vez de darle por enviado algo que Fran no va a poder leer. El fallo
    // queda en el registro sin el texto del mensaje, que es un dato personal.
    let contactoId = null;
    try {
      const json = JSON.parse(texto);
      contactoId = (json.contact && json.contact.id) || (json.meta && json.meta.contactId) || null;
    } catch (e) {}

    let notaGuardada = null;
    if (mensaje) {
      notaGuardada = false;
      if (contactoId) {
        const nota = [
          'Mensaje desde la web (' + (limpio(datos.pagina) || '/') + '):',
          mensaje,
          origen ? 'Origen: ' + origen : ''
        ].filter(Boolean).join('\n\n');
        const rn = await fetch(API + encodeURIComponent(contactoId) + '/notes', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + token,
            Version: VERSION,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ body: nota })
        });
        notaGuardada = rn.ok;
        if (!rn.ok) console.error('El CRM no guardo la nota del mensaje:', rn.status);
      } else {
        console.error('No se pudo guardar la nota del mensaje: el CRM no devolvio el id del contacto');
      }
    }

    // Aviso a Fran: la etiqueta «aviso-web» dispara el flujo de GHL que le manda un
    // email; el flujo la quita al terminar. Se pone DESPUES de guardar la nota y
    // tambien si el contacto ya existia (la etiqueta «contacto-web» solo se pone al
    // crearlo, asi que un segundo mensaje de la misma persona no avisaria). Si falla,
    // el mensaje ya esta guardado: solo se registra.
    if (notaGuardada && contactoId && limpio(datos.source) === 'web-contacto') {
      try {
        const rt = await fetch(API + encodeURIComponent(contactoId) + '/tags', {
          method: 'POST',
          headers: {
            Authorization: 'Bearer ' + token,
            Version: VERSION,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ tags: ['aviso-web'] })
        });
        if (!rt.ok) console.error('El CRM no puso la etiqueta de aviso:', rt.status);
      } catch (e) {
        console.error('No se pudo poner la etiqueta de aviso:', e && e.message);
      }
    }

    // Recurso: las etiquetas se ponen tambien aparte, porque si el contacto ya existia
    // el CRM no aplica las del alta y el email con el PDF no saldria. Queda una nota
    // con el consentimiento y la fecha, como prueba para el RGPD. Si esto falla no
    // hay entrega, asi que se responde con error y la web pide repetirlo.
    if (esRecurso) {
      if (!contactoId) {
        console.error('Recurso ' + slugRecurso + ': el CRM no devolvio el id del contacto');
        return res.status(502).json({ ok: false, error: 'no se pudo preparar la entrega' });
      }
      const rk = await fetch(API + encodeURIComponent(contactoId) + '/tags', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, Version: VERSION, 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: etiquetasRecurso })
      });
      if (!rk.ok) {
        console.error('Recurso ' + slugRecurso + ': el CRM no puso las etiquetas:', rk.status);
        return res.status(502).json({ ok: false, error: 'no se pudo preparar la entrega' });
      }
      try {
        const notaRecurso = [
          'Descargo ' + RECURSOS[slugRecurso] + ' desde ' + (limpio(datos.pagina) || '/') + ' el ' + new Date().toISOString() + '.',
          'Negocio: ' + nicho + '.',
          'Consentimiento para emails de marketing: ' + (conMarketing ? 'SI (casilla marcada)' : 'NO') + '.',
          origen ? 'Origen: ' + origen : ''
        ].filter(Boolean).join('\n');
        const rn = await fetch(API + encodeURIComponent(contactoId) + '/notes', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + token, Version: VERSION, 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: notaRecurso })
        });
        if (!rn.ok) console.error('Recurso ' + slugRecurso + ': el CRM no guardo la nota de consentimiento:', rn.status);
      } catch (e) {
        console.error('Recurso ' + slugRecurso + ': no se pudo guardar la nota de consentimiento:', e && e.message);
      }
    }

    console.log('Lead enviado al CRM', { email, origen: origen || 'directo', pagina: limpio(datos.pagina), nota: notaGuardada });
    if (notaGuardada === false) return res.status(502).json({ ok: false, error: 'no se pudo guardar el mensaje' });
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('No se pudo hablar con el CRM:', err && err.message);
    return res.status(502).json({ ok: false, error: 'sin conexion con el crm' });
  }
};
