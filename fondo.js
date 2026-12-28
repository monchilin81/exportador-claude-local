// Solo abre la página de exportación. No lee ni envía nada.
const abrir = (pestana, sitio = {}) => {
  const p = new URLSearchParams();
  if (pestana?.id != null) p.set('pestana', pestana.id);
  if (sitio.tipo) p.set('tipo', sitio.tipo);
  if (sitio.id) p.set('id', sitio.id);
  chrome.tabs.create({
    url: chrome.runtime.getURL('exportar.html') + '?' + p,
    ...(pestana?.index != null ? { index: pestana.index + 1 } : {}),
  });
};

chrome.runtime.onMessage.addListener((m, quien) => {
  if (m?.orden === 'abrir' && quien.tab) abrir(quien.tab, m.sitio);
});

// Icono de la barra: si la pestaña es de claude.ai, el lector contesta dónde estás.
chrome.action.onClicked.addListener(async (pestana) => {
  let sitio = null;
  try { sitio = await chrome.tabs.sendMessage(pestana.id, { orden: 'donde' }); } catch { /* no es claude.ai */ }
  abrir(sitio ? pestana : { index: pestana.index }, sitio ?? {});
});
