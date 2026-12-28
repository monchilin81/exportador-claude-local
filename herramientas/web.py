#!/usr/bin/env python3
"""Genera docs/index.html (inglés) y docs/es/index.html (español) desde una sola plantilla.
Uso: python3 herramientas/web.py   (los textos están en EN y ES, abajo; se cambian ahí, nunca en los .html).
La web no carga nada de otros sitios: letra propia, sin analítica y con las conexiones bloqueadas (CSP)."""
import json
from pathlib import Path

REPO = "https://github.com/monchilin81/exportador-claude-local"
WEB = "https://monchilin81.github.io/exportador-claude-local/"
ZIP = f"{REPO}/releases/latest/download/exportador-claude-local.zip"
CODIGO = f"{REPO}/blob/main/"
DOCS = Path(__file__).resolve().parent.parent / "docs"

# ---------- Dibujos ----------

CASAS = [(0, 250, 120, "#c96f4a"), (110, 280, 110, "#e8d9c0"), (210, 235, 130, "#d99a5b"), (330, 290, 110, "#f4ead8"), (430, 262, 120, "#c96f4a"),
         (540, 300, 110, "#e3c39a"), (640, 275, 120, "#f4ead8"), (750, 305, 100, "#d99a5b"), (840, 270, 130, "#e8d9c0")]

def foto(alt="", clase="foto"):
    casas = "".join(
        f'<path d="M{x - 6} {y}L{x + w / 2:g} {y - 38}L{x + w + 6} {y}Z" fill="#a8482f"/><path d="M{x} {y}h{w}v200h-{w}z" fill="{f}"/>'
        + "".join(f'<path d="M{x + 16 + k * (w - 30) / 3:.0f} {y + 26}h15v24h-15z" fill="#38545a"/>' for k in range(3))
        for x, y, w, f in CASAS)
    aria = f'role="img" aria-label="{alt}"' if alt else 'aria-hidden="true"'
    return (f'<svg class="{clase}" viewBox="0 60 960 360" preserveAspectRatio="xMidYMid slice" {aria}><path fill="#f5c391" d="M0 60h960v360H0z"/><circle cx="700" cy="150" r="52" fill="#fff3da"/>'
            f'<path fill="#7fb0b5" d="M0 250h960v60H0z"/>{casas}</svg>')

def grafica(t):
    n = [110, 240, 135, 32, 48]
    barras = "".join(
        f'<rect x="{28 + i * 104}" y="{185 - v * .55:g}" width="72" height="{v * .55:g}" rx="5" fill="#1f5f5b"/>'
        f'<text x="{64 + i * 104}" y="{178 - v * .55:g}">{t["euros"].format(v)}</text><text x="{64 + i * 104}" y="207">{c}</text>'
        for i, (v, c) in enumerate(zip(n, t["gastos"])))
    return (f'<svg class="grafica" viewBox="0 0 540 222" role="img" aria-label="{t["gastos_alt"]}"><path fill="#fff" d="M0 0h540v222H0z"/>'
            f'<g font-family="system-ui,sans-serif" font-size="15" fill="#1c1e1f" text-anchor="middle">{barras}</g><path d="M16 185h508" stroke="#9aa3a3"/></svg>')

MINI = '<svg viewBox="0 0 60 35" aria-hidden="true"><path fill="#1f5f5b" d="M8 18h8v12H8zM20 6h8v24h-8zM32 14h8v16h-8zM44 23h8v7h-8z"/></svg>'

def bandeja(t, x, y, w):
    """La bandeja del icono: es siempre «tu ordenador»."""
    return (f'<path class="l" d="M{x} {y}v62a26 26 0 0 0 26 26h{w - 52}a26 26 0 0 0 26-26v-62"/>'
            f'<text x="{x + w / 2:g}" y="{y + 118}">{t["tu_pc"]}</text>')

def papel(x, y):
    return (f'<rect class="papel" x="{x}" y="{y}" width="50" height="62" rx="6"/>'
            f'<path class="renglon" d="M{x + 12} {y + 17}h26M{x + 12} {y + 31}h26M{x + 12} {y + 45}h15"/>')

def caja(x, y, w, texto, c=""):
    return f'<rect class="caja {c}" x="{x}" y="{y}" width="{w}" height="50" rx="14"/><text class="{c}" x="{x + w / 2:g}" y="{y + 31}">{texto}</text>'

def camino_con(t):
    return (f'<svg viewBox="0 0 480 330" role="img" aria-label="{t["con_alt"]}">{caja(20, 6, 150, "Claude")}{caja(300, 6, 170, t["su_servidor"], "f")}'
            '<path class="l" d="M95 78v112M73 168l22 22 22-22"/>'
            '<path class="l f" d="M150 236h30a36 36 0 0 0 36-36V67a36 36 0 0 1 36-36h28M260 11l20 20-20 20"/>'
            '<path class="l f" d="M385 78v62M363 118l22 22 22-22"/>'
            f'{papel(360, 160)}{bandeja(t, 20, 200, 440)}</svg>')

def camino_sin(t):
    return (f'<svg viewBox="0 0 480 330" role="img" aria-label="{t["sin_alt"]}">{caja(20, 6, 150, "Claude")}'
            '<path class="l" d="M95 78v112M73 168l22 22 22-22"/>'
            '<path class="l" d="M150 236h176M304 214l22 22-22 22"/>'
            f'{papel(360, 205)}{bandeja(t, 20, 200, 440)}</svg>')

# ---------- Página ----------

def pagina(t, raiz):
    img = f"{raiz}img/"
    es = t["lang"] == "es"
    tabla = "".join("<tr>" + "".join(f"<{'td' if i else 'th'}>{c}</{'td' if i else 'th'}>" for c in f) + "</tr>" for i, f in enumerate(t["tabla"]))
    foto_ruta, graf_ruta = t["rutas"]
    tabla_md = "\n".join("| " + " | ".join(f) + " |" + ("\n|---|---|---|" if not i else "") for i, f in enumerate(t["tabla"]))
    tabla_txt = "\n".join(" | ".join(f) for f in t["tabla"])
    datos = dict(titulo=t["demo_titulo"], fecha=t["demo_fecha"], foto=foto_ruta, grafica=graf_ruta, hecho=t["hecho"], columnas=t["columnas"], claves=t["claves"], mensajes=[
        dict(quien=t["tu"], foto=True, md=f'![{t["foto"]}]({foto_ruta})\n\n{t["m1"]}', txt=f'[{t["foto"]} ({foto_ruta})]\n{t["m1"]}'),
        dict(quien="Claude", md=f'{t["m2"]}\n\n{tabla_md}', txt=f'{t["m2"]}\n{tabla_txt}'),
        dict(quien="Claude", grafica=True, md=f'**{t["m3"]}**\n\n![{t["m3"]}]({graf_ruta})', txt=f'[{t["m3"]} ({graf_ruta})]')])
    formatos = "".join(f'<label><input type="radio" name="formato" value="{v}"{" checked" if v == "pdf" else ""}>{n}</label>'
                       for v, n in [("pdf", "PDF"), ("html", "HTML"), ("md", "Markdown"), ("csv", "CSV"), ("json", "JSON"), ("txt", t["texto"])])
    usos = "\n".join(f"        <dt>{a}</dt><dd>{b}</dd>" for a, b in t["usos"])
    sale = "\n".join(f"        <li><h3>{a}</h3><p>{b}</p></li>" for a, b in t["sale"])
    pruebas = "\n".join(f"      <div><dt>{a}</dt><dd>{b}</dd></div>" for a, b in t["pruebas"])
    instalar = "\n".join(f"      <li><p>{p}</p></li>" for p in t["instalar"])
    limites = "\n".join(f"      <li>{p}</li>" for p in t["limites"])
    captura = lambda n, alt: (f'<picture><source srcset="{img}{n}-oscuro.png" media="(prefers-color-scheme: dark)">'
                              f'<img src="{img}{n}-claro.png" alt="{alt}" width="1060" height="779" loading="lazy"></picture>')
    return f'''<!doctype html>
<html lang="{t["lang"]}">
<head>
  <meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; img-src 'self'; style-src 'self'; font-src 'self'; script-src 'self'; base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{t["titulo"]}</title>
  <meta name="description" content="{t["descripcion"]}">
  <meta name="theme-color" content="#1f5f5b">
  <link rel="icon" href="{img}favicon.png">
  <link rel="canonical" href="{WEB}{"es/" if es else ""}">
  <link rel="alternate" hreflang="en" href="{WEB}">
  <link rel="alternate" hreflang="es" href="{WEB}es/">
  <link rel="stylesheet" href="{raiz}estilo.css">
  <meta property="og:title" content="{t["nombre"]}">
  <meta property="og:description" content="{t["descripcion"]}">
  <meta property="og:image" content="{WEB}img/compartir-{t["lang"]}.png">
  <meta name="twitter:card" content="summary_large_image">
</head>
<body>
<div class="portada">
  <header class="cabecera ancho">
    <a class="marca" href="./">{t["nombre"]}</a>
    <nav>
      <a href="{t["otro_href"]}" lang="{t["otro_lang"]}" hreflang="{t["otro_lang"]}">{t["otro"]}</a>
      <a href="{REPO}">GitHub</a>
    </nav>
  </header>
  <div class="escena ancho">
    <div class="dicho">
      <h1>{t["h1"]}</h1>
      <p>{t["entrada"]}</p>
      <div class="acciones"><a class="boton" href="{ZIP}">{t["descargar"]}</a><a href="#instalar">{t["como_instalar"]}</a></div>
      <p class="menor">{t["nota"]}</p>
    </div>
    <div class="demo">
      <fieldset class="chat">
        <legend>{t["demo_chat"]}</legend>
        <label class="mio"><input type="checkbox" checked><span>{t["m1"]}</span>{foto(clase="mini")}</label>
        <label><input type="checkbox" checked><span>{t["m2_corto"]}</span></label>
        <label><input type="checkbox" checked><span>{t["m3_corto"]}</span>{MINI}</label>
      </fieldset>
      <div class="mandos">
        <fieldset class="formatos"><legend class="oculto">{t["formato"]}</legend>{formatos}</fieldset>
        <svg class="flecha" viewBox="0 0 110 100" aria-hidden="true"><path d="M55 10v78M23 56l32 32 32-32"/></svg>
        <button class="guardar" type="button">{t["guardar"]}</button>
      </div>
      <div class="bandeja">
        <div class="hoja" tabindex="0" role="region" aria-label="{t["hoja"]}">
          <div class="vista">
            <h2>{t["demo_titulo"]}</h2><p class="dia">{t["demo_fecha"]}</p>
            <article class="tu"><h3>{t["tu"]}</h3>{foto(t["foto"])}<p>{t["m1"]}</p></article>
            <article><h3>Claude</h3><p>{t["m2"]}</p><table>{tabla}</table></article>
            <article><h4>{t["m3"]}</h4>{grafica(t)}</article>
          </div>
          <pre class="codigo" hidden></pre>
          <p class="vacio" hidden>{t["vacio"]}</p>
        </div>
        <div class="topes" aria-hidden="true"><i></i><i></i></div>
      </div>
      <p class="lugar">{t["tu_pc"]}</p>
      <p class="pista">{t["pista"]}</p>
      <p class="estado" role="status"></p>
    </div>
  </div>
</div>

<main>
  <section class="idea">
    <div class="ancho">
      <h2>{t["h_idea"]}</h2>
      <p class="entrada">{t["idea"]}</p>
      <div class="caminos">
        <figure><figcaption>{t["con"]}</figcaption>{camino_con(t)}<p>{t["con_pie"]}</p></figure>
        <figure><figcaption>{t["sin"]}</figcaption>{camino_sin(t)}<p>{t["sin_pie"]}</p></figure>
      </div>
    </div>
  </section>

  <section class="elegir">
    <div class="ancho">
      <div>
        <h2>{t["h_elegir"]}</h2>
        <p class="entrada">{t["elegir"]}</p>
        <dl>
{usos}
        </dl>
      </div>
      {captura("todos", t["alt_todos"])}
    </div>
  </section>

  <section class="resultado">
    <div class="ancho">
      <img src="{img}documento.png" alt="{t["alt_doc"]}" width="860" height="1056" loading="lazy">
      <div class="texto">
        <h2>{t["h_sale"]}</h2>
        <ul>
{sale}
        </ul>
      </div>
    </div>
  </section>

  <section class="confianza">
    <div class="ancho">
      <h2>{t["h_fiar"]}</h2>
      <p class="entrada">{t["fiar"]}</p>
      <dl class="pruebas">
{pruebas}
      </dl>
    </div>
  </section>

  <section class="instalar" id="instalar">
    <div class="ancho">
      <h2>{t["h_instalar"]}</h2>
      <p class="entrada">{t["instalar_intro"]}</p>
      <ol>
{instalar}
      </ol>
      <a class="boton" href="{ZIP}">{t["descargar"]}</a>
    </div>
  </section>

  <section class="saber">
    <div class="ancho">
      <h2>{t["h_limites"]}</h2>
      <ul>
{limites}
      </ul>
    </div>
  </section>
</main>

<footer class="pie ancho">
  <p>{t["ayuda"]}</p>
  <p>{t["pie"]}</p>
</footer>
<script type="application/json" id="datos">{json.dumps(datos, ensure_ascii=False).replace("<", chr(92) + "u003c")}</script>
<script src="{raiz}ejemplo.js" defer></script>
</body>
</html>
'''

EN = dict(
    lang="en", nombre="Local exporter for Claude", otro="Español", otro_href="es/", otro_lang="es",
    titulo="Local exporter for Claude: save your chats without passing them to anyone else",
    descripcion="Free, open-source browser extension that saves your Claude chats and projects as PDF, Markdown or HTML, photos included. Everything is made on your computer.",
    h1="Save your Claude chats without passing them to anyone else",
    entrada="An extension for Brave and Chrome that turns them into documents, with their photos and artifacts. Your browser does all the work, on your own computer.",
    descargar="Download the extension", como_instalar="How to install it", nota="Free and open source. The extension itself is in Spanish for now.",
    demo_chat="A sample chat in Claude", formato="Format", texto="Text", guardar="Save the sample", hoja="The document as it will be saved",
    vacio="Tick a message above and it will show up here.", tu_pc="Your computer", hecho="Saved in your downloads: %",
    pista="Try it: untick a message, change the format and save the file. It's made right on this page, and it works with your wifi off too.",
    demo_titulo="Three days in Lisbon", demo_fecha="14 Nov 2026", tu="You", foto="Photo 1", rutas=("photos/photo-01.svg", "artifacts/budget.svg"),
    columnas=["number", "who", "message"], claves=["title", "messages", "who", "text"],
    m1="I want to see this at sunset. How do I split three days?", m2="Keep the viewpoint for day one, when there's no rush:",
    m2_corto="Keep the viewpoint for day one, when there's no rush…", m3="Budget per person", m3_corto="Budget per person, in an artifact",
    tabla=[["Day", "Morning", "Afternoon"], ["1", "Alfama", "Viewpoint at sunset"], ["2", "Belém", "Museum and river"], ["3", "Sintra", "Trip home"]],
    euros="€{}", gastos=["Flights", "Hotel", "Food", "Transport", "Tickets"], gastos_alt="Bar chart: flights €110, hotel €240, food €135, transport €32, tickets €48",
    h_idea="Making a PDF doesn't take a server",
    idea="Some exporters build the document on their own server, so your messages and photos have to be sent there first. Your browser already knows how to do that job. The idea behind this extension is to let it.",
    con="With a server in between", su_servidor="Their server", con_alt="The chat goes from Claude to your computer, from there to the exporter's server, and comes back as a document",
    con_pie="Your chat ends up in one more place, and you can't see what happens to it there.",
    sin="With this extension", sin_alt="The chat goes from Claude to your computer, and the document is made there", sin_pie="The chat reaches your computer, as it does whenever you open it, and the document is made there.",
    h_elegir="Take one chat, or all of them", elegir="Search every chat in your account by title, project or date and tick the ones you want. You can also save a whole project, or just a few messages from one chat.",
    usos=[("PDF", "to read, print or hand in"), ("Markdown", "for your notes or another AI"), ("HTML", "to open in any browser"), ("Text", "to paste anywhere"), ("CSV", "for a spreadsheet"), ("JSON", "for your own programs")],
    alt_todos="The extension listing all chats, with a search box and three ticked, and the formats and options on the right",
    h_sale="It looks the way you remember it",
    sale=[("Photos where you put them", "Inside the document, or numbered in a folder next to it."),
          ("Artifacts as pictures", "A chart is saved as a chart, not as a page of code."),
          ("The whole project", "Its instructions and files come along with the chats."),
          ("A check at the end", "It compares the document with what Claude gave it and tells you if anything is missing.")],
    alt_doc="A chat exported by the extension: the photo, the table and the artifact's chart, in one document",
    h_fiar="Don't take my word for it", fiar="Everything I say about privacy can be checked in the code, which is public.",
    pruebas=[("It only reads, and only from claude.ai", f'That\'s where your chats already are. It doesn\'t send or change anything there. All of its network access is in <a href="{CODIGO}lector.js">lector.js</a>.'),
             ("The page that makes the documents is offline", f'Its connections are blocked in <a href="{CODIGO}manifest.json">manifest.json</a>, and the browser enforces that.'),
             ("No account, no analytics, no server", "It doesn't ask for access to your history, your tabs or other sites. This page doesn't load anything from other sites or track you either."),
             ("The warning you'll see", "When you install it, the browser says it can read and change your data on claude.ai. It needs that access to read your chats."),
             ("What's up to you", "The saved files aren't encrypted. Keep them as safe as the chats themselves.")],
    h_instalar="Install it in four steps", instalar_intro="It isn't in the Chrome Web Store, so you load it by hand. You only do this once.",
    instalar=[f'<a href="{ZIP}">Download the zip</a> and unzip it into a folder you\'ll keep. The browser runs the extension from there, so don\'t move or delete it.',
              "Open <code>brave://extensions</code> or <code>chrome://extensions</code> and turn on <strong>Developer mode</strong>.",
              "Click <strong>Load unpacked</strong> and choose the <code>exportador-claude-local</code> folder.",
              "Reload Claude. The <strong>Exportar</strong> button is at the bottom right."],
    h_limites="Good to know",
    limites=["The PDF is saved from the browser's print window, and several chats come out as a single PDF. In the other formats you can get one file per chat.",
             "Artifacts are saved as a still picture, so their buttons don't work.",
             "In Markdown, photos go in a folder next to the text. Keep them together.",
             "It doesn't export Cowork, temporary or shared chats.",
             "It doesn't update itself. To get a new version, download the zip again.",
             "It uses claude.ai's internal addresses, which aren't public. If Claude changes them, the extension will need an update."],
    ayuda=f'If something fails, <a href="{REPO}/issues">open an issue on GitHub</a>, without pasting private chats. If you find it useful, <a href="{REPO}">leave it a star</a>.',
    pie='Made by Monchilin (<a href="https://www.damianvidalc.com">damianvidalc.com</a>), a biomedical engineering student. MIT license. The screenshots and the sample use made-up chats. Not affiliated with Anthropic. Claude is a trademark of Anthropic.',
)

ES = dict(
    lang="es", nombre="Exportador local para Claude", otro="English", otro_href="../", otro_lang="en",
    titulo="Exportador local para Claude: guarda tus chats sin que pasen por nadie más",
    descripcion="Extensión gratis y de código abierto que guarda tus chats y proyectos de Claude en PDF, Markdown o HTML, con sus fotos. Todo se crea en tu ordenador.",
    h1="Guarda tus chats de Claude sin que pasen por nadie más",
    entrada="Una extensión para Brave y Chrome que los convierte en documentos, con sus fotos y artefactos. Todo el trabajo lo hace tu navegador, en tu propio ordenador.",
    descargar="Descargar la extensión", como_instalar="Cómo se instala", nota="Gratis y de código abierto.",
    demo_chat="Un chat de ejemplo en Claude", formato="Formato", texto="Texto", guardar="Guardar el ejemplo", hoja="El documento tal como se va a guardar",
    vacio="Marca un mensaje de arriba y aparecerá aquí.", tu_pc="Tu ordenador", hecho="Guardado en tus descargas: %",
    pista="Pruébalo: quita un mensaje, cambia el formato y guarda el archivo. Se crea en esta misma página, y también funciona sin wifi.",
    demo_titulo="Tres días en Lisboa", demo_fecha="14 nov 2026", tu="Tú", foto="Foto 1", rutas=("fotos/foto-01.svg", "artefactos/presupuesto.svg"),
    columnas=["numero", "quien", "mensaje"], claves=["titulo", "mensajes", "quien", "texto"],
    m1="Quiero ver esto al atardecer. ¿Cómo reparto tres días?", m2="Deja el mirador para el primer día, que llegas sin prisa:",
    m2_corto="Deja el mirador para el primer día, que llegas sin prisa…", m3="Presupuesto por persona", m3_corto="Presupuesto por persona, en un artefacto",
    tabla=[["Día", "Mañana", "Tarde"], ["1", "Alfama", "Mirador al atardecer"], ["2", "Belém", "Museo y río"], ["3", "Sintra", "Vuelta"]],
    euros="{} €", gastos=["Vuelos", "Hotel", "Comida", "Transporte", "Entradas"], gastos_alt="Gráfica de barras: vuelos 110 €, hotel 240 €, comida 135 €, transporte 32 €, entradas 48 €",
    h_idea="Para hacer un PDF no hace falta un servidor",
    idea="Algunos exportadores crean el documento en su propio servidor, así que antes tienen que enviar allí tus mensajes y tus fotos. Tu navegador ya sabe hacer ese trabajo. La idea de esta extensión es dejárselo a él.",
    con="Con un servidor de por medio", su_servidor="Su servidor", con_alt="El chat va de Claude a tu ordenador, de ahí al servidor del exportador, y vuelve como documento",
    con_pie="Tu chat acaba en un sitio más, y no puedes ver qué pasa allí con él.",
    sin="Con esta extensión", sin_alt="El chat va de Claude a tu ordenador, y el documento se crea ahí", sin_pie="El chat llega a tu ordenador, como cada vez que lo abres, y el documento se crea ahí.",
    h_elegir="Llévate un chat o todos", elegir="Busca entre todos los chats de tu cuenta por título, proyecto o fecha, y marca los que quieras. También puedes guardar un proyecto entero o solo unos mensajes de un chat.",
    usos=[("PDF", "para leer, imprimir o entregar"), ("Markdown", "para tus notas u otra IA"), ("HTML", "para abrirlo en cualquier navegador"), ("Texto", "para pegarlo donde quieras"), ("CSV", "para una hoja de cálculo"), ("JSON", "para tus propios programas")],
    alt_todos="La extensión con la lista de todos los chats, un buscador y tres marcados, y los formatos y opciones a la derecha",
    h_sale="Queda como lo recuerdas",
    sale=[("Las fotos, en su sitio", "Dentro del documento, o numeradas en una carpeta al lado."),
          ("Los artefactos, como imagen", "Una gráfica se guarda como gráfica, no como una página de código."),
          ("El proyecto completo", "Sus instrucciones y sus archivos van junto a los chats."),
          ("Una comprobación al final", "Compara el documento con lo que ha dado Claude y te dice si falta algo.")],
    alt_doc="Un chat exportado con la extensión: la foto, la tabla y la gráfica del artefacto, en un solo documento",
    h_fiar="No hace falta que te fíes de mí", fiar="Todo lo que digo sobre privacidad se puede comprobar en el código, que es público.",
    pruebas=[("Solo lee, y solo de claude.ai", f'Es donde ya están tus chats. Allí no envía ni cambia nada. Todo lo que hace con la red está en <a href="{CODIGO}lector.js">lector.js</a>.'),
             ("La página que crea los documentos no tiene internet", f'Sus conexiones están bloqueadas en <a href="{CODIGO}manifest.json">manifest.json</a>, y es el navegador quien lo hace cumplir.'),
             ("Sin cuenta, sin analítica y sin servidor", "No pide acceso a tu historial, a tus pestañas ni a otras webs. Esta página tampoco carga nada de otros sitios ni te sigue."),
             ("El aviso que vas a ver", "Al instalarla, el navegador dice que puede leer y cambiar tus datos en claude.ai. Necesita ese acceso para leer tus chats."),
             ("Lo que depende de ti", "Los archivos guardados no van cifrados. Cuídalos igual que los chats.")],
    h_instalar="Instálala en cuatro pasos", instalar_intro="No está en la tienda de Chrome, así que se carga a mano. Solo hay que hacerlo una vez.",
    instalar=[f'<a href="{ZIP}">Descarga el zip</a> y descomprímelo en una carpeta fija. El navegador usa la extensión desde ahí, así que no la muevas ni la borres.',
              "Abre <code>brave://extensions</code> o <code>chrome://extensions</code> y activa el <strong>Modo de desarrollador</strong>.",
              "Pulsa <strong>Cargar descomprimida</strong> y elige la carpeta <code>exportador-claude-local</code>.",
              "Recarga Claude. El botón <strong>Exportar</strong> está abajo a la derecha."],
    h_limites="Conviene saber",
    limites=["El PDF se guarda desde la ventana de imprimir del navegador, y varios chats salen en un solo PDF. En los demás formatos puedes tener un archivo por chat.",
             "Los artefactos se guardan como imagen fija, así que sus botones no funcionan.",
             "En Markdown, las fotos van en una carpeta junto al texto. No las separes.",
             "No exporta chats de Cowork, temporales ni compartidos.",
             "No se actualiza sola. Para tener una versión nueva, descarga otra vez el zip.",
             "Usa las direcciones internas de claude.ai, que no son públicas. Si Claude las cambia, habrá que actualizar la extensión."],
    ayuda=f'Si algo falla, <a href="{REPO}/issues">abre un issue en GitHub</a>, sin pegar chats privados. Si te sirve, <a href="{REPO}">déjale una estrella</a>.',
    pie='Hecha por Monchilin (<a href="https://www.damianvidalc.com">damianvidalc.com</a>), estudiante de Ingeniería Biomédica. Licencia MIT. Las capturas y el ejemplo usan chats inventados. No tiene relación con Anthropic. Claude es una marca de Anthropic.',
)

assert EN.keys() == ES.keys()
(DOCS / "index.html").write_text(pagina(EN, ""), encoding="utf-8")
(DOCS / "es").mkdir(exist_ok=True)
(DOCS / "es" / "index.html").write_text(pagina(ES, "../"), encoding="utf-8")
print("ok: docs/index.html y docs/es/index.html")
