import type { DB } from '../types.ts';

export const MODULOS_API = {
  alumnos: { permiso: 'alumnos', colecciones: ['alumnos', 'inscripciones'] },
  interesados: { permiso: 'interesados', colecciones: ['interesados', 'alumnos', 'inscripciones'] },
  agenda: { permiso: 'clases', colecciones: ['clases'] },
  pagos: { permiso: 'pagos', colecciones: ['pagos'] },
  flota: { permiso: 'flota', colecciones: ['motos', 'mantenimientos'] },
  inventario: { permiso: 'inventario', colecciones: ['accesorios', 'movimientos'] },
  configuracion: { permiso: 'config', colecciones: ['config', 'paquetes', 'instructores'] },
} as const;

export type ModuloApi = keyof typeof MODULOS_API;
export type Coleccion = (typeof MODULOS_API)[ModuloApi]['colecciones'][number];
export type Fila = Record<string, unknown>;
export interface Cambio {
  coleccion: Coleccion;
  antes: Fila | null;
  despues: Fila | null;
  posicion?: 'inicio' | 'fin';
}

function normalizar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(normalizar);
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).filter(([, dato]) => dato != null)
      .sort(([a], [b]) => a < b ? -1 : a === b ? 0 : 1)
      .map(([clave, dato]) => [clave, normalizar(dato)]));
  }
  return valor;
}

export function mismosDatos(a: unknown, b: unknown) {
  return a === b || JSON.stringify(normalizar(a)) === JSON.stringify(normalizar(b));
}

export function cambiosDeEstado(antes: DB, despues: DB): Cambio[] {
  const colecciones = new Set<Coleccion>(Object.values(MODULOS_API).flatMap((m) => [...m.colecciones]));
  const cambios: Cambio[] = [];
  for (const coleccion of colecciones) {
    const anterior = antes[coleccion];
    const siguiente = despues[coleccion];
    if (anterior === siguiente) continue;
    if (coleccion === 'config') {
      if (!mismosDatos(anterior, siguiente)) cambios.push({
        coleccion, antes: { ...antes.config }, despues: { ...despues.config },
      });
      continue;
    }

    const previas = (anterior as { id: string }[]);
    const nuevas = (siguiente as { id: string }[]);
    const porId = new Map(previas.map((fila) => [fila.id, fila]));
    const actuales = new Set(nuevas.map((fila) => fila.id));
    for (const fila of previas) {
      if (!actuales.has(fila.id)) cambios.push({ coleccion, antes: { ...fila }, despues: null });
    }
    const primerExistente = nuevas.findIndex((fila) => porId.has(fila.id));
    const alInicio: Cambio[] = [];
    nuevas.forEach((fila, indice) => {
      const anterior = porId.get(fila.id);
      if (mismosDatos(anterior, fila)) return;
      const cambio: Cambio = { coleccion, antes: anterior ? { ...anterior } : null, despues: { ...fila } };
      if (!anterior && indice < primerExistente) {
        cambio.posicion = 'inicio';
        alInicio.unshift(cambio);
      } else {
        cambios.push(cambio);
      }
    });
    cambios.push(...alInicio);
  }
  return cambios;
}

export function moduloParaCambios(cambios: Cambio[]) {
  return (Object.keys(MODULOS_API) as ModuloApi[]).find((nombre) => {
    const admitidas: readonly Coleccion[] = MODULOS_API[nombre].colecciones;
    return cambios.every((cambio) => admitidas.includes(cambio.coleccion));
  });
}

