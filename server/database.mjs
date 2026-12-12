import pg from 'pg';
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

export async function reemplazarEstado(revision, transformar, usuario, restauracion = false) {
  if (!Number.isInteger(revision) || revision < 0) {
    throw new ErrorAplicacion(400, 'La revisión de los datos no es válida.');
  }
  return transaccion(async (client) => {
    const { rows: [actual] } = await client.query('SELECT revision FROM estado_aplicacion FOR UPDATE');
    if (actual.revision !== revision) {
      throw new ErrorAplicacion(409, 'Hay cambios de otra sesión. Recarga para ver los datos actuales.');
    }
    const { db } = await leerEstadoDesde(client);
    const propuesta = transformar(db);
    if (!propuesta || typeof propuesta !== 'object') {
      throw new ErrorAplicacion(422, 'Los datos no tienen una estructura válida de MTDRIVING.');
    }
    const { pagos, eventos } = prepararPagos(db.pagos, propuesta.pagos, usuario, restauracion);
    await escribirEstado(client, { ...propuesta, pagos }, restauracion ? undefined : db);
    await registrarEventosPago(client, eventos, usuario);
    const { rows: [siguiente] } = await client.query(
      'UPDATE estado_aplicacion SET revision = revision + 1 RETURNING revision',
    );
    if (eventos.length || restauracion) {
      const { rows } = await client.query(`SELECT to_jsonb(p) - 'orden' AS pago FROM (${consultaPagos}) p ORDER BY p.orden`);
      return { ...siguiente, pagos: rows.map((r) => r.pago) };
    }
    return siguiente;
  });
}
