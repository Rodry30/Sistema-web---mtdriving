// Capa de acceso a datos: único punto que lee y escribe en el almacenamiento.
// Para migrar a una API en la nube basta con reemplazar estas funciones.
import type { DB } from '../types';
import { crearSeed, DB_VERSION } from './seed';

const KEY = 'mtdriving-db';

export function cargar(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const db = JSON.parse(raw) as DB;
      if (db.version === DB_VERSION) return db;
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
  const db = JSON.parse(await file.text()) as DB;
  const claves: (keyof DB)[] = ['alumnos', 'clases', 'pagos', 'motos', 'accesorios', 'interesados', 'config'];
  if (!claves.every((k) => k in db)) throw new Error('El archivo no es un respaldo válido de MTDRIVING.');
  return { ...db, version: DB_VERSION };
}

export function restablecer(): DB {
  const db = crearSeed();
  guardar(db);
  return db;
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
