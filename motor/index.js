// --- servidor mínimo para Render (Web Service gratis) ---
const http = require('http');
const PUERTO = process.env.PORT || 3000;
http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('Tempira motor activo'); }).listen(PUERTO, () => console.log('Salud HTTP en puerto ' + PUERTO));
// Tempira Â· Motor en la nube (procesa trabajos desde Supabase)
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { validarURL } = require('./src/seguridad');
const { rastrear } = require('./src/rastreador');

const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_KEY;
if (!URL || !KEY) { console.error('Faltan SUPABASE_URL o SUPABASE_SERVICE_KEY'); process.exit(1); }

const sb = createClient(URL, KEY, { auth: { persistSession: false } });
const BUCKET = 'capturas';
const PAUSA = 4000;
const dormir = ms => new Promise(r => setTimeout(r, ms));

async function subirCapturas(analisisId, paginas) {
  for (const p of paginas) {
    if (!p.captura) continue;
    const ruta = analisisId + '/' + p.id + '.jpg';
    const buf = Buffer.from(p.captura, 'base64');
    const { error } = await sb.storage.from(BUCKET).upload(ruta, buf, { contentType: 'image/jpeg', upsert: true });
    if (!error) { const { data } = sb.storage.from(BUCKET).getPublicUrl(ruta); p.capturaUrl = data.publicUrl; }
    delete p.captura;
  }
}

async function procesar(fila) {
  console.log('Procesando ' + fila.url + ' (' + fila.id + ')');
  await sb.from('analisis').update({ estado: 'procesando' }).eq('id', fila.id);
  try {
    const inicio = await validarURL(fila.url);
    const datos = await rastrear(inicio, {
      maxPaginas: Math.min(fila.max_paginas || 20, 200),
      maxProfundidad: Math.min(fila.profundidad || 2, 6),
      conParametros: !!fila.con_parametros,
    });
    await subirCapturas(fila.id, datos.paginas);
    await sb.from('analisis').update({
      estado: 'listo', host: inicio.hostname, total_paginas: datos.paginas.length, datos,
    }).eq('id', fila.id);
    console.log('Listo ' + fila.url + ' Â· ' + datos.paginas.length + ' pÃ¡ginas');
  } catch (e) {
    await sb.from('analisis').update({ estado: 'error', error: e.message }).eq('id', fila.id);
    console.error('Error en ' + fila.url + ': ' + e.message);
  }
}
async function bucle() {
  console.log('Tempira Â· motor en marcha, esperando trabajosâ€¦');
  for (;;) {
    try {
      const { data, error } = await sb.from('analisis')
        .select('*').eq('estado', 'en_cola').order('creado', { ascending: true }).limit(1);
      if (error) { console.error(error.message); await dormir(PAUSA); continue; }
      if (data && data.length) await procesar(data[0]);
      else await dormir(PAUSA);
    } catch (e) { console.error(e.message); await dormir(PAUSA); }
  }
}

bucle();