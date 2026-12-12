import assert from 'node:assert/strict';
import test from 'node:test';
import { errorDeAgenda } from './agenda.mjs';
import { validarClase } from '../mtdriving-sistema/src/lib/agenda.ts';

const fecha = '2026-12-15';
function reserva(cambios = {}) {
  return { id: 'c1', fecha, hora: '09:00', alumnoId: 'a1', inscripcionId: 'i1',
    instructorId: 'p1', motoId: 'm1', estado: 'programada', ...cambios };
}
function estado(clases = []) {
  return {
    config: { horas: ['08:30', '09:00', '09:30', '10:00', '16:00'], cupoPorHora: 3, alumnosPorInstructor: 2 },
    alumnos: [{ id: 'a1', activo: true }, { id: 'a2', activo: true }],
    inscripciones: [{ id: 'i1', alumnoId: 'a1', fechaInscripcion: '2026-12-01', horasContratadas: 1 },
      { id: 'i2', alumnoId: 'a2', fechaInscripcion: '2026-12-01', horasContratadas: 3 }],
    motos: [{ id: 'm1', estado: 'operativa' }, { id: 'm2', estado: 'operativa' }],
    instructores: [{ id: 'p1', activo: true }, { id: 'p2', activo: true }],
    clases,
  };
}

test('comprueba los recursos activos, el titular y las horas del paquete', () => {
  const db = estado([reserva({ fecha: '2026-12-14', estado: 'realizada' })]);
  db.alumnos[0].activo = false;
  db.instructores[0].activo = false;
  db.motos[0].estado = 'mantenimiento';
  const respuesta = validarClase(db, reserva()).join(' ');
  assert.match(respuesta, /alumno activo/);
  assert.match(respuesta, /instructor activo/);
  assert.match(respuesta, /en mantenimiento/);
  assert.match(respuesta, /no tiene horas disponibles/);
  assert.match(validarClase(db, reserva({ inscripcionId: 'i2' })).join(' '), /inscripción de este alumno/);
});

test('rechaza fechas imposibles, turnos fuera de horario y fechas anteriores a la inscripción', () => {
  const db = estado();
  assert.match(validarClase(db, reserva({ fecha: '2026-02-30' })).join(' '), /fecha válida/);
  assert.match(validarClase(db, reserva({ fecha: '2026-11-30' })).join(' '), /anterior a la inscripción/);
  assert.match(validarClase(db, reserva({ hora: '16:30' })).join(' '), /turnos habilitados/);
  assert.match(validarClase(db, reserva({ hora: 900 })).join(' '), /turnos habilitados/);
  assert.deepEqual(validarClase(db, reserva({ hora: '16:00' })), []);
});

test('detecta motos, instructores y alumnos solapados aunque los inicios difieran', () => {
  const db = estado([reserva({ hora: '08:30' })]);
  db.config.alumnosPorInstructor = 1;
  const respuesta = validarClase(db, reserva({ id: 'c2' })).join(' ');
  assert.match(respuesta, /moto ya está asignada/);
  assert.match(respuesta, /instructor alcanzó/);
  assert.match(respuesta, /alumno ya tiene/);
  assert.deepEqual(validarClase(db, reserva({ id: 'c2', hora: '09:30', alumnoId: 'a2', inscripcionId: 'i2' })), []);
});

test('distingue ocupaciones sucesivas y simultáneas en un turno', () => {
  const db = estado([
    reserva({ hora: '08:30' }),
    reserva({ id: 'c2', hora: '09:30' }),
  ]);
  const nueva = reserva({ id: 'c3', alumnoId: 'a2', inscripcionId: 'i2', motoId: 'm2' });
  db.config.cupoPorHora = 2;
  assert.deepEqual(validarClase(db, nueva), []);
  db.config.cupoPorHora = 1;
  assert.match(validarClase(db, nueva).join(' '), /Sobrecupo/);
});

test('reprogramar exige un nuevo turno para la misma inscripción y conserva el original', () => {
  const actual = estado([reserva()]);
  const siguiente = estado([reserva({ estado: 'reprogramada' })]);
  assert.match(errorDeAgenda(actual, siguiente), /nuevo turno/);
  siguiente.clases.push(reserva({ id: 'c2', hora: '10:00' }));
  assert.equal(errorDeAgenda(actual, siguiente), null);
  siguiente.clases[1].motoId = 'ausente';
  assert.match(errorDeAgenda(actual, siguiente), /moto seleccionada no existe/);
});

test('permitir asistencia histórica no facilita crear asistencias ni borrar el historial', () => {
  const actual = estado([reserva()]);
  const siguiente = estado([reserva({ estado: 'realizada' })]);
  siguiente.motos[0].estado = 'mantenimiento';
  assert.equal(errorDeAgenda(actual, siguiente), null);
  assert.match(errorDeAgenda(estado(), siguiente), /empezar como programadas/);
  assert.match(errorDeAgenda(siguiente, estado()), /Solo se pueden eliminar/);
});

