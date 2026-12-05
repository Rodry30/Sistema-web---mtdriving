import { ShieldCheck, Megaphone, Calculator, Wrench, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { useStore, ROL_NOMBRE } from '../data/store';
import type { Rol } from '../types';

const INFO: Record<Rol, { desc: string; icon: ReactNode; color: string }> = {
  admin: { desc: 'Acceso completo: indicadores, todos los módulos y respaldo de datos.', icon: <ShieldCheck size={22} />, color: 'bg-blue-600' },
  coordinador: { desc: 'Interesados de TikTok y WhatsApp, alumnos, agenda de clases y préstamos.', icon: <Megaphone size={22} />, color: 'bg-violet-600' },
  contabilidad: { desc: 'Registro de pagos, comprobantes, saldos y caja.', icon: <Calculator size={22} />, color: 'bg-emerald-600' },
  mantenimiento: { desc: 'Motos, mantenimientos, alertas e inventario de accesorios.', icon: <Wrench size={22} />, color: 'bg-amber-500' },
};

export default function Login() {
  const { db, setUsuario } = useStore();
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-900 to-blue-950 px-4 py-10">
      <div className="w-full max-w-3xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-lg font-extrabold text-white shadow-lg">MT</div>
          <h1 className="text-3xl font-bold tracking-tight text-white">MTDRIVING</h1>
          <p className="mt-1 text-slate-400">Sistema web de gestión integral de la escuela de manejo</p>
        </div>
        <div className="rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
          <h2 className="text-lg font-semibold text-slate-900">¿Quién ingresa?</h2>
          <p className="mb-5 text-sm text-slate-500">Cada usuario ve solo los módulos que necesita para su trabajo.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {db.usuarios.map((u) => (
              <button key={u.id} onClick={() => setUsuario(u)}
                className="group flex items-start gap-4 rounded-xl border border-slate-200 p-4 text-left transition hover:border-blue-500 hover:shadow-md">
                <span className={`rounded-xl p-2.5 text-white ${INFO[u.rol].color}`}>{INFO[u.rol].icon}</span>
                <span className="flex-1">
                  <span className="block font-semibold text-slate-900">{u.nombre}</span>
                  <span className="block text-xs font-medium text-blue-700">{ROL_NOMBRE[u.rol]}</span>
                  <span className="mt-1 block text-xs text-slate-500">{INFO[u.rol].desc}</span>
                </span>
                <ChevronRight size={18} className="mt-1 text-slate-300 group-hover:text-blue-600" />
              </button>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-slate-400">
            Prototipo funcional · Los datos se guardan en este navegador y funcionan sin internet.
          </p>
        </div>
      </div>
    </div>
  );
}
