// La comprobación final tiene que avisar cuando falta algo. Uso: node pruebas/comprobacion.mjs
import assert from 'node:assert/strict';
import { convertir, aMarkdown, aHtml, aTexto, aCsv, aJson, chatHtml, soloTexto, comprobar } from '../nucleo.js';
const chat = { uuid: 'c', name: 'Prueba', current_leaf_message_uuid: 'b', chat_messages: [
  { uuid: 'a', sender: 'human', content: [{ type: 'text', text: 'Hola, ¿qué tal?\nEsta línea "importa" mucho' }], files_v2: [{ file_kind: 'image', file_uuid: 'x', file_name: 'f.png' }] },
  { uuid: 'b', parent_message_uuid: 'a', sender: 'assistant', content: [{ type: 'text', text: 'Todo **bien**.\nSegunda línea final' }] }] };
const op = { fotos: true, fechas: true, indice: true, artefactos: true, letra: '11' };
const hacer = () => { const c = convertir(chat, 'o', op); c.mensajes[0].partes[0].datos = { mime: 'image/png', b64: 'AAAA' }; return c; };
const docs = { md: aMarkdown, html: aHtml, txt: aTexto, csv: aCsv, json: aJson, pdf: ([c]) => chatHtml(c, op) };
for (const [f, h] of Object.entries(docs)) {
  const c = hacer(); const t = soloTexto(h([c], op, 'Prueba'), f);
  const v = comprobar([{ chat }], [c], t, op);
  assert.deepEqual([v.mensajes, v.fotos, v.faltan], [2, 1, []], f);
  assert.equal(comprobar([{ chat }], [c], t.replace('Segunda línea final', ''), op).faltan.length, 1, f + ': texto perdido');
}
const sinMensaje = hacer(); sinMensaje.mensajes.pop();
assert(comprobar([{ chat }], [sinMensaje], aTexto([sinMensaje], op), op).faltan[0].startsWith('No está'));
const sinFoto = hacer(); sinFoto.mensajes[0].partes.shift();
assert(comprobar([{ chat }], [sinFoto], aTexto([sinFoto], op), op).faltan.some((x) => x.includes('fotos')));
console.log('La comprobación detecta mensajes, texto y fotos que falten, en los 6 formatos');
