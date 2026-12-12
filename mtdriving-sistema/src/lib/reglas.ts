// Capa de lógica de negocio: reglas puras, sin interfaz ni almacenamiento.
import type { Alumno, Clase, DB, Inscripcion, Moto, Accesorio, Pago } from '../types';
import { horasInscripcion } from './agenda';
import { addDays, diffDias, hoy, inicioSemana, mesDe } from './fechas';

export { horasInscripcion, validarClase, type NuevaClase } from './agenda';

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

export function horasRestantes(db: DB, a: Alumno): number {
  return inscripcionesDe(db, a.id).reduce((sum, i) => sum + Math.max(0, i.horasContratadas - horasInscripcion(db, i).usadas), 0);
}

export function precioContratado(db: DB, alumnoId: string): number {
  return inscripcionesDe(db, alumnoId).reduce((sum, i) => sum + i.precioTotal, 0);
}

export function totalPagado(db: DB, alumnoId: string): number {
  return db.pagos.filter((p) => p.alumnoId === alumnoId && pagoVigente(p)).reduce((s, p) => s + p.monto, 0);
}

export function saldoInscripcion(db: DB, i: Inscripcion): number {
  const pagado = db.pagos.filter((p) => p.inscripcionId === i.id && pagoVigente(p))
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

export const clasesActivas = (cs: Clase[]) => cs.filter((c) => c.estado !== 'reprogramada');

/* ---------------- Pagos (RF-18) ---------------- */
export const pagoVigente = (pago: Pago) => !pago.anulacion;

export function operacionDuplicada(db: DB, operacion: string, excluirId?: string): boolean {
  const op = operacion.trim();
  if (!op) return false;
  return db.pagos.some((p) => p.operacion.trim() === op && p.id !== excluirId);
}

export function cajaPorMedio(pagos: Pago[]) {
  const out: Record<string, number> = { Yape: 0, Plin: 0, Efectivo: 0, Transferencia: 0 };
  for (const p of pagos.filter(pagoVigente)) out[p.medio] = (out[p.medio] ?? 0) + p.monto;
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
  const pagosMes = db.pagos.filter((p) => pagoVigente(p) && mesDe(p.fecha) === mes);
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
