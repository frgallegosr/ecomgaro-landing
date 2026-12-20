#!/usr/bin/env node
// Blog estático. La web no tiene build: este script convierte blog-fuente/*.md en
// páginas HTML que se suben ya generadas al repositorio.
//
//   node scripts/blog.mjs          genera blog/, sitemap.xml y llms.txt
//   node scripts/blog.mjs --check  comprueba que lo generado está al día (exit 1 si no)
//
// La cabecera común, el menú y el pie salen de contacto/index.html (mismos bloques que
// scripts/compartidos.mjs). Cómo escribir un artículo: blog-fuente/_LEEME.md.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const comprobar = process.argv.includes('--check');

const WEB = 'https://frangallegosr.com';
const BLOG_URL = `${WEB}/blog/`;
const IMAGEN_DEFECTO = `${WEB}/fran-gallegos-og.jpg`;
const AUTOR = { '@type': 'Person', '@id': `${WEB}/#fran`, name: 'Fran Gallegos', url: `${WEB}/sobre-mi/` };
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const LISTADO = {
  metaTitle: 'Blog de marketing para negocios online | Fran Gallegos',
  metaDescription: 'Guías prácticas de marketing, ventas, web y automatización para aprender a hacer crecer cualquier negocio online. Por Fran Gallegos.',
  h1: 'Blog para negocios <em class="accent">online</em>.',
  entradilla: 'Guías prácticas de marketing, ventas, web y automatización para aprender a hacer crecer tu negocio.'
};

// Recursos descargables que un artículo puede anunciar al final con «recurso: <clave>».
const RECURSOS = {
  'kit-de-recompra': {
    url: '/recursos/kit-de-recompra/',
    imagen: '/recursos/kit-de-recompra/portada.jpg',
    titulo: 'Kit de recompra gratis',
    texto: '5 emails y 5 mensajes de WhatsApp listos para copiar para que tu cliente vuelva a comprar. Con ejemplos para joyería, relojes y salud y bienestar.',
    boton: 'Quiero el kit'
  }
};

const errores = [];
const avisos = [];

const leer = (f) => readFileSync(join(raiz, f), 'utf8').replace(/\r\n/g, '\n');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const attr = (t) => esc(t).replace(/"/g, '&quot;');
const fechaLarga = (f) => { const [a, m, d] = f.split('-').map(Number); return `${d} de ${MESES[m - 1]} de ${a}`; };
const fechaValida = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) && new Date(f).toISOString().startsWith(f);

/* ---------- Markdown (subconjunto) ---------- */
function enLinea(texto) {
  return esc(texto)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, url) => `<a href="${url.replace(/"/g, '&quot;')}">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
}

function aHtml(cuerpo, archivo) {
  const salida = [];
  for (const bloque of cuerpo.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)) {
    const lineas = bloque.split('\n');
    const titulo = lineas.length === 1 && bloque.match(/^(#{2,3}) (.+)$/);
    if (bloque === '---') {
      salida.push('<hr />');
    } else if (titulo) {
      const n = titulo[1].length;
      salida.push(`<h${n}>${enLinea(titulo[2])}</h${n}>`);
    } else if (lineas.every((l) => l.startsWith('- '))) {
      salida.push(`<ul>\n${lineas.map((l) => `  <li>${enLinea(l.slice(2))}</li>`).join('\n')}\n</ul>`);
    } else if (lineas.every((l) => /^\d+\. /.test(l))) {
      salida.push(`<ol>\n${lineas.map((l) => `  <li>${enLinea(l.replace(/^\d+\. /, ''))}</li>`).join('\n')}\n</ol>`);
    } else if (lineas.every((l) => l.startsWith('|'))) {
      const celdas = (l) => l.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map((c) => enLinea(c.trim()));
      const filas = lineas.filter((l) => !/^\|[\s|:-]+\|?\s*$/.test(l));
      const [cab, ...cuerpoTabla] = filas;
      salida.push(`<div class="tabla"><table>\n<thead><tr>${celdas(cab).map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>\n<tbody>\n${cuerpoTabla.map((f) => `<tr>${celdas(f).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('\n')}\n</tbody>\n</table></div>`);
    } else if (lineas.every((l) => l.startsWith('>'))) {
      const partesCita = lineas.map((l) => l.replace(/^> ?/, '')).join('\n').split(/\n[ \t]*\n/).map((g) => g.trim()).filter(Boolean);
      const interior = partesCita.map((g) => {
        const ls = g.split('\n');
        return ls.every((l) => /^\d+\. /.test(l))
          ? `<ol>${ls.map((l) => `<li>${enLinea(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`
          : `<p>${enLinea(ls.join(' '))}</p>`;
      });
      salida.push(`<blockquote>\n${interior.join('\n')}\n</blockquote>`);
    } else if (lineas.some((l) => /^(#|- |\d+\. )/.test(l))) {
      errores.push(`${archivo}: bloque no reconocido (separa títulos y listas con una línea en blanco; no uses "#"): ${lineas[0].slice(0, 60)}`);
    } else {
      salida.push(`<p>${enLinea(lineas.join(' '))}</p>`);
    }
  }
  return salida.join('\n');
}

/* Preguntas de la sección «## Preguntas frecuentes» (### pregunta + párrafos) para el schema FAQPage. */
function preguntasFrecuentes(cuerpo) {
  const m = cuerpo.match(/\n## Preguntas frecuentes\n([\s\S]*?)(?=\n## |$)/);
  if (!m) return [];
  const limpio = (t) => t.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/\*\*?([^*]+)\*\*?/g, '$1').replace(/\s+/g, ' ').trim();
  return m[1].split(/\n### /).slice(1).map((trozo) => {
    const [pregunta, ...resto] = trozo.split('\n');
    return { pregunta: limpio(pregunta), respuesta: limpio(resto.join(' ')) };
  }).filter((p) => p.pregunta && p.respuesta);
}

/* ---------- Artículos ---------- */
function leerArticulo(archivo) {
  const ruta = `blog-fuente/${archivo}`;
  const slug = archivo.replace(/\.md$/, '');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug === 'img') errores.push(`${ruta}: el nombre solo admite minúsculas, números y guiones`);

  const partes = leer(ruta).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!partes) { errores.push(`${ruta}: falta la cabecera entre líneas "---"`); return null; }

  const datos = {};
  for (const linea of partes[1].split('\n').filter((l) => l.trim())) {
    const i = linea.indexOf(':');
    if (i === -1) errores.push(`${ruta}: línea de cabecera sin ":": ${linea}`);
    else datos[linea.slice(0, i).trim()] = linea.slice(i + 1).trim();
  }
  const faltan = ['titulo', 'metaTitle', 'metaDescription', 'fecha'].filter((c) => !datos[c]);
  if (faltan.length) { errores.push(`${ruta}: faltan campos: ${faltan.join(', ')}`); return null; }
  for (const c of ['fecha', 'actualizado']) {
    if (datos[c] && !fechaValida(datos[c])) { errores.push(`${ruta}: "${c}" debe ser una fecha AAAA-MM-DD`); return null; }
  }
  if (datos.recurso && !RECURSOS[datos.recurso]) errores.push(`${ruta}: "recurso" desconocido: ${datos.recurso} (opciones: ${Object.keys(RECURSOS).join(', ')})`);
  if (datos.acento && !datos.titulo.includes(datos.acento)) errores.push(`${ruta}: "acento" no aparece en el título`);
  if (datos.metaTitle.length > 60) avisos.push(`${ruta}: metaTitle de ${datos.metaTitle.length} caracteres (objetivo: 60)`);
  if (datos.metaDescription.length > 160) avisos.push(`${ruta}: metaDescription de ${datos.metaDescription.length} caracteres (objetivo: 155)`);

  const html = aHtml(partes[2], ruta);
  const faq = preguntasFrecuentes(partes[2]);
  const aServicios = (html.match(/<a href="\/(servicios|contacto)\/[^"]*"/g) || []).length;
  if (aServicios === 0) errores.push(`${ruta}: falta al menos un enlace a /servicios/ o /contacto/`);
  if (aServicios > 2) avisos.push(`${ruta}: ${aServicios} enlaces a servicios o contacto (objetivo: 1 o 2)`);

  const extension = ['webp', 'jpg', 'jpeg', 'png'].find((e) => existsSync(join(raiz, 'blog', 'img', `${slug}.${e}`)));

  return {
    ...datos,
    slug,
    html,
    faq,
    url: `${BLOG_URL}${slug}/`,
    modificado: datos.actualizado || datos.fecha,
    portada: extension ? `/blog/img/${slug}.${extension}` : null
  };
}

/* ---------- Plantillas ---------- */
const inicio = leer('contacto/index.html');
function bloque(nombre) {
  const a = `<!-- ${nombre}:INICIO -->`;
  const b = `<!-- ${nombre}:FIN -->`;
  const i = inicio.indexOf(a);
  const j = inicio.indexOf(b);
  if (i === -1 || j < i) throw new Error(`contacto/index.html: falta el bloque ${nombre}`);
  return inicio.slice(i + a.length, j).trim();
}

/* Cambia el contenido de una <meta> del bloque común; falla si ya no existe. */
function cambiarMeta(head, clave, valor) {
  const re = new RegExp(`(<meta (?:property|name)="${clave}" content=")[^"]*(")`);
  if (!re.test(head)) throw new Error(`contacto/index.html: el bloque HEAD ya no tiene la meta ${clave}`);
  return head.replace(re, (_, a, b) => a + attr(valor) + b);
}
const quitarMeta = (head, clave) => head.replace(new RegExp(`<meta property="${clave}" content="[^"]*" />\\n?`), '');

function pagina({ origen, url, metaTitle, metaDescription, head, metasExtra = '', datos, principal }) {
  const jsonld = JSON.stringify({ '@context': 'https://schema.org', '@graph': datos }, null, 2).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<!-- Generado por scripts/blog.mjs desde ${origen}. No editar a mano. -->
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>${esc(metaTitle)}</title>
<meta name="description" content="${attr(metaDescription)}" />
<link rel="canonical" href="${url}" />
<meta property="og:title" content="${attr(metaTitle)}" />
<meta property="og:description" content="${attr(metaDescription)}" />
<meta property="og:url" content="${url}" />
<meta name="twitter:title" content="${attr(metaTitle)}" />
<meta name="twitter:description" content="${attr(metaDescription)}" />
${metasExtra}${head}

<script type="application/ld+json">
${jsonld}
</script>
<script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>
<script defer src="/_vercel/insights/script.js"></script>
</head>
<body class="tienda">
<a class="skip-link" href="#main">Saltar al contenido</a>

${bloque('NAV')}

<main id="main">

${principal}

</main>

${bloque('PIE')}

<script src="/site.js" defer></script>
<script src="/tienda/tienda.js?v=1" defer></script>
</body>
</html>
`;
}

const migas = (...pasos) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [['Inicio', `${WEB}/`], ...pasos].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item }))
});

function paginaArticulo(a) {
  let head = cambiarMeta(bloque('HEAD'), 'og:type', 'article');
  if (a.portada) {
    const alt = a.portadaAlt || a.titulo;
    head = cambiarMeta(head, 'og:image', WEB + a.portada);
    head = cambiarMeta(head, 'og:image:alt', alt);
    head = cambiarMeta(head, 'twitter:image', WEB + a.portada);
    head = cambiarMeta(head, 'twitter:card', 'summary_large_image');
    head = quitarMeta(quitarMeta(head, 'og:image:width'), 'og:image:height');
  }

  const titulo = a.acento
    ? esc(a.titulo).replace(esc(a.acento), () => `<span class="pintado-verde">${esc(a.acento)}</span>`)
    : esc(a.titulo);

  const portada = a.portada
    ? `<figure class="post-cover"><img src="${a.portada}" alt="${attr(a.portadaAlt || a.titulo)}" width="1200" height="630" fetchpriority="high" /></figure>`
    : `<!-- Hueco de la portada: guarda la imagen como blog/img/${a.slug}.jpg y ejecuta node scripts/blog.mjs -->
      <div class="post-cover" aria-hidden="true"></div>`;

  const r = a.recurso && RECURSOS[a.recurso];
  const recurso = r ? `
        <aside class="post-recurso" aria-label="Recurso gratuito">
          <img src="${r.imagen}" alt="" width="120" height="170" loading="lazy" />
          <div>
            <p class="post-recurso-titulo">${esc(r.titulo)}</p>
            <p>${esc(r.texto)}</p>
            <a class="btn btn--neon" href="${r.url}?utm_source=blog&amp;utm_medium=articulo&amp;utm_campaign=${a.recurso}&amp;utm_content=${a.slug}" data-cta="blog_recurso">${esc(r.boton)}</a>
          </div>
        </aside>` : '';

  return pagina({
    origen: `blog-fuente/${a.slug}.md`,
    url: a.url,
    metaTitle: a.metaTitle,
    metaDescription: a.metaDescription,
    head,
    metasExtra: `<meta property="article:published_time" content="${a.fecha}" />
<meta property="article:modified_time" content="${a.modificado}" />
`,
    datos: [
      {
        '@type': 'BlogPosting',
        '@id': `${a.url}#articulo`,
        headline: a.titulo,
        description: a.metaDescription,
        url: a.url,
        mainEntityOfPage: a.url,
        datePublished: a.fecha,
        dateModified: a.modificado,
        inLanguage: 'es',
        image: a.portada ? WEB + a.portada : IMAGEN_DEFECTO,
        author: AUTOR,
        publisher: AUTOR,
        isPartOf: { '@type': 'Blog', '@id': `${BLOG_URL}#blog`, name: 'Blog de Fran Gallegos', url: BLOG_URL }
      },
      migas(['Blog', BLOG_URL], [a.titulo, a.url]),
      ...(a.faq.length ? [{
        '@type': 'FAQPage',
        '@id': `${a.url}#preguntas`,
        mainEntity: a.faq.map((p) => ({ '@type': 'Question', name: p.pregunta, acceptedAnswer: { '@type': 'Answer', text: p.respuesta } }))
      }] : [])
    ],
    principal: `  <article>
    <header class="frente">
      <div class="persiana-lamas" aria-hidden="true"></div>
      <div class="ancho columna frente-in">
        <a class="volver" href="/blog/">Blog</a>
        <h1 class="pintado pintado--post">${titulo}</h1>
        <p class="post-meta"><span>Por <a href="/sobre-mi/" rel="author">Fran Gallegos</a></span><time datetime="${a.fecha}">${fechaLarga(a.fecha)}</time></p>
      </div>
    </header>

    <div class="lectura">
      <div class="ancho columna">
      ${portada}
        <div class="prose post-body">
${a.html}
        </div>${recurso}
      </div>
    </div>
  </article>`
  });
}

function paginaListado(articulos) {
  const tarjetas = articulos.map((a) => `    <article class="local local--post">
      <a class="local-luna" href="/blog/${a.slug}/" tabindex="-1" aria-hidden="true">${a.portada ? `<img src="${a.portada}" alt="" width="1200" height="630" loading="lazy" />` : ''}</a>
      <div class="ficha">
        <p class="fecha"><time datetime="${a.fecha}">${fechaLarga(a.fecha)}</time></p>
        <h2><a href="/blog/${a.slug}/">${esc(a.titulo)}</a></h2>
        <p>${esc(a.metaDescription)}</p>
        <a class="vinilo-link" href="/blog/${a.slug}/">Leer artículo</a>
      </div>
    </article>`).join('\n');

  return pagina({
    origen: 'blog-fuente/',
    url: BLOG_URL,
    metaTitle: LISTADO.metaTitle,
    metaDescription: LISTADO.metaDescription,
    head: bloque('HEAD'),
    datos: [
      {
        '@type': 'Blog',
        '@id': `${BLOG_URL}#blog`,
        name: 'Blog de Fran Gallegos',
        url: BLOG_URL,
        description: LISTADO.metaDescription,
        inLanguage: 'es',
        publisher: AUTOR,
        blogPost: articulos.map((a) => ({
          '@type': 'BlogPosting',
          '@id': `${a.url}#articulo`,
          headline: a.titulo,
          url: a.url,
          datePublished: a.fecha,
          author: AUTOR
        }))
      },
      migas(['Blog', BLOG_URL])
    ],
    principal: `  <section class="frente" aria-labelledby="titular">
    <div class="persiana-lamas" aria-hidden="true"></div>
    <div class="ancho frente-in">
      <h1 id="titular" class="pintado pintado--blog">${LISTADO.h1.replace(/<em class="accent">(.*?)<\/em>/, '<span class="pintado-verde">$1</span>')}</h1>
      <p>${esc(LISTADO.entradilla)}</p>
    </div>
  </section>

  <section class="calle">
    <div class="ancho">
${tarjetas}
    </div>
  </section>`
  });
}

/* ---------- sitemap.xml y llms.txt ---------- */
function sitemap(articulos) {
  const sinBlog = leer('sitemap.xml').replace(/[ \t]*<url>\s*<loc>https:\/\/frangallegosr\.com\/blog\/[^<]*<\/loc>[\s\S]*?<\/url>\n?/g, '');
  const ultima = articulos.map((a) => a.modificado).sort().at(-1);
  const entradas = [{ url: BLOG_URL, modificado: ultima }, ...articulos]
    .map((e) => `  <url>\n    <loc>${e.url}</loc>\n${e.modificado ? `    <lastmod>${e.modificado}</lastmod>\n` : ''}  </url>\n`)
    .join('');
  return sinBlog.replace('</urlset>', () => `${entradas}</urlset>`);
}

function llms(articulos) {
  const base = leer('llms.txt').replace(/## Blog\n[\s\S]*?\n\n(?=## )/, '');
  if (!base.includes('## Servicios')) throw new Error('llms.txt: falta el apartado "## Servicios"');
  const seccion = ['## Blog',
    `- [Blog](${BLOG_URL}): guías prácticas de marketing, ventas, web y automatización para negocios online.`,
    ...articulos.map((a) => `- [${a.titulo}](${a.url}): ${a.metaDescription}`)
  ].join('\n');
  return base.replace('## Servicios', () => `${seccion}\n\n## Servicios`);
}

/* ---------- Ejecución ---------- */
const fuentes = readdirSync(join(raiz, 'blog-fuente')).filter((f) => f.endsWith('.md') && !f.startsWith('_'));
const articulos = fuentes.map(leerArticulo).filter(Boolean)
  .sort((a, b) => b.fecha.localeCompare(a.fecha) || a.slug.localeCompare(b.slug));

const repetidos = articulos.map((a) => a.metaTitle).filter((t, i, todos) => todos.indexOf(t) !== i);
if (repetidos.length) errores.push(`metaTitle repetido: ${repetidos.join(' | ')}`);

/* Las URL son permanentes: una carpeta publicada sin su fuente se avisa, no se borra. */
if (existsSync(join(raiz, 'blog'))) {
  for (const d of readdirSync(join(raiz, 'blog'), { withFileTypes: true })) {
    if (d.isDirectory() && d.name !== 'img' && !fuentes.includes(`${d.name}.md`)) {
      errores.push(`blog/${d.name}/ no tiene fuente en blog-fuente/ (si retiras un artículo, redirige su URL en vercel.json)`);
    }
  }
}

if (errores.length) {
  errores.forEach((e) => console.error(`[FALLO] ${e}`));
  process.exit(1);
}

const salidas = new Map([
  ['blog/index.html', paginaListado(articulos)],
  ...articulos.map((a) => [`blog/${a.slug}/index.html`, paginaArticulo(a)]),
  ['sitemap.xml', sitemap(articulos)],
  ['llms.txt', llms(articulos)]
]);

let pendientes = 0;
for (const [archivo, contenido] of salidas) {
  const actual = existsSync(join(raiz, archivo)) ? leer(archivo) : null;
  if (actual === contenido) continue;
  pendientes++;
  if (comprobar) { console.error(`[FALLO] ${archivo} no está al día`); continue; }
  mkdirSync(dirname(join(raiz, archivo)), { recursive: true });
  writeFileSync(join(raiz, archivo), contenido);
  console.log(`[GEN]   ${archivo}`);
}

avisos.forEach((a) => console.warn(`[AVISO] ${a}`));
if (comprobar && pendientes) {
  console.error('\nEjecuta: node scripts/blog.mjs');
  process.exit(1);
}
console.log(`Blog: ${articulos.length} artículo(s)${pendientes ? '' : ', todo al día'}.`);
