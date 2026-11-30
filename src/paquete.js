// Tempira · Paquete para IA (tempira-paquete.md)
const fs = require('fs');
const path = require('path');
const { hostSeguro } = require('./seguridad');

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/svg+xml': 'svg', 'image/avif': 'avif' };

async function bajarImagen(url, destino, indice) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return null;
    if (!(await hostSeguro(u.hostname))) return null;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 10000);
    const r = await fetch(url, { signal: ctrl.signal });
    clearTimeout(t);
    if (!r.ok) return null;
    const tipo = (r.headers.get('content-type') || '').split(';')[0].trim();
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 4 * 1024 * 1024 || buf.length === 0) return null;
    const nombre = 'img-' + indice + '.' + (EXT[tipo] || 'img');
    fs.writeFileSync(path.join(destino, nombre), buf);
    return nombre;
  } catch { return null; }
}

function bloqueDiseno(d) {
  if (!d) return '';
  const col = a => (a || []).map(c => '`' + c.valor + '` (' + c.usos + ')').join('  ');
  const tip = t => t ? (t.familia + ' · ' + t.tamano + ' · peso ' + t.peso + ' · interlineado ' + t.alto) : '—';
  let s = '\n### Diseño\n\n';
  s += '**Colores de texto:** ' + col(d.coloresTexto) + '\n\n';
  s += '**Colores de fondo:** ' + col(d.coloresFondo) + '\n\n';
  s += '**Tipografías:** ' + (d.tipografias || []).map(f => f.valor + ' (' + f.usos + ')').join(', ') + '\n\n';
  s += '**Cuerpo:** ' + tip(d.cuerpo) + '\n\n';
  if (d.titulos) s += '**H1:** ' + tip(d.titulos.h1) + '  \n**H2:** ' + tip(d.titulos.h2) + '  \n**H3:** ' + tip(d.titulos.h3) + '\n\n';
  if (d.botones && d.botones.length) s += '**Botones:** ' + d.botones.map(b => 'fondo `' + b.fondo + '` / texto `' + (b.texto || '—') + '`').join('  ') + '\n\n';
  return s;
}
async function generarPaquete(datos, carpetaBase, nombre) {
  const dir = path.join(carpetaBase, nombre);
  const dirImg = path.join(dir, 'imagenes');
  fs.mkdirSync(dirImg, { recursive: true });

  let md = '# Tempira · Paquete para IA\n\n';
  md += '> Sitio: ' + datos.inicio + '  \n> Fecha: ' + datos.fecha + '  \n> Páginas: ' + datos.paginas.length + '\n\n';
  md += 'Contenido público del sitio, página por página: textos, estructura, diseño e imágenes. Pensado para reconstruir o rediseñar el sitio a partir de aquí.\n\n---\n';

  let img = 0;
  for (const p of datos.paginas.filter(p => p.detalles)) {
    const d = p.detalles;
    const ruta = new URL(p.url).pathname || '/';
    md += '\n## ' + (p.titulo || ruta) + '\n\n';
    md += '- URL: ' + p.url + '\n- Ruta: `' + ruta + '`\n- Estado: ' + p.estado + '\n\n';
    if (d.meta && d.meta.descripcion) md += '**Descripción:** ' + d.meta.descripcion + '\n\n';
    md += bloqueDiseno(d.diseno);
    if (d.encabezados && d.encabezados.length) {
      md += '\n### Encabezados\n\n';
      d.encabezados.forEach(h => { md += '- **' + h.nivel + '** ' + h.texto + '\n'; });
      md += '\n';
    }
    if (d.texto) md += '\n### Texto\n\n' + d.texto.trim() + '\n\n';
    if (d.botones && d.botones.length) md += '### Botones\n\n' + d.botones.map(b => '- ' + b).join('\n') + '\n\n';
    if (d.formularios && d.formularios.length) {
      md += '### Formularios\n\n';
      d.formularios.forEach(f => {
        md += '- ' + f.metodo + ' ' + (f.accion || '') + '\n';
        f.campos.forEach(c => { md += '  - `' + c.nombre + '` (' + c.tipo + (c.requerido ? ', requerido' : '') + ')\n'; });
      });
      md += '\n';
    }
    if (d.secciones && d.secciones.length) {
      md += '### Estructura (HTML por sección)\n\n';
      d.secciones.forEach(s => {
        md += '**<' + s.etiqueta + '>**' + (s.clase ? ' `' + s.clase + '`' : '') + '\n\n```html\n' + s.html + '\n```\n\n';
      });
    }
    if (d.imagenes && d.imagenes.length) {
      md += '### Imágenes\n\n';
      for (const im of d.imagenes.slice(0, 40)) {
        const a = await bajarImagen(im.src, dirImg, img++);
        if (a) md += '![' + (im.alt || '') + '](imagenes/' + a + ') — ' + im.ancho + '×' + im.alto + (im.alt ? '' : ' · sin alt') + '\n\n';
        else md += '- ' + im.src + ' — ' + im.ancho + '×' + im.alto + (im.alt ? '' : ' · sin alt') + '\n';
      }
      md += '\n';
    }
    if (d.enlacesExternos && d.enlacesExternos.length) {
      md += '### Enlaces externos\n\n';
      d.enlacesExternos.forEach(e => { md += '- [' + (e.texto || e.href) + '](' + e.href + ')\n'; });
      md += '\n';
    }
    md += '\n---\n';
  }
  const archivoMd = path.join(dir, 'tempira-paquete.md');
  fs.writeFileSync(archivoMd, md);
  return { carpeta: dir, md: archivoMd, imagenes: img };
}

module.exports = { generarPaquete };