// Convierte un artefacto en imagen: lo dibuja en taller.html (aislado) y hace la foto aquí.
const TOPE = 25000;

function taller(clase, codigo, ancho) {
  return new Promise((ok, mal) => {
    const id = crypto.randomUUID();
    const marco = document.createElement('iframe');
    marco.className = 'taller'; marco.setAttribute('aria-hidden', 'true'); marco.tabIndex = -1;
    marco.style.cssText = `position:fixed;left:0;top:0;width:${ancho}px;height:640px;border:0;opacity:0;pointer-events:none;z-index:-1`;
    const fin = (f, v) => { clearTimeout(reloj); removeEventListener('message', oir); marco.remove(); f(v); };
    const oir = (m) => {
      if (m.source !== marco.contentWindow || m.data?.id !== id) return;
      if (m.data.ok) fin(ok, m.data); else fin(mal, new Error(m.data.error));
    };
    const reloj = setTimeout(() => fin(mal, new Error('tarda demasiado')), TOPE);
    addEventListener('message', oir);
    marco.onload = () => marco.contentWindow?.postMessage({ dibuja: id, clase, codigo, ancho }, '*');
    marco.src = 'taller.html';
    document.body.append(marco);
  });
}

const pngDe = async (lienzo) => {
  const blob = await new Promise((r) => lienzo.toBlob(r, 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
};

export async function dibujar(clase, codigo, enPaginas) {
  const r = await taller(clase, codigo, clase === 'svg' || clase === 'grafico' ? 700 : 900);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(r.svg);
  await img.decode().catch(() => { throw new Error('no se ha podido convertir en imagen'); });
  const alto = Math.min(r.alto, 15000);
  const e = Math.min(2, 15000 / alto);
  const l = new OffscreenCanvas(1, 1); l.width = Math.round(r.ancho * e); l.height = Math.round(alto * e);
  const c = l.getContext('2d', { willReadFrequently: true });
  c.fillStyle = r.fondo; c.fillRect(0, 0, l.width, l.height);
  c.scale(e, e); c.drawImage(img, 0, 0, r.ancho, r.alto);

  // Una fila "lisa" es de un solo color: sirve para quitar el sobrante y para cortar sin partir texto.
  const lisa = (y) => { const d = new Uint32Array(c.getImageData(0, y, l.width, 1).data.buffer); return d.every((p) => p === d[0]) ? d[0] : null; };
  const ultimo = lisa(l.height - 1);
  let fin = l.height;
  if (ultimo != null) while (fin > 1 && lisa(fin - 1) === ultimo) fin--;
  if (fin <= 1) throw new Error(r.faltan.length ? `necesita ${r.faltan.join(', ')}` : r.errores[0] || 'sale vacío');
  fin = Math.min(l.height, fin + Math.round(16 * e));

  const cortes = [0];
  const max = enPaginas ? Math.round(l.width * 1.25) : fin;
  while (fin - cortes.at(-1) > max) {
    const ideal = cortes.at(-1) + max;
    let y = ideal;
    while (y > ideal - max * 0.5 && lisa(y) == null) y--;
    cortes.push(y > ideal - max * 0.5 ? y : ideal);
  }
  cortes.push(fin);
  const imagenes = [];
  for (let i = 0; i < cortes.length - 1; i++) {
    const t = Object.assign(document.createElement('canvas'), { width: l.width, height: cortes[i + 1] - cortes[i] });
    t.getContext('2d').drawImage(l, 0, -cortes[i]);
    imagenes.push(await pngDe(t));
  }
  return { imagenes, recortado: r.alto > alto, faltan: r.faltan, texto: String(r.texto || '') };
}
