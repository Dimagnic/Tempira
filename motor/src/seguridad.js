// Tempira · Módulo de seguridad
const dns = require('dns').promises;
const net = require('net');

function ipPrivada(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || a === 127 || a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224;
  }
  const x = ip.toLowerCase();
  if (x.startsWith('::ffff:')) return ipPrivada(x.slice(7));
  return x === '::1' || x === '::' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe80');
}

const cache = new Map();
async function hostSeguro(hostname) {
  hostname = hostname.replace(/^\[|\]$/g, '');
  if (cache.has(hostname)) return cache.get(hostname);
  let ok = false;
  try {
    if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local') || hostname.endsWith('.internal')) ok = false;
    else {
      const ips = net.isIP(hostname) ? [{ address: hostname }] : await dns.lookup(hostname, { all: true });
      ok = ips.length > 0 && ips.every(i => !ipPrivada(i.address));
    }
  } catch { ok = false; }
  cache.set(hostname, ok);
  return ok;
}

async function validarURL(entrada) {
  let u;
  try { u = new URL(entrada); } catch { throw new Error('URL inválida'); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Solo se permite http o https');
  if (u.username || u.password) throw new Error('No se permiten credenciales en la URL');
  if (!(await hostSeguro(u.hostname))) throw new Error('Destino bloqueado: IP privada, local o interna');
  return u;
}

module.exports = { validarURL, hostSeguro, ipPrivada };