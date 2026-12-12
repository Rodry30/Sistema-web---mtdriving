import { useEffect, useState, type ReactNode } from 'react';
import type { DB, Pago, Usuario } from '../types';
import { StoreProvider } from './store';
import { enviar, ErrorApi, solicitar } from './api';
import { cambiosDeEstado, moduloParaCambios, type Cambio, type ModuloApi } from './modulos';
import Acceso from '../pages/Acceso';

interface EstadoServidor {
  db: DB;
  revision: number;
  usuario: Usuario;
}

export function Conexion({ children }: { children: ReactNode }) {
  if (import.meta.env.VITE_PERSISTENCIA !== 'postgres') {
    return <StoreProvider>{children}</StoreProvider>;
  }
  return <ConexionPostgres>{children}</ConexionPostgres>;
}

function ConexionPostgres({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoServidor | null>(null);
  const [carga, setCarga] = useState<'cargando' | 'login' | 'error'>('cargando');
  useEffect(() => {
    const controller = new AbortController();
    solicitar<EstadoServidor>('/api/estado', { signal: controller.signal }).then(setEstado).catch((error) => {
      if (!controller.signal.aborted) setCarga(error instanceof ErrorApi && error.status === 401 ? 'login' : 'error');
    });
    return () => controller.abort();
  }, []);

  async function iniciar(correo: string, clave: string) {
    await enviar('/api/auth/login', 'POST', { correo, clave });
    setEstado(await solicitar<EstadoServidor>('/api/estado'));
  }

  async function salir() {
    await enviar('/api/auth/logout', 'POST', {});
    setCarga('login');
    setEstado(null);
  }

  if (estado) {
    return (
      <StoreProvider inicial={estado.db} sesion={{ usuario: estado.usuario, salir }} crearGuardado={() => {
        let revision = estado.revision;
        let confirmado = estado.db;
        return async (db, restauracion) => {
          if (restauracion) {
            const resultado = await enviar<{ revision: number; pagos: Pago[] }>('/api/respaldos/restaurar', 'POST', { revision, db });
            revision = resultado.revision;
            confirmado = { ...db, pagos: resultado.pagos };
            return resultado.pagos;
          }
          const cambios = cambiosDeEstado(confirmado, db);
          if (!cambios.length) return;
          const modulo = moduloParaCambios(cambios);
          const grupos = new Map<ModuloApi, Cambio[]>();
          if (!modulo) {
            for (const cambio of cambios) {
              const nombre = moduloParaCambios([cambio]);
              if (!nombre) throw new Error('Esta operación no tiene un módulo de guardado asignado.');
              const grupo = grupos.get(nombre) ?? [];
              grupo.push(cambio);
              grupos.set(nombre, grupo);
            }
          }
          const resultado = await enviar<{ revision: number; pagos?: Pago[] }>(
            modulo ? `/api/modulos/${modulo}` : '/api/modulos/lote', 'PATCH',
            modulo ? { cambios } : { operaciones: [...grupos].map(([modulo, cambios]) => ({ modulo, cambios })) },
          );
          revision = resultado.revision;
          if (!resultado.pagos) {
            confirmado = db;
            return;
          }
          const porId = new Map(resultado.pagos.map((pago) => [pago.id, pago]));
          const pagos = db.pagos.map((pago) => porId.get(pago.id) ?? pago);
          confirmado = { ...db, pagos };
          return pagos;
        };
      }}>
        {children}
      </StoreProvider>
    );
  }
  if (carga === 'login') return <Acceso iniciar={iniciar} />;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p role={carga === 'error' ? 'alert' : 'status'}>
        {carga === 'error' ? 'No se pudo conectar con MTDRIVING.' : 'Cargando MTDRIVING…'}
      </p>
      {carga === 'error' && <button className="rounded-lg bg-blue-700 px-4 py-2 text-white" onClick={() => window.location.reload()}>Reintentar</button>}
    </main>
  );
}
