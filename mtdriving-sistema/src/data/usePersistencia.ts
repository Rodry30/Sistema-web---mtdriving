import { useCallback, useEffect, useRef, useState } from 'react';
import type { DB } from '../types';
import { guardar } from './repositorio';

export type GuardarRemoto = (db: DB, restauracion?: boolean) => Promise<void>;

export function usePersistencia(db: DB, inicial?: DB, crearGuardado?: () => GuardarRemoto) {
  const [guardarRemoto] = useState(() => crearGuardado?.());
  const confirmado = useRef(inicial);
  const cola = useRef(Promise.resolve());
  const [guardando, setGuardando] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState('');
  const [reintentos, setReintentos] = useState(0);
  const [confirmando, setConfirmando] = useState(false);
  const confirmacionActiva = useRef(false);

  const confirmar = useCallback(async (base: DB, siguiente: DB, aplicar: () => void, restauracion = false) => {
    if (confirmacionActiva.current) throw new Error('Hay un guardado en curso.');
    confirmacionActiva.current = true;
    setConfirmando(true);
    try {
      await cola.current;
      if (guardarRemoto) {
        if (!restauracion && confirmado.current !== base) {
          throw new Error('Hay cambios pendientes. Confirma su guardado o recarga la página antes de continuar.');
        }
        await guardarRemoto(siguiente, restauracion);
      } else if (!guardar(siguiente)) {
        throw new Error('No se pudo guardar en el navegador.');
      }
      confirmado.current = siguiente;
      setErrorGuardado('');
      aplicar();
    } finally {
      confirmacionActiva.current = false;
      setConfirmando(false);
    }
  }, [guardarRemoto]);

  useEffect(() => {
    if (confirmando || confirmado.current === db) return;
    if (!guardarRemoto) {
      const guardado = guardar(db);
      if (guardado) confirmado.current = db;
      setErrorGuardado(guardado ? '' : 'No se pudo guardar en el navegador. Exporta un respaldo.');
      return;
    }

    let vigente = true;
    setGuardando(true);
    setErrorGuardado('');
    cola.current = cola.current.then(async () => {
      if (!vigente || confirmado.current === db) return;
      try {
        await guardarRemoto(db);
        confirmado.current = db;
      } catch (error) {
        if (vigente) {
          setErrorGuardado(error instanceof Error ? error.message : 'No se pudo guardar en el servidor.');
        }
      } finally {
        if (vigente) setGuardando(false);
      }
    });
    return () => { vigente = false; };
  }, [confirmando, db, guardarRemoto, reintentos]);

  return { confirmar, guardando: guardando || confirmando, errorGuardado, reintentarGuardado: () => setReintentos((n) => n + 1) };
}
