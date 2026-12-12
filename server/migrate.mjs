import { crearAdministradorInicial } from './cuentas.mjs';
import { registerHooks } from 'node:module';
import { readdir, readFile } from 'node:fs/promises';
import { escribirEstado, pool, transaccion } from './database.mjs';

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.') || error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
      return nextResolve(specifier + '.ts', context);
    }
  },
});

const directorio = new URL('../db/', import.meta.url);
try {
  await transaccion(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(41932601)');
    await client.query(`CREATE TABLE IF NOT EXISTS migraciones (
      archivo text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now()
    )`);
    const archivos = (await readdir(directorio)).filter((archivo) => /^\d{3}-.*\.sql$/.test(archivo)).sort();
    for (const archivo of archivos) {
      const { rowCount } = await client.query('SELECT 1 FROM migraciones WHERE archivo = $1', [archivo]);
      if (rowCount) continue;
      await client.query(await readFile(new URL(archivo, directorio), 'utf8'));
      await client.query('INSERT INTO migraciones (archivo) VALUES ($1)', [archivo]);
      console.log(`Migración aplicada: ${archivo}`);
    }

    const { rowCount } = await client.query('SELECT 1 FROM estado_aplicacion');
    if (!rowCount) {
      const { crearSeed } = await import('../mtdriving-sistema/src/data/seed.ts');
      const demo = crearSeed();
      const db = process.env.SEED_DEMO === 'true' ? demo : {
        ...demo, interesados: [], alumnos: [], inscripciones: [], instructores: [], motos: [],
        clases: [], pagos: [], mantenimientos: [], accesorios: [], movimientos: [],
      };
      await escribirEstado(client, db);
      await client.query(`INSERT INTO eventos_pago (pago_id, tipo, origen)
                          SELECT id, 'registro', 'historico' FROM pagos`);
      await client.query('INSERT INTO estado_aplicacion (version) VALUES ($1)', [db.version]);
      console.log('Base de datos inicializada.');
    }
    await crearAdministradorInicial(client);
  });
} finally {
  await pool.end();
}
