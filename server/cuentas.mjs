import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { PERMISOS } from '../mtdriving-sistema/src/data/permisos.ts';
import { ErrorAplicacion, pool, transaccion } from './database.mjs';

const derivar = promisify(scrypt);
const opciones = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const duracion = 8 * 60 * 60;
const nombreCookie = 'mtdriving_sesion';
const campos = 'id, nombre, correo, rol, activa';
const claveAusente = '00000000000000000000000000000000:' + '00'.repeat(32);

function correoNormalizado(input) {
  return typeof input === 'string' ? input.trim().toLowerCase() : '';
}
const correoValido = (correo) => correo.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
const rolValido = (rol) => typeof rol === 'string' && Object.hasOwn(PERMISOS, rol);
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function perfil({ id, nombre, correo, rol, activa }) {
  return { id, nombre, correo, rol, activa };
}

async function prepararCuenta({ nombre, correo: entrada, clave, rol } = {}) {
  nombre = typeof nombre === 'string' ? nombre.trim() : '';
  const correo = correoNormalizado(entrada);
  if (nombre.length < 2 || nombre.length > 100 || !correoValido(correo)
      || typeof clave !== 'string' || clave.length < 12 || clave.length > 128 || !rolValido(rol)) {
    throw new ErrorAplicacion(422, 'Ingresa un nombre válido, un correo, un rol y una contraseña de entre 12 y 128 caracteres.');
  }
  const salt = randomBytes(16).toString('hex');
  const hash = await derivar(clave, salt, 32, opciones);
  return { nombre, correo, rol, hash: salt + ':' + hash.toString('hex') };
}

async function insertarCuenta(client, datos) {
  const { rows: [cuenta] } = await client.query(
    `INSERT INTO cuentas (id, nombre, correo, rol, clave_hash)
     VALUES ($1, $2, $3, $4, $5) ON CONFLICT (correo) DO NOTHING RETURNING ${campos}`,
    [randomUUID(), datos.nombre, datos.correo, datos.rol, datos.hash],
  );
  if (!cuenta) throw new ErrorAplicacion(409, 'Ya existe una cuenta con ese correo.');
  return cuenta;
}

export async function crearAdministradorInicial(client) {
  const { rowCount } = await client.query("SELECT 1 FROM cuentas WHERE rol = 'admin' AND activa LIMIT 1");
  if (rowCount) return;
  const datos = await prepararCuenta({
    nombre: process.env.ADMIN_INICIAL_NOMBRE,
    correo: process.env.ADMIN_INICIAL_CORREO,
    clave: process.env.ADMIN_INICIAL_CLAVE,
    rol: 'admin',
  }).catch(() => {
    throw new Error('Configura ADMIN_INICIAL_NOMBRE, ADMIN_INICIAL_CORREO y ADMIN_INICIAL_CLAVE en .env para crear la primera cuenta.');
  });
  await insertarCuenta(client, datos);
}

function tokenDe(request) {
  const entrada = request.headers.cookie?.split(';').map((valor) => valor.trim())
    .find((valor) => valor.startsWith(nombreCookie + '='));
  const token = entrada?.slice(nombreCookie.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

export function escribirCookie(response, token = '') {
  const secure = process.env.COOKIE_SEGURA === 'true' ? '; Secure' : '';
  response.setHeader('Set-Cookie',
    `${nombreCookie}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? duracion : 0}${secure}`);
}

export async function autenticar(request) {
  const token = tokenDe(request);
  if (token) {
    const { rows: [cuenta] } = await pool.query(
      `SELECT c.id, c.nombre, c.correo, c.rol, c.activa
       FROM sesiones s JOIN cuentas c ON c.id = s.cuenta_id
       WHERE s.token_hash = $1 AND s.expira_en > now() AND c.activa`,
      [hashToken(token)],
    );
    if (cuenta) return cuenta;
  }
  throw new ErrorAplicacion(401, 'Tu sesión no está activa. Inicia sesión para continuar.');
}

const intentos = new Map();
const ventana = 60_000;

function limitarLogin(ip) {
  const ahora = Date.now();
  for (const [origen, registro] of intentos) {
    if (registro.fin <= ahora) intentos.delete(origen);
  }
  const registro = intentos.get(ip) ?? { fin: ahora + ventana, total: 0 };
  if (registro.total >= 12) throw new ErrorAplicacion(429, 'Demasiados intentos. Espera un minuto para volver a ingresar.');
  registro.total += 1;
  intentos.set(ip, registro);
}

export async function iniciarSesion(request, { correo: entrada, clave } = {}) {
  limitarLogin(request.socket.remoteAddress);
  const correo = correoNormalizado(entrada);
  if (!correoValido(correo) || typeof clave !== 'string' || clave.length > 128) {
    throw new ErrorAplicacion(401, 'Correo o contraseña incorrectos.');
  }
  const { rows: [cuenta] } = await pool.query(
    `SELECT ${campos}, clave_hash FROM cuentas WHERE correo = $1`, [correo],
  );
  const [salt, digest] = (cuenta?.clave_hash ?? claveAusente).split(':');
  const comparacion = await derivar(clave, salt, 32, opciones);
  if (!timingSafeEqual(comparacion, Buffer.from(digest, 'hex')) || !cuenta?.activa) {
    throw new ErrorAplicacion(401, 'Correo o contraseña incorrectos.');
  }
  const token = randomBytes(32).toString('hex');
  await transaccion(async (client) => {
    const { rows: [actual] } = await client.query('SELECT activa, clave_hash FROM cuentas WHERE id = $1 FOR SHARE', [cuenta.id]);
    if (!actual?.activa || actual.clave_hash !== cuenta.clave_hash) {
      throw new ErrorAplicacion(401, 'Correo o contraseña incorrectos.');
    }
    await client.query('DELETE FROM sesiones WHERE expira_en <= now()');
    const anterior = tokenDe(request);
    if (anterior) await client.query('DELETE FROM sesiones WHERE token_hash = $1', [hashToken(anterior)]);
    await client.query(
      "INSERT INTO sesiones (token_hash, cuenta_id, expira_en) VALUES ($1, $2, now() + $3 * interval '1 second')",
      [hashToken(token), cuenta.id, duracion],
    );
  });
  return { token, usuario: perfil(cuenta) };
}

export async function cerrarSesion(request) {
  const token = tokenDe(request);
  if (token) await pool.query('DELETE FROM sesiones WHERE token_hash = $1', [hashToken(token)]);
}

function exigirAdmin(cuenta) {
  if (!cuenta?.activa || PERMISOS[cuenta.rol].usuarios !== 'completo') {
    throw new ErrorAplicacion(403, 'Solo un administrador puede gestionar usuarios.');
  }
}

export async function listarCuentas(cuenta) {
  exigirAdmin(cuenta);
  const { rows } = await pool.query(`SELECT ${campos} FROM cuentas ORDER BY lower(nombre), correo`);
  return rows;
}

async function administrar(cuenta, fn) {
  exigirAdmin(cuenta);
  return transaccion(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(41932602)');
    const { rows: [actual] } = await client.query('SELECT activa, rol FROM cuentas WHERE id = $1 FOR SHARE', [cuenta.id]);
    exigirAdmin(actual);
    return fn(client);
  });
}

export async function registrarCuenta(cuenta, datos) {
  exigirAdmin(cuenta);
  const preparada = await prepararCuenta(datos);
  return administrar(cuenta, (client) => insertarCuenta(client, preparada));
}

export async function editarCuenta(cuenta, id, { rol, activa } = {}) {
  exigirAdmin(cuenta);
  if (cuenta.id === id) throw new ErrorAplicacion(409, 'Tu propia cuenta debe conservar el acceso de administrador.');
  if (!rolValido(rol) || typeof activa !== 'boolean' || !/^[0-9a-f-]{36}$/i.test(id)) {
    throw new ErrorAplicacion(422, 'El usuario, el rol o el estado no son válidos.');
  }
  return administrar(cuenta, async (client) => {
    const { rows: [actual] } = await client.query(`SELECT ${campos} FROM cuentas WHERE id = $1`, [id]);
    if (!actual) throw new ErrorAplicacion(404, 'No se encontró la cuenta.');
    if (actual.rol === rol && actual.activa === activa) return actual;
    const { rows: [resultado] } = await client.query(
      `UPDATE cuentas SET rol = $2, activa = $3 WHERE id = $1 RETURNING ${campos}`, [id, rol, activa],
    );
    await client.query('DELETE FROM sesiones WHERE cuenta_id = $1', [id]);
    return resultado;
  });
}
