import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Clase, DB, Usuario } from '../types';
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
  const guardarClases = useCallback(async (cambiar: (clases: Clase[]) => Clase[]) => {
    const siguiente = { ...db, clases: cambiar(db.clases) };
    await confirmar(db, siguiente, () => {
      setDb((actual) => actual === db ? siguiente : { ...actual, clases: siguiente.clases });
    });
  }, [db, confirmar]);
  const reemplazar = useCallback((nuevo: DB) =>
    confirmar(db, nuevo, () => setDb(nuevo), true), [db, confirmar]);
  const setUsuario = useCallback((u: Usuario | null) => {
    if (u) sessionStorage.setItem(SESSION, u.id);
    else sessionStorage.removeItem(SESSION);
    setUsuarioId(u?.id ?? null);
  }, []);
  const puede = useCallback((m: Modulo): Nivel => (usuario ? PERMISOS[usuario.rol][m] : 'ninguno'), [usuario]);

  const value = useMemo(() => ({ db, update, guardarClases, reemplazar, usuario, setUsuario, salir: sesion?.salir, puede, errorGuardado, guardando, reintentarGuardado }),
    [db, update, guardarClases, reemplazar, usuario, setUsuario, sesion?.salir, puede, errorGuardado, guardando, reintentarGuardado]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore fuera de StoreProvider');
  return c;
}
