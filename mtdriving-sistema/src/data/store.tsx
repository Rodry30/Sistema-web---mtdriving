import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DB, Rol, Usuario } from '../types';
import { cargar, guardar } from './repositorio';

/* ---------------- Permisos por rol (Tabla 24 del informe) ---------------- */
export type Modulo = 'panel' | 'interesados' | 'alumnos' | 'clases' | 'pagos' | 'flota' | 'inventario' | 'config';
export type Nivel = 'completo' | 'lectura' | 'parcial' | 'ninguno';

export const PERMISOS: Record<Rol, Record<Modulo, Nivel>> = {
  admin: { panel: 'completo', interesados: 'completo', alumnos: 'completo', clases: 'completo', pagos: 'completo',
    flota: 'completo', inventario: 'completo', config: 'completo' },
  coordinador: { panel: 'lectura', interesados: 'completo', alumnos: 'completo', clases: 'completo', pagos: 'parcial',
    flota: 'lectura', inventario: 'parcial', config: 'ninguno' },
  contabilidad: { panel: 'lectura', interesados: 'ninguno', alumnos: 'lectura', clases: 'lectura', pagos: 'completo',
    flota: 'ninguno', inventario: 'ninguno', config: 'ninguno' },
  mantenimiento: { panel: 'parcial', interesados: 'ninguno', alumnos: 'ninguno', clases: 'ninguno', pagos: 'ninguno',
    flota: 'completo', inventario: 'completo', config: 'ninguno' },
};

export const ROL_NOMBRE: Record<Rol, string> = {
  admin: 'Administrador', coordinador: 'Coordinador', contabilidad: 'Contabilidad', mantenimiento: 'Mantenimiento',
};

interface Ctx {
  db: DB;
  /** Aplica un cambio inmutable a la base y lo persiste. */
  update: (fn: (db: DB) => DB) => void;
  reemplazar: (db: DB) => void;
  usuario: Usuario | null;
  setUsuario: (u: Usuario | null) => void;
  puede: (m: Modulo) => Nivel;
  errorGuardado: boolean;
}

const StoreCtx = createContext<Ctx | null>(null);
const SESSION = 'mtdriving-usuario';

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(() => cargar());
  const [errorGuardado, setErrorGuardado] = useState(false);
  const [usuario, setUsuarioState] = useState<Usuario | null>(() => {
    const id = sessionStorage.getItem(SESSION);
    return id ? cargar().usuarios.find((u) => u.id === id) ?? null : null;
  });

  useEffect(() => {
    setErrorGuardado(!guardar(db));
  }, [db]);

  const update = useCallback((fn: (db: DB) => DB) => setDb((prev) => fn(prev)), []);
  const reemplazar = useCallback((nuevo: DB) => setDb(nuevo), []);
  const setUsuario = useCallback((u: Usuario | null) => {
    if (u) sessionStorage.setItem(SESSION, u.id);
    else sessionStorage.removeItem(SESSION);
    setUsuarioState(u);
  }, []);
  const puede = useCallback((m: Modulo): Nivel => (usuario ? PERMISOS[usuario.rol][m] : 'ninguno'), [usuario]);

  const value = useMemo(() => ({ db, update, reemplazar, usuario, setUsuario, puede, errorGuardado }),
    [db, update, reemplazar, usuario, setUsuario, puede, errorGuardado]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore fuera de StoreProvider');
  return c;
}
