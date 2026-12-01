// Tempira Ã‚Â· MÃƒÂ³dulo rastreador
const { chromium } = require('playwright');
const robotsParser = require('robots-parser');
const { hostSeguro } = require('./seguridad');
const { analizar, revisar } = require('./analizador');
const { extraerDiseno, extraerSecciones } = require('./diseno');

const AGENTE = 'TempiraBot/0.4 (local)';
const esperar = ms => new Promise(r => setTimeout(r, ms));

async function rastrear(inicio, { maxPaginas = 30, maxProfundidad = 3, pausa = 1000, conParametros = false } = {}) {
  const normalizar = u => {
    const x = new URL(u); x.hash = '';
    if (!conParametros) x.search = '';
    return x.href.replace(/\/$/, '');
  };
  const variantes = {};
  const anotarVariante = h => {
    try {
      const x = new URL(h);
      if (!conParametros && x.search) { const n = normalizar(h); (variantes[n] ||= new Set()).add(x.search); }
    } catch {}
  };

  const origen = inicio.origin;
  let robots = robotsParser('', '');
  try {
    const r = await fetch(origen + '/robots.txt', { redirect: 'manual' });
    if (r.ok) robots = robotsParser(origen + '/robots.txt', await r.text());
  } catch {}
  const crawlDelay = robots.getCrawlDelay('TempiraBot');
  if (crawlDelay) pausa = Math.max(pausa, crawlDelay * 1000);

  const navegador = await chromium.launch();
  const pagina = await navegador.newPage({ userAgent: AGENTE, viewport: { width: 1280, height: 800 } });

  let errores = [];
  pagina.on('console', m => { if (m.type() === 'error') errores.push(m.text().slice(0, 200)); });
  pagina.on('pageerror', e => errores.push(e.message.slice(0, 200)));

  await pagina.route('**/*', async ruta => {
    try {
      const u = new URL(ruta.request().url());
      if (u.protocol === 'data:' || u.protocol === 'blob:') return ruta.continue();
      if (!['http:', 'https:'].includes(u.protocol)) return ruta.abort('blockedbyclient');
      (await hostSeguro(u.hostname)) ? ruta.continue() : ruta.abort('blockedbyclient');
    } catch { ruta.abort(); }
  });

  anotarVariante(inicio.href);
  const cola = [{ url: normalizar(inicio.href), visitar: inicio.href, profundidad: 0, padre: null }];
  const vistas = new Set(cola.map(c => c.url));
  const paginas = [], enlaces = [];
  while (cola.length && paginas.length < maxPaginas) {
    const { url, visitar, profundidad, padre } = cola.shift();
    const info = { id: paginas.length, url, profundidad, padre };

    if (robots.isAllowed(visitar, 'TempiraBot') === false) {
      info.estado = 'bloqueada por robots.txt';
      paginas.push(info); continue;
    }
    try {
      errores = [];
      const res = await pagina.goto(visitar, { waitUntil: 'load', timeout: 30000 });
      info.estado = res ? res.status() : 'sin respuesta';
      if (!pagina.url().startsWith(origen)) throw new Error('redirigiÃƒÂ³ fuera del dominio');
      info.titulo = await pagina.title();

      if (res && res.ok()) {
        info.detalles = await analizar(pagina, res, errores);
        info.detalles.diseno = await extraerDiseno(pagina);
        info.detalles.secciones = await extraerSecciones(pagina);
        info.detalles.avisos = revisar(info.detalles, info.titulo);
        info.captura = (await pagina.screenshot({ type: 'jpeg', quality: 45, fullPage: false })).toString('base64');
      }

      const hrefs = await pagina.$$eval('a[href]', as => as.map(a => a.href));
      for (const h of hrefs) {
        let n; try { n = normalizar(h); } catch { continue; }
        if (!n.startsWith(origen)) continue;
        anotarVariante(h);
        enlaces.push([url, n]);
        if (!vistas.has(n) && profundidad < maxProfundidad) {
          vistas.add(n);
          cola.push({ url: n, visitar: h, profundidad: profundidad + 1, padre: url });
        }
      }
    } catch (e) { info.estado = 'error: ' + e.message.split('\n')[0]; }

    paginas.push(info);
    const av = info.detalles ? ` Ã‚Â· ${info.detalles.avisos.length} avisos` : '';
    console.log(`[${paginas.length}/${maxPaginas}] ${info.estado}${av}  ${url}`);
    await esperar(pausa);
  }
  await navegador.close();
  paginas.forEach(p => { if (variantes[p.url]) p.variantes = [...variantes[p.url]]; });
  return { inicio: inicio.href, fecha: new Date().toISOString(), conParametros, paginas, enlaces };
}

module.exports = { rastrear };