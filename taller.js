// Dibuja UN artefacto de Claude (HTML, React, Mermaid o SVG) y devuelve una copia quieta de lo que se ve.
// Corre en una página aislada ("sandbox" en manifest.json): sin internet, sin acceso a la extensión ni a claude.ai.
(() => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const LIBRERIAS = [
    [/tailwind/i, 'tailwind'], [/chart(\.umd|\.min|\.esm|js|\.js)/i, 'chart'], [/mermaid/i, 'mermaid'], [/three/i, 'three'],
    [/babel/i, 'babel'], [/react|recharts|lucide|\/d3|d3(\.v\d+)?(\.min)?\.js|lodash|prop-types/i, 'react-artefactos'],
  ];
  const cargar = (nombre) => new Promise((ok, mal) => {
    const s = document.createElement('script');
    s.src = `lib/${nombre}.js`; s.onload = ok; s.onerror = () => mal(new Error('No se ha podido cargar ' + nombre));
    document.head.append(s);
  });

  // Lo que un artefacto podría usar y aquí no existe o no debe existir.
  function preparar() {
    for (const k of ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel', 'WebTransport']) { try { Object.defineProperty(window, k, { value: undefined }); } catch { /* ya no está */ } }
    const memoria = () => { const m = new Map(); return { getItem: (k) => m.get(String(k)) ?? null, setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
    for (const k of ['localStorage', 'sessionStorage']) Object.defineProperty(window, k, { value: memoria() });
    window.storage = { get: async () => null, set: async () => null, delete: async () => null, list: async () => ({ keys: [] }) };
    window.alert = () => {}; window.confirm = () => false; window.prompt = () => null; window.sendPrompt = () => {}; window.openLink = () => {};
    window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 16);
    window.cancelAnimationFrame = (i) => clearTimeout(i);
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (t, o) { return original.call(this, t, /webgl/.test(t) ? { ...o, preserveDrawingBuffer: true } : o); };
  }

  // Los gráficos que Claude dibuja en el chat usan colores y clases de claude.ai. Aquí van unos equivalentes.
  const RAMPAS = { purple: ['#EEEDFE', '#534AB7', '#3C3489'], teal: ['#E1F5EE', '#0F6E56', '#085041'], coral: ['#FAECE7', '#993C1D', '#712B13'], pink: ['#FBEAF0', '#993556', '#72243E'],
    gray: ['#F1EFE8', '#5F5E5A', '#444441'], blue: ['#E6F1FB', '#185FA5', '#0C447C'], green: ['#EAF3DE', '#3B6D11', '#27500A'], amber: ['#FAEEDA', '#854F0B', '#633806'], red: ['#FCEBEB', '#A32D2D', '#791F1F'] };
  const BASE = `:root{--color-text-primary:#1a1a19;--color-text-secondary:#5f5e5a;--color-text-tertiary:#888780;--color-text-info:#185fa5;--color-text-success:#3b6d11;--color-text-warning:#854f0b;--color-text-danger:#a32d2d;
--color-background-primary:#fff;--color-background-secondary:#f7f6f2;--color-background-tertiary:#f1efe8;--color-background-info:#e6f1fb;--color-background-success:#eaf3de;--color-background-warning:#faeeda;--color-background-danger:#fcebeb;
--color-border-primary:rgba(0,0,0,.4);--color-border-secondary:rgba(0,0,0,.3);--color-border-tertiary:rgba(0,0,0,.15);--color-border-info:#85b7eb;--color-border-success:#97c459;--color-border-warning:#ef9f27;--color-border-danger:#f09595;
--font-sans:system-ui,sans-serif;--font-serif:Georgia,serif;--font-mono:ui-monospace,Menlo,monospace;--border-radius-md:8px;--border-radius-lg:12px;--border-radius-xl:16px;
--p:#1a1a19;--s:#5f5e5a;--t:#888780;--bg2:#f7f6f2;--b:rgba(0,0,0,.15)}
body{margin:0;padding:12px;font-family:var(--font-sans);color:var(--color-text-primary);background:#fff}
svg text{font-family:var(--font-sans)}svg text.t{font-size:14px;fill:var(--p)}svg text.ts{font-size:12px;fill:var(--s)}svg text.th{font-size:14px;font-weight:500;fill:var(--p)}
svg .box{fill:var(--bg2);stroke:var(--b)}svg .arr{stroke:var(--s);stroke-width:1.5;fill:none}svg .leader{stroke:var(--t);stroke-width:.5;stroke-dasharray:3 3;fill:none}
${Object.entries(RAMPAS).map(([n, [f, b, t]]) => `svg .c-${n}>rect,svg .c-${n}>circle,svg .c-${n}>ellipse,svg rect.c-${n},svg circle.c-${n},svg ellipse.c-${n}{fill:${f};stroke:${b};stroke-width:.5}svg .c-${n}>text.th,svg .c-${n}>text.t{fill:${t}}svg .c-${n}>text.ts{fill:${b}}`).join('')}`;

  const faltan = [];
  const errores = [];

  function escribirHtml(codigo, conBase) {
    const d = new DOMParser().parseFromString(codigo, 'text/html');
    const puestas = new Set();
    for (const s of d.querySelectorAll('script[src]')) {
      const src = s.getAttribute('src');
      const lib = LIBRERIAS.find(([r]) => r.test(src))?.[1];
      if (!lib) { faltan.push(src.split('/').pop() || src); s.remove(); continue; }
      if (puestas.has(lib)) { s.remove(); continue; }
      puestas.add(lib);
      const n = d.createElement('script'); n.setAttribute('src', `lib/${lib}.js`); s.replaceWith(n);
    }
    for (const s of d.querySelectorAll('script:not([src])')) if (/\b(from|import)\s*\(?\s*['"]https?:/.test(s.textContent)) faltan.push('un módulo de internet');
    d.querySelectorAll('link,base,meta[http-equiv]').forEach((x) => x.remove());
    if (conBase) { const e = d.createElement('style'); e.textContent = BASE; d.head.prepend(e); }
    document.open(); document.write('<!doctype html>' + d.documentElement.outerHTML); document.close();
  }

  // Botones, tarjetas… de la librería que Claude da por instalada (shadcn/ui), en versión sencilla.
  const piezas = () => new Proxy({ __esModule: true }, { get: (o, k) => {
    if (k in o || typeof k !== 'string') return o[k];
    const h = window.React.createElement;
    const clase = { Card: 'rounded-lg border border-gray-200 bg-white shadow-sm', CardHeader: 'p-6 pb-2', CardTitle: 'text-xl font-semibold', CardDescription: 'text-sm text-gray-500', CardContent: 'p-6 pt-2', CardFooter: 'p-6 pt-0',
      Button: 'inline-flex items-center rounded-md bg-gray-900 px-4 py-2 text-sm text-white', Badge: 'inline-flex rounded-full border px-2 text-xs', Alert: 'rounded-lg border p-4', Input: 'rounded-md border px-3 py-2' }[k] || '';
    return (o[k] = ({ children, className = '', onClick, value, placeholder }) => (k === 'Input' ? h('input', { className: `${clase} ${className}`, value, placeholder, readOnly: true })
      : h(k === 'Button' ? 'button' : 'div', { className: `${clase} ${className}`, onClick }, children)));
  } });

  async function escribirReact(codigo) {
    await Promise.all([cargar('react-artefactos'), cargar('babel'), cargar('tailwind')]);
    const js = window.Babel.transform(codigo, { filename: 'artefacto.tsx', presets: [['env', { modules: 'commonjs', targets: { chrome: '131' } }], 'react', 'typescript'] }).code;
    if (/['"]three['"]/.test(codigo)) { await cargar('three'); window.__modulos.three = window.THREE; }
    const pedir = (n) => {
      if (window.__modulos[n]) return window.__modulos[n];
      if (/^@\/components\//.test(n)) return piezas();
      if (/^d3-/.test(n)) return window.d3;
      if (/^lodash/.test(n)) return window._[n.split('/')[1]] || window._;
      faltan.push(n); throw new Error('Falta la librería ' + n);
    };
    const modulo = { exports: {} };
    new Function('require', 'module', 'exports', 'React', js)(pedir, modulo, modulo.exports, window.React);
    const C = modulo.exports.default || Object.values(modulo.exports).find((x) => typeof x === 'function');
    if (!C) throw new Error('El artefacto no tiene nada que dibujar');
    const raiz = document.createElement('div'); raiz.id = 'root';
    document.body.style.margin = '0'; document.body.append(raiz);
    window.ReactDOM.createRoot(raiz).render(window.React.createElement(C));
    await espera(300);
    if (!raiz.childNodes.length) throw new Error(errores[0] || 'El artefacto sale vacío');
  }

  async function escribirMermaid(codigo) {
    await cargar('mermaid');
    window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', fontFamily: 'system-ui, sans-serif' });
    const { svg } = await window.mermaid.render('diagrama', codigo);
    const caja = document.createElement('div'); caja.innerHTML = svg;
    document.body.style.cssText = 'margin:0;padding:12px;background:#fff'; document.body.append(caja);
  }

  const NOMBRE = /^[A-Za-z_][\w.-]*$/;
  function copiar(ancho) {
    for (const a of document.getAnimations()) { try { a.commitStyles(); a.cancel(); } catch { /* seudoelementos */ } }
    const raiz = document.documentElement;
    const css = [...document.styleSheets, ...document.adoptedStyleSheets].map((h) => { try { return [...h.cssRules].map((r) => r.cssText).join('\n'); } catch { return ''; } }).join('\n');
    const alto = Math.ceil(Math.max(raiz.offsetHeight, document.body.scrollHeight, document.body.getBoundingClientRect().bottom + window.scrollY, 40));
    const fondo = [document.body, raiz].map((x) => getComputedStyle(x).backgroundColor).find((c) => c && !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(c)) || '#ffffff';
    const c = raiz.cloneNode(true);
    const pares = (sel) => { const b = c.querySelectorAll(sel); return [...document.querySelectorAll(sel)].map((x, i) => [x, b[i]]); };
    for (const [v, n] of pares('input,textarea,select')) {
      if (v.tagName === 'TEXTAREA') n.textContent = v.value;
      else if (v.tagName === 'SELECT') [...n.options].forEach((o, i) => o.toggleAttribute('selected', i === v.selectedIndex));
      else if (/^(checkbox|radio)$/.test(v.type)) n.toggleAttribute('checked', v.checked);
      else n.setAttribute('value', v.value);
    }
    for (const [v, n] of pares('canvas')) {
      const i = document.createElement('img'); const e = getComputedStyle(v);
      try { i.src = v.toDataURL('image/png'); } catch { continue; }
      i.className = v.className; i.style.cssText = `${v.style.cssText};width:${e.width};height:${e.height};display:${e.display === 'inline' ? 'inline-block' : e.display}`;
      n.replaceWith(i);
    }
    c.querySelectorAll('script,style,link,meta,base,title,noscript,template,iframe,object,embed').forEach((x) => { if (!(x.tagName === 'title')) x.remove(); });
    const w = document.createTreeWalker(c, NodeFilter.SHOW_COMMENT); const com = []; while (w.nextNode()) com.push(w.currentNode); com.forEach((x) => x.remove());
    for (const x of [c, ...c.querySelectorAll('*')]) for (const a of [...x.attributes]) {
      if (/^on/i.test(a.name) || !(NOMBRE.test(a.name) || /^(xlink|xml|xmlns)(:|$)/.test(a.name))) x.removeAttributeNode(a);
    }
    const estilo = document.createElement('style');
    estilo.textContent = `${css}\n*,*::before,*::after{animation:none!important;transition:none!important}`;
    (c.querySelector('head') || c).prepend(estilo);
    const x = new XMLSerializer().serializeToString(c).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
    return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><foreignObject x="0" y="0" width="100%" height="100%">${x}</foreignObject></svg>`, ancho, alto, fondo };
  }

  // El texto que se lee en el dibujo, para quien no pueda ver la imagen. Cambia la página: va después de copiar().
  function leer() {
    const junta = (l) => l.map((x) => String(x ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' · ');
    const cambiar = (x, t) => { const d = document.createElement('div'); d.textContent = t; x.replaceWith(d); };
    for (const v of document.querySelectorAll('canvas')) {
      const g = window.Chart?.getChart?.(v);
      const dato = (y) => (y && typeof y === 'object' ? (y.x !== undefined ? `(${y.x}, ${y.y})` : JSON.stringify(y)) : y);
      cambiar(v, !g ? '' : junta((g.data.datasets || []).map((s) => `${s.label || 'Datos'}: ${[...(s.data || [])].map((y, i) => (g.data.labels?.[i] !== undefined ? `${g.data.labels[i]} = ${dato(y)}` : dato(y))).join(', ')}`)));
    }
    for (const s of [...document.querySelectorAll('svg')].filter((x) => !x.parentElement?.closest('svg'))) {
      cambiar(s, junta([...s.querySelectorAll('text,foreignObject')].map((x) => (x.children.length ? [...x.childNodes].map((n) => n.textContent).join(' ') : x.textContent))));
    }
    document.getElementById('recharts_measurement_span')?.remove(); // regla invisible de los gráficos
    return document.body.innerText.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, 200000);
  }

  const recibir = async (m) => {
    if (m.source !== parent || !m.data?.dibuja) return;
    removeEventListener('message', recibir);
    const { dibuja: id, clase, codigo, ancho } = m.data;
    addEventListener('error', (e) => errores.push(e.message));
    addEventListener('unhandledrejection', (e) => errores.push(String(e.reason?.message ?? e.reason)));
    try {
      preparar();
      if (clase === 'react') await escribirReact(codigo);
      else if (clase === 'mermaid') await escribirMermaid(codigo);
      else escribirHtml(codigo, clase !== 'html');
      await espera(clase === 'svg' || clase === 'mermaid' ? 300 : 2500); // que acaben las animaciones de los gráficos
      const copia = copiar(ancho);
      let texto = ''; try { texto = leer(); } catch { /* sin texto: queda la imagen */ }
      m.source.postMessage({ id, ok: true, ...copia, texto, faltan: [...new Set(faltan)], errores: errores.slice(0, 3) }, '*');
    } catch (e) { m.source.postMessage({ id, ok: false, error: String(e?.message ?? e).split('\n')[0], faltan }, '*'); }
  };
  addEventListener('message', recibir);
})();
