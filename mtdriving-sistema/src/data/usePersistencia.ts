import { useEffect, useRef, useState } from 'react';
import type { DB } from '../types';
import { guardar } from './repositorio';

export type GuardarRemoto = (db: DB) => Promise<void>;

export function usePersistencia(db: DB, inicial?: DB, crearGuardado?: () => GuardarRemoto) {
  const [guardarRemoto] = useState(() => crearGuardado?.());
  const confirmado = useRef(inicial);
  const cola = useRef(Promise.resolve());
  const [guardando, setGuardando] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState('');
  const [reintentos, setReintentos] = useState(0);

  useEffect(() => {
    if (!guardarRemoto) {
      setErrorGuardado(guardar(db) ? '' : 'No se pudo guardar en el navegador. Exporta un respaldo.');
      return;
    }
    if (confirmado.current === db) return;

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
  }, [db, guardarRemoto, reintentos]);

  return { guardando, errorGuardado, reintentarGuardado: () => setReintentos((n) => n + 1) };
}
