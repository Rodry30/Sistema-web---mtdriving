import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import type { Rol, Usuario } from '../types';
import { enviar, solicitar } from '../data/api';
import { ROL_NOMBRE } from '../data/permisos';
import { useStore } from '../data/store';
import { Badge, Button, Card, CardHeader, Field, Modal, PageHeader, inputCls, useToast } from '../components/ui';

interface Cuenta extends Usuario {
  correo: string;
  activa: boolean;
}

const roles = Object.keys(ROL_NOMBRE) as Rol[];
const perfilVacio = { nombre: '', correo: '', clave: '', rol: 'coordinador' as Rol };

export default function Usuarios() {
  const { usuario } = useStore();
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');
  const [nuevo, setNuevo] = useState(false);
  const [edicion, setEdicion] = useState<Cuenta | null>(null);
  const [registro, setRegistro] = useState(perfilVacio);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const toast = useToast();

  useEffect(() => {
    const controlador = new AbortController();
    solicitar<Cuenta[]>('/api/usuarios', { signal: controlador.signal })
      .then(setCuentas)
      .catch((error) => { if (!controlador.signal.aborted) setErrorCarga(error.message); })
      .finally(() => { if (!controlador.signal.aborted) setCargando(false); });
    return () => controlador.abort();
  }, []);

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setOcupado(true);
    setError('');
    try {
      const guardada = edicion
        ? await enviar<Cuenta>(`/api/usuarios/${edicion.id}`, 'PATCH', { rol: edicion.rol, activa: edicion.activa })
        : await enviar<Cuenta>('/api/usuarios', 'POST', registro);
      setCuentas((lista) => [...lista.filter((cuenta) => cuenta.id !== guardada.id), guardada]
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.correo.localeCompare(b.correo)));
      setNuevo(false);
      setEdicion(null);
      setRegistro(perfilVacio);
      toast(edicion ? 'Permisos de la cuenta actualizados.' : 'Cuenta registrada.');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo guardar la cuenta.');
    } finally {
      setOcupado(false);
    }
  }

  function cerrar() {
    if (ocupado) return;
    setError('');
    setRegistro(perfilVacio);
    setNuevo(false);
    setEdicion(null);
  }

  return (
    <>
      <PageHeader title="Usuarios" subtitle="Cuentas y permisos del equipo"
        actions={<Button icon={<UserPlus size={18} />} onClick={() => setNuevo(true)}>Registrar usuario</Button>} />
      <Card>
        <CardHeader title="Cuentas del sistema" icon={<ShieldCheck size={18} />} />
        {cargando && <p role="status" className="p-5 text-sm text-slate-600">Cargando cuentas…</p>}
        {errorCarga && <p role="alert" className="p-5 text-sm text-red-800">{errorCarga}</p>}
        <ul className="divide-y divide-slate-100">
          {cuentas.map((cuenta) => (
            <li key={cuenta.id} className="flex flex-wrap items-center gap-3 p-4 sm:px-5">
              <div className="min-w-44 flex-1">
                <p className="font-medium text-slate-900">{cuenta.nombre}</p>
                <p className="break-all text-sm text-slate-600">{cuenta.correo}</p>
              </div>
              <Badge>{ROL_NOMBRE[cuenta.rol]}</Badge>
              <Badge tone={cuenta.activa ? 'green' : 'slate'}>{cuenta.activa ? 'Activa' : 'Inactiva'}</Badge>
              {cuenta.id === usuario?.id
                ? <span className="text-xs text-slate-500">Tu cuenta</span>
                : <Button size="sm" variant="secondary" onClick={() => setEdicion(cuenta)}>Editar permisos</Button>}
            </li>
          ))}
        </ul>
      </Card>

      <Modal open={nuevo || edicion !== null} onClose={cerrar} title={edicion ? 'Editar permisos' : 'Registrar usuario'}>
        <form className="space-y-4" onSubmit={guardar}>
          {edicion ? <p className="text-sm text-slate-700">{edicion.nombre} · {edicion.correo}</p> : <>
            <Field label="Nombre completo">
              <input className={inputCls} required minLength={2} maxLength={100} value={registro.nombre}
                onChange={(e) => setRegistro({ ...registro, nombre: e.target.value })} />
            </Field>
            <Field label="Correo electrónico">
              <input className={inputCls} type="email" autoComplete="off" required maxLength={254} value={registro.correo}
                onChange={(e) => setRegistro({ ...registro, correo: e.target.value })} />
            </Field>
            <Field label="Contraseña inicial" hint="Usa entre 12 y 128 caracteres.">
              <input className={inputCls} type="password" autoComplete="new-password" required minLength={12} maxLength={128}
                value={registro.clave} onChange={(e) => setRegistro({ ...registro, clave: e.target.value })} />
            </Field>
          </>}
          <Field label="Rol">
            <select className={inputCls} value={(edicion ?? registro).rol} onChange={(e) => {
              const rol = e.target.value as Rol;
              if (edicion) setEdicion({ ...edicion, rol });
              else setRegistro({ ...registro, rol });
            }}>
              {roles.map((rol) => <option key={rol} value={rol}>{ROL_NOMBRE[rol]}</option>)}
            </select>
          </Field>
          {edicion && <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={edicion.activa} onChange={(e) => setEdicion({ ...edicion, activa: e.target.checked })} />
            Cuenta activa
          </label>}
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={cerrar} disabled={ocupado}>Cancelar</Button>
            <Button type="submit" disabled={ocupado}>{ocupado ? 'Guardando…' : 'Guardar'}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
