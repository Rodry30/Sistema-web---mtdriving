import pg from 'pg';
import { mismosDatos } from '../mtdriving-sistema/src/data/modulos.ts';
import { errorDeAgenda } from './agenda.mjs';
import { ErrorAplicacion } from './errores.mjs';
import { consultaPagos, prepararPagos, registrarEventosPago } from './pagos.mjs';

export { ErrorAplicacion } from './errores.mjs';

const { Pool } = pg;
export const pool = new Pool({ connectionTimeoutMillis: 5000 });

const tablas = [
  'usuarios', 'paquetes', 'interesados', 'alumnos', 'inscripciones',
  'instructores', 'motos', 'clases', 'pagos', 'mantenimientos', 'accesorios', 'movimientos',
];
const consultas = {
  interesados: 'SELECT i.*, a.id AS "alumnoId" FROM interesados i LEFT JOIN alumnos a ON a."interesadoId" = i.id',
  alumnos: `SELECT a.*, (
      SELECT min(i."fechaInscripcion") FROM inscripciones i WHERE i."alumnoId" = a.id
    ) AS "fechaInscripcion" FROM alumnos a`,
  inscripciones: `SELECT i.*, row_number() OVER (
      ORDER BY i.principal DESC, i."fechaInscripcion" DESC, i.id DESC
    ) AS orden FROM inscripciones i`,
  pagos: consultaPagos,
};

export async function transaccion(fn, begin = 'BEGIN') {
  const client = await pool.connect();
  try {
    await client.query(begin);
    const value = await fn(client);
    await client.query('COMMIT');
    return value;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function leerEstadoDesde(client) {
  const { rows: [estado] } = await client.query('SELECT revision, version FROM estado_aplicacion');
  const { rows: [{ config }] } = await client.query('SELECT to_jsonb(c) - \'id\' AS config FROM configuracion c');
  const db = { version: estado.version, config };
  for (const tabla of tablas) {
    const consulta = consultas[tabla] ?? `SELECT * FROM ${tabla}`;
    const { rows: [{ datos }] } = await client.query(
      `SELECT coalesce(jsonb_agg((to_jsonb(t) - 'orden') ORDER BY t.orden), '[]') AS datos
       FROM (${consulta}) t`,
    );
    db[tabla] = datos;
  }
  return { revision: estado.revision, db };

}

export async function leerEstado() {
  return transaccion(leerEstadoDesde, 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
}

function validarEstado(db) {
  if (db?.version !== 2 || !db.config || !Array.isArray(db.config.horas)
      || !db.config.horas.every((hora) => typeof hora === 'string' && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(hora))
      || db.config.horas.length === 0 || new Set(db.config.horas).size !== db.config.horas.length
      || !Number.isInteger(db.config.cupoPorHora) || db.config.cupoPorHora < 1
      || !Number.isInteger(db.config.alumnosPorInstructor) || db.config.alumnosPorInstructor < 1
      || !tablas.every((tabla) =>
        Array.isArray(db[tabla]) && db[tabla].every((fila) => typeof fila?.id === 'string' && fila.id.length > 0))
      || !db.usuarios.some((usuario) => usuario.rol === 'admin')) {
    throw new ErrorAplicacion(422, 'Los datos no tienen una estructura válida de MTDRIVING.');
  }
  const porId = new Map(db.inscripciones.map((i) => [i.id, i]));
  const alumnos = new Set(db.alumnos.map((a) => a.id));
  const principales = new Set();
  for (const i of db.inscripciones) {
    if (!alumnos.has(i.alumnoId) || typeof i.principal !== 'boolean'
        || typeof i.nombrePaquete !== 'string' || !i.nombrePaquete.trim()
        || !Number.isInteger(i.horasContratadas) || i.horasContratadas < 1
        || !Number.isFinite(i.precioTotal) || i.precioTotal < 0) {
      throw new ErrorAplicacion(422, 'Existe una inscripción con datos inválidos.');
    }
    if (i.principal) {
      if (principales.has(i.alumnoId)) throw new ErrorAplicacion(422, 'Cada alumno debe tener una sola inscripción principal.');
      principales.add(i.alumnoId);
    }
  }
  if (principales.size !== alumnos.size) {
    throw new ErrorAplicacion(422, 'Cada alumno necesita una inscripción principal.');
  }
  for (const fila of [...db.clases, ...db.pagos]) {
    if (porId.get(fila.inscripcionId)?.alumnoId !== fila.alumnoId || !alumnos.has(fila.alumnoId)) {
      throw new ErrorAplicacion(422, 'La clase o el pago debe usar una inscripción del alumno seleccionado.');
    }
  }

}

async function insertarFilas(client, tabla, datos) {
  await client.query(
    `INSERT INTO ${tabla} SELECT * FROM jsonb_populate_recordset(NULL::${tabla}, $1::jsonb)`,
    [JSON.stringify(datos)],
  );
}

export async function escribirEstado(client, db, anterior) {
  validarEstado(db);
  if (anterior) {
    const error = errorDeAgenda(anterior, db);
    if (error) throw new ErrorAplicacion(422, error);
  }
  // La interfaz actual transmite una instantánea. El bloqueo de la revisión serializa los escritores.
  // DELETE conserva la visibilidad de las versiones anteriores para los lectores concurrentes.
  for (const tabla of [...tablas].reverse()) await client.query(`DELETE FROM ${tabla}`);
  await client.query('DELETE FROM configuracion');
  await insertarFilas(client, 'configuracion', [{ ...db.config, id: true }]);

  for (const tabla of tablas) {
    const datos = db[tabla].map((fila, orden) => ({ ...fila, orden }));
    await insertarFilas(client, tabla, datos);
  }
}

async function guardarFilas(client, tabla, filas, columnas) {
  const asignaciones = columnas.filter((columna) => columna !== 'id' && columna !== 'orden')
    .map((columna) => `"${columna}" = EXCLUDED."${columna}"`).join(', ');
  await client.query(
    `INSERT INTO ${tabla} SELECT * FROM jsonb_populate_recordset(NULL::${tabla}, $1::jsonb)
     ON CONFLICT (id) DO UPDATE SET ${asignaciones}`,
    [JSON.stringify(filas)],
  );
}

async function escribirCambios(client, anterior, siguiente) {
  validarEstado(siguiente);
  const error = errorDeAgenda(anterior, siguiente);
  if (error) throw new ErrorAplicacion(422, error);

  const pendientes = tablas.map((tabla) => {
    const porId = new Map(anterior[tabla].map((fila) => [fila.id, fila]));
    const actuales = new Set(siguiente[tabla].map((fila) => fila.id));
    const eliminadas = anterior[tabla].filter((fila) => !actuales.has(fila.id)).map((fila) => fila.id);
    const r = siguiente[tabla].filter((fila) => !mismosDatos(porId.get(fila.id), fila));
    return { tabla, porId, eliminadas, filas: r };
  });
  for (const { tabla, eliminadas } of [...pendientes].reverse()) {
    if (eliminadas.length) await client.query(`DELETE FROM ${tabla} WHERE id = ANY($1::text[])`, [eliminadas]);
  }
  if (!mismosDatos(anterior.config, siguiente.config)) {
    await client.query('DELETE FROM configuracion');
    await insertarFilas(client, 'configuracion', [{ ...siguiente.config, id: true }]);
  }
  for (const { tabla, porId, filas } of pendientes) {
    if (!filas.length) continue;
    const { rows } = await client.query(
      `SELECT attname FROM pg_attribute WHERE attrelid = $1::regclass AND attnum > 0 AND NOT attisdropped`, [tabla],
    );
    const columnas = rows.map((fila) => fila.attname);
    const modificaciones = filas.filter((fila) => porId.has(fila.id)).map((fila) => ({ ...fila, orden: 0 }));
    if (modificaciones.length) await guardarFilas(client, tabla, modificaciones, columnas);
    const inserciones = filas.filter((fila) => !porId.has(fila.id));
    if (!inserciones.length) continue;
    if (columnas.includes('orden')) {
      const { rows: [{ minimo, maximo }] } = await client.query(
        `SELECT coalesce(min(orden), 0) AS minimo, coalesce(max(orden), 0) AS maximo FROM ${tabla}`,
      );
      const primerExistente = siguiente[tabla].findIndex((fila) => porId.has(fila.id));
      const prefijo = new Set(siguiente[tabla].slice(0, Math.max(0, primerExistente)).map((fila) => fila.id));
      let inicio = minimo - prefijo.size;
      let fin = maximo + 1;
      for (const fila of inserciones) fila.orden = prefijo.has(fila.id) ? inicio++ : fin++;
    }
    await guardarFilas(client, tabla, inserciones, columnas);
  }
}

export async function reemplazarEstado(revision, transformar, usuario, restauracion = false, porRegistro = false) {
  if (!porRegistro && (!Number.isInteger(revision) || revision < 0)) {
    throw new ErrorAplicacion(400, 'La revisión de los datos no es válida.');
  }
  return transaccion(async (client) => {
    const { rows: [actual] } = await client.query('SELECT revision FROM estado_aplicacion FOR UPDATE');
    if (!porRegistro && actual.revision !== revision) {
      throw new ErrorAplicacion(409, 'Hay cambios de otra sesión. Recarga para ver los datos actuales.');
    }
    const { db } = await leerEstadoDesde(client);
    const propuesta = transformar(db);
    if (!propuesta || typeof propuesta !== 'object') {
      throw new ErrorAplicacion(422, 'Los datos no tienen una estructura válida de MTDRIVING.');
    }
    const { pagos, eventos } = prepararPagos(db.pagos, propuesta.pagos, usuario, restauracion);
    const siguienteEstado = { ...propuesta, pagos };
    if (restauracion) await escribirEstado(client, siguienteEstado);
    else await escribirCambios(client, db, siguienteEstado);
    await registrarEventosPago(client, eventos, usuario);
    const { rows: [siguiente] } = await client.query(
      'UPDATE estado_aplicacion SET revision = revision + 1 RETURNING revision',
    );
    if (eventos.length || restauracion) {
      const filtro = porRegistro ? 'WHERE p.id = ANY($1::text[])' : '';
      const parametros = porRegistro ? [[...new Set(eventos.map((evento) => evento.pagoId))]] : [];
      const { rows } = await client.query(
        `SELECT to_jsonb(p) - 'orden' AS pago FROM (${consultaPagos}) p ${filtro} ORDER BY p.orden`, parametros,
      );
      return { ...siguiente, pagos: rows.map((r) => r.pago) };
    }
    return siguiente;
  });
}
