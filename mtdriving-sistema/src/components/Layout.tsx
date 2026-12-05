import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, UserPlus, GraduationCap, CalendarDays, Wallet, Bike, Package, Settings, LogOut, Menu, X, AlertTriangle,
} from 'lucide-react';
import { useStore, ROL_NOMBRE, type Modulo } from '../data/store';
import { alertasFlota, alertasStock } from '../lib/reglas';
import { cx } from './ui';

export const NAV: { to: string; label: string; modulo: Modulo; icon: ReactNode }[] = [
  { to: '/', label: 'Panel', modulo: 'panel', icon: <LayoutDashboard size={18} /> },
  { to: '/interesados', label: 'Interesados', modulo: 'interesados', icon: <UserPlus size={18} /> },
  { to: '/alumnos', label: 'Alumnos', modulo: 'alumnos', icon: <GraduationCap size={18} /> },
  { to: '/clases', label: 'Clases y horarios', modulo: 'clases', icon: <CalendarDays size={18} /> },
  { to: '/pagos', label: 'Pagos', modulo: 'pagos', icon: <Wallet size={18} /> },
  { to: '/flota', label: 'Flota y mantenimiento', modulo: 'flota', icon: <Bike size={18} /> },
  { to: '/inventario', label: 'Inventario', modulo: 'inventario', icon: <Package size={18} /> },
  { to: '/configuracion', label: 'Configuración', modulo: 'config', icon: <Settings size={18} /> },
];

export default function Layout({ children }: { children: ReactNode }) {
  const { db, usuario, setUsuario, puede, errorGuardado } = useStore();
  const [abierto, setAbierto] = useState(false);
  const navigate = useNavigate();
  const items = NAV.filter((n) => puede(n.modulo) !== 'ninguno');
  const nFlota = alertasFlota(db).length;
  const nStock = alertasStock(db).length;
  const badge: Partial<Record<Modulo, number>> = {
    flota: nFlota, inventario: nStock,
    interesados: db.interesados.filter((i) => i.estado === 'nuevo').length,
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-300">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-sm font-extrabold text-white">MT</div>
        <div>
          <p className="text-sm font-bold tracking-wide text-white">MTDRIVING</p>
          <p className="text-[11px] text-slate-400">Sistema de gestión integral</p>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {items.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={() => setAbierto(false)}
            className={({ isActive }) => cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              isActive ? 'bg-blue-600 text-white' : 'hover:bg-slate-800 hover:text-white')}>
            {n.icon}
            <span className="flex-1">{n.label}</span>
            {!!badge[n.modulo] && (
              <span className={cx('rounded-full px-1.5 text-[11px] font-bold',
                n.modulo === 'interesados' ? 'bg-blue-500/30 text-blue-100' : 'bg-amber-400 text-slate-900')}>{badge[n.modulo]}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-slate-800 p-4">
        <p className="text-sm font-medium text-white">{usuario?.nombre}</p>
        <p className="text-xs text-slate-400">Rol: {usuario && ROL_NOMBRE[usuario.rol]}</p>
        <button onClick={() => { setUsuario(null); navigate('/'); }}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium hover:bg-slate-800 hover:text-white">
          <LogOut size={14} /> Cambiar de usuario
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">{sidebar}</aside>
      {abierto && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setAbierto(false)} />
          <aside className="absolute inset-y-0 left-0 w-72">{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <button onClick={() => setAbierto(!abierto)} className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100" aria-label="Menú">
            {abierto ? <X size={20} /> : <Menu size={20} />}
          </button>
          <span className="text-sm font-bold text-slate-900">MTDRIVING</span>
        </header>
        {errorGuardado && (
          <div className="flex items-center gap-2 bg-red-600 px-4 py-2 text-sm text-white">
            <AlertTriangle size={16} /> No se pudo guardar: el almacenamiento del navegador está lleno. Exporte un respaldo y elimine comprobantes antiguos.
          </div>
        )}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
