# Tempira

Explorador local de sitios web. Introduce una URL, recorre las páginas públicas del mismo dominio respetando robots.txt y límites, y genera un informe HTML autónomo con mapa interactivo y capturas.

## Principios
- Solo http/https, sin credenciales en la URL.
- Bloqueo de IPs privadas, locales e internas en navegación, redirecciones y subpeticiones.
- Respeta robots.txt (Disallow y Crawl-delay).
- No entra en zonas con login ni intenta saltar captchas.
- Límites: máx. 200 páginas, profundidad máx. 6.

## Uso
npm install
npx playwright install chromium
node tempira.js <url> [maxPaginas=30] [profundidad=3]

## Módulos
- src/seguridad.js: validación de URL y bloqueo SSRF.
- src/rastreador.js: exploración con Playwright.
- src/informe.js: genera el HTML autónomo.
- Futuro: src/ia/ para integraciones de IA.