#!/usr/bin/env python3
"""Genera docs/index.html (inglés) y docs/es/index.html (español) desde una sola plantilla.
Uso: python3 herramientas/web.py   (los textos están en EN y ES, abajo; se cambian ahí, nunca en los .html)."""
from pathlib import Path

REPO = "https://github.com/monchilin81/exportador-claude-local"
WEB = "https://monchilin81.github.io/exportador-claude-local/"
ZIP = f"{REPO}/releases/latest/download/exportador-claude-local.zip"
DOCS = Path(__file__).resolve().parent.parent / "docs"

def icono(trazos, clase="ico"):
    return (f'<svg class="{clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
            f'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{trazos}</svg>')

ABRIR = icono('<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>', "ico grande")
ELEGIR = icono('<path d="M4 7l2 2 3-4M4 16l2 2 3-4M13 7h7M13 16h7"/>', "ico grande")
GUARDAR = icono('<path d="M12 4v10M8 10l4 4 4-4M5 16v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/>', "ico grande")
FOTO = icono('<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 16l4-4 4 4 3-3 5 4"/>', "ico peq")
DIBUJO = icono('<path d="M6 20v-7M12 20V5M18 20v-9"/>', "ico peq")
CARPETA = icono('<path d="M4 7a1 1 0 0 1 1-1h5l2 2h7a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/>', "ico peq")
BIEN = icono('<path d="M5 12l5 5 9-10"/>', "ico peq")

def camino(titulo, pasos):
    trozos = '<li class="flecha" aria-hidden="true">→</li>'.join(f'<li{f" class={chr(34)}{c}{chr(34)}" if c else ""}>{x}</li>' for x, c in pasos)
    return f'<div><h3>{titulo}</h3><ol>{trozos}</ol></div>'

def pagina(t, raiz):
    img = f"{raiz}img/"
    pasos = "\n".join(
        f'      <li><div class="paso-ico">{ico}</div><span class="num">{i}</span><h3>{a}</h3><p>{b}</p></li>'
        for i, (ico, (a, b)) in enumerate(zip([ABRIR, ELEGIR, GUARDAR], t["pasos"]), 1))
    extras = "\n".join(f"      <li>{ico}{x}</li>" for ico, x in zip([FOTO, DIBUJO, CARPETA, BIEN], t["extras"]))
    instalar = "\n".join(f"      <li>{p}</li>" for p in t["instalar"])
    limites = "\n".join(f"      <li>{p}</li>" for p in t["limites"])
    estrella = f'<a class="boton" href="{REPO}">★ {t["estrella"]} <span class="cuenta" data-estrellas></span></a>'
    es = t["lang"] == "es"
    return f'''<!doctype html>
<html lang="{t["lang"]}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{t["titulo"]}</title>
  <meta name="description" content="{t["descripcion"]}">
  <link rel="icon" href="{img}favicon.png">
  <link rel="canonical" href="{WEB}{"es/" if es else ""}">
  <link rel="alternate" hreflang="en" href="{WEB}">
  <link rel="alternate" hreflang="es" href="{WEB}es/">
  <link rel="stylesheet" href="{raiz}estilo.css">
  <meta property="og:title" content="{t["nombre"]}">
  <meta property="og:description" content="{t["descripcion"]}">
  <meta property="og:image" content="{WEB}img/proyecto-claro.png">
</head>
<body>
<div class="envoltura">
  <header>
    <a class="marca" href="./"><img src="{img}icono.svg" alt="">{t["nombre"]}</a>
    <nav>
      <a href="{t["otro_href"]}" lang="{t["otro_lang"]}" hreflang="{t["otro_lang"]}">{t["otro"]}</a>
      <a href="{REPO}">GitHub</a>
    </nav>
  </header>

  <main>
    <div class="portada">
      <img class="icono" src="{img}icono.svg" alt="">
      <h1>{t["h1"]}</h1>
      <p class="entrada">{t["entrada"]}</p>
      <div class="botones">
        <a class="boton principal" href="{ZIP}">{t["descargar"]}</a>
        {estrella}
      </div>
      <p class="nota">{t["nota"]}</p>
    </div>
  </main>
</div>

<div class="captura">
  <picture><source srcset="{img}proyecto-oscuro.png" media="(prefers-color-scheme: dark)"><img src="{img}proyecto-claro.png" alt="{t["alt1"]}" width="1060" height="779"></picture>
  <p>{t["pie1"]}</p>
</div>

<div class="envoltura">
  <section>
    <h2>{t["h_por_que"]}</h2>
    <p>{t["por_que"]}</p>
    <div class="camino">
      {camino(t["c1"], t["c1_pasos"])}
      {camino(t["c2"], t["c2_pasos"])}
    </div>
  </section>

  <section>
    <h2>{t["h_que"]}</h2>
    <ol class="pasos-visuales">
{pasos}
    </ol>
    <ul class="extras">
{extras}
    </ul>
    <div class="galeria">
      <figure><img src="{img}documento.png" alt="{t["alt2"]}" width="860" height="1056" loading="lazy"><figcaption>{t["alt2"]}</figcaption></figure>
    </div>
  </section>

  <section>
    <h2>{t["h_privada"]}</h2>
    <p>{t["privada"]}</p>
    <p>{t["privada_2"]}</p>
  </section>

  <section>
    <h2>{t["h_instalar"]}</h2>
    <ol class="pasos">
{instalar}
    </ol>
  </section>

  <section>
    <h2>{t["h_limites"]}</h2>
    <ul class="limites">
{limites}
    </ul>
  </section>

  <section>
    <h2>{t["h_open"]}</h2>
    <p>{t["open"]}</p>
    <div class="botones">{estrella}</div>
  </section>
</div>

<footer>
  <div class="envoltura">{t["pie"]}</div>
</footer>
<script src="{raiz}estrellas.js" defer></script>
</body>
</html>
'''

EN = dict(
    lang="en", nombre="Local exporter for Claude", otro="Español", otro_href="es/", otro_lang="es",
    titulo="Local exporter for Claude: save your chats without uploading them",
    descripcion="Free, open-source browser extension that saves your Claude chats and projects as PDF, Markdown or HTML, photos included. Everything is made on your computer.",
    h1="Save your Claude chats without uploading them.",
    entrada="One chat, a whole project or the ones you pick, as PDF, Markdown, HTML, text, CSV or JSON, with its photos and artifacts. The files are made in your browser, not on someone's server.",
    descargar="Download", estrella="Star on GitHub", nota="For Brave and Chrome · Free · MIT license · Interface in Spanish for now",
    alt1="The export page: a project's chats on the left, formats and options on the right",
    pie1="Pick the chats, the format and what to include. The screenshots use a made-up trip.",
    h_por_que="Why it exists",
    por_que="Some exporters build the PDF on their own server, so your messages and photos have to be sent there first. Your browser can do the whole job, so this one does it there.",
    c1="An exporter with a server", c1_pasos=[("Claude", ""), ("Your browser", ""), ("Their server", "fuera"), ("Your file", "")],
    c2="This one", c2_pasos=[("Claude", ""), ("Your browser", ""), ("Your file", "fin")],
    h_que="How it works",
    pasos=[("Click export in Claude", "In a chat, in a project or on the home page, to search all your chats."),
           ("Choose", "Everything or only some chats or messages, and one of six formats."),
           ("Save", "The file is saved on your computer, and the extension checks that nothing is missing.")],
    extras=["Photos included", "Artifacts saved as pictures, not code", "Project instructions and files", "Tells you if something couldn't be read"],
    alt2="An exported chat: the photo, the table and the artifact's chart, all in the document.",
    h_privada="What it can and can't do",
    privada="It only reads from claude.ai, where your chats already are, and it never sends or changes anything there. The page that makes the documents has its internet access blocked, and your browser enforces that. No account, no analytics, no servers, and no access to your history, tabs or other sites.",
    privada_2="When you install it, the browser says it can read and change your data on claude.ai: that's how it reads the chats. The exported files aren't encrypted, so keep them as safe as the chats themselves.",
    h_instalar="Install",
    instalar=[f'<a href="{ZIP}">Download the zip</a> and unzip it into a folder you\'ll keep. <strong>Don\'t move or delete that folder</strong>: the browser runs the extension from it. You can delete the zip.',
              "Open <code>brave://extensions</code> (or <code>chrome://extensions</code>) and turn on <strong>Developer mode</strong>.",
              "Click <strong>Load unpacked</strong> and choose the <code>exportador-claude-local</code> folder.",
              "Reload Claude if it was already open."],
    h_limites="Good to know",
    limites=["The PDF is saved from the browser's print window, and a whole project comes out as a single PDF. In the other formats you can get one file per chat.",
             "Artifacts are saved as a still picture, so their buttons don't work.",
             "In Markdown, photos go in a folder next to the text. Keep them together.",
             "It doesn't export Cowork, temporary or shared chats.",
             "It uses claude.ai's internal addresses, which aren't public. If Claude changes them, the extension will need an update."],
    h_open="Free and open source",
    open="It's free and MIT licensed, and you can read all of its code. If something fails, open an issue on GitHub, without pasting private chats.",
    pie='Made by Monchilin (<a href="https://www.damianvidalc.com">damianvidalc.com</a>), a biomedical engineering student. Not affiliated with Anthropic. Claude is a trademark of Anthropic.',
)

ES = dict(
    lang="es", nombre="Exportador local para Claude", otro="English", otro_href="../", otro_lang="en",
    titulo="Exportador local para Claude: guarda tus chats sin subirlos a ningún sitio",
    descripcion="Extensión gratis y open source que guarda tus chats y proyectos de Claude en PDF, Markdown o HTML, con sus fotos. Todo se crea en tu ordenador.",
    h1="Guarda tus chats de Claude sin subirlos a ningún sitio.",
    entrada="Un chat, un proyecto entero o los que tú elijas, en PDF, Markdown, HTML, texto, CSV o JSON, con sus fotos y artefactos. Los archivos se crean en tu navegador, no en el servidor de otro.",
    descargar="Descargar", estrella="Dale una estrella", nota="Para Brave y Chrome · Gratis · Licencia MIT · En español",
    alt1="La página de exportar: los chats del proyecto a la izquierda, formatos y opciones a la derecha",
    pie1="Eliges los chats, el formato y qué incluir. Las capturas usan un viaje inventado.",
    h_por_que="Por qué existe",
    por_que="Algunos exportadores crean el PDF en su propio servidor, así que antes tienen que enviar allí tus mensajes y tus fotos. Tu navegador puede hacer todo el trabajo, y este lo hace ahí.",
    c1="Un exportador con servidor", c1_pasos=[("Claude", ""), ("Tu navegador", ""), ("Su servidor", "fuera"), ("Tu archivo", "")],
    c2="Este", c2_pasos=[("Claude", ""), ("Tu navegador", ""), ("Tu archivo", "fin")],
    h_que="Cómo funciona",
    pasos=[("Pulsa exportar en Claude", "En un chat, en un proyecto o en el inicio, para buscar entre todos tus chats."),
           ("Elige", "Todo o solo algunos chats o mensajes, y uno de los seis formatos."),
           ("Guarda", "El archivo queda en tu ordenador, y la extensión comprueba que no falte nada.")],
    extras=["Con las fotos", "Artefactos como imagen, no como código", "Instrucciones y archivos del proyecto", "Te avisa si algo no se ha podido leer"],
    alt2="Un chat exportado: la foto, la tabla y la gráfica del artefacto, todo en el documento.",
    h_privada="Qué puede hacer y qué no",
    privada="Solo lee de claude.ai, donde ya están tus chats, y nunca envía ni cambia nada allí. La página que crea los documentos tiene bloqueado internet, y es el navegador quien lo hace cumplir. Sin cuenta, sin analítica, sin servidores y sin acceso a tu historial, tus pestañas ni otras webs.",
    privada_2="Al instalarla, el navegador avisa de que puede leer y cambiar tus datos en claude.ai: es lo que necesita para leer los chats. Los archivos exportados no van cifrados, así que guárdalos con el mismo cuidado que los chats.",
    h_instalar="Instalarla",
    instalar=[f'<a href="{ZIP}">Descarga el zip</a> y descomprímelo en una carpeta fija. <strong>No muevas ni borres esa carpeta</strong>: el navegador usa la extensión desde ahí. El zip sí lo puedes borrar.',
              "Abre <code>brave://extensions</code> (o <code>chrome://extensions</code>) y activa el <strong>Modo de desarrollador</strong>.",
              "Pulsa <strong>Cargar descomprimida</strong> y elige la carpeta <code>exportador-claude-local</code>.",
              "Recarga Claude si ya lo tenías abierto."],
    h_limites="Conviene saber",
    limites=["El PDF se guarda desde la ventana de imprimir del navegador, y un proyecto entero sale en un solo PDF. En los demás formatos puedes tener un archivo por chat.",
             "Los artefactos se guardan como imagen fija, así que sus botones no funcionan.",
             "En Markdown, las fotos van en una carpeta junto al texto. No las separes.",
             "No exporta chats de Cowork, temporales ni compartidos.",
             "Usa las direcciones internas de claude.ai, que no son públicas. Si Claude las cambia, habrá que actualizar la extensión."],
    h_open="Gratis y open source",
    open="Es gratis, tiene licencia MIT y puedes leer todo su código. Si algo falla, abre un issue en GitHub, sin pegar chats privados.",
    pie='Hecha por Monchilin (<a href="https://www.damianvidalc.com">damianvidalc.com</a>), estudiante de Ingeniería Biomédica. No tiene relación con Anthropic. Claude es una marca de Anthropic.',
)

(DOCS / "index.html").write_text(pagina(EN, ""), encoding="utf-8")
(DOCS / "es").mkdir(exist_ok=True)
(DOCS / "es" / "index.html").write_text(pagina(ES, "../"), encoding="utf-8")
print("ok: docs/index.html y docs/es/index.html")
