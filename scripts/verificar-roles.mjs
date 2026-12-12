import assert from 'node:assert/strict';

const puerto = Number(process.env.MTD_ROLES_PUERTO);
const correoAdmin = process.env.ADMIN_INICIAL_CORREO;
const claveAdmin = process.env.ADMIN_INICIAL_CLAVE;
if (!Number.isInteger(puerto) || puerto < 18000 || puerto > 18999 || !correoAdmin || !claveAdmin) {
  throw new Error('Usa una instancia de pruebas local en un puerto entre 18000 y 18999 con credenciales de prueba.');
}
const url = `http://127.0.0.1:${puerto}`;
const sufijo = Date.now().toString(36);
const clave = 'Prueba-acceso-' + sufijo;
const cuentas = {};
let total = 0;
const fecha = '2090-05-12';
const siguiente = '2090-05-13';
const c = (coleccion, antes, despues) => ({ coleccion, antes, despues });

async function solicitar(ruta, codigo, { metodo = 'GET', dato, usuario } = {}) {
  const respuesta = await fetch(url + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(usuario && { Cookie: usuario.cookie }) },
    body: dato === undefined ? undefined : JSON.stringify(dato),
  });
  const cuerpo = await respuesta.json();
  assert.equal(respuesta.status, codigo, `${metodo} ${ruta} (${usuario?.rol ?? 'sin sesión'}) · ${cuerpo.error ?? ''}`);
  total++;
  return { cuerpo, respuesta };
}
const get = (ruta, usuario, codigo = 200) => solicitar(ruta, codigo, { usuario }).then((r) => r.cuerpo);
const post = (ruta, dato, usuario, codigo = 200) => solicitar(ruta, codigo, { metodo: 'POST', dato, usuario }).then((r) => r.cuerpo);
const patch = (ruta, dato, usuario, codigo = 200) => solicitar(ruta, codigo, { metodo: 'PATCH', dato, usuario }).then((r) => r.cuerpo);
const guardar = (modulo, usuario, cambios, codigo = 200) => patch('/api/modulos/' + modulo, { cambios }, usuario, codigo);
const estado = (usuario) => get('/api/estado', usuario).then((r) => r.db);

async function login(rol, correo, contrasena = clave) {
  const { respuesta, cuerpo } = await solicitar('/api/auth/login', 200, { metodo: 'POST', dato: { correo, clave: contrasena } });
  assert.equal(cuerpo.usuario.rol, rol);
  const cookie = respuesta.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/);
  return { rol, correo, id: cuerpo.usuario.id, cookie: cookie.split(';')[0] };
}

await get('/api/estado', null, 401);
await post('/api/auth/login', { correo: correoAdmin, clave: 'clave-falsa' }, null, 401);
const admin = await login('admin', correoAdmin, claveAdmin);
assert.equal((await estado(admin)).alumnos.length, 0, 'Usa una base aislada sin datos de demostración.');
cuentas.admin = admin;
for (const rol of ['coordinador', 'contabilidad', 'mantenimiento']) {
  const correo = `${rol}-${sufijo}@prueba.local`;
  await post('/api/usuarios', { nombre: `Prueba ${rol}`, correo, rol, clave }, admin, 201);
  cuentas[rol] = await login(rol, correo);
}
const { coordinador, contabilidad, mantenimiento } = cuentas;
const modulos = ['alumnos', 'interesados', 'agenda', 'pagos', 'flota', 'inventario', 'configuracion'];
const accesos = {
  admin: modulos,
  coordinador: ['alumnos', 'interesados', 'agenda', 'pagos', 'flota', 'inventario'],
  contabilidad: ['alumnos', 'agenda', 'pagos'],
  mantenimiento: ['flota', 'inventario'],
};
const escriturasDenegadas = {
  admin: [],
  coordinador: ['flota', 'configuracion'],
  contabilidad: modulos.filter((m) => m !== 'pagos'),
  mantenimiento: modulos.filter((m) => m !== 'flota' && m !== 'inventario'),
};
for (const usuario of Object.values(cuentas)) {
  for (const m of modulos) await get('/api/modulos/' + m, usuario, accesos[usuario.rol].includes(m) ? 200 : 403);
  for (const m of escriturasDenegadas[usuario.rol]) await guardar(m, usuario, [{}], 403);
  await get('/api/usuarios', usuario, usuario === admin ? 200 : 403);
  if (usuario !== admin) await post('/api/usuarios', { rol: 'admin' }, usuario, 403);
}

let db = await estado(admin);
const paquete = { id: 'p-roles', nombre: 'Paquete de prueba', horas: 8, precio: 140 };
const instructor = { id: 'in-roles', nombre: 'Instructor de prueba', telefono: '', activo: true };
const reglas = { ...db.config, cupoPorHora: 4, horas: ['08:30', '09:30', '10:30', '11:30'] };
await guardar('configuracion', admin, [
  c('config', db.config, reglas), c('paquetes', null, paquete), c('instructores', null, instructor),
]);
await guardar('configuracion', admin, [
  c('paquetes', paquete, { ...paquete, precio: 150 }),
  c('instructores', instructor, { ...instructor, activo: false }),
]);
await guardar('configuracion', admin, [c('instructores', { ...instructor, activo: false }, instructor)]);

const lead = { id: 'l-roles', nombre: 'Prueba operativa', telefono: '900000001', canal: 'WhatsApp',
  servicio: 'Conducción', estado: 'nuevo', fecha: '2090-05-01', notas: '' };
const descartable = { ...lead, id: 'l-eliminar', nombre: 'Temporal' };
await guardar('interesados', coordinador, [c('interesados', null, lead), c('interesados', null, descartable)]);
const contactado = { ...lead, estado: 'contactado', notas: 'Contacto registrado' };
await guardar('interesados', coordinador, [c('interesados', lead, contactado), c('interesados', descartable, null)]);
const alumno = { id: 'a-roles', nombres: lead.nombre, dni: '70819203', telefono: lead.telefono, fechaInscripcion: fecha,
  activo: true, interesadoId: lead.id, notas: '' };
const inscripcion = { id: 'i-roles', alumnoId: alumno.id, paqueteId: paquete.id, nombrePaquete: paquete.nombre,
  fechaInscripcion: fecha, horasContratadas: 8, precioTotal: 150, principal: true };
await guardar('interesados', coordinador, [
  c('interesados', contactado, { ...contactado, estado: 'inscrito', alumnoId: alumno.id }),
  c('alumnos', null, alumno), c('inscripciones', null, inscripcion),
]);
const altaDirecta = { ...alumno, id: 'a-directo', nombres: 'Alta directa', dni: '70819204', interesadoId: undefined };
await guardar('alumnos', coordinador, [
  c('alumnos', null, altaDirecta), c('inscripciones', null, { ...inscripcion, id: 'i-directo', alumnoId: altaDirecta.id }),
]);
const editado = { ...alumno, notas: 'Ficha editada' };
await guardar('alumnos', coordinador, [c('alumnos', alumno, { ...editado, activo: false })]);
await guardar('alumnos', coordinador, [c('alumnos', { ...editado, activo: false }, editado)]);
const otra = { ...inscripcion, id: 'i-roles-2', precioTotal: 170 };
await guardar('alumnos', coordinador, [
  c('inscripciones', inscripcion, { ...inscripcion, principal: false }), c('inscripciones', null, otra),
]);
db = await estado(mantenimiento);
assert.equal(db.alumnos.find((x) => x.id === alumno.id).dni, undefined);
assert.deepEqual(db.pagos, []);
assert.deepEqual(db.clases, []);
assert.deepEqual(db.inscripciones, []);

const moto = { id: 'm-roles', placa: 'TEST-01', modelo: 'Moto de prueba', tipo: 'Mecánica', km: 30,
  intervaloKm: 1000, intervaloDias: 30, proximoKm: 1030, proximaFecha: '2090-05-20', estado: 'operativa' };
await guardar('flota', mantenimiento, [c('motos', null, moto)]);
const editMoto = { ...moto, modelo: 'Moto editada', km: 45 };
await guardar('flota', mantenimiento, [c('motos', moto, editMoto)]);
const taller = { ...editMoto, estado: 'mantenimiento' };
await guardar('flota', mantenimiento, [c('motos', editMoto, taller)]);
const mt = { id: 'mt-roles', motoId: moto.id, fecha, tipo: 'Preventivo', descripcion: 'Cambio de aceite', costo: 45, km: 45 };
const lista = { ...editMoto, proximoKm: 1045, proximaFecha: '2090-06-11' };
await guardar('flota', mantenimiento, [c('motos', taller, lista), c('mantenimientos', null, mt)]);
await guardar('flota', mantenimiento, [c('mantenimientos', null, { ...mt, id: 'mt-correctivo', tipo: 'Correctivo', descripcion: 'Ajuste de frenos' })]);
 
const clase = { id: 'cl-roles', alumnoId: alumno.id, inscripcionId: otra.id, instructorId: instructor.id,
  motoId: moto.id, fecha, hora: '08:30', estado: 'programada' };
await guardar('agenda', coordinador, [c('clases', null, clase)]);
await guardar('agenda', coordinador, [c('clases', clase, { ...clase, estado: 'falta' })]);
await guardar('agenda', coordinador, [c('clases', { ...clase, estado: 'falta' }, clase)]);
const movida = { ...clase, id: 'cl-movida', fecha: siguiente };
await guardar('agenda', coordinador, [
  c('clases', clase, { ...clase, estado: 'reprogramada' }), c('clases', null, movida),
]);
await guardar('agenda', coordinador, [c('clases', movida, { ...movida, estado: 'realizada' })]);
const temporal = { ...clase, id: 'cl-temporal', hora: '10:30' };
await guardar('agenda', coordinador, [c('clases', null, temporal)]);
await guardar('agenda', coordinador, [c('clases', temporal, null)]);
assert.equal((await get('/api/modulos/agenda', contabilidad)).datos.clases.find((x) => x.id === movida.id).estado, 'realizada');

let casco = { id: 'x-roles', nombre: 'Casco de prueba', categoria: 'Seguridad', stock: 0, minimo: 2 };
await guardar('inventario', mantenimiento, [c('accesorios', null, casco)]);
const renombrado = { ...casco, nombre: 'Casco editado', minimo: 1 };
await guardar('inventario', mantenimiento, [c('accesorios', casco, renombrado)]);
casco = renombrado;
async function inventario(tipo, cantidad, usuario, id, delta, alumnoId, codigo = 200) {
  const actualizado = { ...casco, stock: casco.stock + delta };
  await guardar('inventario', usuario, [
    c('movimientos', null, { id, accesorioId: casco.id, tipo, cantidad, fecha, alumnoId, motivo: 'Operación de prueba' }),
    c('accesorios', casco, actualizado),
  ], codigo);
  if (codigo === 200) casco = actualizado;
}
await inventario('entrada', 5, mantenimiento, 'x-entrada', 5);
await inventario('baja', 1, mantenimiento, 'x-baja', -1);
await inventario('prestamo', 1, mantenimiento, 'x-prestamo-m', -1, alumno.id);
await inventario('devolucion', 1, mantenimiento, 'x-devolucion-m', 1, alumno.id);
await inventario('prestamo', 2, coordinador, 'x-prestamo-c', -2, alumno.id);
await inventario('devolucion', 2, coordinador, 'x-devolucion-c', 2, alumno.id);
await inventario('entrada', 1, coordinador, 'x-entrada-no', 1, undefined, 403);
await inventario('baja', 1, coordinador, 'x-baja-no', -1, undefined, 403);
await guardar('inventario', coordinador, [c('accesorios', casco, { ...casco, nombre: 'Prohibido' })], 403);

const pago = { id: 'pg-roles', alumnoId: alumno.id, inscripcionId: otra.id, monto: 25, medio: 'Yape', operacion: 'OP-ROLES', fecha };
const alta = await guardar('pagos', coordinador, [c('pagos', null, pago)]);
const registrado = alta.pagos[0];
assert.equal(registrado.registro.usuarioId, coordinador.id);
const motivo = { ...registrado, anulacion: { motivo: 'Corregir registro de prueba' } };
await guardar('pagos', coordinador, [c('pagos', registrado, motivo)], 403);
const anulado = await guardar('pagos', contabilidad, [c('pagos', registrado, motivo)]);
assert.equal(anulado.pagos[0].anulacion.usuarioId, contabilidad.id);
const segundoPago = { ...pago, id: 'pg-roles-2', operacion: 'OP-ROLES-2', monto: 20 };
await guardar('pagos', contabilidad, [c('pagos', null, segundoPago)]);
assert.equal((await estado(mantenimiento)).pagos.length, 0);

const respaldo = await get('/api/estado', admin);
await post('/api/respaldos/restaurar', respaldo, coordinador, 403);
await post('/api/respaldos/restaurar', respaldo, admin);
assert.ok((await estado(admin)).pagos.find((p) => p.id === pago.id).anulacion);
await patch('/api/usuarios/' + admin.id, { rol: 'admin', activa: false }, admin, 409);

if (process.env.MTD_ROLES_SESIONES) {
  const { writeFile } = await import('node:fs/promises');
  await writeFile(process.env.MTD_ROLES_SESIONES, JSON.stringify(Object.fromEntries(
    Object.entries(cuentas).map(([rol, datos]) => [rol, { id: datos.id, correo: datos.correo, clave: rol === 'admin' ? claveAdmin : clave }]),
  )), { flag: 'wx' });
}
await patch('/api/usuarios/' + coordinador.id, { rol: 'mantenimiento', activa: true }, admin);
await get('/api/estado', coordinador, 401);
const cambiado = await login('mantenimiento', coordinador.correo);
await patch('/api/usuarios/' + coordinador.id, { rol: 'coordinador', activa: false }, admin);
await get('/api/estado', cambiado, 401);
await post('/api/auth/login', { correo: coordinador.correo, clave }, null, 401);
await patch('/api/usuarios/' + coordinador.id, { rol: 'coordinador', activa: true }, admin);
await login('coordinador', coordinador.correo);
await post('/api/auth/logout', {}, contabilidad);
await get('/api/estado', contabilidad, 401);
console.log(`API · ${total} solicitudes verificadas. Operaciones y permisos de los cuatro roles correctos.`);

