import { readFile } from 'node:fs/promises';
import swagger from 'swagger-ui-dist';
import { join } from 'node:path';

const directorio = swagger.getAbsoluteFSPath();
const recursos = new Map([
  ['/docs/swagger.css', ['swagger-ui.css', 'text/css; charset=utf-8']],
  ['/docs/swagger.js', ['swagger-ui-bundle.js', 'application/javascript; charset=utf-8']],
]);
const pagina = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>MTDRIVING · API</title>
  <link rel="stylesheet" href="/docs/swagger.css">
</head>
<body>
  <main id="swagger-ui"></main>
  <script src="/docs/swagger.js"></script>
  <script src="/docs/inicio.js"></script>
</body>
</html>`;

export async function servirDocumentacion(ruta, respuesta) {
  if (ruta === '/docs' || ruta === '/docs/') {
    respuesta.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'");
    respuesta.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    respuesta.end(pagina);
    return true;
  }
  if (ruta === '/docs/inicio.js') {
    respuesta.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-cache' });
    respuesta.end("SwaggerUIBundle({ url: '/api/openapi.json', dom_id: '#swagger-ui', withCredentials: true, validatorUrl: null, persistAuthorization: false, docExpansion: 'none' });");
    return true;
  }
  const recurso = recursos.get(ruta);
  if (!recurso) return false;
  const [archivo, tipo] = recurso;
  const contenido = await readFile(join(directorio, archivo));
  respuesta.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-cache' });
  respuesta.end(contenido);
  return true;
}

