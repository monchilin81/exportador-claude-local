// Convierte los datos de Claude en documentos. Sin red y sin acceso a la página: solo entra y sale texto.
import { Marked } from './lib/marked.js';
import katex from './lib/katex.js';

const RAIZ = '00000000-0000-4000-8000-000000000000';
const LENGUAJES = {
  'application/vnd.ant.react': 'jsx', 'application/vnd.ant.mermaid': 'mermaid', 'text/html': 'html',
  'image/svg+xml': 'svg', 'text/markdown': 'markdown', 'application/json': 'json', 'text/css': 'css',
};
const TEXTO = /\.(md|txt|rst|tex|bib|html?|css|scss|jsx?|mjs|tsx?|vue|svelte|svg|json|xml|ya?ml|toml|ini|cfg|csv|tsv|sql|log|sh|zsh|bat|ps1|py|ipynb|java|c|cpp|h|hpp|cs|go|rs|php|rb|swift|kt|scala|r|m|lua|dart|pl|vim|mermaid|mmd)$/i;
const IMAGEN = /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i;

export const esImagen = (n) => IMAGEN.test(n || '');
export const esTexto = (n) => TEXTO.test(n || '');
// Artefactos que en Claude se ven dibujados, no como código.
const CLASES = { jsx: 'react', tsx: 'react', html: 'html', htm: 'html', svg: 'svg', mermaid: 'mermaid', mmd: 'mermaid' };
export const claseVisual = (ext) => CLASES[ext] || null;
export const base = (ruta) => String(ruta || '').split('/').pop() || 'archivo';
const extension = (n) => (String(n).match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();

export const escapar = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const fecha = (iso) => {
  const d = new Date(iso || NaN);
  return Number.isNaN(+d) ? '' : d.toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export const nombreArchivo = (t, max = 90) => {
  let n = String(t || '').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim();
  n = [...n].slice(0, max).join('').replace(/^\.+|[. ]+$/g, '');
  return n || 'Sin título';
};

// Reserva nombres sin repetir (Mac no distingue mayúsculas de minúsculas).
export const sinRepetir = () => {
  const usados = new Set();
  return (n) => {
    const [, tronco, ext] = n.match(/^(.*?)(\.[a-z0-9]{1,8})?$/is);
    let r = n;
    for (let i = 2; usados.has(r.toLowerCase()); i++) r = `${tronco} (${i})${ext || ''}`;
    usados.add(r.toLowerCase());
    return r;
  };
};

/* ---------- Del formato de Claude a uno sencillo ---------- */

// Un chat guarda también las versiones editadas. Esto devuelve la conversación que se ve en pantalla.
export function hilo(chat) {
  const todos = chat.chat_messages || [];
  const hoja = chat.current_leaf_message_uuid;
  if (!hoja) return todos;
  const por = new Map(todos.map((m) => [m.uuid, m]));
  if (!por.has(hoja)) return todos;
  const camino = [];
  const vistos = new Set();
  for (let id = hoja; id && id !== RAIZ && por.has(id) && !vistos.has(id); id = por.get(id).parent_message_uuid) {
    vistos.add(id);
    camino.unshift(por.get(id));
  }
  // Sin enlaces entre mensajes no se puede reconstruir: mejor todo que perder algo.
  return camino.length === 1 && todos.length > 1 && !camino[0].parent_message_uuid ? todos : camino;
}

const bloques = (m) => (Array.isArray(m.content) && m.content.length ? m.content : m.text ? [{ type: 'text', text: m.text }] : []);
const limpiar = (t) => String(t ?? '').replace(/<uploaded_files>[\s\S]*?<\/uploaded_files>\s*/g, '');
const cadena = (v) => (typeof v === 'string' ? v : JSON.stringify(v ?? '', null, 2));
const textoDe = (c) => (typeof c === 'string' ? c : (c || []).filter((x) => x?.type === 'text').map((x) => x.text).join('\n'));

export function resumen(m, max = 160) {
  const t = bloques(m).filter((b) => b.type === 'text').map((b) => limpiar(b.text)).join(' ').replace(/\s+/g, ' ').trim();
  if (t) return t.length > max ? t.slice(0, max) + '…' : t;
  const n = [...(m.files_v2 || m.files || []), ...(m.attachments || [])].map((f) => f.file_name).filter(Boolean);
  return n.length ? n.join(', ') : '(sin texto)';
}

const fotoAdjunta = (f, org) => {
  const id = f.file_uuid || f.uuid;
  return {
    t: 'foto', nombre: f.file_name || 'imagen',
    // Primero la original; si Claude no la da, la versión que enseña en el chat.
    urls: [id && `/api/organizations/${org}/files/${id}/contents`, f.preview_url, f.preview_asset?.url, f.thumbnail_url].filter(Boolean),
  };
};

const archivoAdjunto = (f, org) => {
  const id = f.file_uuid || f.uuid;
  return {
    t: 'archivo', nombre: f.file_name || 'archivo',
    urls: [f.document_asset?.url, id && `/api/organizations/${org}/files/${id}/contents`].filter(Boolean),
  };
};

export function convertir(chat, org, op, elegidos = null) {
  const mensajes = hilo(chat).filter((m) => !elegidos || elegidos.has(m.uuid));

  // Artefactos: se reconstruyen aplicando los cambios en orden y se muestra la última versión.
  const obras = new Map();
  const toques = mensajes.map(() => new Set());
  const poner = (i, clave, datos) => { obras.set(clave, { ...obras.get(clave), ...datos, ultimo: i }); toques[i].add(clave); };
  const cambiar = (i, clave, viejo, nuevo) => {
    const o = obras.get(clave);
    if (!o) return;
    const p = viejo ? o.texto.indexOf(viejo) : -1;
    poner(i, clave, p < 0 ? { incompleto: true } : { texto: o.texto.slice(0, p) + (nuevo ?? '') + o.texto.slice(p + viejo.length) });
  };
  mensajes.forEach((m, i) => bloques(m).forEach((b) => {
    if (b.type !== 'tool_use' || !b.input) return;
    const e = b.input;
    if (b.name === 'artifacts' && e.id) {
      const clave = 'a:' + e.id;
      if (e.command === 'update') cambiar(i, clave, e.old_str, e.new_str);
      else if (e.content != null) {
        const antes = obras.get(clave);
        const tipo = e.type || antes?.tipo;
        poner(i, clave, { titulo: e.title || antes?.titulo || e.id, tipo, visible: true, texto: e.content, incompleto: false,
          lenguaje: LENGUAJES[tipo] || e.language || antes?.lenguaje || '' });
      }
    } else if (b.name === 'create_file' && e.path) {
      poner(i, 'f:' + e.path, { titulo: base(e.path), lenguaje: extension(e.path), texto: e.file_text ?? '', ruta: e.path,
        visible: /\/outputs\//.test(e.path), incompleto: false });
    } else if (b.name === 'str_replace' && e.path) cambiar(i, 'f:' + e.path, e.old_str, e.new_str);
  }));

  const presentados = new Set(mensajes.flatMap((m) => bloques(m).filter((b) => b.name === 'present_files')
    .flatMap((b) => (b.input?.filepaths || []).map((r) => r?.path || r?.file_path || r))));

  const salida = mensajes.map((m, i) => {
    const partes = [];
    const fuentes = new Map();
    const entregadas = new Set();
    const usuario = m.sender === 'human';

    const lista = m.files_v2?.length ? m.files_v2 : m.files || [];
    for (const f of lista) {
      if (!f) continue;
      const foto = f.file_kind ? f.file_kind === 'image' : esImagen(f.file_name);
      partes.push(foto ? fotoAdjunta(f, org) : archivoAdjunto(f, org));
    }
    for (const a of m.attachments || []) partes.push({ t: 'adjunto', nombre: a.file_name || 'Texto pegado', texto: a.extracted_content || '' });
    for (const s of m.sync_sources || []) partes.push({ t: 'adjunto', nombre: s.name || s.config?.name || s.type || 'Documento enlazado', texto: '' });

    for (const b of bloques(m)) {
      if (b.type === 'text') {
        const t = usuario ? limpiar(b.text) : b.text;
        if (t?.trim()) partes.push({ t: 'texto', md: t });
        for (const c of b.citations || []) {
          const url = c.url || c.details?.url || c.metadata?.url;
          if (/^https?:/.test(url || '')) fuentes.set(url, c.title || c.metadata?.title || url);
        }
      } else if (b.type === 'thinking') {
        if (op.pensamiento && b.thinking?.trim()) partes.push({ t: 'pensamiento', md: b.thinking });
      } else if (b.type === 'image') partes.push(imagenSuelta(b, org));
      else if (b.type === 'tool_use') {
        const e = b.input || {};
        if (typeof e.widget_code === 'string' && op.artefactos) {
          partes.push({ t: 'visual', clase: /^\s*<svg[\s>]/i.test(e.widget_code) ? 'grafico' : 'widget', nombre: String(e.title || 'Gráfico').replace(/_/g, ' '), lenguaje: 'html', texto: e.widget_code });
        } else if (b.name === 'ask_user_input_v0') {
          const l = (Array.isArray(e.questions) ? e.questions : []).filter((q) => q?.question);
          if (l.length) partes.push({ t: 'texto', md: l.map((q) => `**${q.question}**\n${(q.options || []).map((o) => `- ${o?.label ?? o}`).join('\n')}`).join('\n\n') });
        } else if (b.name === 'present_files') {
          for (const x of e.filepaths || []) {
            const ruta = typeof x === 'string' ? x : x?.path || x?.file_path;
            if (!ruta || entregadas.has(ruta)) continue;
            entregadas.add(ruta);
            const urls = [`/api/organizations/${org}/conversations/${chat.uuid}/wiggle/download-file?path=${encodeURIComponent(ruta)}`];
            if (esImagen(ruta)) partes.push({ t: 'foto', nombre: base(ruta), urls });
            else if (op.artefactos) {
              partes.push({ t: 'archivo', nombre: base(ruta), urls, creado: true,
                respaldo: obras.get('f:' + ruta)?.texto, mostrar: esTexto(ruta) });
            }
          }
        } else if (/_display_v0$/.test(b.name || '') && !op.herramientas) {
          partes.push({ t: 'nota', texto: `Aquí Claude mostraba un elemento especial (${b.name.replace('_display_v0', '').replace(/_/g, ' ')}) que no se puede exportar.` });
        } else if (op.herramientas && b.name !== 'artifacts') {
          partes.push({ t: 'herramienta', nombre: b.name || 'herramienta', texto: cadena(e) });
        }
      } else if (b.type === 'tool_result') {
        const c = Array.isArray(b.content) ? b.content : [];
        for (const x of c) if (x?.type === 'image') partes.push(imagenSuelta(x, org));
        if (b.name === 'web_search' || b.name === 'web_fetch') {
          for (const x of c) if (/^https?:/.test(x?.url || '')) fuentes.set(x.url, x.title || x.url);
        }
        const t = textoDe(b.content);
        if (op.herramientas && b.name !== 'artifacts' && t.trim()) partes.push({ t: 'herramienta', nombre: `Resultado de ${b.name || 'herramienta'}`, texto: t });
      } else if (op.herramientas) partes.push({ t: 'herramienta', nombre: b.type || 'bloque', texto: cadena(b) });
    }

    if (op.artefactos) {
      for (const clave of toques[i]) {
        const o = obras.get(clave);
        if (!o.visible || presentados.has(o.ruta)) continue; // los entregados ya salen como archivo
        if (o.ultimo !== i) partes.push({ t: 'nota', texto: `Artefacto «${o.titulo}»: versión intermedia, la final está más abajo.` });
        else if (claseVisual(o.lenguaje) && o.tipo !== 'application/vnd.ant.code') partes.push({ t: 'visual', clase: claseVisual(o.lenguaje), nombre: o.titulo, lenguaje: o.lenguaje, texto: o.texto });
        else partes.push({ t: 'codigo', titulo: o.titulo, lenguaje: o.lenguaje, texto: o.texto, documento: o.tipo === 'text/markdown' || (o.lenguaje === 'md' && !!o.ruta) });
        if (o.ultimo === i && o.incompleto) partes.push({ t: 'nota', texto: `Puede faltar algún cambio en «${o.titulo}»: no se ha podido reconstruir entero.` });
      }
    }
    if (op.fuentes && fuentes.size) partes.push({ t: 'fuentes', lista: [...fuentes].map(([url, titulo]) => ({ url, titulo })) });
    return { id: m.uuid, rol: usuario ? 'Tú' : 'Claude', usuario, fecha: m.created_at || '', partes: op.fotos ? partes : partes.filter((p) => p.t !== 'foto') };
  });

  return { id: chat.uuid, titulo: chat.name || 'Chat sin título', creado: chat.created_at, actualizado: chat.updated_at, mensajes: salida };
}

function imagenSuelta(b, org) {
  const s = b.source || {};
  const id = b.file_uuid || s.file_uuid;
  const nombre = b.file_name || b.title || 'imagen.png';
  if (s.type === 'base64' && s.data) return { t: 'foto', nombre, urls: [], directo: { mime: s.media_type || 'image/png', b64: s.data } };
  return { t: 'foto', nombre, urls: [s.url, b.url, b.preview_url, id && `/api/organizations/${org}/files/${id}/contents`].filter(Boolean) };
}

/* ---------- Markdown a HTML ---------- */

const formula = (tex, bloque) => {
  try { return katex.renderToString(tex, { output: 'mathml', displayMode: bloque, throwOnError: true, trust: false, strict: false }); }
  catch { return bloque ? `<pre><code>${escapar(tex)}</code></pre>` : `<code>${escapar(tex)}</code>`; }
};
const conFormula = (name, level, inicio, regla, bloque) => ({
  name, level,
  start: (s) => { const i = s.search(inicio); return i < 0 ? undefined : i; },
  tokenizer(s) { const m = regla.exec(s); return m ? { type: name, raw: m[0], tex: (m[1] ?? m[2]).trim() } : undefined; },
  renderer: (t) => formula(t.tex, bloque),
});
const md = new Marked({ gfm: true, breaks: true });
md.use({
  extensions: [
    conFormula('formulaBloque', 'block', /\$\$|\\\[/, /^ {0,3}(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])[ \t]*(?:\n|$)/, true),
    conFormula('formulaDoble', 'inline', /\$\$|\\\[/, /^(?:\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\])/, true),
    // $…$ solo si no parece dinero: «$5 y $10» se queda como está.
    conFormula('formula', 'inline', /\$|\\\(/, /^(?:\$(?![\s$])((?:\\.|[^\\$\n])*?(?:\\.|[^\\$\s]))\$(?!\d)|\\\(([\s\S]+?)\\\))/, false),
  ],
  renderer: {
    html: (t) => escapar(t.text), // el HTML de un chat se enseña, nunca se ejecuta
    link(t) {
      const dentro = this.parser.parseInline(t.tokens);
      return /^(https?:|mailto:)/i.test(t.href) ? `<a href="${escapar(t.href)}" rel="noreferrer noopener" target="_blank">${dentro}</a>` : dentro;
    },
    // Una imagen de otra web haría que el documento se conectara al abrirlo: se deja como enlace.
    image: (t) => (/^https?:/i.test(t.href) ? `<a href="${escapar(t.href)}" rel="noreferrer noopener" target="_blank">${escapar(t.text || 'Imagen externa')}</a>` : escapar(t.text)),
  },
});
export const mdAHtml = (t) => md.parse(String(t ?? ''));

/* ---------- Documentos ---------- */

// Lo que se ve de una foto: incrustada, como archivo aparte (r.ruta) o el aviso de que falta.
const enlace = (ruta) => ruta.split('/').map((x) => encodeURIComponent(x).replace(/[()'*!]/g, (c) => '%' + c.charCodeAt(0).toString(16))).join('/');
const origenFoto = (p) => (p.ruta ? enlace(p.ruta) : p.datos ? `data:${p.datos.mime};base64,${p.datos.b64}` : null);
const noDisponible = (p) => `Foto no disponible: ${p.nombre}`;
const nombreFoto = (p) => (p.num ? `Foto ${p.num}: ${p.nombre}` : p.nombre);

const plegable = (titulo, html, abierto = false) => `<details${abierto ? ' open' : ''}><summary>${escapar(titulo)}</summary>${html}</details>`;
const codigoHtml = (t) => `<pre><code>${escapar(t)}</code></pre>`;

function parteHtml(p, op) {
  switch (p.t) {
    case 'texto': return `<div class="texto">${mdAHtml(p.md)}</div>`;
    case 'pensamiento': return plegable('Razonamiento', mdAHtml(p.md), op.abierto);
    case 'herramienta': return plegable(p.nombre, codigoHtml(p.texto), op.abierto);
    case 'nota': return `<p class="nota">${escapar(p.texto)}</p>`;
    case 'visual': return `<section class="visual"><h4>${escapar(p.nombre)}</h4>${(p.imagenes || []).map((i) => `<img src="${escapar(origenFoto(i))}" alt="${escapar(p.nombre)}">`).join('')}</section>`;
    case 'codigo': return `<section class="obra"><h4>${escapar(p.titulo)}</h4>${p.documento ? mdAHtml(p.texto) : codigoHtml(p.texto)}</section>`;
    case 'foto': { const s = origenFoto(p); return s ? `<figure><img src="${escapar(s)}" alt="${escapar(p.nombre)}"></figure>` : `<p class="nota">${escapar(noDisponible(p))}</p>`; }
    case 'adjunto': return p.texto ? plegable(p.nombre, codigoHtml(p.texto), op.abierto) : `<p class="nota">Adjunto: ${escapar(p.nombre)}</p>`;
    case 'archivo':
      if (p.texto != null) return `<section class="obra"><h4>${escapar(p.nombre)}</h4>${/\.md$/i.test(p.nombre) ? mdAHtml(p.texto) : codigoHtml(p.texto)}</section>`;
      return `<p class="nota">Archivo: ${escapar(p.nombre)}${p.falta ? ' (no disponible)' : ''}</p>`;
    case 'fuentes': return plegable('Fuentes', `<ul>${p.lista.map((f) => `<li><a href="${escapar(f.url)}" rel="noreferrer noopener" target="_blank">${escapar(f.titulo)}</a></li>`).join('')}</ul>`, op.abierto);
    default: return '';
  }
}

export function chatHtml(c, op, n = 1) {
  const cuerpo = c.mensajes.map((m, i) => `<article class="mensaje ${m.usuario ? 'tu' : 'claude'}" id="c${n}m${i + 1}">
<header><b>${m.rol}</b>${op.fechas && m.fecha ? `<time>${escapar(fecha(m.fecha))}</time>` : ''}</header>
${m.partes.map((p) => parteHtml(p, op)).join('\n')}</article>`).join('\n');
  return `<section class="chat" id="c${n}"><h1>${escapar(c.titulo)}</h1>${op.fechas ? `<p class="nota">${escapar(fecha(c.creado))}</p>` : ''}\n${cuerpo}</section>`;
}

export function indiceHtml(chats, op) {
  if (!op.indice) return '';
  const filas = chats.length > 1
    ? chats.map((c, i) => `<li><a href="#c${i + 1}">${escapar(c.titulo)}</a></li>`)
    : chats[0].mensajes.map((m, i) => [m, i]).filter(([m]) => m.usuario).map(([m, i]) => {
      const t = m.partes.find((p) => p.t === 'texto')?.md.replace(/\s+/g, ' ').trim() || m.partes[0]?.nombre || 'Mensaje';
      return `<li><a href="#c1m${i + 1}">${escapar(t.length > 110 ? t.slice(0, 110) + '…' : t)}</a></li>`;
    });
  return filas.length > 1 ? `<nav${chats.length > 1 ? ' class="varios"' : ''}><h2>Índice</h2><ol>${filas.join('')}</ol></nav>` : '';
}

export function estiloDocumento(op) {
  const osc = op.oscuro;
  const c = osc ? { f: '#1b1d1f', t: '#e6e6e3', s: '#a3a7a8', l: '#3a3e41', c: '#26292c', u: '#24302f', a: '#7fc4bd' }
    : { f: '#fff', t: '#1c1e1f', s: '#61676a', l: '#d9dcdc', c: '#f4f5f5', u: '#edf4f3', a: '#1f5f5b' };
  return `.doc{color:${c.t};background:${c.f};font:${op.letra || 12}pt/1.55 ${op.fuente === 'serif' ? 'Georgia,"Times New Roman",serif' : 'system-ui,-apple-system,"Segoe UI",sans-serif'};overflow-wrap:break-word}
.doc h1{font-size:1.7em;line-height:1.25;margin:0 0 .3em}.doc h2{font-size:1.3em}.doc h3{font-size:1.12em}.doc h4{font-size:1em}
.doc h2,.doc h3,.doc h4{line-height:1.3;margin:1.2em 0 .4em;break-after:avoid}
.doc a{color:${c.a}}.doc p{margin:.55em 0}.doc ul,.doc ol{padding-left:1.5em}
.doc .nota{color:${c.s};font-size:.88em}
.doc .mensaje{margin:1.5em 0}.doc .mensaje>header{display:flex;gap:.8em;align-items:baseline;margin-bottom:.3em;break-after:avoid}
.doc .mensaje>header time{color:${c.s};font-size:.82em}
.doc .tu{background:${c.u};border-radius:8px;padding:.8em 1em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.doc pre{background:${c.c};border:1px solid ${c.l};border-radius:6px;padding:.7em .9em;overflow-x:auto;font-size:.84em;line-height:1.45}
.doc code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.92em}.doc pre code{font-size:1em}
.doc :not(pre)>code{background:${c.c};border-radius:4px;padding:.1em .3em}
.doc table{border-collapse:collapse;margin:.8em 0;font-size:.93em;display:block;overflow-x:auto}.doc th,.doc td{border:1px solid ${c.l};padding:.35em .6em;text-align:left;vertical-align:top}
.doc blockquote{margin:.8em 0;padding-left:1em;border-left:2px solid ${c.l};color:${c.s}}
.doc figure{margin:.8em 0;break-inside:avoid}.doc figcaption{color:${c.s};font-size:.85em}
.doc img{max-width:100%;border-radius:6px}.doc .visual{margin:1em 0}.doc .visual h4{margin:.4em 0}.doc .visual img{display:block;border:1px solid ${c.l}}
.doc details{margin:.7em 0;border:1px solid ${c.l};border-radius:6px;padding:.45em .8em}.doc summary{cursor:pointer;color:${c.s};font-size:.92em}
.doc .obra{margin:.9em 0;border:1px solid ${c.l};border-radius:6px;padding:.2em .9em .6em}.doc .obra h4{margin:.6em 0}
.doc nav{margin:1.5em 0 2.5em}.doc nav li{margin:.25em 0}.doc math[display=block]{margin:.7em 0;overflow-x:auto}
@media print{.doc img{max-height:22cm}.doc pre,.doc pre code{white-space:pre-wrap;overflow-wrap:anywhere;overflow:visible}.doc table{display:table}
.doc .chat+.chat,.doc nav.varios+.chat{break-before:page}${op.saltoPagina ? '.doc .mensaje.tu:not(:first-of-type){break-before:page}' : ''}}`;
}

export function aHtml(chats, op, titulo) {
  const o = op;
  const uno = chats.length === 1;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(titulo)}</title>
<style>${estiloDocumento(o)} body{margin:0;background:${o.oscuro ? '#1b1d1f' : '#fff'}}.doc{max-width:46rem;margin:0 auto;padding:2.5rem 1.25rem}</style></head>
<body><main class="doc">${uno ? '' : `<h1>${escapar(titulo)}</h1>`}${indiceHtml(chats, o)}${chats.map((c, i) => chatHtml(c, o, i + 1)).join('\n')}</main></body></html>`;
}

const valla = (t, lenguaje = '') => {
  const n = Math.max(3, ...[...String(t).matchAll(/`+/g)].map((m) => m[0].length + 1));
  return `${'`'.repeat(n)}${lenguaje}\n${t}${String(t).endsWith('\n') ? '' : '\n'}${'`'.repeat(n)}`;
};
// Las imágenes de otras webs pasan a enlace, sin tocar los bloques de código.
const sinRemotas = (t) => String(t).split(/(^ {0,3}(?:```|~~~)[\s\S]*?^ {0,3}(?:```|~~~)[ \t]*$|`[^`\n]+`)/m)
  .map((x, i) => (i % 2 ? x : x.replace(/!\[([^\]]*)\]\((https?:[^)]+)\)/g, (_, a, u) => `[${a || 'Imagen externa'}](${u})`))).join('');
const linea = (t) => String(t).replace(/[\r\n]+/g, ' ').replace(/([[\]])/g, '\\$1');

const documentoMd = (titulo, t) => `**${linea(titulo)}**\n\n---\n\n${sinRemotas(t).trim()}\n\n---`;

function parteMd(p) {
  switch (p.t) {
    case 'texto': return sinRemotas(p.md);
    case 'pensamiento': return `> **Razonamiento**\n>\n${p.md.split('\n').map((l) => '> ' + l).join('\n')}`;
    case 'herramienta': return `**${linea(p.nombre)}**\n\n${valla(p.texto)}`;
    case 'nota': return `*${linea(p.texto)}*`;
    case 'visual': return `**${linea(p.nombre)}**\n\n${(p.imagenes || []).map((i) => `![${linea(p.nombre)}](${origenFoto(i)})`).join('\n\n')}${p.leido ? `\n\n> *Texto de la imagen:*  \n${p.leido.split('\n').map((l) => `> ${l.replace(/[\\*`<]/g, '\\$&').replace(/^([#>+-])/, '\\$1')}`).join('  \n')}` : ''}`;
    case 'codigo': return p.documento ? documentoMd(p.titulo, p.texto) : `**${linea(p.titulo)}**\n\n${valla(p.texto, p.lenguaje)}`;
    case 'foto': { const s = origenFoto(p); return s ? `![${linea(nombreFoto(p))}](${s})` : `*${linea(noDisponible(p))}*`; }
    case 'adjunto': return p.texto ? `**Adjunto: ${linea(p.nombre)}**\n\n${valla(p.texto)}` : `*Adjunto: ${linea(p.nombre)}*`;
    case 'archivo': return p.texto != null && /\.md$/i.test(p.nombre) ? documentoMd(p.nombre, p.texto) : p.texto != null ? `**${linea(p.nombre)}**\n\n${valla(p.texto, extension(p.nombre))}` : p.ruta ? `[${linea(p.nombre)}](${enlace(p.ruta)})` : `*Archivo: ${linea(p.nombre)}${p.falta ? ' (no disponible)' : ''}*`;
    case 'fuentes': return `**Fuentes**\n\n${p.lista.map((f) => `- [${linea(f.titulo)}](${f.url})`).join('\n')}`;
    default: return '';
  }
}
export const chatMd = (c, op) => `# ${linea(c.titulo)}\n\n${op.fechas && c.creado ? `*${fecha(c.creado)}*\n\n` : ''}${c.mensajes
  .map((m) => `## ${m.rol}${op.fechas && m.fecha ? ` · ${fecha(m.fecha)}` : ''}\n\n${m.partes.map(parteMd).filter(Boolean).join('\n\n')}`).join('\n\n')}\n`;
export const aMarkdown = (chats, op, titulo) => (chats.length === 1 ? chatMd(chats[0], op) : `# ${linea(titulo)}\n\n${chats.map((c) => chatMd(c, op)).join('\n---\n\n')}`);

function parteTxt(p) {
  switch (p.t) {
    case 'texto': return p.md;
    case 'pensamiento': return `[Razonamiento]\n${p.md}`;
    case 'herramienta': return `[${p.nombre}]\n${p.texto}`;
    case 'nota': return `[${p.texto}]`;
    case 'visual': return (p.imagenes || []).map((i) => `[Imagen: ${i.ruta || p.nombre}]`).join('\n') + (p.leido ? `\nTexto de la imagen:\n${p.leido}` : '');
    case 'codigo': return `[${p.titulo || p.nombre}]\n${p.texto}`;
    case 'foto': return p.ruta ? `[${nombreFoto(p)} (${p.ruta})]` : `[${noDisponible(p)}]`;
    case 'adjunto': return `[Adjunto: ${p.nombre}]${p.texto ? '\n' + p.texto : ''}`;
    case 'archivo': return p.texto != null ? `[${p.nombre}]\n${p.texto}` : `[Archivo: ${p.ruta || p.nombre}${p.falta ? ' (no disponible)' : ''}]`;
    case 'fuentes': return `[Fuentes]\n${p.lista.map((f) => `- ${f.titulo}: ${f.url}`).join('\n')}`;
    default: return '';
  }
}
const mensajeTxt = (m) => m.partes.map(parteTxt).filter(Boolean).join('\n\n');
const chatTxt = (c, op) => `${c.titulo}\n${'='.repeat(Math.min(60, [...c.titulo].length))}\n\n${c.mensajes
  .map((m) => `${m.rol}${op.fechas && m.fecha ? ` (${fecha(m.fecha)})` : ''}:\n${mensajeTxt(m)}`).join('\n\n')}\n`;
export const aTexto = (chats, op) => chats.map((c) => chatTxt(c, op)).join('\n\n');

export function aCsv(chats) {
  // Una celda que empieza por = + @ se ejecutaría como fórmula en Excel.
  const celda = (v) => { let t = String(v ?? ''); if (/^[=+@\t\r]/.test(t)) t = "'" + t; return `"${t.replace(/"/g, '""')}"`; };
  const filas = [['chat', 'numero', 'fecha', 'quien', 'mensaje']];
  for (const c of chats) c.mensajes.forEach((m, i) => filas.push([c.titulo, i + 1, m.fecha, m.rol, mensajeTxt(m)]));
  return '\ufeff' + filas.map((f) => f.map(celda).join(',')).join('\r\n') + '\r\n';
}

export const aJson = (chats, op, titulo) => JSON.stringify({
  titulo, exportado: new Date().toISOString(),
  chats: chats.map((c) => ({
    id: c.id, titulo: c.titulo, creado: c.creado, actualizado: c.actualizado,
    mensajes: c.mensajes.map((m) => ({
      quien: m.rol, fecha: m.fecha,
      partes: m.partes.map(({ t, urls, directo, datos, respaldo, mostrar, creado, imagenes, clase, clave, ...p }) => ({ tipo: t, ...p, ...(imagenes ? { imagenes: imagenes.map((i) => i.ruta) } : {}) })),
    })),
  })),
}, null, 2);

/* ---------- Comprobación ---------- */

// Vuelve a los datos que dio Claude y mira que cada mensaje y cada foto estén en el documento ya hecho.
const juntar = (t) => t.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '');
export const soloTexto = (doc, formato) => {
  const t = doc.replace(/data:image\/[\w+.-]+;base64,[A-Za-z0-9+/=]+/g, '');
  return formato === 'pdf' || formato === 'html' ? t.replace(/<[^>]+>/g, '').replace(/&#?\w+;/g, '') : formato === 'json' ? t.replace(/\\[nrt]/g, ' ') : t;
};
export function comprobar(crudos, chats, textoFinal, op) {
  const doc = juntar(textoFinal);
  let desde = 0;
  const esta = (l) => { let p = doc.indexOf(l, desde); if (p < 0) p = doc.indexOf(l); if (p >= 0) desde = p; return p >= 0; };
  const r = { mensajes: 0, fotos: 0, artefactos: 0, faltan: [] };
  crudos.forEach(({ chat, elegidos }, i) => {
    const originales = hilo(chat).filter((m) => !elegidos || elegidos.has(m.uuid));
    const hechos = new Map(chats[i].mensajes.map((m) => [m.id, m]));
    originales.forEach((m, k) => {
      const donde = `mensaje ${k + 1} de «${chats[i].titulo}»`;
      const h = hechos.get(m.uuid);
      if (!h) { r.faltan.push(`No está el ${donde}`); return; }
      r.mensajes++;
      // Solo líneas sin símbolos: fórmulas y formato cambian de aspecto al convertirse.
      const lineas = bloques(m).filter((b) => b.type === 'text').flatMap((b) => limpiar(b.text).split('\n'))
        .filter((l) => /^[\p{L}\p{N}\s.,;:¿?¡!%()"'-]+$/u.test(l) && !/^\s*\d+[.)]/.test(l)).map(juntar).filter((l) => l.length > 3);
      const perdidas = lineas.filter((l) => !esta(l)).length;
      if (perdidas) r.faltan.push(`Falta texto en el ${donde}`);
      if (op.fotos) {
        const esperadas = (m.files_v2?.length ? m.files_v2 : m.files || []).filter((f) => f && (f.file_kind ? f.file_kind === 'image' : esImagen(f.file_name))).length;
        const fotos = h.partes.filter((p) => p.t === 'foto');
        r.fotos += fotos.filter((p) => p.datos || p.ruta).length;
        if (fotos.length < esperadas) r.faltan.push(`Faltan fotos en el ${donde}`);
      }
      r.artefactos += h.partes.filter((p) => p.t === 'visual' || (p.t === 'codigo' && !p.extra) || (p.t === 'archivo' && p.texto != null)).length;
    });
  });
  return r;
}

/* ---------- ZIP (sin comprimir: las fotos ya vienen comprimidas) ---------- */

const TABLA = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLA[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

export function zip(archivos, ahora = new Date()) {
  const hora = (ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1);
  const dia = ((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate();
  const trozos = []; const central = []; let pos = 0;
  for (const { nombre, datos } of archivos) {
    const n = new TextEncoder().encode(nombre.normalize('NFC'));
    const d = typeof datos === 'string' ? new TextEncoder().encode(datos) : datos;
    const comun = new Uint8Array(26); const v = new DataView(comun.buffer);
    v.setUint16(0, 20, true); v.setUint16(2, 0x0800, true); v.setUint16(6, hora, true); v.setUint16(8, dia, true);
    v.setUint32(10, crc(d), true); v.setUint32(14, d.length, true); v.setUint32(18, d.length, true); v.setUint16(22, n.length, true);
    trozos.push(Uint8Array.of(0x50, 0x4b, 3, 4), comun, n, d);
    const cola = new Uint8Array(14); new DataView(cola.buffer).setUint32(10, pos, true);
    central.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), comun, cola, n);
    pos += 30 + n.length + d.length;
  }
  const largo = central.reduce((s, x) => s + x.length, 0);
  if (pos + largo > 0xfffffffe || archivos.length > 65534) throw new Error('La exportación pasa de 4 GB. Exporta menos chats de una vez.');
  const fin = new Uint8Array(22); const f = new DataView(fin.buffer);
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, archivos.length, true); f.setUint16(10, archivos.length, true);
  f.setUint32(12, largo, true); f.setUint32(16, pos, true);
  return new Blob([...trozos, ...central, fin], { type: 'application/zip' });
}
