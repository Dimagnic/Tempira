// Tempira · Módulo analizador: extrae todos los detalles de una página
async function desplazar(pagina) {
  await pagina.evaluate(async () => {
    await new Promise(r => {
      let y = 0;
      const t = setInterval(() => {
        window.scrollBy(0, 700); y += 700;
        if (y >= document.body.scrollHeight || y > 30000) { clearInterval(t); window.scrollTo(0, 0); r(); }
      }, 150);
    });
  });
  await pagina.waitForTimeout(800);
}

function revisar(d, titulo) {
  const p = [];
  const h1 = d.encabezados.filter(h => h.nivel === 'H1').length;
  if (!h1) p.push('La página no tiene H1');
  if (h1 > 1) p.push(`Tiene ${h1} etiquetas H1 (se recomienda una)`);
  if (!d.meta.descripcion) p.push('Sin meta descripción');
  if (!d.meta.idioma) p.push('Sin atributo lang en <html>');
  if (!d.meta.ogImagen) p.push('Sin imagen Open Graph para redes sociales');
  if (titulo && titulo.length > 60) p.push(`Título largo (${titulo.length} caracteres, ideal ≤ 60)`);
  const sinAlt = d.imagenes.filter(i => !i.alt).length;
  if (sinAlt) p.push(`${sinAlt} imágenes sin texto alternativo`);
  if (d.errores.length) p.push(`${d.errores.length} errores en consola`);
  return p;
}

async function analizar(pagina, respuesta, errores) {
  await desplazar(pagina);
  const d = await pagina.evaluate(() => {
    const txt = s => (s || '').replace(/\s+/g, ' ').trim();
    const unico = (a, k) => { const s = new Set(); return a.filter(x => !s.has(x[k]) && s.add(x[k])); };
    const meta = n => (document.querySelector(`meta[name="${n}"],meta[property="${n}"]`) || {}).content || '';
    const textoPlano = (document.body ? document.body.innerText : '').replace(/\n{3,}/g, '\n\n').trim();
    const enl = unico([...document.querySelectorAll('a[href]')].map(a => ({ texto: txt(a.innerText).slice(0, 80), href: a.href })), 'href');

    const tec = [];
    if (window.__NEXT_DATA__ || document.querySelector('#__next')) tec.push('Next.js');
    if (document.querySelector('[data-reactroot]') || [...document.querySelectorAll('body *')].slice(0, 300).some(e => Object.keys(e).some(k => k.startsWith('__react')))) tec.push('React');
    if (document.querySelector('[data-v-app]') || window.__VUE__) tec.push('Vue');
    if (document.querySelector('script[type="module"][src*="/assets/"]')) tec.push('Vite (probable)');
    if (window.jQuery) tec.push('jQuery');
    if (document.querySelector('link[href*="fonts.googleapis"]')) tec.push('Google Fonts');
    if (window.dataLayer || window.gtag) tec.push('Google Analytics / Tag Manager');
    if (document.querySelector('[class*="md:"],[class*="lg:"]')) tec.push('Tailwind CSS (probable)');
    const gen = document.querySelector('meta[name="generator"]');
    if (gen) tec.push('Generador: ' + gen.content);

    const nav = performance.getEntriesByType('navigation')[0];
    const recursos = performance.getEntriesByType('resource');
    return {
      meta: {
        descripcion: meta('description'), idioma: document.documentElement.lang || '',
        canonical: (document.querySelector('link[rel=canonical]') || {}).href || '',
        ogTitulo: meta('og:title'), ogDescripcion: meta('og:description'), ogImagen: meta('og:image'),
        viewport: meta('viewport'), robots: meta('robots'),
      },
      encabezados: [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map(h => ({ nivel: h.tagName, texto: txt(h.innerText).slice(0, 150) })).filter(h => h.texto),
      texto: textoPlano.slice(0, 30000),
      palabras: txt(textoPlano) ? txt(textoPlano).split(' ').length : 0,
      imagenes: unico([...document.images].map(i => ({ src: i.currentSrc || i.src, alt: i.getAttribute('alt') || '', ancho: i.naturalWidth, alto: i.naturalHeight })), 'src').slice(0, 300),
      enlacesInternos: enl.filter(e => e.href.startsWith(location.origin)),
      enlacesExternos: enl.filter(e => /^https?:/.test(e.href) && !e.href.startsWith(location.origin)),
      botones: [...new Set([...document.querySelectorAll('button,[role=button],input[type=submit],input[type=button]')].map(b => txt(b.innerText || b.value || b.getAttribute('aria-label'))).filter(Boolean))],
      formularios: [...document.forms].map(f => ({ accion: f.action, metodo: (f.method || 'get').toUpperCase(), campos: [...f.elements].filter(e => e.name || e.id).map(e => ({ nombre: e.name || e.id, tipo: e.type, requerido: e.required })) })),
      tecnologias: tec,
      rendimiento: {
        'carga completa (ms)': nav ? Math.round(nav.loadEventEnd) : '',
        'DOM listo (ms)': nav ? Math.round(nav.domContentLoadedEventEnd) : '',
        'recursos cargados': recursos.length,
        'peso transferido (KB)': Math.round(recursos.reduce((s, r) => s + (r.transferSize || 0), 0) / 1024),
      },
    };
  });
  const h = respuesta ? respuesta.headers() : {};
  d.cabeceras = {
    servidor: h['server'] || '', 'x-powered-by': h['x-powered-by'] || '',
    'tipo de contenido': h['content-type'] || '', cache: h['cache-control'] || '',
    HSTS: h['strict-transport-security'] ? 'sí' : 'no',
  };
  d.errores = errores.slice(0, 50);
  return d;
}

module.exports = { analizar, revisar };