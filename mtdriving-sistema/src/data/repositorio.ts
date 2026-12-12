// Capa de acceso a datos: único punto que lee y escribe en el almacenamiento.
// Persistencia local de la demo y formato de intercambio de respaldos.
import type { Alumno, Clase, DB, Pago } from '../types';
import { crearSeed, DB_VERSION } from './seed';

const KEY = 'mtdriving-db';

export function cargar(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      return leerRespaldo(JSON.parse(raw));
    }
  } catch {
    /* datos corruptos: se regeneran */
  }
  const db = crearSeed();
  guardar(db);
  return db;
}

export function guardar(db: DB): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    return true;
  } catch {
    return false; // cuota excedida
  }
}

export function exportar(db: DB) {
  const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `respaldo-mtdriving-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importar(file: File): Promise<DB> {
  return leerRespaldo(JSON.parse(await file.text()));
}

type RespaldoAnterior = Omit<DB, 'inscripciones' | 'clases' | 'pagos' | 'alumnos'> & {
  alumnos: (Alumno & { paqueteId: string; horasContratadas: number; precioTotal: number })[];
  clases: Omit<Clase, 'inscripcionId'>[];
  pagos: Omit<Pago, 'inscripcionId'>[];
};

function leerRespaldo(db: DB | RespaldoAnterior): DB {
  const invalido = () => new Error('El archivo no es un respaldo válido de MTDRIVING.');
  const colecciones = ['usuarios', 'interesados', 'paquetes', 'alumnos', 'instructores', 'motos',
    'clases', 'pagos', 'mantenimientos', 'accesorios', 'movimientos'] as const;
  if ((db?.version !== DB_VERSION && db?.version !== 1) || !Array.isArray(db.config?.horas) || !db.config.horas.length
      || !colecciones.every((clave) => Array.isArray(db[clave])
        && db[clave].every((fila) => typeof fila?.id === 'string' && fila.id.length > 0))
      || !db.usuarios.some((usuario) => usuario.rol === 'admin')) {
    throw invalido();
  }
  if (db.version === 1) {
    const anterior = db as RespaldoAnterior;
    const inscripciones: DB['inscripciones'] = [];
    const alumnos = anterior.alumnos.map(({ paqueteId, horasContratadas, precioTotal, ...alumno }) => {
      const paquete = anterior.paquetes.find((p) => p.id === paqueteId);
      if (!paquete) throw invalido();
      inscripciones.push({ id: alumno.id, alumnoId: alumno.id, paqueteId, nombrePaquete: paquete.nombre.trim() || `Paquete ${paquete.id}`,
        fechaInscripcion: alumno.fechaInscripcion, horasContratadas, precioTotal, principal: true });
      return alumno;
    });
    db = { ...anterior, version: DB_VERSION, alumnos, inscripciones,
      clases: anterior.clases.map((c) => ({ ...c, inscripcionId: c.alumnoId })),
      pagos: anterior.pagos.map((p) => ({ ...p, inscripcionId: p.alumnoId })) };
  }
  if (!('inscripciones' in db) || !Array.isArray(db.inscripciones)) throw invalido();
  const alumnos = new Set(db.alumnos.map((a) => a.id));
  const paquetes = new Set(db.paquetes.map((p) => p.id));
  const porId = new Map<string, DB['inscripciones'][number]>();
  const principales = new Set<string>();
  for (const i of db.inscripciones) {
    if (!i || typeof i.id !== 'string' || !i.id || porId.has(i.id) || !alumnos.has(i.alumnoId)
      || !paquetes.has(i.paqueteId) || typeof i.nombrePaquete !== 'string' || !i.nombrePaquete.trim()
      || !Number.isInteger(i.horasContratadas) || i.horasContratadas < 1
      || !Number.isFinite(i.precioTotal) || i.precioTotal < 0 || typeof i.principal !== 'boolean'
      || !/^\d{4}-\d{2}-\d{2}$/.test(i.fechaInscripcion)) throw invalido();
    porId.set(i.id, i);
    if (i.principal) {
      if (principales.has(i.alumnoId)) throw invalido();
      principales.add(i.alumnoId);
    }
  }
  if (principales.size !== alumnos.size
    || [...db.clases, ...db.pagos].some((fila) => !alumnos.has(fila.alumnoId) || porId.get(fila.inscripcionId)?.alumnoId !== fila.alumnoId)) {
    throw invalido();
  }
  return db;
}

export function restablecer(): DB {
  return crearSeed();
}

export const nuevoId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Reduce una imagen a JPEG liviano para guardarla como comprobante. */
export function comprimirImagen(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.6));
    };
    img.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    img.src = url;
  });
}
