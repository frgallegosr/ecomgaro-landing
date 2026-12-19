#!/usr/bin/env python3
# Crea un recurso nuevo (lead magnet) a partir de la plantilla de prompts: página, PDF, previews,
# alta en api/lead.js, tarjeta en /recursos/ y sitemap. Ver GUIA en el Claude Doc de lead magnets.
# uso: python3 nuevo_recurso.py <cfg.json>
import json,sys,subprocess,glob,os
from PIL import Image
c=json.load(open(sys.argv[1]))
os.makedirs(f"recursos/{c['ruta']}",exist_ok=True)
subprocess.run(['cp',c['pdf'],f"recursos/descargas/{c['ruta']}.pdf"],check=True)
for pg,name in ((1,'portada'),(c.get('pg_interior',3),'interior')):
    subprocess.run(['pdftoppm','-r','100','-f',str(pg),'-l',str(pg),'-png',c['pdf'],'/tmp/nr'],check=True,stderr=subprocess.DEVNULL)
    f=sorted(glob.glob('/tmp/nr-*.png'))[0]
    Image.open(f).convert('RGB').resize((800,1133)).save(f"recursos/{c['ruta']}/{name}.jpg",quality=82)
    for x in glob.glob('/tmp/nr-*.png'): os.remove(x)
t=open('recursos/prompts-para-tu-negocio/index.html').read()
R=[("Prompts para tu negocio gratis: ChatGPT y Claude | Fran Gallegos",c['title']),
("18 prompts listos para copiar en ChatGPT o Claude para conseguir clientes, publicar, vender y ahorrar tiempo en tu negocio. Sin saber de IA. Gratis.",c['desc']),
("/recursos/prompts-para-tu-negocio/",f"/recursos/{c['ruta']}/"),
('"name": "Prompts para tu negocio"',f'"name": "{c["nombre"]}"'),
('<span>Prompts para</span> <span>tu negocio:</span> <span class="pintado-verde">la IA trabaja.</span>',c['h1']),
("<p>18 instrucciones listas para copiar en ChatGPT o Claude, ordenadas por lo que necesitas. No hace falta saber de IA. Gratis, en tu correo.</p>",f"<p>{c['sub']}</p>"),
('aria-label="Descarga los prompts"',f'aria-label="{c["aria"]}"'),
('<li><div class="timbre"><strong>6 objetivos</strong><span>Conseguir clientes, contenido, emails y WhatsApp, web, atención y reseñas, y organizar tu semana.</span></div></li>\n          <li><div class="timbre"><strong>Para cualquier negocio</strong><span>Tienda, centro, consulta o autónomo: tú pones tus datos entre corchetes.</span></div></li>\n          <li><div class="timbre"><strong>Diagnóstico de 2 minutos</strong><span>Sabrás en qué se te va el tiempo y por qué bloque empezar.</span></div></li>',
 '\n          '.join(f'<li><div class="timbre"><strong>{a}</strong><span>{b}</span></div></li>' for a,b in c['timbres'])),
('data-recurso="prompts-negocio"',f'data-recurso="{c["slug"]}"'),
("Quiero mis prompts\n",c['boton']+"\n"),
("Uso tu email para enviarte los prompts y",f"Uso tu email para enviarte {c['objeto']} y"),
('<p class="metodo-nota">No es un curso de IA: son instrucciones para copiar, rellenar con tus datos y pegar.</p>',f'<p class="metodo-nota">{c["nota"]}</p>'),
('<ol><li><h3>Haz el diagnóstico</h3><p>Marca en qué se te va el tiempo cada semana. Tarda dos minutos.</p></li><li><h3>Elige tu bloque</h3><p>Copia el primer prompt del bloque que te toca.</p></li><li><h3>Cambia los corchetes</h3><p>Pon tu negocio, tu cliente y tus datos reales. Y pégalo en ChatGPT o Claude.</p></li></ol>',
 '<ol>'+''.join(f'<li><h3>{a}</h3><p>{b}</p></li>' for a,b in c['pasos'])+'</ol>'),
]
for a,b in R:
    if a not in t: sys.exit('NO ENCONTRADO: '+a[:70])
    t=t.replace(a,b)
open(f"recursos/{c['ruta']}/index.html",'w').write(t)
s=open('api/lead.js').read()
anchor="  const RECURSOS = {\n"
s=s.replace(anchor,anchor+f"    '{c['slug']}': '{c['nota_crm']}',\n",1)
open('api/lead.js','w').write(s)
s=open('recursos/index.html').read()
s=s.replace('      <ul class="timbres biblioteca">\n','      <ul class="timbres biblioteca">\n'+f'        <li><a class="timbre" href="/recursos/{c["ruta"]}/"><strong>{c["nombre"]}</strong><span>{c["tarjeta"]}</span><span class="biblioteca-ir">{c["boton"]} →</span></a></li>\n',1)
open('recursos/index.html','w').write(s)
s=open('sitemap.xml').read()
s=s.replace('  <url>\n    <loc>https://frangallegosr.com/recursos/','  <url>\n    <loc>https://frangallegosr.com/recursos/'+c['ruta']+'/</loc>\n    <lastmod>2026-12-19</lastmod>\n  </url>\n  <url>\n    <loc>https://frangallegosr.com/recursos/',1)
# the first /recursos/ entry is the library itself; insert after it instead
open('sitemap.xml','w').write(s)
print('ok',c['ruta'])
