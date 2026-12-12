import { isDeepStrictEqual } from 'node:util';
import { PERMISOS } from '../mtdriving-sistema/src/data/permisos.ts';
import { ErrorAplicacion } from './errores.mjs';

export const consultaPagos = `
  SELECT p.*, i."alumnoId",
    CASE WHEN r.pago_id IS NOT NULL THEN jsonb_build_object(
      'fecha', r.fecha, 'usuarioId', r.cuenta_id, 'usuario', r.usuario, 'origen', r.origen
    ) END AS registro,
    CASE WHEN a.pago_id IS NOT NULL THEN jsonb_build_object(
      'fecha', a.fecha, 'usuarioId', a.cuenta_id, 'usuario', a.usuario, 'origen', a.origen, 'motivo', a.motivo
    ) END AS anulacion
  FROM pagos p JOIN inscripciones i ON i.id = p."inscripcionId"
  LEFT JOIN eventos_pago r ON r.pago_id = p.id AND r.tipo = 'registro'
  LEFT JOIN eventos_pago a ON a.pago_id = p.id AND a.tipo = 'anulacion'
`;

function valoresOriginales(p) {
  return [p.id, p.alumnoId, p.inscripcionId, p.fecha, p.monto, p.medio, p.operacion, p.comprobante ?? null, p.registradoPor];
}

function formatoPago(p) {
  if (!p?.id || typeof p.id !== 'string' || !Number.isFinite(p.monto) || p.monto <= 0
      || typeof p.operacion !== 'string') {
    throw new ErrorAplicacion(422, 'El pago contiene datos inválidos.');
  }
  return { ...p };
}

export function prepararPagos(anteriores, propuesta, usuario, restauracion = false) {
  if (!Array.isArray(propuesta)) throw new ErrorAplicacion(422, 'La lista de pagos no es válida.');
  const nivel = PERMISOS[usuario.rol].pagos;
  const actuales = new Map(anteriores.map((p) => [p.id, p]));
  const vistos = new Set();
  const eventos = [];
  const origen = restauracion ? 'importacion' : 'registro';
  const pagos = propuesta.map((entrada) => {
    const pago = formatoPago(entrada);
    if (vistos.has(pago.id)) throw new ErrorAplicacion(422, 'Hay un identificador de pago repetido.');
    vistos.add(pago.id);
    const anterior = actuales.get(pago.id);
    if (!anterior) {
      if (nivel !== 'completo' && nivel !== 'parcial') {
        throw new ErrorAplicacion(403, 'Tu rol no puede registrar pagos.');
      }
      pago.operacion = pago.operacion.trim();
      eventos.push({ pagoId: pago.id, tipo: 'registro', origen });
      if (!restauracion && pago.anulacion != null) {
        throw new ErrorAplicacion(422, 'Registra el pago antes de solicitar su anulación.');
      }
      if (!restauracion) pago.registradoPor = usuario.nombre;
      else if (!pago.registradoPor) pago.registradoPor = usuario.nombre;
    } else if (!isDeepStrictEqual(valoresOriginales(pago), valoresOriginales(anterior))) {
      throw new ErrorAplicacion(422, 'Los datos de un pago registrado se conservan. Para corregirlo, anula el pago y registra otro.');
    }

    if (anterior?.anulacion) {
      if (!restauracion && !isDeepStrictEqual(pago.anulacion, anterior.anulacion)) {
        throw new ErrorAplicacion(422, 'La anulación de un pago se conserva en su historial.');
      }
      return anterior;
    }
    if (pago.anulacion != null) {
      if (nivel !== 'completo') throw new ErrorAplicacion(403, 'Tu rol no puede anular pagos.');
      const motivo = typeof pago.anulacion.motivo === 'string' ? pago.anulacion.motivo.trim() : '';
      if (motivo.length < 5 || motivo.length > 300) {
        throw new ErrorAplicacion(422, 'Escribe un motivo de anulación de entre 5 y 300 caracteres.');
      }
      eventos.push({ pagoId: pago.id, tipo: 'anulacion', origen, motivo });
    }
    return pago;
  });
  for (const pago of anteriores) {
    if (vistos.has(pago.id)) continue;
    if (!restauracion) throw new ErrorAplicacion(422, 'Los pagos se conservan. Usa la opción Anular pago.');
    pagos.push(pago);
  }
  return { pagos, eventos };
}

export async function registrarEventosPago(client, eventos, usuario) {
  if (eventos.length === 0) return;
  await client.query(
    `INSERT INTO eventos_pago (pago_id, tipo, origen, fecha, cuenta_id, usuario, motivo)
     SELECT "pagoId", tipo, origen, now(), $2, $3, motivo
     FROM jsonb_to_recordset($1::jsonb)
       AS evento("pagoId" text, tipo text, origen text, motivo text)`,
    [JSON.stringify(eventos), usuario.id, usuario.nombre],
  );
}

