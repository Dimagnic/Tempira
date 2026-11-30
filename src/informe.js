// Tempira · Módulo de informe (HTML autónomo)
const fs = require('fs');
const visJS = fs.readFileSync(require.resolve('vis-network/standalone/umd/vis-network.min.js'), 'utf8')
  .replace(/<\/script/gi, '<\\/script');

function generarInforme(datos) {
  const ok = datos.paginas.filter(p => String(p.estado).startsWith('2')).length;
  const avisos = datos.paginas.reduce((s, p) => s + (p.detalles ? p.detalles.avisos.length : 0), 0);
  const json = JSON.stringify(datos).replace(/</g, '\\u003c');
  const host = new URL(datos.inicio).hostname;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Tempira · ${host}</title>
<style>
body{margin:0;font-family:system-ui,sans-serif;display:flex;height:100vh;background:#0d0d0d;color:#eee}
#mapa{flex:1.4}#panel{flex:1;overflow:auto;padding:16px;background:#151515;border-left:1px solid #333}
h1{margin:0 0 4px;font-size:22px}h3{margin:14px 0 6px}small{color:#999}img{width:100%;border:1px solid #333;margin-top:8px}
a{color:#7cc4ff}.chip{display:inline-block;padding:2px 8px;border-radius:10px;margin-right:6px;font-size:12px}
label{font-size:14px;cursor:pointer}code{background:#222;padding:1px 5px;border-radius:4px;font-size:12px}
details{border-top:1px solid #2a2a2a;padding:6px 0}summary{cursor:pointer;font-weight:600;font-size:14px}
ul{padding-left:18px;margin:6px 0}li{margin:4px 0;font-size:13px;word-break:break-all}
table{font-size:13px;width:100%;border-collapse:collapse}td{padding:3px 6px;vertical-align:top;word-break:break-all}
td:first-child{color:#999;white-space:nowrap;word-break:normal}
.avisos{background:#3a2a00;border:1px solid #b28704;padding:8px;border-radius:6px;font-size:13px;margin:8px 0;line-height:1.6}
.avisos.ok{background:#0f2a12;border-color:#2e7d32}
.texto{white-space:pre-wrap;font-size:13px;max-height:400px;overflow:auto;background:#0d0d0d;padding:8px;border-radius:6px}
.no{color:#ef5350}.vacio{color:#777;font-size:13px}
</style><script>${visJS}</script></head><body>
<div id="mapa"></div><div id="panel">
<h1>Tempira</h1><small>${host}<br>${datos.fecha}</small>
<p><span class="chip" style="background:#2e7d32">${ok} correctas</span>
<span class="chip" style="background:#c62828">${datos.paginas.length - ok} con problemas</span>
<span class="chip" style="background:#8a6500">${avisos} avisos</span></p>
<p><label><input type="checkbox" id="todos"> Mostrar enlaces secundarios</label></p>
<div id="detalle"></div></div>
<script>
const D=${json};const idx={};D.paginas.forEach((p,i)=>idx[p.url]=i);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const color=p=>String(p.estado).startsWith('2')?'#2e7d32':String(p.estado).includes('robots')?'#b28704':'#c62828';
const ruta=u=>{const x=new URL(u);return (x.pathname||'/')+x.search;};
const nodos=D.paginas.map((p,i)=>{const r=ruta(p.url);const n=p.variantes?p.variantes.length:0;const av=p.detalles&&p.detalles.avisos.length;
  return {id:i,level:p.profundidad,shape:'box',margin:10,title:p.titulo||r,borderWidth:av?3:1,
  label:(r.length>32?r.slice(0,31)+'…':r)+(n?'  (+'+n+')':''),
  color:{background:color(p),border:av?'#ffb300':color(p),highlight:{background:'#1565c0',border:'#90caf9'}},
  font:{color:'#fff',face:'system-ui',size:15}};});
const arbol=[],extra=[],vistos=new Set();
D.paginas.forEach((p,i)=>{if(p.padre&&p.padre in idx){arbol.push({from:idx[p.padre],to:i,arrows:'to',color:{color:'#9e9e9e'},width:2});vistos.add(p.padre+'>'+p.url);}});
D.enlaces.forEach(([a,b])=>{const k=a+'>'+b;if(a in idx&&b in idx&&a!==b&&!vistos.has(k)){vistos.add(k);extra.push({id:'x'+extra.length,from:idx[a],to:idx[b],arrows:'to',dashes:true,color:{color:'#555'},smooth:{type:'curvedCW',roundness:0.25}});}});
const aristas=new vis.DataSet(arbol);
const red=new vis.Network(document.getElementById('mapa'),{nodes:new vis.DataSet(nodos),edges:aristas},{
  layout:{hierarchical:{direction:'LR',levelSeparation:300,nodeSpacing:70,sortMethod:'directed'}},
  physics:false,interaction:{hover:true}});
document.getElementById('todos').onchange=e=>{e.target.checked?aristas.add(extra):aristas.remove(extra.map(x=>x.id));};

const sec=(t,h,abierto)=>'<details'+(abierto?' open':'')+'><summary>'+t+'</summary><div>'+h+'</div></details>';
const lista=a=>a.length?'<ul>'+a.join('')+'</ul>':'<p class="vacio">Nada encontrado</p>';
const tabla=o=>'<table>'+Object.entries(o||{}).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+esc(v===''||v==null?'—':v)+'</td></tr>').join('')+'</table>';
const enlace=e=>'<li>'+esc(e.texto||'(sin texto)')+' → <a href="'+esc(e.href)+'" target="_blank">'+esc(e.href)+'</a></li>';

function detalle(p){
  const v=p.variantes&&p.variantes.length?'<p>Variantes ('+p.variantes.length+'): '+p.variantes.map(x=>'<code>'+esc(x)+'</code>').join(' ')+'</p>':'';
  let h='<h3>'+esc(p.titulo||'Sin título')+'</h3><p><a href="'+esc(p.url)+'" target="_blank">'+esc(p.url)+'</a></p><p>Estado: '+esc(p.estado)+' · Profundidad: '+p.profundidad+'</p>'+v;
  const d=p.detalles;
  if(d){
    h+=d.avisos.length?'<div class="avisos">'+d.avisos.map(a=>'⚠ '+esc(a)).join('<br>')+'</div>':'<div class="avisos ok">✓ Sin avisos</div>';
    h+=sec('Metadatos',tabla(d.meta),true);
    h+=sec('Servidor y rendimiento',tabla(Object.assign({},d.cabeceras,d.rendimiento)));
    h+=sec('Tecnologías ('+d.tecnologias.length+')',lista(d.tecnologias.map(t=>'<li>'+esc(t)+'</li>')));
    h+=sec('Encabezados ('+d.encabezados.length+')',lista(d.encabezados.map(x=>'<li><b>'+x.nivel+'</b> '+esc(x.texto)+'</li>')));
    h+=sec('Texto completo ('+d.palabras+' palabras)','<div class="texto">'+esc(d.texto)+'</div>');
    h+=sec('Imágenes ('+d.imagenes.length+')',lista(d.imagenes.map(i=>'<li>'+(i.alt?esc(i.alt):'<span class="no">sin alt</span>')+' · '+i.ancho+'×'+i.alto+'<br><a href="'+esc(i.src)+'" target="_blank">'+esc(i.src.slice(0,120))+'</a></li>')));
    h+=sec('Botones ('+d.botones.length+')',lista(d.botones.map(b=>'<li>'+esc(b)+'</li>')));
    h+=sec('Formularios ('+d.formularios.length+')',lista(d.formularios.map(f=>'<li>'+esc(f.metodo)+' '+esc(f.accion)+'<br>'+f.campos.map(c=>'<code>'+esc(c.nombre)+': '+esc(c.tipo)+(c.requerido?' *':'')+'</code>').join(' ')+'</li>')));
    h+=sec('Enlaces internos ('+d.enlacesInternos.length+')',lista(d.enlacesInternos.map(enlace)));
    h+=sec('Enlaces externos ('+d.enlacesExternos.length+')',lista(d.enlacesExternos.map(enlace)));
    h+=sec('Errores de consola ('+d.errores.length+')',lista(d.errores.map(x=>'<li class="no">'+esc(x)+'</li>')));
  }
  if(p.captura)h+=sec('Captura de página completa','<img src="data:image/jpeg;base64,'+p.captura+'">',true);
  document.getElementById('detalle').innerHTML=h;
}
red.on('click',e=>{if(e.nodes.length)detalle(D.paginas[e.nodes[0]]);});
if(D.paginas.length)detalle(D.paginas[0]);
</script></body></html>`;
}

module.exports = { generarInforme };