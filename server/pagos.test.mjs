import assert from 'node:assert/strict';
import test from 'node:test';
import { prepararPagos } from './pagos.mjs';

const usuario = (rol) => ({ id: 'cuenta', nombre: 'Cuenta autenticada', rol });
const pago = (datos = {}) => ({
  id: 'pg1', alumnoId: 'a1', inscripcionId: 'i1', fecha: '2026-12-15', monto: 30,
  medio: 'Efectivo', operacion: '', comprobante: null, registradoPor: 'Registrador anterior', ...datos,
});
const anulacion = { motivo: 'Cobro duplicado', fecha: '2026-12-16T12:00:00Z', usuario: 'Contabilidad', usuarioId: 'cuenta' };

test('usa al usuario autenticado para registrar un pago', () => {
  const resultado = prepararPagos([], [pago()], usuario('coordinador'));
  assert.equal(resultado.pagos[0].registradoPor, 'Cuenta autenticada');
  assert.deepEqual(resultado.eventos, [{ pagoId: 'pg1', tipo: 'registro', origen: 'registro' }]);
});

test('solo administración y contabilidad pueden anular con motivo', () => {
  const cambios = [pago({ anulacion })];
  assert.throws(() => prepararPagos([pago()], cambios, usuario('coordinador')), { status: 403 });
  for (const rol of ['admin', 'contabilidad']) {
    assert.deepEqual(prepararPagos([pago()], cambios, usuario(rol)).eventos,
      [{ pagoId: 'pg1', tipo: 'anulacion', origen: 'registro', motivo: 'Cobro duplicado' }]);
  }
  assert.throws(() => prepararPagos([pago()], [pago({ anulacion: { motivo: ' ' } })], usuario('admin')), { status: 422 });
});

test('conserva comprobantes y saldos históricos frente a ediciones o eliminaciones', () => {
  assert.throws(() => prepararPagos([pago()], [], usuario('admin')), { status: 422 });
  assert.throws(() => prepararPagos([pago()], [pago({ monto: 31 })], usuario('contabilidad')), { status: 422 });
  assert.throws(() => prepararPagos([pago({ anulacion })], [pago()], usuario('admin')), { status: 422 });
  assert.equal(prepararPagos([pago({ anulacion })], [pago({ anulacion })], usuario('admin')).eventos.length, 0);
});

test('restaurar un respaldo anterior conserva los pagos y anulaciones actuales', () => {
  const previo = pago({ anulacion });
  assert.deepEqual(prepararPagos([previo], [], usuario('admin'), true).pagos, [previo]);
  assert.deepEqual(prepararPagos([previo], [pago()], usuario('admin'), true).pagos, [previo]);
});

