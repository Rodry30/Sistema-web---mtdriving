import type { Clase, DB, Inscripcion } from '../types.ts';

export type NuevaClase = Pick<Clase, 'fecha' | 'hora' | 'alumnoId' | 'inscripcionId' | 'instructorId' | 'motoId'>;

const DURACION = 60;
const APERTURA = 8 * 60 + 30;
const CIERRE = 17 * 60;
const minutos = (hora: string) => typeof hora === 'string'
  ? Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3)) : NaN;

export function horaDeClaseValida(hora: string) {
  return typeof hora === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(hora)
    && minutos(hora) >= APERTURA && minutos(hora) + DURACION <= CIERRE;
}

function fechaValida(fecha: string) {
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha.startsWith('0000')) return false;
  const d = new Date(fecha + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === fecha;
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

export function clasesCoincidentes(clases: Clase[], fecha: string, hora: string, excluirId?: string) {
  const inicio = minutos(hora);
  return clases.filter((clase) => {
    if (clase.id === excluirId || clase.fecha !== fecha || clase.estado === 'reprogramada') return false;
    const otroInicio = minutos(clase.hora);
    return otroInicio < inicio + DURACION && inicio < otroInicio + DURACION;
  });
}

export function ocupacionTurno(coincidentes: Clase[], hora: string) {
  const inicio = minutos(hora);
  const inicios = coincidentes.map((c) => minutos(c.hora));
  // La ocupación solo aumenta cuando empieza otra clase.
  return [inicio, ...inicios.filter((otro) => otro > inicio)].reduce((max, instante) => {
    const ocupadas = inicios.filter((otro) => otro <= instante && instante < otro + DURACION).length;
    return Math.max(max, ocupadas);
  }, 0);
}

export function validarClase(db: DB, c: NuevaClase, excluirId?: string): string[] {
  const errores: string[] = [];
  if (!c.alumnoId || !c.inscripcionId || !c.instructorId || !c.motoId || !c.fecha || !c.hora) {
    return ['Complete alumno, inscripción, fecha, hora, instructor y moto.'];
  }
  if (!fechaValida(c.fecha)) errores.push('Ingrese una fecha válida.');
  if (!horaDeClaseValida(c.hora) || !db.config.horas.includes(c.hora)) {
    errores.push('La hora está fuera de los turnos habilitados. La clase debe terminar antes de las 17:00 o a esa hora.');
  }

  const coincidentes = clasesCoincidentes(db.clases, c.fecha, c.hora, excluirId);
  if (ocupacionTurno(coincidentes, c.hora) >= db.config.cupoPorHora) {
    errores.push(`Sobrecupo: el máximo es de ${db.config.cupoPorHora} alumnos simultáneos.`);
  }
  if (coincidentes.some((x) => x.motoId === c.motoId)) errores.push('Cruce: esa moto ya está asignada en ese horario.');
  const delInstructor = coincidentes.filter((x) => x.instructorId === c.instructorId);
  if (ocupacionTurno(delInstructor, c.hora) >= db.config.alumnosPorInstructor) {
    errores.push(`Cruce: el instructor alcanzó su límite de ${db.config.alumnosPorInstructor} alumnos simultáneos.`);
  }
  if (coincidentes.some((x) => x.alumnoId === c.alumnoId)) errores.push('El alumno ya tiene una clase en ese horario.');

  const moto = db.motos.find((m) => m.id === c.motoId);
  if (!moto) errores.push('La moto seleccionada no existe.');
  else if (moto.estado !== 'operativa') errores.push('La moto está en mantenimiento y no puede asignarse.');

  const instructor = db.instructores.find((i) => i.id === c.instructorId);
  if (!instructor?.activo) errores.push('Seleccione un instructor activo.');

  const alumno = db.alumnos.find((a) => a.id === c.alumnoId);
  if (!alumno?.activo) errores.push('Seleccione un alumno activo.');
  const inscripcion = db.inscripciones.find((i) => i.id === c.inscripcionId && i.alumnoId === c.alumnoId);
  if (!inscripcion) errores.push('Elija una inscripción de este alumno.');
  else {
    if (c.fecha < inscripcion.fechaInscripcion) errores.push('La clase no puede ser anterior a la inscripción.');
    if (horasInscripcion(db, inscripcion, excluirId).disponibles === 0) {
      errores.push('La inscripción seleccionada no tiene horas disponibles.');
    }
  }
  return errores;
}

