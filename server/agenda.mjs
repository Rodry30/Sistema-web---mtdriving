import { isDeepStrictEqual } from 'node:util';
import { horaDeClaseValida, validarClase } from '../mtdriving-sistema/src/lib/agenda.ts';

const transiciones = {
  programada: new Set(['realizada', 'falta', 'reprogramada']),
  realizada: new Set(['programada']),
  falta: new Set(['programada']),
  reprogramada: new Set(),
};

export function errorDeAgenda(actual, siguiente) {
  if (!isDeepStrictEqual(actual.config.horas, siguiente.config.horas)
      && !siguiente.config.horas.every(horaDeClaseValida)) {
    return 'Las clases duran una hora. Configure inicios entre las 08:30 y las 16:00.';
  }
  const anteriores = new Map(actual.clases.map((c) => [c.id, c]));
  const propuestas = new Map(siguiente.clases.map((c) => [c.id, c]));
  const nuevosPorInscripcion = new Map();
  const reprogramadas = [];

  for (const anterior of anteriores.values()) {
    if (!propuestas.has(anterior.id) && anterior.estado !== 'programada') {
      return 'Solo se pueden eliminar clases programadas.';
    }
  }

  for (const clase of propuestas.values()) {
    const anterior = anteriores.get(clase.id);
    if (!anterior) {
      if (clase.estado !== 'programada') return 'Las clases nuevas deben empezar como programadas.';
      nuevosPorInscripcion.set(clase.inscripcionId, (nuevosPorInscripcion.get(clase.inscripcionId) ?? 0) + 1);
    } else {
      const mismosDatos = isDeepStrictEqual({ ...clase, estado: anterior.estado }, anterior);
      if (!mismosDatos) return 'Use la reprogramación para cambiar el turno de una clase existente.';
      if (clase.estado === anterior.estado) continue;
      if (!transiciones[anterior.estado]?.has(clase.estado)) return 'El cambio de estado de la clase no está permitido.';
      if (clase.estado === 'reprogramada') reprogramadas.push(clase);
    }

    if (clase.estado === 'programada') {
      const errores = validarClase(siguiente, clase, clase.id);
      if (errores.length) return errores.join(' ');
    }
  }

  for (const clase of reprogramadas) {
    const nuevos = nuevosPorInscripcion.get(clase.inscripcionId) ?? 0;
    if (!nuevos) return 'La reprogramación necesita un nuevo turno para la misma inscripción.';
    nuevosPorInscripcion.set(clase.inscripcionId, nuevos - 1);
  }
  return null;
}

