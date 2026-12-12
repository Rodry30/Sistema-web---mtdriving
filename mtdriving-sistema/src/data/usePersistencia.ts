import { useCallback, useEffect, useRef, useState } from 'react';
import type { DB, Pago } from '../types';
import { guardar } from './repositorio';

export type GuardarRemoto = (db: DB, restauracion?: boolean) => Promise<Pago[] | undefined>;

export function usePersistencia(db: DB, inicial?: DB, crearGuardado?: () => GuardarRemoto) {
  const [guardarRemoto] = useState(() => crearGuardado?.());
  const confirmado = useRef(inicial);
  const cola = useRef(Promise.resolve());
  const [guardando, setGuardando] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState('');
  const [reintentos, setReintentos] = useState(0);
  const [confirmando, setConfirmando] = useState(false);
  const confirmacionActiva = useRef(false);

  const confirmar = useCallback(async (base: DB, siguiente: DB, aplicar: (persistido: DB) => void, restauracion = false) => {
    if (confirmacionActiva.current) throw new Error('Hay un guardado en curso.');
    confirmacionActiva.current = true;
    setConfirmando(true);
    try {
      await cola.current;
      let persistido = siguiente;
      if (guardarRemoto) {
        if (!restauracion && confirmado.current !== base) {
          throw new Error('Hay cambios pendientes. Confirma su guardado o recarga la página antes de continuar.');
        }
        const pagos = await guardarRemoto(siguiente, restauracion);
        if (pagos) persistido = { ...siguiente, pagos };
      } else if (!guardar(siguiente)) {
        throw new Error('No se pudo guardar en el navegador.');
      }
      confirmado.current = persistido;
      setErrorGuardado('');
      aplicar(persistido);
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
