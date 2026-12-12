import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Clase, DB, Pago, Usuario } from '../types';
import { cargar } from './repositorio';
import { usePersistencia, type GuardarRemoto } from './usePersistencia';

import { PERMISOS, type Modulo, type Nivel } from './permisos';
export { ROL_NOMBRE } from './permisos';
export type { Modulo } from './permisos';

interface Ctx {
  db: DB;
  /** Aplica un cambio inmutable a la base y lo persiste. */
  update: (fn: (db: DB) => DB) => void;
  guardarClases: (cambiar: (clases: Clase[]) => Clase[]) => Promise<void>;
  guardarPagos: (cambiar: (pagos: Pago[]) => Pago[]) => Promise<void>;
  reemplazar: (db: DB) => Promise<void>;
  usuario: Usuario | null;
  setUsuario: (u: Usuario | null) => void;
  salir?: () => Promise<void>;
  puede: (m: Modulo) => Nivel;
  errorGuardado: string;
  guardando: boolean;
  reintentarGuardado: () => void;
}

const StoreCtx = createContext<Ctx | null>(null);
const SESSION = 'mtdriving-usuario';

export function StoreProvider({ children, inicial, crearGuardado, sesion }: {
  children: ReactNode;
  inicial?: DB;
  crearGuardado?: () => GuardarRemoto;
  sesion?: { usuario: Usuario; salir: () => Promise<void> };
}) {
  const [db, setDb] = useState<DB>(() => inicial ?? cargar());
  const [usuarioId, setUsuarioId] = useState(() => sesion ? null : sessionStorage.getItem(SESSION));
  const usuario = sesion?.usuario ?? db.usuarios.find((u) => u.id === usuarioId) ?? null;
  const { confirmar, errorGuardado, guardando, reintentarGuardado } = usePersistencia(db, inicial, crearGuardado);

  const update = useCallback((fn: (db: DB) => DB) => setDb((prev) => fn(prev)), []);
  const guardarColeccion = useCallback(async <K extends 'clases' | 'pagos',>(clave: K, cambiar: (filas: DB[K]) => DB[K]) => {
    const siguiente = { ...db, [clave]: cambiar(db[clave]) };
    await confirmar(db, siguiente, (persistido) => {
      setDb((actual) => actual === db ? persistido : { ...actual, [clave]: persistido[clave] });
    });
  }, [db, confirmar]);
  const guardarClases = useCallback((cambiar: (clases: Clase[]) => Clase[]) =>
    guardarColeccion('clases', cambiar), [guardarColeccion]);
  const guardarPagos = useCallback((cambiar: (pagos: Pago[]) => Pago[]) =>
    guardarColeccion('pagos', cambiar), [guardarColeccion]);
  const reemplazar = useCallback((nuevo: DB) =>
    confirmar(db, nuevo, setDb, true), [db, confirmar]);
  const setUsuario = useCallback((u: Usuario | null) => {
    if (u) sessionStorage.setItem(SESSION, u.id);
    else sessionStorage.removeItem(SESSION);
    setUsuarioId(u?.id ?? null);
  }, []);
  const puede = useCallback((m: Modulo): Nivel => (usuario ? PERMISOS[usuario.rol][m] : 'ninguno'), [usuario]);

  const value = useMemo(() => ({ db, update, guardarClases, guardarPagos, reemplazar, usuario, setUsuario, salir: sesion?.salir, puede, errorGuardado, guardando, reintentarGuardado }),
    [db, update, guardarClases, guardarPagos, reemplazar, usuario, setUsuario, sesion?.salir, puede, errorGuardado, guardando, reintentarGuardado]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore fuera de StoreProvider');
  return c;
}
