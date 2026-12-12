import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { ErrorAplicacion } from './errores.mjs';
import { rutasApi } from './rutas.mjs';
import { servirDocumentacion } from './documentacion.mjs';
import { openapi } from './openapi.mjs';

const maxBytes = 20 * 1024 * 1024;

function comprobarOrigen(request) {
  const origen = request.headers.origin;
  const esperado = process.env.COOKIE_SEGURA === 'true' ? 'https:' : 'http:';
  if (request.headers['sec-fetch-site'] === 'cross-site'
      || (origen && origen !== esperado + '//' + request.headers.host)) {
    throw new ErrorAplicacion(403, 'El origen de la solicitud no está autorizado.');
  }
}
const archivos = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/favicon.svg', ['favicon.svg', 'image/svg+xml']],
]);
const dist = new URL('../mtdriving-sistema/dist/', import.meta.url);

function json(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

async function leerJson(request, limite = maxBytes) {
  comprobarOrigen(request);
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new ErrorAplicacion(415, 'Envía el cuerpo como application/json.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limite) {
      request.resume();
      throw new ErrorAplicacion(413, 'La solicitud supera el tamaño máximo permitido.');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new ErrorAplicacion(400, 'El cuerpo JSON no es válido.');
  }
}

const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  const path = new URL(request.url, 'http://localhost').pathname;
  try {
    if (request.method === 'GET' && path === '/api/openapi.json') return json(response, 200, openapi);
    if (request.method === 'GET' && await servirDocumentacion(path, response)) return;
    const operacion = await rutasApi(request, response, path, leerJson);
    if (operacion) return json(response, ...operacion);
    const archivo = archivos.get(path);
    if (archivo && request.method === 'GET') {
      const [nombre, tipo] = archivo;
      const contenido = await readFile(new URL(nombre, dist));
      response.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-cache' });
      return response.end(contenido);
    }
    return json(response, 404, { error: 'Ruta inexistente.' });
  } catch (error) {
    if (error instanceof ErrorAplicacion) return json(response, error.status, { error: error.message });
    if (/^(22|23)/.test(error.code ?? '')) {
      return json(response, 422, { error: 'Los datos incumplen una restricción de PostgreSQL.' });
    }
    console.error('Error de la API', error.code ?? error.name);
    return json(response, 503, { error: 'El sistema no está disponible en este momento.' });
  }
});

server.listen(Number(process.env.PORT || '3000'), '0.0.0.0');
