// --- servidor minimo para Render (Web Service gratis) ---
const http = require('http');
const PUERTO = process.env.PORT || 3000;
http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('Tempira motor activo'); }).listen(PUERTO, () => console.log('Salud HTTP en puerto ' + PUERTO));

// Tempira - Motor en la nube (procesa trabajos desde Supabase)
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { validarURL } = require('./src/seguridad');
const { rastrear } = require('./src/rastreador');

const SUPA_URL = process.env.SUPABASE_URL;
const SUPA_KEY = process.env.SUPABASE_SERVICE_KEY;
if (!SUPA_URL || !SUPA_KEY) { console.error('Faltan SUPABASE_URL o SUPABASE_SERVICE_KEY'); process.exit(1); }

const sb = createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: false } });
const BUCKET = 'capturas';
const PAUSA = 4000;
const LIMITE_MS = 120000;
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

async function tomarTrabajo() {
  const { data } = await sb.from('analisis').select('*').eq('estado', 'en_cola').order('creado', { ascending: true }).limit(1);
  if (!data || !data.length) return null;
  const fila = data[0];
  const { data: tomado } = await sb.from('analisis').update({ estado: 'procesando' }).eq('id', fila.id).eq('estado', 'en_cola').select();
  return (tomado && tomado.length) ? fila : null;
}
async function procesar(fila) {
  console.log('Procesando ' + fila.url + ' (' + fila.id + ')');
  const reloj = new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('Tiempo agotado')), LIMITE_MS));
  try {
    const inicio = await validarURL(fila.url);
    const trabajo = (async () => {
      const datos = await rastrear(inicio, {
        maxPaginas: Math.min(fila.max_paginas || 20, 60),
        maxProfundidad: Math.min(fila.profundidad || 2, 4),
        conParametros: !!fila.con_parametros,
      });
      await subirCapturas(fila.id, datos.paginas);
      return { inicio, datos };
    })();
    const resultado = await Promise.race([trabajo, reloj]);
    await sb.from('analisis').update({ estado: 'listo', host: resultado.inicio.hostname, total_paginas: resultado.datos.paginas.length, datos: resultado.datos }).eq('id', fila.id);
    console.log('Listo ' + fila.url + ' - ' + resultado.datos.paginas.length + ' paginas');
  } catch (e) {
    await sb.from('analisis').update({ estado: 'error', error: e.message }).eq('id', fila.id);
    console.error('Error en ' + fila.url + ': ' + e.message);
  }
}

async function bucle() {
  try { await sb.from('analisis').update({ estado: 'error', error: 'Interrumpido (reinicio del motor)' }).eq('estado', 'procesando'); } catch (e) { console.error('No se pudo limpiar colgados: ' + e.message); }
  console.log('Tempira - motor en marcha, esperando trabajos');
  for (;;) {
    try {
      const fila = await tomarTrabajo();
      if (fila) await procesar(fila);
      else await dormir(PAUSA);
    } catch (e) { console.error(e.message); await dormir(PAUSA); }
  }
}

bucle();