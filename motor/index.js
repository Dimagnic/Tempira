async function procesar(fila) {
  console.log('Procesando ' + fila.url + ' (' + fila.id + ')');
  const reloj = new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('Tiempo agotado (' + (LIMITE_MS / 1000) + 's)')), LIMITE_MS));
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
    const { inicio: ini, datos } = await Promise.race([trabajo, reloj]);
    await sb.from('analisis').update({ estado: 'listo', host: ini.hostname, total_paginas: datos.paginas.length, datos }).eq('id', fila.id);
    console.log('Listo ' + fila.url + ' Ã‚Â· ' + datos.paginas.length + ' pÃƒÂ¡ginas');
  } catch (e) {
    await sb.from('analisis').update({ estado: 'error', error: e.message }).eq('id', fila.id);
    console.error('Error en ' + fila.url + ': ' + e.message);
  }
}

async function bucle() {
  // Al arrancar, libera trabajos que quedaron colgados de una corrida anterior
  try { await sb.from('analisis').update({ estado: 'error', error: 'Interrumpido (reinicio del motor)' }).eq('estado', 'procesando'); } catch (e) { console.error('No se pudo limpiar colgados: ' + e.message); }
  console.log('Tempira Ã‚Â· motor en marcha, esperando trabajosÃ¢â‚¬Â¦');
  for (;;) {
    try {
      const fila = await tomarTrabajo();
      if (fila) await procesar(fila);
      else await dormir(PAUSA);
    } catch (e) { console.error(e.message); await dormir(PAUSA); }
  }
}

bucle();