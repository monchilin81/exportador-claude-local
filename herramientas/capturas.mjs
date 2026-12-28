// Capturas de la web y el README: la extensión de verdad, con un claude.ai FALSO y un viaje inventado.
// Uso: PLAYWRIGHT=/ruta/node_modules/playwright/index.mjs CHROMIUM=/ruta/al/navegador node herramientas/capturas.mjs
import https from 'node:https';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT);

const RAIZ = path.resolve(import.meta.dirname, '..'), IMG = path.join(RAIZ, 'docs/img');
const dir = mkdtempSync(path.join(tmpdir(), 'cap-'));
const id = (n) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
const ORG = id(1), PROY = id(2), F1 = id(50);
const NOMBRE = 'Viaje a Lisboa';

const DIBUJO = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 420" width="960" height="420"><defs><linearGradient id="c" x2="0" y2="1"><stop stop-color="#f3b27a"/><stop offset="1" stop-color="#fbe6c8"/></linearGradient></defs>
<rect width="960" height="420" fill="url(#c)"/><circle cx="700" cy="150" r="52" fill="#fff3da"/><rect y="250" width="960" height="60" fill="#7fb0b5"/><path d="M0 252h960" stroke="#d9efe9" stroke-width="3"/>
${[[0, 250, 120, '#c96f4a'], [110, 280, 110, '#e8d9c0'], [210, 235, 130, '#d99a5b'], [330, 290, 110, '#f4ead8'], [430, 262, 120, '#c96f4a'], [540, 300, 110, '#e3c39a'], [640, 275, 120, '#f4ead8'], [750, 305, 100, '#d99a5b'], [840, 270, 130, '#e8d9c0']].map(([x, y, w, f]) => `<path d="M${x - 6} ${y}L${x + w / 2} ${y - 38}L${x + w + 6} ${y}Z" fill="#a8482f"/><rect x="${x}" y="${y}" width="${w}" height="200" fill="${f}"/>${[0, 1, 2].map((k) => `<rect x="${x + 16 + k * (w - 30) / 3}" y="${y + 26}" width="15" height="24" rx="2" fill="#38545a"/>`).join('')}`).join('')}</svg>`;

let n = 100;
const men = (sender, content, extra = {}, padre) => ({ uuid: id(n++), sender, content, created_at: '2026-11-14T10:15:00Z', files: [], files_v2: [], attachments: [], parent_message_uuid: padre, ...extra });
const texto = (text) => ({ type: 'text', text });
const GRAFICA = `import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from 'recharts';
const d=[{a:'Vuelos',v:110},{a:'Hotel',v:240},{a:'Comida',v:135},{a:'Transporte',v:32},{a:'Entradas',v:48}];
export default function App(){return (<div className="p-6"><h2 className="text-lg font-semibold mb-3">Presupuesto: 565 €</h2><div style={{height:210}}><ResponsiveContainer><BarChart data={d}><CartesianGrid vertical={false} stroke="#e5e5ea"/><XAxis dataKey="a" tickLine={false}/><YAxis width={40} tickLine={false} axisLine={false}/><Bar dataKey="v" fill="#1f5f5b" radius={[6,6,0,0]} isAnimationActive={false}/></BarChart></ResponsiveContainer></div></div>);}`;
const m1 = men('human', [texto('Quiero ver esto al atardecer. ¿Cómo reparto tres días y cuánto me costaría?')], { files_v2: [{ file_kind: 'image', file_uuid: F1, file_name: 'mirador.png', preview_url: `/api/${ORG}/files/${F1}/preview` }] }, '00000000-0000-4000-8000-000000000000');
const m2 = men('assistant', [
  texto('Deja el **mirador** para el primer día, que llegas sin prisa:\n\n| Día | Mañana | Tarde |\n|---|---|---|\n| 1 | Alfama | Mirador al atardecer |\n| 2 | Belém | Museo y río |\n| 3 | Sintra | Vuelta |'),
  { type: 'tool_use', name: 'artifacts', input: { command: 'create', id: 'a', type: 'application/vnd.ant.react', title: 'Presupuesto por persona', content: GRAFICA } },
], {}, m1.uuid);
const titulos = ['Presupuesto y plan de tres días', 'Qué ver en Belém en una mañana', 'Trenes a Sintra: horarios', 'Dónde cenar cerca de Alfama', 'Qué meter en la maleta', 'Frases básicas en portugués', 'Plan si llueve', 'Hotel: comparar tres barrios'];
const chats = titulos.map((name, k) => {
  const a = men('human', [texto(name)]);
  const ms = k ? [a, men('assistant', [texto('Listo.')], {}, a.uuid)] : [m1, m2];
  const f = `2026-11-${String(14 - k).padStart(2, '0')}T1${k}:20:00Z`;
  return { uuid: id(10 + k), name, created_at: f, updated_at: f, project_uuid: PROY, project: { uuid: PROY, name: NOMBRE }, chat_messages: ms, current_leaf_message_uuid: ms.at(-1).uuid };
});

// Para «Todos tus chats»: los del viaje mezclados con otros, unos de otro proyecto y otros sueltos.
const P2 = id(3), COCINA = 'Cocina entre semana';
const otros = [['Correo para pedir una beca'], ['Lentejas para cuatro días', 1], ['La derivada, con un ejemplo'], ['Ideas de regalo para mi abuela'], ['Qué hago con medio calabacín', 1], ['Comparar dos portátiles']].map(([name, c], k) => ({
  uuid: id(30 + k), name, updated_at: `2026-11-${String(14 - k).padStart(2, '0')}T0${8 - k}:40:00Z`, project_uuid: c ? P2 : null, project: c ? { uuid: P2, name: COCINA } : null }));

let FOTO;
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', `${dir}/k`, '-out', `${dir}/c`, '-days', '2', '-subj', '/CN=claude.ai'], { stdio: 'ignore' });
const srv = https.createServer({ key: readFileSync(`${dir}/k`), cert: readFileSync(`${dir}/c`) }, (q, r) => {
  const p = new URL(q.url, 'https://claude.ai').pathname; let m;
  const js = (d, s = 200) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(d)); };
  if (q.headers.host !== 'claude.ai') return js({}, 404);
  if (!p.startsWith('/api/')) { r.writeHead(200, { 'content-type': 'text/html', 'set-cookie': `lastActiveOrg=${ORG}; Path=/; Secure` }); return r.end('<!doctype html><title>Prueba</title>'); }
  if (p.endsWith('/projects')) return js([{ uuid: PROY, name: NOMBRE }, { uuid: P2, name: COCINA }]);
  if (p.endsWith('/chat_conversations_v2')) return js({ data: [...chats.map(({ chat_messages, ...c }) => c), ...otros], has_more: false });
  if (p.endsWith(`/projects/${PROY}`)) return js({ uuid: PROY, name: NOMBRE });
  if (p.endsWith('/conversations_v2')) return js({ data: chats.map(({ chat_messages, ...c }) => c), pagination: { has_more: false } });
  if (p.endsWith('/docs') || p.endsWith('/files')) return js([]);
  if ((m = p.match(/chat_conversations\/([^/]+)$/))) return js(chats.find((c) => c.uuid === m[1]) || {});
  if (p.includes(F1)) { r.writeHead(200, { 'content-type': 'image/png' }); return r.end(FOTO); }
  return js({}, 404);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const ctx = await chromium.launchPersistentContext(path.join(dir, 'perfil'), {
  executablePath: process.env.CHROMIUM, headless: false, acceptDownloads: true, viewport: null, ignoreHTTPSErrors: true, locale: 'es-ES',
  // Doble densidad del navegador, no emulada: emulada, los gráficos de los artefactos salen a media anchura.
  args: ['--headless=new', '--force-device-scale-factor=2', '--window-size=1060,860', `--disable-extensions-except=${RAIZ}`, `--load-extension=${RAIZ}`, `--host-resolver-rules=MAP * 127.0.0.1:${srv.address().port}`, '--ignore-certificate-errors'],
});
try {
  const d = await ctx.newPage(); await d.setContent(`<body style="margin:0">${DIBUJO}`); FOTO = await d.locator('svg').screenshot(); await d.close();
  const pag = await ctx.newPage(); await pag.goto(`https://claude.ai/project/${PROY}`); await pag.waitForTimeout(600);
  const nueva = ctx.waitForEvent('page'); const [an, al] = await pag.evaluate(() => [innerWidth, innerHeight]); await pag.mouse.click(an - 50, al - 32);
  const e = await nueva; await e.waitForSelector('#opciones:not([hidden])'); await e.waitForSelector('#filas li');
  for (const c of ['light', 'dark']) { await e.emulateMedia({ colorScheme: c }); await e.waitForTimeout(200); await e.screenshot({ path: `${IMG}/proyecto-${c === 'light' ? 'claro' : 'oscuro'}.png` }); }
  await e.evaluate(() => { const f = document.getElementById('opciones'); f.elements.formato.value = 'html'; f.elements.unir.value = 'no'; f.dispatchEvent(new Event('change')); });
  const baja = e.waitForEvent('download'); await e.click('#exportar'); const z = path.join(dir, 'x.zip'); await (await baja).saveAs(z);
  console.log(await e.textContent('#estado'));
  execFileSync('ditto', ['-x', '-k', z, `${dir}/x`]);
  await e.click('#todos'); await e.waitForSelector('#filtro:not([hidden])'); await e.waitForSelector('#filas li');
  for (const x of ['Presupuesto y plan', 'Correo para pedir', 'Lentejas']) await e.locator('#filas label', { hasText: x }).click();
  await e.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await e.mouse.move(2, 2);
  for (const c of ['light', 'dark']) { await e.emulateMedia({ colorScheme: c }); await e.waitForTimeout(200); await e.screenshot({ path: `${IMG}/todos-${c === 'light' ? 'claro' : 'oscuro'}.png` }); }
  const otro = await chromium.launch({ executablePath: process.env.CHROMIUM });
  const doc = await otro.newPage({ viewport: { width: 860, height: 1056 }, deviceScaleFactor: 2, colorScheme: 'light' });
  await doc.goto(pathToFileURL(`${dir}/x/${titulos[0]}.html`).href); await doc.screenshot({ path: `${IMG}/documento.png` });
  // Lo que se ve al compartir el enlace de la web: su portada.
  for (const [len, ruta] of [['en', 'index.html'], ['es', 'es/index.html']]) {
    const w = await otro.newPage({ viewport: { width: 1500, height: 788 }, deviceScaleFactor: 0.8, reducedMotion: 'reduce' });
    await w.goto(pathToFileURL(path.join(RAIZ, 'docs', ruta)).href); await w.waitForTimeout(500); await w.screenshot({ path: `${IMG}/compartir-${len}.png` });
  }
  await otro.close();
} finally { await ctx.close(); srv.close(); }
