// Tempira · CLI principal
const fs = require('fs'); const path = require('path');
const { validarURL } = require('./src/seguridad');
const { rastrear } = require('./src/rastreador');
const { generarInforme } = require('./src/informe');
const { generarPaquete } = require('./src/paquete');

(async () => {
  const args = process.argv.slice(2);
  const conParametros = args.includes('--con-parametros');
  const sinPaquete = args.includes('--sin-paquete');
  const [entrada, maxP, maxD] = args.filter(a => !a.startsWith('--'));
  if (!entrada) { console.log('Uso: node tempira.js <url> [maxPaginas=30] [profundidad=3] [--con-parametros] [--sin-paquete]'); process.exit(1); }
  try {
    const inicio = await validarURL(entrada);
    console.log(`\nTempira · explorando ${inicio.href}${conParametros ? ' (con parámetros)' : ''}\n`);
    const datos = await rastrear(inicio, {
      maxPaginas: Math.min(+maxP || 30, 200),
      maxProfundidad: Math.min(+maxD || 3, 6),
      conParametros,
    });
    const carpeta = path.join(__dirname, 'informes');
    fs.mkdirSync(carpeta, { recursive: true });
    const nombre = `tempira-${inicio.hostname}-${Date.now()}`;
    fs.writeFileSync(path.join(carpeta, nombre + '.json'), JSON.stringify(datos, null, 2));
    const html = path.join(carpeta, nombre + '.html');
    fs.writeFileSync(html, generarInforme(datos));
    console.log(`\nListo. Informe: ${html}`);
    if (!sinPaquete) {
      console.log('Generando paquete para IA (descargando imágenes)…');
      const paq = await generarPaquete(datos, carpeta, nombre);
      console.log(`Paquete IA: ${paq.md}  (${paq.imagenes} imágenes)`);
    }
    require('child_process').exec(`start "" "${html}"`);
  } catch (e) { console.error('Tempira · ' + e.message); process.exit(1); }
})();