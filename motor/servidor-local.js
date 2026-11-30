// Tempira Â· Servidor web local (interfaz)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { validarURL } = require('./src/seguridad');
const { rastrear } = require('./src/rastreador');
const { generarInforme } = require('./src/informe');

const PUERTO = 4477;
const carpeta = path.join(__dirname, 'informes');
fs.mkdirSync(carpeta, { recursive: true });
const interfaz = fs.readFileSync(path.join(__dirname, '..', 'web', 'index.html'), 'utf8');

let ocupado = false;

const servidor = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');

  if (u.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(interfaz);
  }

  if (u.pathname.startsWith('/informes/')) {
    const archivo = path.join(carpeta, path.basename(u.pathname));
    if (archivo.startsWith(carpeta) && fs.existsSync(archivo)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(archivo));
    }
    res.writeHead(404); return res.end('No encontrado');
  }

  if (u.pathname === '/analizar') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const enviar = (evento, dato) => res.write('event: ' + evento + '\ndata: ' + JSON.stringify(dato) + '\n\n');

    if (ocupado) { enviar('fallo', 'Ya hay un anÃ¡lisis en curso. Espera a que termine.'); return res.end(); }
    ocupado = true;
    const original = console.log;
    console.log = (...a) => { original(...a); const l = a.join(' '); if (l.trim()) enviar('log', l); };
    try {
      const inicio = await validarURL(u.searchParams.get('url') || '');
      console.log('Tempira Â· explorando ' + inicio.href);
      const datos = await rastrear(inicio, {
        maxPaginas: Math.min(+u.searchParams.get('max') || 30, 200),
        maxProfundidad: Math.min(+u.searchParams.get('prof') || 3, 6),
        conParametros: u.searchParams.get('params') === '1',
      });
      const nombre = 'tempira-' + inicio.hostname + '-' + Date.now();
      fs.writeFileSync(path.join(carpeta, nombre + '.json'), JSON.stringify(datos, null, 2));
      fs.writeFileSync(path.join(carpeta, nombre + '.html'), generarInforme(datos));
      enviar('listo', { url: '/informes/' + nombre + '.html', paginas: datos.paginas.length });
    } catch (e) {
      enviar('fallo', e.message);
    } finally {
      console.log = original;
      ocupado = false;
      res.end();
    }
    return;
  }

  res.writeHead(404); res.end('No encontrado');
});

servidor.listen(PUERTO, () => {
  const url = 'http://localhost:' + PUERTO;
  console.log('Tempira Â· interfaz web en ' + url);
  exec('start "" "' + url + '"');
});