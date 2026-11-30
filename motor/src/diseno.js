// Tempira · Módulo de diseño: paleta de colores, tipografías y estructura
async function extraerDiseno(pagina) {
  return pagina.evaluate(() => {
    const hex = c => {
      const m = c && c.match(/[\d.]+/g);
      if (!m || m.length < 3) return null;
      if (m.length >= 4 && Number(m[3]) === 0) return null;
      const h = n => Math.max(0, Math.min(255, Math.round(+n))).toString(16).padStart(2, '0');
      return ('#' + h(m[0]) + h(m[1]) + h(m[2])).toUpperCase();
    };
    const els = [...document.querySelectorAll('body *')].slice(0, 3000);
    const texto = {}, fondo = {}, fuentes = {};
    els.forEach(e => {
      const s = getComputedStyle(e);
      const ct = hex(s.color); if (ct) texto[ct] = (texto[ct] || 0) + 1;
      const cf = hex(s.backgroundColor); if (cf) fondo[cf] = (fondo[cf] || 0) + 1;
      if (s.fontFamily) { const f = s.fontFamily.split(',')[0].replace(/["\x27]/g, '').trim(); fuentes[f] = (fuentes[f] || 0) + 1; }
    });
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ valor: k, usos: v }));
    const estilo = sel => { const el = document.querySelector(sel); if (!el) return null; const s = getComputedStyle(el); return { familia: s.fontFamily.split(',')[0].replace(/["\x27]/g, '').trim(), tamano: s.fontSize, peso: s.fontWeight, alto: s.lineHeight }; };
    const crudos = [...document.querySelectorAll('button,a[class],[role=button]')].slice(0, 60)
      .map(b => { const s = getComputedStyle(b); return { fondo: hex(s.backgroundColor), texto: hex(s.color) }; })
      .filter(x => x.fondo);
    const vistos = new Set(); const botones = [];
    crudos.forEach(b => { const k = b.fondo + '|' + b.texto; if (!vistos.has(k)) { vistos.add(k); botones.push(b); } });
    return {
      coloresTexto: top(texto, 6),
      coloresFondo: top(fondo, 6),
      tipografias: top(fuentes, 5),
      cuerpo: estilo('p') || estilo('body'),
      titulos: { h1: estilo('h1'), h2: estilo('h2'), h3: estilo('h3') },
      botones: botones.slice(0, 8),
    };
  });
}
async function extraerSecciones(pagina) {
  return pagina.evaluate(() => {
    const limpiar = h => h
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s+/g, ' ').trim().slice(0, 3000);
    return [...document.querySelectorAll('header,nav,main,section,footer,aside')].slice(0, 25).map(e => ({
      etiqueta: e.tagName.toLowerCase(),
      clase: (typeof e.className === 'string' ? e.className : '').slice(0, 120),
      html: limpiar(e.outerHTML),
    })).filter(s => s.html.length > 20);
  });
}

module.exports = { extraerDiseno, extraerSecciones };