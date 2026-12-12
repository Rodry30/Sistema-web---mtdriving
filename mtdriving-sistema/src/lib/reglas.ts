// Capa de lógica de negocio: reglas puras, sin interfaz ni almacenamiento.
import type { Alumno, Clase, DB, Inscripcion, Moto, Accesorio, Pago } from '../types';
import { addDays, diffDias, hoy, inicioSemana, mesDe } from './fechas';

/* ---------------- Alumnos ---------------- */
export function horasUsadas(db: DB, alumnoId: string): number {
  return db.clases.filter((c) => c.alumnoId === alumnoId && c.estado === 'realizada').length;
}

export function horasProgramadas(db: DB, alumnoId: string): number {
  return db.clases.filter((c) => c.alumnoId === alumnoId && c.estado === 'programada').length;
}

export function inscripcionesDe(db: DB, alumnoId: string): Inscripcion[] {
  return db.inscripciones.filter((i) => i.alumnoId === alumnoId)
    .sort((a, b) => Number(b.principal) - Number(a.principal)
      || b.fechaInscripcion.localeCompare(a.fechaInscripcion) || b.id.localeCompare(a.id));
}

export function horasInscripcion(db: DB, i: Inscripcion, excluirId?: string) {
  let usadas = 0;
  let programadas = 0;
  for (const clase of db.clases) {
    if (clase.inscripcionId !== i.id || clase.id === excluirId) continue;
    if (clase.estado === 'realizada') usadas++;
    if (clase.estado === 'programada') programadas++;
  }
  return { usadas, programadas, disponibles: Math.max(0, i.horasContratadas - usadas - programadas) };
}

export function horasRestantes(db: DB, a: Alumno): number {
  return inscripcionesDe(db, a.id).reduce((sum, i) => sum + Math.max(0, i.horasContratadas - horasInscripcion(db, i).usadas), 0);
}

export function precioContratado(db: DB, alumnoId: string): number {
  return inscripcionesDe(db, alumnoId).reduce((sum, i) => sum + i.precioTotal, 0);
}

export function totalPagado(db: DB, alumnoId: string): number {
  return db.pagos.filter((p) => p.alumnoId === alumnoId).reduce((s, p) => s + p.monto, 0);
}

export function saldoInscripcion(db: DB, i: Inscripcion): number {
  const pagado = db.pagos.filter((p) => p.inscripcionId === i.id)
    .reduce((sum, p) => sum + Math.round(p.monto * 100), 0);
  return Math.max(0, Math.round(i.precioTotal * 100) - pagado) / 100;
}

export function saldo(db: DB, a: Alumno): number {
  return inscripcionesDe(db, a.id).reduce((sum, i) => sum + saldoInscripcion(db, i), 0);
}

export function validarDni(db: DB, dni: string, excluirId?: string): string | null {
  if (!/^\d{8}$/.test(dni)) return 'El DNI debe tener exactamente 8 dígitos.';
  if (db.alumnos.some((a) => a.dni === dni && a.id !== excluirId)) return 'Ya existe un alumno con ese DNI.';
  return null;
}

/* ---------------- Clases (RF-13, RF-16) ---------------- */
export interface NuevaClase {
  fecha: string;
  hora: string;
  alumnoId: string;
  inscripcionId: string;
  instructorId: string;
  motoId: string;
}

/** Devuelve la lista de motivos por los que la clase NO puede programarse (vacía = válida). */
export function validarClase(db: DB, c: NuevaClase, excluirId?: string): string[] {
  const errores: string[] = [];
  const { config } = db;
  if (!c.alumnoId || !c.inscripcionId || !c.instructorId || !c.motoId || !c.fecha || !c.hora) {
    errores.push('Complete alumno, inscripción, fecha, hora, instructor y moto.');
    return errores;
  }
  if (!config.horas.includes(c.hora)) errores.push('La hora está fuera del horario de atención.');
  const mismas = db.clases.filter(
    (x) => x.id !== excluirId && x.fecha === c.fecha && x.hora === c.hora && x.estado !== 'reprogramada',
  );
  if (mismas.length >= config.cupoPorHora)
    errores.push(`Sobrecupo: ya hay ${mismas.length} alumnos a las ${c.hora} (máximo ${config.cupoPorHora}).`);
  if (mismas.some((x) => x.motoId === c.motoId)) errores.push('Cruce: esa moto ya está asignada a esa hora.');
  const delInstructor = mismas.filter((x) => x.instructorId === c.instructorId).length;
  if (delInstructor >= config.alumnosPorInstructor)
    errores.push(`Cruce: el instructor ya tiene ${delInstructor} alumno(s) a esa hora (máximo ${config.alumnosPorInstructor}).`);
  if (mismas.some((x) => x.alumnoId === c.alumnoId)) errores.push('El alumno ya tiene una clase a esa hora.');
  const moto = db.motos.find((m) => m.id === c.motoId);
  if (moto?.estado === 'mantenimiento') errores.push('La moto está en mantenimiento y no puede asignarse.');
  const alumno = db.alumnos.find((a) => a.id === c.alumnoId);
  if (alumno) {
    if (!alumno.activo) errores.push('El alumno está desactivado.');
    const inscripcion = db.inscripciones.find((i) => i.id === c.inscripcionId && i.alumnoId === alumno.id);
    if (!inscripcion) errores.push('Elija una inscripción de este alumno.');
    else if (!horasInscripcion(db, inscripcion, excluirId).disponibles) {
      errores.push('La inscripción seleccionada no tiene horas disponibles.');
    }
  }
  return errores;
}

export const clasesActivas = (cs: Clase[]) => cs.filter((c) => c.estado !== 'reprogramada');

/* ---------------- Pagos (RF-18) ---------------- */
export function operacionDuplicada(db: DB, operacion: string, excluirId?: string): boolean {
  const op = operacion.trim();
  if (!op) return false;
  return db.pagos.some((p) => p.operacion.trim() === op && p.id !== excluirId);
}

export function cajaPorMedio(pagos: Pago[]) {
  const out: Record<string, number> = { Yape: 0, Plin: 0, Efectivo: 0, Transferencia: 0 };
  for (const p of pagos) out[p.medio] = (out[p.medio] ?? 0) + p.monto;
  return out;
}

/* ---------------- Flota (RF-23) ---------------- */
export type NivelAlerta = 'vencido' | 'proximo';

export interface AlertaMoto {
  moto: Moto;
  nivel: NivelAlerta;
  motivo: string;
}

export function alertaMoto(db: DB, m: Moto): AlertaMoto | null {
  const { diasAlertaMantenimiento: dias, kmAlertaMantenimiento: kmA } = db.config;
  const faltanKm = m.proximoKm - m.km;
  const faltanDias = diffDias(m.proximaFecha, hoy());
  if (faltanKm <= 0 || faltanDias <= 0) {
    const motivo = faltanKm <= 0
      ? `Superó el kilometraje de mantenimiento (${m.km.toLocaleString('es-PE')} / ${m.proximoKm.toLocaleString('es-PE')} km)`
      : `Mantenimiento vencido hace ${-faltanDias} día(s)`;
    return { moto: m, nivel: 'vencido', motivo };
  }
  if (faltanKm <= kmA || faltanDias <= dias) {
    const motivo = faltanKm <= kmA ? `Faltan ${faltanKm} km para el mantenimiento` : `Mantenimiento en ${faltanDias} día(s)`;
    return { moto: m, nivel: 'proximo', motivo };
  }
  return null;
}

export function alertasFlota(db: DB): AlertaMoto[] {
  return db.motos.map((m) => alertaMoto(db, m)).filter((x): x is AlertaMoto => x !== null)
    .sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === 'vencido' ? -1 : 1));
}

/* ---------------- Inventario (RF-27) ---------------- */
export const stockBajo = (a: Accesorio) => a.stock < a.minimo;
export const alertasStock = (db: DB) => db.accesorios.filter(stockBajo);

export function prestamosPendientes(db: DB) {
  // préstamos - devoluciones por alumno y accesorio
  const map = new Map<string, number>();
  for (const m of db.movimientos) {
    if (!m.alumnoId || (m.tipo !== 'prestamo' && m.tipo !== 'devolucion')) continue;
    const k = `${m.alumnoId}|${m.accesorioId}`;
    map.set(k, (map.get(k) ?? 0) + (m.tipo === 'prestamo' ? m.cantidad : -m.cantidad));
  }
  return [...map.entries()].filter(([, n]) => n > 0).map(([k, n]) => {
    const [alumnoId, accesorioId] = k.split('|');
    return { alumnoId, accesorioId, cantidad: n };
  });
}

/* ---------------- Indicadores (RF-28) ---------------- */
export function indicadores(db: DB, ref = hoy()) {
  const mes = mesDe(ref);
  const ini = inicioSemana(ref);
  const fin = addDays(ini, 6);
  const pagosMes = db.pagos.filter((p) => mesDe(p.fecha) === mes);
  const interesadosMes = db.interesados.filter((i) => mesDe(i.fecha) === mes);
  const inscritosMes = interesadosMes.filter((i) => i.estado === 'inscrito').length;
  const clasesSemana = clasesActivas(db.clases).filter((c) => c.fecha >= ini && c.fecha <= fin);
  return {
    alumnosNuevosMes: db.alumnos.filter((a) => mesDe(a.fechaInscripcion) === mes).length,
    alumnosActivos: db.alumnos.filter((a) => a.activo && horasRestantes(db, a) > 0).length,
    ingresosMes: pagosMes.reduce((s, p) => s + p.monto, 0),
    clasesSemana: clasesSemana.length,
    clasesSemanaRealizadas: clasesSemana.filter((c) => c.estado === 'realizada').length,
    interesadosMes: interesadosMes.length,
    conversion: interesadosMes.length ? Math.round((inscritosMes / interesadosMes.length) * 100) : 0,
    deuda: db.alumnos.filter((a) => a.activo).reduce((s, a) => s + saldo(db, a), 0),
    alumnosConDeuda: db.alumnos.filter((a) => a.activo && saldo(db, a) > 0).length,
  };
}
