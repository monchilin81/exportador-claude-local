import { convertir, hilo, resumen, fecha, nombreArchivo, sinRepetir, chatHtml, indiceHtml, estiloDocumento, escapar,
  aHtml, aMarkdown, aTexto, aCsv, aJson, zip, base, claseVisual, soloTexto, comprobar } from './nucleo.js';
import { dibujar } from './dibujar.js';

const $ = (id) => document.getElementById(id);
const parametros = new URLSearchParams(location.search);
const pestana = parametros.has('pestana') ? Number(parametros.get('pestana')) : null;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

let org = null;
let vista = null; // { tipo:'chat'|'proyecto'|'todos', titulo, filas:[{id,titulo,sub,usuario}], chat?, proyecto? }
let marcados = new Set();
let cancelado = false;
let trabajando = false;

/* ---------- Lectura, siempre a través de la pestaña de Claude ---------- */

class Parada extends Error {}
const pedir = async (m) => {
  try { return await chrome.tabs.sendMessage(pestana, m); }
  catch { throw new Error('No encuentro la pestaña de Claude. Recárgala y vuelve a pulsar el botón de exportar.'); }
};
async function conReintentos(m) {
  for (let i = 0; ; i++) {
    if (cancelado) throw new Parada();
    const r = await pedir(m);
    if (r?.ok) return r;
    const s = r?.estado ?? 0;
    if (s === 429 && i < 4) {
      const seg = 5 * 2 ** i;
      const antes = $('estado').textContent;
      $('estado').textContent = `Claude pide ir más despacio. Sigo en ${seg} s…`;
      for (let k = 0; k < seg * 4 && !cancelado; k++) await espera(250);
      $('estado').textContent = antes;
    } else if ((s === 0 || s >= 500) && i < 2) await espera(1200 * (i + 1));
    else {
      throw Object.assign(new Error(s === 401 || s === 403 ? 'Claude no da acceso. Comprueba que tienes la sesión iniciada.'
        : s === 404 ? 'Claude dice que no existe.' : s === 429 ? 'Claude ha limitado las lecturas. Espera unos minutos.'
          : r?.error || `Error ${s || 'de lectura'}.`), { estado: s });
    }
  }
}
const json = async (ruta) => (await conReintentos({ orden: 'json', ruta })).datos;
const api = (r) => `/api/organizations/${org}/${r}`;
const leerChat = (id) => json(api(`chat_conversations/${id}?tree=True&rendering_mode=messages&render_all_tools=true`));

const lista = (d) => [d, d?.data, d?.conversations, d?.chat_conversations, d?.items].find(Array.isArray) || [];

// Pide la lista por páginas; si esa dirección no existe, usa la de reserva, que la da entera.
async function listaDeChats(porPaginas, entera, avance = () => {}) {
  const todos = new Map();
  const TAM = 50;
  try {
    for (let salto = 0, n = 0; n < 400; n++) {
      const d = await json(api(`${porPaginas}?limit=${TAM}&offset=${salto}`));
      const pag = lista(d);
      const antes = todos.size;
      for (const c of pag) if (c.uuid) todos.set(c.uuid, c);
      salto += pag.length;
      const mas = d?.has_more ?? d?.pagination?.has_more;
      avance(todos.size);
      if (!pag.length || todos.size === antes || mas === false) break; // sin ese dato, sigue hasta una página sin nada nuevo
    }
  } catch (e) {
    if (![400, 404, 405, 422].includes(e.estado)) throw e;
    for (const c of lista(await json(api(entera)))) if (c.uuid) todos.set(c.uuid, c);
  }
  return [...todos.values()].sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
}
const chatsDelProyecto = (id) => listaDeChats(`projects/${id}/conversations_v2`, `projects/${id}/conversations`);

const aBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
async function bajar(urls, vale = () => {}) {
  let ultimo;
  for (const ruta of urls) {
    try {
      const r = await conReintentos({ orden: 'archivo', ruta });
      if (!r.id) { const bytes = aBytes(r.b64); await vale(bytes); return { mime: r.mime, b64: r.b64, bytes }; }
      const partes = [aBytes(r.b64)];
      for (let n = 1; n < r.trozos; n++) partes.push(aBytes((await conReintentos({ orden: 'trozo', id: r.id, n })).b64));
      const bytes = new Uint8Array(await new Blob(partes).arrayBuffer());
      await vale(bytes);
      return { mime: r.mime, bytes };
    } catch (e) { if (e instanceof Parada) throw e; ultimo = e; }
  }
  throw ultimo || new Error('Sin dirección de descarga.');
}
const b64De = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
// El tipo real de la foto se mira en sus primeros bytes, no en lo que diga el servidor.
function tipoFoto(b) {
  const t = String.fromCharCode(...b.subarray(0, 16));
  if (t.startsWith('\x89PNG')) return 'image/png';
  if (t.startsWith('\xff\xd8')) return 'image/jpeg';
  if (t.startsWith('GIF8')) return 'image/gif';
  if (t.startsWith('RIFF') && t.slice(8, 12) === 'WEBP') return 'image/webp';
  if (t.startsWith('BM')) return 'image/bmp';
  if (/ftypavi[fs]/.test(t)) return 'image/avif';
  return /<svg[\s>]/i.test(new TextDecoder().decode(b.subarray(0, 2000))) ? 'image/svg+xml' : null;
}

// Una foto solo vale si el navegador consigue abrirla entera.
async function fotoValida(b) {
  const mime = tipoFoto(b);
  if (!mime) throw new Error('no es una imagen reconocible');
  if (mime === 'image/svg+xml') return;
  try { (await createImageBitmap(new Blob([b], { type: mime }))).close(); } catch { throw new Error('la imagen está dañada'); }
}

/* ---------- Opciones ---------- */

const POR_DEFECTO = { formato: 'pdf', fotos: true, artefactos: true, archivos: true, contexto: true, fuentes: true, fechas: true,
  pensamiento: false, pasos: false, codigoVisual: false, unir: 'no', fotosMarkdown: 'carpeta', papel: 'A4', fuente: 'sans', letra: '11',
  indice: true, numeros: true, saltoPagina: false, oscuro: false, nombre: 'titulo' };
const formulario = $('opciones');
const opciones = () => {
  const o = {};
  for (const k of Object.keys(POR_DEFECTO)) {
    const e = formulario.elements[k];
    o[k] = e.type === 'checkbox' ? e.checked : e.value;
  }
  return o;
};
function ponerOpciones() {
  let o = POR_DEFECTO;
  try { o = { ...o, ...JSON.parse(localStorage.getItem('opciones') || '{}') }; } catch { /* las de fábrica */ }
  for (const [k, v] of Object.entries(o)) {
    const e = formulario.elements[k];
    if (!e) continue;
    if (e.type === 'checkbox') e.checked = !!v; else e.value = v;
  }
}
function ajustar() {
  const o = opciones();
  for (const e of formulario.querySelectorAll('[data-vista],[data-formato]')) {
    e.hidden = (e.dataset.vista && !e.dataset.vista.split(' ').includes(vista?.tipo)) || (e.dataset.formato && !e.dataset.formato.split(' ').includes(o.formato));
  }
  $('copiar').hidden = trabajando || vista?.tipo !== 'chat' || ['pdf', 'html'].includes(o.formato);
  $('pista').textContent = o.formato === 'pdf'
    ? 'Se abre la ventana de imprimir: elige «Guardar como PDF». Los archivos van en un ZIP aparte.'
    : o.formato !== 'md' || !o.fotos ? '' : o.fotosMarkdown === 'dentro' ? 'Cada foto será una línea larguísima de letras en el archivo. Para verlas sin más, usa PDF o HTML.'
      : 'Si hay fotos, baja un ZIP. Descomprímelo y no separes el .md de su carpeta de fotos.';
  $('exportar').disabled = trabajando || !marcados.size;
  for (const b of $('ir').children) b.disabled = trabajando;
  const que = vista?.tipo === 'chat' ? ['mensaje', 'mensajes'] : ['chat', 'chats'];
  $('exportar').textContent = marcados.size ? `Exportar ${marcados.size} ${que[marcados.size === 1 ? 0 : 1]}` : 'Marca algo para exportar';
}
formulario.addEventListener('change', () => { localStorage.setItem('opciones', JSON.stringify(opciones())); ajustar(); });

/* ---------- Lista ---------- */

function pintarFilas() {
  $('filas').replaceChildren(...vista.filas.map((f, i) => {
    const li = document.createElement('li');
    const et = document.createElement('label');
    const c = Object.assign(document.createElement('input'), { type: 'checkbox', checked: marcados.has(f.id) });
    c.dataset.i = i;
    const t = document.createElement('span');
    t.append(Object.assign(document.createElement('b'), { textContent: f.titulo }), Object.assign(document.createElement('small'), { textContent: f.sub }));
    et.append(c, t);
    li.append(et);
    return li;
  }));
  filtrar();
}
const casillas = () => [...$('filas').querySelectorAll('input')];
const visibles = () => casillas().filter((c) => !c.closest('li').hidden);
const llano = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function filtrar() {
  const q = llano($('buscar').value.trim());
  const ver = vista.tipo === 'todos' ? $('filtro').value : '';
  const entra = (f) => (!ver || (ver === 'marcados' ? marcados.has(f.id) : ver === 'sueltos' ? !f.proyecto : f.proyecto === ver))
    && (!q || llano(`${f.titulo} ${f.sub}`).includes(q));
  let n = 0;
  for (const c of casillas()) { const si = entra(vista.filas[c.dataset.i]); c.closest('li').hidden = !si; n += si; }
  $('vacio').hidden = n > 0;
  if (!n && vista.filas.length) aviso(ver === 'marcados' && !q ? 'Todavía no has marcado ningún chat.' : 'No hay nada con esa búsqueda.');
}
const marcar = (c, si) => { c.checked = si; marcados[si ? 'add' : 'delete'](vista.filas[c.dataset.i].id); };
let ultima = null;
$('filas').addEventListener('click', (e) => {
  const c = e.target.closest('input[type=checkbox]');
  if (!c) return;
  const v = visibles();
  if (e.shiftKey && ultima && v.includes(ultima)) {
    const [a, b] = [v.indexOf(ultima), v.indexOf(c)].sort((x, y) => x - y);
    v.slice(a, b + 1).forEach((x) => marcar(x, c.checked));
  } else marcar(c, c.checked);
  ultima = c;
  ajustar();
});
$('buscar').addEventListener('input', filtrar);
$('filtro').addEventListener('change', filtrar);
function ponerFiltro(proyectos) {
  const op = (value, textContent) => Object.assign(document.createElement('option'), { value, textContent });
  const g = Object.assign(document.createElement('optgroup'), { label: 'De un proyecto' });
  g.append(...proyectos.map(([id, nombre]) => op(id, nombre)));
  $('filtro').replaceChildren(op('', 'Todos los chats'), op('sueltos', 'Sin proyecto'), op('marcados', 'Solo los marcados'), ...(proyectos.length ? [g] : []));
}

function rapidos() {
  const b = [['Todos', () => true], ['Ninguno', () => false]];
  if (vista.tipo === 'chat') b.splice(1, 0, ['Solo tú', (f) => f.usuario], ['Solo Claude', (f) => !f.usuario]);
  $('rapidos').replaceChildren(...b.map(([texto, regla]) => {
    const x = Object.assign(document.createElement('button'), { type: 'button', textContent: texto });
    x.addEventListener('click', () => { visibles().forEach((c) => marcar(c, regla(vista.filas[c.dataset.i]))); ajustar(); });
    return x;
  }));
}

function mostrar(v) {
  vista = v;
  marcados = new Set(v.tipo === 'todos' ? [] : v.filas.map((f) => f.id)); // de todos los chats, eliges tú
  ultima = null;
  $('titulo').textContent = v.titulo;
  $('detalle').textContent = v.detalle;
  $('buscar').value = '';
  $('buscar').placeholder = v.tipo === 'todos' ? 'Buscar por título, proyecto o fecha' : 'Buscar';
  $('filtro').hidden = v.tipo !== 'todos';
  $('estado').textContent = ''; $('fallos').hidden = true;
  $('barra').hidden = !v.filas.length;
  formulario.hidden = !v.filas.length;
  rapidos(); pintarFilas(); ajustar();
  if (!v.filas.length) aviso({ chat: 'Este chat no tiene mensajes.', proyecto: 'Este proyecto no tiene chats.', todos: 'No hay chats en esta cuenta.' }[v.tipo]);
}
// Enlaces de arriba para pasar de una lista a otra.
function enlaces(...cuales) {
  for (const b of $('ir').children) { b.hidden = !cuales.includes(b.id); b.disabled = false; }
  $('ir').hidden = false;
}
function aviso(...lineas) {
  $('vacio').hidden = false;
  $('vacio').replaceChildren(...lineas.map((t) => Object.assign(document.createElement('p'), { textContent: t })));
}

async function abrirChat(id) {
  const chat = await leerChat(id);
  const proyecto = chat.project?.uuid || chat.project_uuid;
  enlaces(proyecto && 'volver', 'todos');
  $('volver').onclick = () => intentar(() => abrirProyecto(proyecto));
  const filas = hilo(chat).map((m) => ({ id: m.uuid, usuario: m.sender === 'human', titulo: m.sender === 'human' ? 'Tú' : 'Claude', sub: resumen(m) }));
  mostrar({ tipo: 'chat', titulo: chat.name || 'Chat sin título', detalle: `${filas.length} mensajes`, filas, chat });
}
async function abrirProyecto(id) {
  const [proyecto, chats] = await Promise.all([json(api(`projects/${id}`)), chatsDelProyecto(id)]);
  const filas = chats.map((c) => ({ id: c.uuid, titulo: c.name || 'Chat sin título', sub: fecha(c.updated_at) }));
  enlaces('todos', 'proyectos');
  mostrar({ tipo: 'proyecto', titulo: proyecto.name || 'Proyecto', detalle: `Proyecto con ${filas.length} chats`, filas, proyecto: { ...proyecto, uuid: id } });
}
async function abrirTodos() {
  $('titulo').textContent = 'Todos tus chats';
  $('detalle').textContent = '';
  const [chats, proyectos] = await Promise.all([
    listaDeChats('chat_conversations_v2', 'chat_conversations', (n) => aviso(`Leyendo la lista: ${n} chats…`)),
    json(api('projects')).then(lista, () => []), // solo sirve para poner nombre a los proyectos
  ]);
  const nombres = new Map(proyectos.map((p) => [p.uuid, p.name || 'Proyecto sin nombre']));
  const filas = chats.map((c) => {
    const proyecto = c.project?.uuid || c.project_uuid || '';
    if (proyecto && !nombres.has(proyecto)) nombres.set(proyecto, c.project?.name || 'Otro proyecto');
    return { id: c.uuid, proyecto, titulo: c.name || 'Chat sin título', sub: [fecha(c.updated_at), nombres.get(proyecto)].filter(Boolean).join(' · ') };
  });
  const usados = new Set(filas.map((f) => f.proyecto));
  ponerFiltro([...nombres].filter(([id]) => usados.has(id)).sort((a, b) => a[1].localeCompare(b[1], 'es')));
  enlaces('proyectos');
  mostrar({ tipo: 'todos', titulo: 'Todos tus chats', detalle: `${filas.length} chats. Marca los que quieras guardar.`, filas });
}
async function elegirProyecto() {
  const proyectos = lista(await json(api('projects'))).filter((p) => p.uuid);
  $('titulo').textContent = 'Elige un proyecto';
  $('detalle').textContent = 'Se guardan sus chats, sus instrucciones y sus archivos.';
  enlaces('todos');
  if (!proyectos.length) return aviso('No hay proyectos en esta cuenta.');
  $('vacio').hidden = true;
  $('filas').replaceChildren(...proyectos.map((p) => {
    const li = document.createElement('li');
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: p.name || 'Proyecto sin nombre' });
    b.addEventListener('click', () => intentar(() => abrirProyecto(p.uuid)));
    li.append(b);
    return li;
  }));
}
async function intentar(f) {
  if (trabajando) return;
  cancelado = false;
  $('filas').replaceChildren(); $('barra').hidden = true; formulario.hidden = true; $('ir').hidden = true;
  aviso('Leyendo…');
  try { await f(); } catch (e) { aviso(e.message); }
}
$('todos').addEventListener('click', () => intentar(abrirTodos));
$('proyectos').addEventListener('click', () => intentar(elegirProyecto));

/* ---------- Exportar ---------- */

const guardar = (blob, nombre) => {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: nombre });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
const dosCifras = (n) => String(n).padStart(2, '0');
const nombreCon = (titulo, modo, iso) => {
  const d = iso ? new Date(iso) : new Date();
  const f = Number.isNaN(+d) ? '' : `${d.getFullYear()}-${dosCifras(d.getMonth() + 1)}-${dosCifras(d.getDate())}`;
  return nombreArchivo(modo === 'titulo' || !f ? titulo : modo === 'titulo-fecha' ? `${[...titulo].slice(0, 78).join('')} ${f}` : `${f} ${titulo}`);
};
const TIPOS = { md: 'text/markdown', html: 'text/html', txt: 'text/plain', csv: 'text/csv', json: 'application/json' };
const documento = (formato, chats, op, titulo) => ({ md: aMarkdown, html: aHtml, txt: aTexto, csv: aCsv, json: aJson }[formato](chats, op, titulo));

async function preparar(op, copiando) {
  const fallos = [];
  const extras = []; // archivos que van junto al documento
  const libre = sinRepetir();
  const progreso = (texto, n, total) => { $('estado').textContent = texto; if (total) { $('progreso').max = total; $('progreso').value = n; } else $('progreso').removeAttribute('value'); };
  const fotosAparte = !['pdf', 'html'].includes(op.formato) && !(op.formato === 'md' && op.fotosMarkdown === 'dentro');

  const chats = [];
  const crudos = []; // lo que dio Claude, para comprobar al final
  if (vista.tipo === 'chat') { crudos.push({ chat: vista.chat, elegidos: marcados }); chats.push(convertir(vista.chat, org, op, marcados)); }
  else {
    const elegidos = vista.filas.filter((f) => marcados.has(f.id));
    for (const [i, f] of elegidos.entries()) {
      progreso(`Leyendo chat ${i + 1} de ${elegidos.length}`, i, elegidos.length);
      try { const chat = await leerChat(f.id); chats.push(convertir(chat, org, op)); crudos.push({ chat }); }
      catch (e) { if (e instanceof Parada) throw e; fallos.push(`Chat «${f.titulo}»: ${e.message}`); }
      await espera(250);
    }
  }

  // Nombre de cada documento y carpeta de sus fotos: con varios chats, una por chat y con su mismo nombre.
  const libreDoc = sinRepetir();
  for (const c of chats) {
    const n = nombreCon(c.titulo, op.nombre, c.actualizado);
    c.archivo = libreDoc(`${n}.${op.formato}`);
    c.fotos = vista.tipo === 'chat' ? 'fotos/' : `fotos/${c.archivo.slice(0, -op.formato.length - 1)}/`;
    const fotos = c.mensajes.flatMap((m) => m.partes.filter((p) => p.t === 'foto'));
    fotos.forEach((p, i) => { p.num = i + 1; p.clave = `foto-${String(i + 1).padStart(Math.max(2, String(fotos.length).length), '0')}`; });
  }

  const partes = chats.flatMap((c) => c.mensajes.flatMap((m) => m.partes.map((p) => ({ p, c }))))
    .filter(({ p }) => p.t === 'foto' || (p.t === 'archivo' && (op.archivos || p.mostrar)));
  for (const [i, { p, c }] of partes.entries()) {
    if (cancelado) throw new Parada();
    if (copiando && !p.mostrar) { p.ruta = p.nombre; continue; }
    progreso(`Leyendo fotos y archivos: ${i + 1} de ${partes.length}`, i, partes.length);
    try {
      const d = p.directo ? { b64: p.directo.b64, bytes: aBytes(p.directo.b64) } : await bajar(p.urls, p.t === 'foto' ? fotoValida : undefined);
      if (p.t === 'foto') {
        const mime = tipoFoto(d.bytes);
        if (p.directo) await fotoValida(d.bytes);
        if (fotosAparte) {
          const ext = { 'image/svg+xml': 'svg', 'image/jpeg': 'jpg' }[mime] || mime.split('/')[1];
          p.ruta = libre(`${c.fotos}${p.clave}.${ext}`);
          extras.push({ nombre: p.ruta, datos: d.bytes });
        } else p.datos = { mime, b64: d.b64 || b64De(d.bytes) };
      } else if (p.mostrar) p.texto = new TextDecoder().decode(d.bytes);
      else {
        const ruta = libre(`archivos/${nombreArchivo(p.nombre)}`);
        extras.push({ nombre: ruta, datos: d.bytes });
        if (op.formato !== 'pdf') p.ruta = ruta;
      }
    } catch (e) {
      if (e instanceof Parada) throw e;
      if (p.respaldo != null) { p.texto = p.respaldo; continue; }
      p.falta = true;
      fallos.push(`${p.t === 'foto' ? 'Foto' : 'Archivo'} «${p.nombre}» (${c.titulo}): ${e.message}`);
    }
  }

  // Artefactos y archivos que en Claude se ven dibujados.
  const visuales = chats.flatMap((c) => c.mensajes.flatMap((m) => m.partes.flatMap((p) => {
    if (p.t === 'archivo' && p.creado && p.texto != null) {
      const ext = (p.nombre.match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
      if (claseVisual(ext)) Object.assign(p, { t: 'visual', clase: claseVisual(ext), lenguaje: ext });
    }
    return p.t === 'visual' ? [{ p, c, m }] : [];
  })));
  for (const [i, { p, c, m }] of visuales.entries()) {
    if (cancelado) throw new Parada();
    const codigo = { t: 'codigo', titulo: p.nombre, lenguaje: p.lenguaje, texto: p.texto };
    if (copiando) { p.imagenes = []; continue; }
    progreso(`Dibujando artefactos: ${i + 1} de ${visuales.length}`, i, visuales.length);
    try {
      const d = await dibujar(p.clase, p.texto, op.formato === 'pdf');
      p.imagenes = d.imagenes.map((bytes, k) => {
        if (!fotosAparte) return { datos: { mime: 'image/png', b64: b64De(bytes) } };
        const ruta = libre(`${c.fotos}${nombreArchivo(base(p.nombre).replace(/\.[a-z0-9]{2,8}$/i, ''), 60)}${k ? ` ${k + 1}` : ''}.png`);
        extras.push({ nombre: ruta, datos: bytes });
        return { ruta };
      });
      if (d.recortado) fallos.push(`Artefacto «${p.nombre}» (${c.titulo}): es muy largo y se ha recortado por abajo.`);
      else if (d.faltan.length) fallos.push(`Artefacto «${p.nombre}» (${c.titulo}): puede verse distinto, usa ${d.faltan.join(', ')}.`);
      if (op.codigoVisual) m.partes.splice(m.partes.indexOf(p) + 1, 0, { ...codigo, extra: true });
      delete p.texto;
      if (d.texto) p.leido = d.texto;
    } catch (e) {
      fallos.push(`Artefacto «${p.nombre}» (${c.titulo}): no se ha podido dibujar (${e.message}). Va como código.`);
      m.partes.splice(m.partes.indexOf(p), 1, codigo);
    }
  }

  if (vista.tipo === 'proyecto' && op.contexto) {
    progreso('Leyendo los archivos del proyecto');
    const pr = vista.proyecto;
    const texto = [`# ${pr.name || 'Proyecto'}`, pr.description, pr.prompt_template && `## Instrucciones\n\n${pr.prompt_template}`].filter(Boolean).join('\n\n');
    if (pr.description || pr.prompt_template) extras.push({ nombre: libre('proyecto/Instrucciones.md'), datos: texto + '\n' });
    for (const [parte, que] of [['docs', 'Documentos'], ['files', 'Archivos']]) {
      let l = [];
      try { l = lista(await json(api(`projects/${pr.uuid}/${parte}`))); }
      catch (e) { if (e instanceof Parada) throw e; fallos.push(`${que} del proyecto: ${e.message}`); }
      for (const f of l) {
        const nombre = nombreArchivo(f.file_name || 'documento.txt');
        try {
          const id = f.file_uuid || f.uuid;
          const datos = parte === 'docs' ? f.content ?? '' : (await bajar([f.document_asset?.url, id && api(`files/${id}/contents`), f.preview_url].filter(Boolean))).bytes;
          extras.push({ nombre: libre(`proyecto/${nombre}`), datos });
        } catch (e) { if (e instanceof Parada) throw e; fallos.push(`Archivo del proyecto «${nombre}»: ${e.message}`); }
      }
    }
  }
  return { chats, crudos, extras, fallos };
}

const cuerpoPdf = (chats, op, titulo) => `${chats.length > 1 ? `<h1>${escapar(titulo)}</h1>` : ''}${indiceHtml(chats, op)}${chats.map((c, i) => chatHtml(c, op, i + 1)).join('\n')}`;
async function imprimir(cuerpo, op, nombre) {
  const doc = $('doc');
  $('estilo-doc').textContent = `${estiloDocumento(op)}
@page{size:${op.papel};margin:18mm 16mm 20mm;${op.oscuro ? 'background:#1b1d1f;' : ''}${op.numeros ? `@bottom-center{content:counter(page) " / " counter(pages);font:8pt system-ui,sans-serif;color:${op.oscuro ? '#a3a7a8' : '#61676a'}}` : ''}}
@media print{html,body{background:${op.oscuro ? '#1b1d1f' : '#fff'};-webkit-print-color-adjust:exact;print-color-adjust:exact}}`;
  doc.innerHTML = cuerpo;
  await Promise.all([...doc.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  const antes = document.title;
  document.title = nombre; // es el nombre que propone el navegador para el PDF
  await espera(100);
  window.print();
  document.title = antes;
  doc.replaceChildren();
  $('estilo-doc').textContent = '';
}

async function ejecutar(copiar) {
  if (trabajando || !marcados.size) return;
  trabajando = true; cancelado = false;
  $('fallos').hidden = true; $('cancelar').hidden = false; $('progreso').hidden = false;
  ajustar();
  const op = opciones();
  op.abierto = op.formato === 'pdf';
  op.herramientas = op.pasos;
  if (copiar) op.archivos = false;
  let final = '';
  let fallos = [];
  try {
    const r = await preparar(op, copiar);
    fallos = r.fallos;
    const { chats, crudos, extras } = r;
    let revisar = ''; // el texto de lo que se ha guardado
    if (!chats.length) throw new Error('No se ha podido leer ningún chat.');
    $('estado').textContent = 'Creando el documento…';
    await espera(30);
    const uno = vista.tipo === 'todos' && chats.length === 1 ? chats[0] : null;
    const titulo = uno?.titulo ?? (vista.tipo === 'todos' ? 'Chats de Claude' : vista.titulo);
    const nombre = nombreCon(titulo, op.nombre, vista.tipo === 'chat' ? vista.chat.updated_at : uno?.actualizado);
    if (copiar) {
      revisar = documento(op.formato, chats, op, titulo);
      await navigator.clipboard.writeText(revisar.replace(/^\ufeff/, ''));
      final = 'Copiado.';
    } else if (op.formato === 'pdf') {
      if (extras.length) guardar(zip(extras), `${nombre} - archivos.zip`);
      revisar = cuerpoPdf(chats, op, titulo);
      await imprimir(revisar, op, nombre);
      final = extras.length ? 'Listo. Los archivos están en un ZIP, en Descargas.' : 'Listo.';
    } else {
      const docs = vista.tipo === 'chat' || op.unir === 'si'
        ? [{ nombre: `${nombre}.${op.formato}`, datos: documento(op.formato, chats, op, titulo) }]
        : chats.map((c) => ({ nombre: c.archivo, datos: documento(op.formato, [c], op, c.titulo) }));
      revisar = docs.map((d) => d.datos).join('\n');
      if (docs.length === 1 && !extras.length) guardar(new Blob([docs[0].datos], { type: `${TIPOS[op.formato]};charset=utf-8` }), docs[0].nombre);
      else guardar(zip([...docs, ...extras]), `${nombre}.zip`);
      final = 'Listo. Está en Descargas.';
    }
    const v = comprobar(crudos, chats, soloTexto(revisar, op.formato), op);
    fallos.push(...v.faltan);
    const cuenta = [[v.mensajes, 'mensaje', 'mensajes'], [copiar ? 0 : v.fotos, 'foto', 'fotos'], [v.artefactos, 'artefacto', 'artefactos']].filter(([n]) => n).map(([n, u, m]) => `${n} ${n === 1 ? u : m}`).join(', ');
    final += ` Comprobado: ${cuenta}. ${fallos.length ? 'Revisa esto:' : 'No falta nada.'}`;
  } catch (e) { final = e instanceof Parada ? 'Cancelado.' : e.message; }
  trabajando = false;
  $('cancelar').hidden = true; $('progreso').hidden = true;
  $('estado').textContent = final;
  $('fallos').hidden = !fallos.length;
  $('fallos').replaceChildren(...fallos.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  ajustar();
}
formulario.addEventListener('submit', (e) => { e.preventDefault(); ejecutar(false); });
$('copiar').addEventListener('click', () => ejecutar(true));
$('cancelar').addEventListener('click', () => { cancelado = true; });

/* ---------- Inicio ---------- */

ponerOpciones();
if (pestana == null) aviso('Abre en Claude el chat o el proyecto que quieras guardar y pulsa el botón de exportar, abajo a la derecha.', 'Si ya tenías Claude abierto, recarga su página primero.');
else {
  intentar(async () => {
    org = (await pedir({ orden: 'donde' }))?.org;
    if (!org) throw new Error('No encuentro tu cuenta. Inicia sesión en Claude y vuelve a probar.');
    const tipo = parametros.get('tipo'); const id = parametros.get('id');
    if (tipo === 'chat') await abrirChat(id);
    else if (tipo === 'proyecto') await abrirProyecto(id);
    else await abrirTodos();
  });
}
