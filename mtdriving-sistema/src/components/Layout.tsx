import { exportar } from '../data/repositorio';
import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, UserPlus, GraduationCap, CalendarDays, Wallet, Bike, Package, Settings, ShieldCheck, LogOut, Menu, X, AlertTriangle,
} from 'lucide-react';
import { useStore, ROL_NOMBRE, type Modulo } from '../data/store';
import { alertasFlota, alertasStock } from '../lib/reglas';
import { Button, cx } from './ui';
import Marca from './Marca';

const NAV: { to: string; label: string; modulo: Modulo; icon: ReactNode }[] = [
  { to: '/', label: 'Panel', modulo: 'panel', icon: <LayoutDashboard size={16} /> },
  { to: '/interesados', label: 'Interesados', modulo: 'interesados', icon: <UserPlus size={16} /> },
  { to: '/alumnos', label: 'Alumnos', modulo: 'alumnos', icon: <GraduationCap size={16} /> },
  { to: '/clases', label: 'Clases y horarios', modulo: 'clases', icon: <CalendarDays size={16} /> },
  { to: '/pagos', label: 'Pagos', modulo: 'pagos', icon: <Wallet size={16} /> },
  { to: '/flota', label: 'Flota', modulo: 'flota', icon: <Bike size={16} /> },
  { to: '/inventario', label: 'Inventario', modulo: 'inventario', icon: <Package size={16} /> },
  { to: '/usuarios', label: 'Usuarios', modulo: 'usuarios', icon: <ShieldCheck size={16} /> },
  { to: '/configuracion', label: 'Configuración', modulo: 'config', icon: <Settings size={16} /> },
];

export default function Layout({ children }: { children: ReactNode }) {
  const { db, usuario, setUsuario, salir, puede, errorGuardado, guardando, reintentarGuardado } = useStore();
  const [abierto, setAbierto] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const [errorSesion, setErrorSesion] = useState('');
  const navigate = useNavigate();

  async function cerrarSesion() {
    if (errorGuardado && !window.confirm('Hay cambios sin guardar. ¿Quieres cerrar la sesión de todos modos?')) return;
    setCerrando(true);
    setErrorSesion('');
    try {
      if (salir) await salir();
      else setUsuario(null);
      navigate('/');
    } catch (error) {
      setErrorSesion(error instanceof Error ? error.message : 'No se pudo cerrar la sesión.');
    } finally {
      setCerrando(false);
    }
  }

  const items = NAV.filter((n) => puede(n.modulo) !== 'ninguno' && (salir || n.modulo !== 'usuarios'));
  const badge: Partial<Record<Modulo, number>> = {
    flota: puede('flota') === 'ninguno' ? 0 : alertasFlota(db).length,
    inventario: alertasStock(db).length,
    interesados: db.interesados.filter((i) => i.estado === 'nuevo').length,
  };

  return (
    <div className="min-h-dvh">
      <a href="#contenido-principal" onClick={(event) => {
        event.preventDefault();
        document.getElementById('contenido-principal')?.focus();
      }} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-paper focus:p-3">
        Ir al contenido
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1248px] px-4 sm:px-6">
          <div className="flex min-h-16 items-center justify-between gap-3">
            <Link to="/" onClick={() => setAbierto(false)} aria-label="MTDRIVING, inicio" className="rounded-lg">
              <Marca />
            </Link>
            <div className="flex items-center gap-2 sm:gap-4">
              {usuario && <div className="hidden text-right leading-tight sm:block">
                <p className="text-sm font-medium">{usuario.nombre}</p>
                <p className="mt-0.5 text-xs text-muted">{ROL_NOMBRE[usuario.rol]}</p>
              </div>}
              <Button type="button" variant="ghost" size="sm" onClick={cerrarSesion} disabled={cerrando || guardando}
                aria-label={salir ? 'Cerrar sesión' : 'Cambiar de usuario'} icon={<LogOut size={16} />}>
                <span className="hidden sm:inline">{salir ? 'Cerrar sesión' : 'Cambiar de usuario'}</span>
              </Button>
              <button type="button" onClick={() => setAbierto(!abierto)} aria-label="Menú"
                aria-expanded={abierto} aria-controls="navegacion-principal"
                className="grid size-10 place-items-center rounded-lg border border-line text-wine hover:bg-paper lg:hidden">
                {abierto ? <X size={19} /> : <Menu size={19} />}
              </button>
            </div>
          </div>
          <nav id="navegacion-principal" aria-label="Módulos" className={cx(
            'grid max-h-[65dvh] gap-1 overflow-y-auto border-t border-line py-2 sm:grid-cols-2 lg:flex lg:max-h-none lg:flex-wrap lg:items-center lg:overflow-visible',
            !abierto && 'hidden lg:flex',
          )}>
            {items.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={() => setAbierto(false)}
                className={({ isActive }) => cx('flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
                  isActive ? 'bg-lilac text-wine' : 'text-ink hover:bg-paper')}>
                {n.icon}
                {n.label}
                {Boolean(badge[n.modulo]) && <span className="rounded-full bg-paper px-1.5 text-[10px] font-semibold tabular-nums text-wine">{badge[n.modulo]}</span>}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main id="contenido-principal" tabIndex={-1} className="mx-auto max-w-[1248px] px-4 pt-6 pb-14 focus:outline-none sm:px-6 sm:pt-8">
        {errorSesion && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{errorSesion}</p>}
        {guardando && <p role="status" className="mb-4 rounded-lg bg-lilac-soft px-4 py-2 text-sm text-wine">Guardando cambios…</p>}
        {errorGuardado && (
          <div role="alert" className="mb-4 flex flex-wrap items-center gap-2 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">
            <AlertTriangle size={16} /> Cambios sin guardar. {errorGuardado}
            {puede('config') === 'completo' && <button type="button" className="underline" onClick={() => exportar(db)}>Exportar respaldo</button>}
            {import.meta.env.VITE_PERSISTENCIA === 'postgres' && (
              <button type="button" className="underline" onClick={reintentarGuardado}>Reintentar</button>
            )}
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
