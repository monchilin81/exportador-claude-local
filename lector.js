// Único archivo que toca la red, y solo así:
//   · solo LEE (GET), nunca envía ni modifica nada;
//   · solo de claude.ai: 'same-origin' hace que el propio navegador rechace cualquier otro sitio,
//     incluso si claude.ai redirigiera la petición a otro servidor;
//   · solo las rutas de chats, proyectos y archivos de la lista RUTAS.
(() => {
  const U = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
  const RUTAS = [
    new RegExp(`^/api/organizations/${U}/(projects|chat_conversations|chat_conversations_v2|conversations|files)(/|$)`, 'i'),
    new RegExp(`^/api/${U}/files/`, 'i'),
  ];
  const TROZO = 24 * 1024 * 1024; // los mensajes entre pestañas tienen un máximo de 64 MB

  const donde = () => {
    const m = location.pathname.match(new RegExp(`^/(chat|project)/(${U})`, 'i'));
    return { tipo: m ? (m[1] === 'chat' ? 'chat' : 'proyecto') : 'inicio', id: m?.[2] ?? '' };
  };

  const org = () => {
    const m = document.cookie.match(/(?:^|;\s*)lastActiveOrg=([^;]+)/);
    const id = m ? decodeURIComponent(m[1]) : '';
    return new RegExp(`^${U}$`, 'i').test(id) ? id : null;
  };

  const leer = async (ruta) => {
    const url = new URL(ruta, location.origin);
    if (url.origin !== 'https://claude.ai' || !RUTAS.some((r) => r.test(url.pathname))) {
      throw new Error('Dirección no permitida');
    }
    return fetch(url.href, { method: 'GET', mode: 'same-origin', credentials: 'same-origin', cache: 'no-store' });
  };

  const aBase64 = (blob) => new Promise((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1] ?? '');
    r.onerror = () => mal(r.error);
    r.readAsDataURL(blob);
  });

  const guardados = new Map(); // archivos grandes, mientras se pasan a trozos
  let siguiente = 1;

  const atender = async (m) => {
    if (m.orden === 'donde') return { ...donde(), org: org() };
    if (m.orden === 'json') {
      const r = await leer(m.ruta);
      return r.ok ? { ok: true, datos: await r.json() } : { ok: false, estado: r.status };
    }
    if (m.orden === 'archivo') {
      const r = await leer(m.ruta);
      if (!r.ok) return { ok: false, estado: r.status };
      const blob = await r.blob();
      const mime = (r.headers.get('content-type') || blob.type || '').split(';')[0].trim();
      const b64 = await aBase64(blob.slice(0, TROZO));
      if (blob.size <= TROZO) return { ok: true, mime, b64 };
      const id = siguiente++;
      guardados.set(id, blob);
      return { ok: true, mime, b64, id, trozos: Math.ceil(blob.size / TROZO) };
    }
    if (m.orden === 'trozo') {
      const blob = guardados.get(m.id);
      if (!blob) return { ok: false, estado: 0 };
      const b64 = await aBase64(blob.slice(m.n * TROZO, (m.n + 1) * TROZO));
      if ((m.n + 1) * TROZO >= blob.size) guardados.delete(m.id);
      return { ok: true, b64 };
    }
    return { ok: false, estado: 0 };
  };

  chrome.runtime.onMessage.addListener((m, quien, responder) => {
    if (quien.id !== chrome.runtime.id) return;
    atender(m).then(responder, (e) => responder({ ok: false, estado: 0, error: String(e?.message ?? e) }));
    return true;
  });

  // Botón dentro de claude.ai: en chats, en proyectos y en las páginas que los listan.
  const caja = document.createElement('div');
  caja.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483000;display:none';
  const raiz = caja.attachShadow({ mode: 'closed' });
  const boton = document.createElement('button');
  boton.type = 'button';
  const estilo = document.createElement('style');
  estilo.textContent = `button{font:500 13px/1 system-ui,sans-serif;color:#fff;background:#1f5f5b;border:0;border-radius:8px;
    padding:10px 13px;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.25)}button:hover{background:#174a47}
    button:focus-visible{outline:2px solid #1f5f5b;outline-offset:2px}`;
  raiz.append(estilo, boton);
  boton.addEventListener('click', () => {
    try { chrome.runtime.sendMessage({ orden: 'abrir', sitio: donde() }); }
    catch { boton.textContent = 'Recarga la página'; } // la extensión se ha actualizado
  });
  document.documentElement.append(caja);

  const pintar = () => {
    const { tipo } = donde();
    const listado = /^\/(new|recents|chats|projects)?\/?$/.test(location.pathname) && !!org();
    caja.style.display = tipo === 'inicio' && !listado ? 'none' : 'block';
    const texto = { proyecto: 'Exportar proyecto', chat: 'Exportar chat', inicio: 'Exportar chats' }[tipo];
    if (boton.textContent !== texto) boton.textContent = texto;
  };
  pintar();
  let antes = location.pathname;
  setInterval(() => { if (location.pathname !== antes) { antes = location.pathname; pintar(); } }, 700);
})();
