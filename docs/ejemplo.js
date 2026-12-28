// El ejemplo de la portada: monta el documento y lo guarda aquí mismo, sin conectarse a nada.
(() => {
  const demo = document.querySelector('.demo');
  const D = JSON.parse(document.getElementById('datos').textContent);
  const hoja = demo.querySelector('.hoja'), vista = demo.querySelector('.vista'), codigo = demo.querySelector('.codigo');
  const vacio = demo.querySelector('.vacio'), boton = demo.querySelector('.guardar'), estado = demo.querySelector('.estado');
  const ticks = [...demo.querySelectorAll('.chat input')];
  const formato = () => demo.querySelector('.formatos input:checked').value;
  const elegidos = () => D.mensajes.filter((_, i) => ticks[i].checked);
  const dibujo = (clase) => {
    const s = vista.querySelector(`svg.${clase}`).cloneNode(true);
    s.removeAttribute('class'); s.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    return s.outerHTML;
  };

  const HACER = {
    md: () => `# ${D.titulo}\n\n*${D.fecha}*\n\n${elegidos().map((m) => `## ${m.quien}\n\n${m.md}`).join('\n\n')}\n`,
    txt: () => `${D.titulo}\n${'='.repeat(D.titulo.length)}\n\n${elegidos().map((m) => `${m.quien}:\n${m.txt}`).join('\n\n')}\n`,
    csv: () => [D.columnas, ...elegidos().map((m, i) => [i + 1, m.quien, m.txt])].map((f) => f.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n') + '\r\n',
    json: () => JSON.stringify({ [D.claves[0]]: D.titulo, [D.claves[1]]: elegidos().map((m) => ({ [D.claves[2]]: m.quien, [D.claves[3]]: m.txt })) }, null, 2),
    html: () => {
      const copia = vista.cloneNode(true);
      copia.querySelectorAll('[hidden]').forEach((e) => e.remove());
      return `<!doctype html><html lang="${document.documentElement.lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${D.titulo}</title><style>body{font:16px/1.55 system-ui,sans-serif;color:#1c1e1f;max-width:44rem;margin:2.5rem auto;padding:0 1.25rem}h2{font-size:1.7em;margin:0}.dia{color:#61676a;margin:.3em 0 1.6em}article{margin:1.5em 0}.tu{background:#edf4f3;border-radius:8px;padding:.8em 1em}h3,h4{font-size:1em;margin:.3em 0}svg{display:block;width:100%;height:auto;border-radius:6px}.grafica{border:1px solid #d9dcdc}table{border-collapse:collapse}th,td{border:1px solid #d9dcdc;padding:.35em .6em;text-align:left}</style><body>${copia.innerHTML}</body></html>`;
    },
  };

  function pintar() {
    const f = formato(), hay = elegidos().length > 0, dibujado = f === 'pdf' || f === 'html';
    ticks.forEach((t, i) => (vista.querySelectorAll('article')[i].hidden = !t.checked));
    vista.hidden = !hay || !dibujado; codigo.hidden = !hay || dibujado; vacio.hidden = hay;
    if (!codigo.hidden) codigo.textContent = HACER[f]();
    boton.disabled = !hay; estado.textContent = '';
  }

  // ZIP sin comprimir, igual que el de la extensión: el texto con sus imágenes al lado.
  const TABLA = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TABLA[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(archivos) {
    const a = new Date(), trozos = [], central = []; let pos = 0;
    for (const [nombre, texto] of archivos) {
      const n = new TextEncoder().encode(nombre), d = new TextEncoder().encode(texto);
      const comun = new Uint8Array(26), v = new DataView(comun.buffer);
      v.setUint16(0, 20, true); v.setUint16(2, 0x0800, true);
      v.setUint16(6, (a.getHours() << 11) | (a.getMinutes() << 5) | (a.getSeconds() >> 1), true);
      v.setUint16(8, ((a.getFullYear() - 1980) << 9) | ((a.getMonth() + 1) << 5) | a.getDate(), true);
      v.setUint32(10, crc(d), true); v.setUint32(14, d.length, true); v.setUint32(18, d.length, true); v.setUint16(22, n.length, true);
      trozos.push(Uint8Array.of(80, 75, 3, 4), comun, n, d);
      const cola = new Uint8Array(14); new DataView(cola.buffer).setUint32(10, pos, true);
      central.push(Uint8Array.of(80, 75, 1, 2, 20, 0), comun, cola, n);
      pos += 30 + n.length + d.length;
    }
    const fin = new Uint8Array(22), f = new DataView(fin.buffer);
    f.setUint32(0, 0x06054b50, true); f.setUint16(8, archivos.length, true); f.setUint16(10, archivos.length, true);
    f.setUint32(12, central.reduce((s, x) => s + x.length, 0), true); f.setUint32(16, pos, true);
    return new Blob([...trozos, ...central, fin], { type: 'application/zip' });
  }

  function guardar() {
    const f = formato();
    if (f === 'pdf') {
      const antes = document.title;
      document.title = D.titulo; document.body.classList.add('imprime');
      addEventListener('afterprint', () => { document.title = antes; document.body.classList.remove('imprime'); }, { once: true });
      return print();
    }
    const m = elegidos(), texto = HACER[f]();
    const extras = f === 'html' ? [] : [...(m.some((x) => x.foto) ? [[D.foto, dibujo('foto')]] : []), ...(m.some((x) => x.grafica) ? [[D.grafica, dibujo('grafica')]] : [])];
    const blob = extras.length ? zip([[`${D.titulo}.${f}`, f === 'csv' ? '\ufeff' + texto : texto], ...extras]) : new Blob([f === 'csv' ? '\ufeff' + texto : texto]);
    const nombre = `${D.titulo}.${extras.length ? 'zip' : f}`;
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: nombre });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    estado.textContent = D.hecho.replace('%', nombre);
  }

  demo.addEventListener('change', () => { pintar(); hoja.scrollTop = 0; });
  boton.addEventListener('click', guardar);
  pintar(); // el navegador puede recordar lo marcado al recargar
})();
