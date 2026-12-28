// Prueba la web de docs/: el ejemplo de la portada guarda bien en los seis formatos y la página no se conecta a ningún otro sitio.
// Uso: PLAYWRIGHT=/ruta/node_modules/playwright/index.mjs CHROMIUM=/ruta/al/navegador node pruebas/web.mjs carpeta-salida
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT);
const DOCS = path.resolve(import.meta.dirname, '../docs'), SAL = path.resolve(process.argv[2]); mkdirSync(SAL, { recursive: true });
const TIPO = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => {
  let p = path.join(DOCS, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/') || !path.extname(p)) p = path.join(p, 'index.html');
  try { const d = readFileSync(p); r.writeHead(200, { 'content-type': TIPO[path.extname(p).slice(1)] || 'text/plain' }); r.end(d); } catch { r.writeHead(404); r.end(); }
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const B = `http://127.0.0.1:${srv.address().port}`;
const nav = await chromium.launch({ executablePath: process.env.CHROMIUM });
let n = 0; const ok = (t) => { n++; console.log('  ✓', t); };
try {
  for (const [ruta, len] of [['/', 'en'], ['/es/', 'es']]) {
    const ctx = await nav.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); const fallos = [], fuera = [];
    p.on('console', (m) => m.type() === 'error' && fallos.push(m.text())); p.on('pageerror', (e) => fallos.push(e.message));
    p.on('request', (q) => !q.url().startsWith(B) && !q.url().startsWith('blob:') && fuera.push(q.url())); p.on('response', (r) => r.status() >= 400 && fallos.push(r.url()));
    await p.goto(B + ruta); const alto = await p.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < alto; y += 500) { await p.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y); await p.waitForTimeout(60); }
    assert(await p.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth))); assert.equal(await p.evaluate(() => document.fonts.check('16px "SN Pro"')), true);
    ok(`${len}: imágenes y letra cargan`);
    await ctx.setOffline(true);
    for (const f of ['html', 'md', 'csv', 'json', 'txt']) {
      await p.check(`input[value=${f}]`);
      const [d] = await Promise.all([p.waitForEvent('download'), p.click('.guardar')]);
      const a = path.join(SAL, `${len}-${f}-${d.suggestedFilename()}`); await d.saveAs(a);
      let t = a;
      if (a.endsWith('.zip')) {
        const x = path.join(SAL, `${len}-${f}`); execFileSync('ditto', ['-x', '-k', a, x]);
        const l = readdirSync(x, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(x, path.join(e.parentPath, e.name)));
        t = path.join(x, l.find((i) => i.endsWith(`.${f}`))); assert.equal(l.length, 3);
        for (const i of l.filter((i) => i.endsWith('.svg'))) { execFileSync('xmllint', ['--noout', path.join(x, i)]); assert(readFileSync(t, 'utf8').includes(i)); }
      }
      const texto = readFileSync(t, 'utf8'); assert(texto.includes('Sintra') && texto.includes('Alfama')); if (f === 'json') JSON.parse(texto);
      if (f === 'html') { assert.equal((texto.match(/<svg/g) || []).length, 2); assert(!/<script/.test(texto)); }
    }
    ok(`${len}: HTML, Markdown, CSV, JSON y texto se guardan sin conexión`);
    await p.check('input[value=md]'); await p.locator('.chat input').nth(0).uncheck(); await p.locator('.chat input').nth(2).uncheck();
    const solo = await p.textContent('.codigo'); assert(solo.includes('Belém') && !solo.includes('![')); 
    await p.locator('.chat input').nth(1).uncheck(); assert(await p.isDisabled('.guardar') && await p.isVisible('.vacio'));
    for (const i of [0, 1, 2]) await p.locator('.chat input').nth(i).check();
    ok(`${len}: solo salen los mensajes marcados`);
    await p.check('input[value=pdf]'); await p.evaluate(() => { window.print = () => { window.impreso = document.title; }; }); await p.click('.guardar');
    assert.match(await p.evaluate(() => window.impreso), /Lisbo/); await p.pdf({ path: path.join(SAL, `${len}.pdf`), format: 'A4', margin: { top: '18mm', bottom: '18mm', left: '18mm', right: '18mm' }, printBackground: true });
    await p.evaluate(() => dispatchEvent(new Event('afterprint'))); assert(!(await p.evaluate(() => document.body.classList.contains('imprime'))));
    ok(`${len}: el PDF imprime solo el documento`);
    assert.deepEqual(fuera, []); assert.deepEqual(fallos, []); ok(`${len}: ninguna conexión a otros sitios y ningún error`);
    await ctx.close();
    for (const w of [320, 390, 768, 1024, 1920]) {
      const q = await nav.newPage({ viewport: { width: w, height: 800 } }); await q.goto(B + ruta);
      assert.equal(await q.evaluate(() => document.documentElement.scrollWidth), w, `${len} se sale a ${w}`); await q.close();
    }
    ok(`${len}: cabe de 320 a 1920 de ancho`);
  }
  for (const [nombre, ruta, o] of [['movil', '/es/', { viewport: { width: 390, height: 844 } }], ['oscuro', '/es/', { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' }], ['tableta', '/', { viewport: { width: 820, height: 1100 } }], ['en', '/', { viewport: { width: 1280, height: 800 } }]]) {
    const p = await nav.newPage({ ...o, reducedMotion: 'reduce' }); await p.goto(B + ruta); const alto = await p.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < alto; y += 500) { await p.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y); await p.waitForTimeout(50); }
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.screenshot({ path: path.join(SAL, `${nombre}.png`), fullPage: true }); await p.screenshot({ path: path.join(SAL, `${nombre}-1.png`) }); await p.close();
  }
  console.log(`\n${n} comprobaciones correctas`);
} finally { await nav.close(); srv.close(); }
