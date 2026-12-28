<p align="center">
  <img src="docs/img/icono.svg" width="96" height="96" alt="">
</p>

<h1 align="center">Exportador local para Claude</h1>

<p align="center">
  Guarda tus chats y proyectos de Claude, con sus fotos, sin subirlos a ningún sitio.<br>
  PDF, Markdown, HTML, texto, CSV o JSON, creados en tu navegador.
</p>

<p align="center">
  <a href="https://github.com/monchilin81/exportador-claude-local/releases/latest/download/exportador-claude-local.zip"><b>Descargar</b></a> ·
  <a href="https://monchilin81.github.io/exportador-claude-local/es/">Web</a> ·
  <a href="README.md">English</a>
</p>

<p align="center">
  <picture><source srcset="docs/img/proyecto-oscuro.png" media="(prefers-color-scheme: dark)"><img src="docs/img/proyecto-claro.png" width="760" alt="La página de exportar: los chats del proyecto a la izquierda, formatos y opciones a la derecha"></picture>
</p>

<p align="center"><sub>Chats inventados.</sub></p>

## Por qué

Algunos exportadores crean el PDF en su propio servidor, así que antes tienen que enviar allí tus mensajes y tus fotos. Tu navegador puede hacer todo el trabajo, y este lo hace ahí.

## Qué hace

- **Un chat, un proyecto entero o los chats que quieras**: busca en la lista completa, estén o no en un proyecto, y marca los que te interesen.
- **Fotos** y archivos adjuntos.
- **Artefactos como imagen** (HTML, React, Mermaid, SVG), no como código. En Markdown, debajo va el texto que se lee en ellos.
- **Instrucciones y archivos del proyecto.**
- **Comprobación final**: compara el documento con lo que ha dado Claude y te dice si falta algo.

## Instalar

1. [Descarga el zip](https://github.com/monchilin81/exportador-claude-local/releases/latest/download/exportador-claude-local.zip) y descomprímelo en una carpeta fija. **No muevas ni borres esa carpeta**: el navegador usa la extensión desde ahí. El zip sí lo puedes borrar.
2. Abre `brave://extensions` (o `chrome://extensions`) y activa el **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y elige la carpeta `exportador-claude-local`.
4. Recarga Claude si ya lo tenías abierto.

Abre un chat o un proyecto en Claude y pulsa el botón **Exportar**, abajo a la derecha. En el inicio de Claude, ese mismo botón enseña todos tus chats.

**Actualizar:** descarga el zip nuevo, sustituye los archivos de la misma carpeta y pulsa recargar en `brave://extensions`.

## Privacidad

- `lector.js` es el único archivo que usa la red. Solo lee (GET) y solo de claude.ai, que es donde están los chats.
- La página que crea los documentos tiene bloqueada toda conexión en `manifest.json` (`connect-src 'none'`). Lo hace cumplir el navegador.
- Los artefactos se dibujan en `taller.html`, una página aislada y también sin conexión.
- No pide permisos adicionales: ni historial, ni pestañas, ni descargas. El navegador avisa de que puede leer y cambiar tus datos en claude.ai: es lo que necesita para leer los chats.
- Las imágenes de otras webs se guardan como enlace, para que el documento no se conecte al abrirlo.

Los archivos exportados no van cifrados. Guárdalos con el mismo cuidado que los chats.

## Límites

- El PDF se guarda desde la ventana de imprimir del navegador, y un proyecto entero sale en un solo PDF.
- Los artefactos son una imagen fija, así que sus botones no funcionan. Si uno necesita una librería que no está en `lib/`, se guarda como código y se avisa.
- En Markdown las fotos van en una carpeta, numeradas en orden. No la separes del `.md`.
- No exporta chats de Cowork, temporales ni compartidos.
- Usa las direcciones internas de claude.ai, que no son públicas. Si Claude las cambia, habrá que actualizar la extensión.

## Licencia

[MIT](LICENSE) © Damián Vidal. Las librerías de `lib/` conservan sus licencias. No tiene relación con Anthropic. Claude es una marca de Anthropic.
