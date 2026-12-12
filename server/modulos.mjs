import { MODULOS_API, mismosDatos } from '../mtdriving-sistema/src/data/modulos.ts';
import { PERMISOS } from '../mtdriving-sistema/src/data/permisos.ts';
import { leerEstado, reemplazarEstado } from './database.mjs';
import { ErrorAplicacion } from './errores.mjs';
import { aplicarPermisos, estadoVisible } from './permisos.mjs';

function autorizar(nombre, usuario, escribir = false) {
  const modulo = Object.hasOwn(MODULOS_API, nombre) ? MODULOS_API[nombre] : null;
  if (!modulo) throw new ErrorAplicacion(404, 'Módulo inexistente.');
  const nivel = PERMISOS[usuario.rol][modulo.permiso];
  if (nivel === 'ninguno' || (escribir && nivel === 'lectura')) {
    throw new ErrorAplicacion(403, 'Tu rol no tiene acceso a esta operación.');
  }
  return modulo;
}

export async function consultarModulo(nombre, usuario) {
  const modulo = autorizar(nombre, usuario);
  const { revision, db } = await leerEstado();
  const visible = estadoVisible(db, usuario);
  return { revision, datos: Object.fromEntries(modulo.colecciones.map((clave) => [clave, visible[clave]])) };
}

const objeto = (dato) => dato !== null && typeof dato === 'object' && !Array.isArray(dato);
function aplicarCambios(visible, cambios, colecciones) {
  const siguiente = { ...visible };
  for (const clave of colecciones) {
    if (Array.isArray(siguiente[clave])) siguiente[clave] = [...siguiente[clave]];
  }
  const vistos = new Set();
  for (const cambio of cambios) {
    if (!objeto(cambio) || !colecciones.includes(cambio.coleccion)
        || !(cambio.antes === null || objeto(cambio.antes)) || !(cambio.despues === null || objeto(cambio.despues))
        || (!cambio.antes && !cambio.despues) || ![undefined, 'inicio', 'fin'].includes(cambio.posicion)) {
      throw new ErrorAplicacion(422, 'Hay un cambio con formato inválido para este módulo.');
    }
    const { coleccion, antes, despues } = cambio;
    const esConfig = coleccion === 'config';
    const id = esConfig ? 'config' : (despues ?? antes).id;
    const clave = JSON.stringify([coleccion, id]);
    if (typeof id !== 'string' || !id || vistos.has(clave)
        || (esConfig && (!antes || !despues)) || (!esConfig && antes && antes.id !== id)) {
      throw new ErrorAplicacion(422, 'El identificador del cambio es inválido o está repetido.');
    }
    vistos.add(clave);
    const filas = siguiente[coleccion];
    const indice = esConfig ? -1 : filas.findIndex((fila) => fila.id === id);
    const vigente = esConfig ? filas : filas[indice] ?? null;
    if (!mismosDatos(vigente, antes)) {
      throw new ErrorAplicacion(409, 'Ese registro cambió en otra sesión. Recarga la página y vuelve a intentarlo.');
    }
    if (esConfig) siguiente.config = despues;
    else if (indice >= 0) filas.splice(indice, 1, ...(despues ? [despues] : []));
    else if (cambio.posicion === 'inicio') filas.unshift(despues);
    else filas.push(despues);
  }
  return siguiente;
}

export async function cambiarModulo(nombre, usuario, cuerpo) {
  return cambiarModulos(usuario, [{ modulo: nombre, cambios: cuerpo?.cambios }]);
}

export async function cambiarModulos(usuario, operaciones) {
  if (!Array.isArray(operaciones) || !operaciones.length || operaciones.length > Object.keys(MODULOS_API).length) {
    throw new ErrorAplicacion(422, 'El lote de módulos no es válido.');
  }
  const cambios = [];
  const colecciones = new Set();
  for (const operacion of operaciones) {
    const modulo = autorizar(operacion?.modulo, usuario, true);
    if (!Array.isArray(operacion.cambios) || !operacion.cambios.length
        || operacion.cambios.some((cambio) => !modulo.colecciones.includes(cambio?.coleccion))) {
      throw new ErrorAplicacion(422, 'Hay cambios inválidos para el módulo solicitado.');
    }
    cambios.push(...operacion.cambios);
    for (const clave of modulo.colecciones) colecciones.add(clave);
  }
  if (cambios.length > 500) throw new ErrorAplicacion(422, 'Envía hasta 500 cambios por guardado.');
  return reemplazarEstado(undefined, (actual) => aplicarPermisos(actual,
    aplicarCambios(estadoVisible(actual, usuario), cambios, [...colecciones]), usuario), usuario,
  false, true);
}
