import { isDeepStrictEqual } from 'node:util';
import { PERMISOS } from '../mtdriving-sistema/src/data/permisos.ts';
import { ErrorAplicacion } from './database.mjs';

function prohibido() {
  throw new ErrorAplicacion(403, 'Tu rol no tiene permiso para realizar ese cambio.');
}

export function estadoVisible(db, { rol }) {
  const permiso = PERMISOS[rol];
  if (permiso.usuarios === 'completo') return db;
  const puedeConsultarAlumnos = permiso.alumnos !== 'ninguno';
  const puedeConsultarFlota = permiso.flota !== 'ninguno';
  const puedeConsultarInventario = permiso.inventario !== 'ninguno';
  return {
    ...db,
    usuarios: [],
    interesados: permiso.interesados !== 'ninguno' ? db.interesados : [],
    alumnos: puedeConsultarAlumnos ? db.alumnos
      : db.alumnos.map(({ id, nombres, activo }) => ({ id, nombres, activo })),
    paquetes: puedeConsultarAlumnos ? db.paquetes : [],
    inscripciones: puedeConsultarAlumnos ? db.inscripciones : [],
    instructores: permiso.clases !== 'ninguno' ? db.instructores : [],
    clases: permiso.clases !== 'ninguno' ? db.clases : [],
    motos: puedeConsultarFlota ? db.motos : db.motos.map(({ id, placa, modelo }) => ({ id, placa, modelo })),
    mantenimientos: puedeConsultarFlota ? db.mantenimientos : [],
    pagos: permiso.pagos !== 'ninguno' ? db.pagos : [],
    accesorios: puedeConsultarInventario ? db.accesorios : [],
    movimientos: puedeConsultarInventario ? db.movimientos : [],
  };
}

function registrosNuevos(propuesta, actual, campoOpcional, permiteEliminar = false) {
  if (!Array.isArray(propuesta)) prohibido();
  const existentes = new Map(actual.map((fila) => [fila.id, fila]));
  const ids = new Set();
  for (const fila of propuesta) {
    if (!fila || typeof fila.id !== 'string' || ids.has(fila.id)) prohibido();
    ids.add(fila.id);
    const original = existentes.get(fila.id);
    if (original && !isDeepStrictEqual(
      { ...original, [campoOpcional]: original[campoOpcional] ?? null },
      { ...fila, [campoOpcional]: fila[campoOpcional] ?? null },
    )) prohibido();
  }
  if (!permiteEliminar && actual.some((fila) => !ids.has(fila.id))) prohibido();
  return propuesta.filter((fila) => !existentes.has(fila.id));
}

function comprobarPrestamos(actual, accesorios, movimientos) {
  const accesoriosEsperados = actual.accesorios.map((fila) => ({ ...fila }));
  const porId = new Map(accesoriosEsperados.map((fila) => [fila.id, fila]));
  const pendientes = new Map();
  const clave = (fila) => JSON.stringify([fila.alumnoId, fila.accesorioId]);
  for (const fila of actual.movimientos) {
    if (fila.tipo !== 'prestamo' && fila.tipo !== 'devolucion') continue;
    const id = clave(fila);
    pendientes.set(id, (pendientes.get(id) ?? 0) + (fila.tipo === 'prestamo' ? fila.cantidad : -fila.cantidad));
  }
  for (const fila of [...movimientos].reverse()) {
    const accesorio = porId.get(fila.accesorioId);
    const alumno = actual.alumnos.find((registro) => registro.id === fila.alumnoId);
    if (!accesorio || !alumno || !Number.isInteger(fila.cantidad) || fila.cantidad <= 0) prohibido();
    const id = clave(fila);
    const pendiente = pendientes.get(id) ?? 0;
    if (fila.tipo === 'prestamo' && accesorio.stock >= fila.cantidad && alumno.activo) {
      accesorio.stock -= fila.cantidad;
      pendientes.set(id, pendiente + fila.cantidad);
    } else if (fila.tipo === 'devolucion' && pendiente >= fila.cantidad) {
      accesorio.stock += fila.cantidad;
      pendientes.set(id, pendiente - fila.cantidad);
    } else {
      prohibido();
    }
  }
  if (!isDeepStrictEqual(accesoriosEsperados, accesorios)) prohibido();
}

export function aplicarPermisos(actual, propuesta, usuario) {
  const permisos = PERMISOS[usuario.rol];
  if (permisos.usuarios === 'completo') return propuesta;
  if (!propuesta || typeof propuesta !== 'object') prohibido();

  const visible = estadoVisible(actual, usuario);
  const siguiente = { ...actual };
  const tablas = {
    interesados: 'interesados', alumnos: 'alumnos', inscripciones: 'alumnos', clases: 'clases',
    motos: 'flota', mantenimientos: 'flota', pagos: 'pagos',
    accesorios: 'inventario', movimientos: 'inventario',
  };

  for (const campo of Object.keys(visible)) {
    const modulo = tablas[campo];
    const nivel = permisos[modulo];
    if (nivel === 'completo' || nivel === 'parcial') {
      if (!Array.isArray(propuesta[campo])) prohibido();
      siguiente[campo] = propuesta[campo];
    } else if (!isDeepStrictEqual(visible[campo], propuesta[campo])) {
      prohibido();
    }
  }

  if (permisos.alumnos === 'completo') {
    const porId = new Map(siguiente.inscripciones.map((i) => [i?.id, i]));
    for (const anterior of actual.inscripciones) {
      const nueva = porId.get(anterior.id);
      if (!nueva || !isDeepStrictEqual({ ...nueva, principal: anterior.principal }, anterior)) prohibido();
    }
  }
  if (permisos.clases === 'completo') {
    const porId = new Map(actual.clases.map((c) => [c.id, c.inscripcionId]));
    if (siguiente.clases.some((c) => porId.has(c?.id) && porId.get(c.id) !== c.inscripcionId)) prohibido();
  }
  if (permisos.pagos !== 'ninguno') {
    const nuevos = registrosNuevos(siguiente.pagos, actual.pagos, 'comprobante', permisos.pagos === 'completo');
    const ids = new Set(nuevos.map((fila) => fila.id));
    siguiente.pagos = siguiente.pagos.map((fila) => ids.has(fila.id)
      ? { ...fila, registradoPor: usuario.nombre }
      : fila);
  }
  if (permisos.inventario !== 'ninguno') {
    const nuevos = registrosNuevos(siguiente.movimientos, actual.movimientos, 'alumnoId');
    if (permisos.inventario === 'parcial') comprobarPrestamos(actual, siguiente.accesorios, nuevos);
  }

  return siguiente;
}
