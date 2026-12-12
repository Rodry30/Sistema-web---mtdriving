import assert from 'node:assert/strict';
import test from 'node:test';
import { MODULOS_API, cambiosDeEstado, mismosDatos, moduloParaCambios } from '../mtdriving-sistema/src/data/modulos.ts';
import { openapi } from './openapi.mjs';

test('OpenAPI publica lectura y escritura para todos los módulos reales', () => {
  for (const [nombre, { colecciones }] of Object.entries(MODULOS_API)) {
    const ruta = openapi.paths[`/api/modulos/${nombre}`];
    assert.ok(ruta.get);
    const items = ruta.patch.requestBody.content['application/json'].schema.properties.cambios.items;
    assert.deepEqual(items.oneOf.map((t) => t.properties.coleccion.const), colecciones);
  }
  assert.equal(openapi.components.securitySchemes.sesion.in, 'cookie');
  assert.equal(openapi.paths['/api/estado'].put.deprecated, true);
});

test('genera cambios por registro sin incluir módulos y campos sin cambios', () => {
  const antes = { alumnos: [{ id: 'a1', nombre: 'Uno' }], clases: [{ id: 'c1', estado: 'programada' }] };
  const despues = { ...antes, alumnos: [{ id: 'a1', nombre: 'Editado' }] };
  const cambios = cambiosDeEstado(antes, despues);
  assert.equal(cambios.length, 1);
  assert.equal(moduloParaCambios(cambios), 'alumnos');
  assert.deepEqual(cambios[0].antes, antes.alumnos[0]);
  assert.deepEqual(cambios[0].despues, despues.alumnos[0]);
  assert.ok(mismosDatos({ alumnoId: null, nombre: 'Uno' }, { nombre: 'Uno' }));
});

test('la conversión de interesado agrupa cambios de tres colecciones', () => {
  const antes = { interesados: [{ id: 'l1', estado: 'nuevo' }], alumnos: [], inscripciones: [] };
  const despues = { interesados: [{ id: 'l1', estado: 'inscrito' }], alumnos: [{ id: 'a1' }], inscripciones: [{ id: 'i1' }] };
  assert.equal(moduloParaCambios(cambiosDeEstado(antes, despues)), 'interesados');
});

