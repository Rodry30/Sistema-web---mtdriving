import { leerEstado, pool, reemplazarEstado } from './database.mjs';
import { ErrorAplicacion } from './errores.mjs';
import { aplicarPermisos, estadoVisible } from './permisos.mjs';
import { cambiarModulo, cambiarModulos, consultarModulo } from './modulos.mjs';
import {
  autenticar, cerrarSesion, editarCuenta, escribirCookie, iniciarSesion, listarCuentas, registrarCuenta,
} from './cuentas.mjs';

const limiteCuenta = 16 * 1024;

export async function rutasApi(request, response, ruta, leerJson) {
  const metodo = request.method;
  if (metodo === 'GET' && ruta === '/api/health') {
    await pool.query('SELECT revision FROM estado_aplicacion');
    return [200, { status: 'ok' }];
  }
  if (metodo === 'POST' && ruta === '/api/auth/login') {
    const datos = await leerJson(request, limiteCuenta);
    const { token, usuario } = await iniciarSesion(request, datos ?? {});
    escribirCookie(response, token);
    return [200, { usuario }];
  }
  if (metodo === 'POST' && ruta === '/api/auth/logout') {
    await leerJson(request, limiteCuenta);
    await cerrarSesion(request);
    escribirCookie(response);
    return [200, { ok: true }];
  }
  if (metodo === 'GET' && ruta === '/api/estado') {
    const usuario = await autenticar(request);
    const { db, revision } = await leerEstado();
    return [200, { usuario, revision, db: estadoVisible(db, usuario) }];
  }
  const respaldo = metodo === 'POST' && ruta === '/api/respaldos/restaurar';
  if (respaldo || (metodo === 'PUT' && ruta === '/api/estado')) {
    await autenticar(request);
    const { revision, db, restauracion } = (await leerJson(request)) ?? {};
    const usuario = await autenticar(request);
    const esRestauracion = respaldo || restauracion === true;
    if (esRestauracion && usuario.rol !== 'admin') {
      throw new ErrorAplicacion(403, 'Solo un administrador puede restaurar un respaldo.');
    }
    return [200, await reemplazarEstado(revision, (actual) => aplicarPermisos(actual, db, usuario), usuario, esRestauracion)];
  }

  if (metodo === 'PATCH' && ruta === '/api/modulos/lote') {
    await autenticar(request);
    const datos = await leerJson(request);
    return [200, await cambiarModulos(await autenticar(request), datos?.operaciones)];
  }

  const modulo = /^\/api\/modulos\/([a-z]+)$/.exec(ruta)?.[1];
  if (modulo && metodo === 'GET') return [200, await consultarModulo(modulo, await autenticar(request))];
  if (modulo && metodo === 'PATCH') {
    await autenticar(request);
    const datos = await leerJson(request);
    return [200, await cambiarModulo(modulo, await autenticar(request), datos)];
  }

  if (ruta === '/api/usuarios' && metodo === 'GET') return [200, await listarCuentas(await autenticar(request))];
  if (ruta === '/api/usuarios' && metodo === 'POST') {
    const usuario = await autenticar(request);
    const datos = await leerJson(request, limiteCuenta);
    return [201, await registrarCuenta(usuario, datos ?? {})];
  }
  const cuenta = /^\/api\/usuarios\/([0-9a-f-]+)$/i.exec(ruta)?.[1];
  if (cuenta && metodo === 'PATCH') {
    const usuario = await autenticar(request);
    const datos = await leerJson(request, limiteCuenta);
    return [200, await editarCuenta(usuario, cuenta, datos ?? {})];
  }
  return null;
}

