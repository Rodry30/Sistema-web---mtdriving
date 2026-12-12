import { ShieldCheck, Megaphone, Calculator, Wrench, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import MarcoAcceso from '../components/MarcoAcceso';
import { useStore, ROL_NOMBRE } from '../data/store';
import type { Rol } from '../types';

const INFO: Record<Rol, { desc: string; icon: ReactNode }> = {
  admin: { desc: 'Acceso completo: indicadores, todos los módulos y respaldo de datos.', icon: <ShieldCheck size={22} /> },
  coordinador: { desc: 'Interesados de TikTok y WhatsApp, alumnos, agenda de clases y préstamos.', icon: <Megaphone size={22} /> },
  contabilidad: { desc: 'Registro de pagos, comprobantes, saldos y caja.', icon: <Calculator size={22} /> },
  mantenimiento: { desc: 'Motos, mantenimientos, alertas e inventario de accesorios.', icon: <Wrench size={22} /> },
};

export default function Login() {
  const { db, setUsuario } = useStore();
  return (
    <MarcoAcceso>
      <h1 className="text-[clamp(2.1rem,4.4vw,3.2rem)] font-[460] leading-none tracking-[-0.045em] text-ink">Acceso a la demo</h1>
      <p className="mt-3 mb-6 text-sm text-muted">Elige un perfil para explorar sus módulos.</p>
      <div className="grid gap-2.5">
        {db.usuarios.map((u) => (
          <button key={u.id} onClick={() => setUsuario(u)}
            className="group flex items-start gap-4 rounded-2xl border border-line bg-paper p-3 text-left transition-colors hover:bg-lilac-soft">
            <span className="rounded-lg bg-lilac-soft p-2 text-ink">{INFO[u.rol].icon}</span>
            <span className="flex-1">
              <span className="block font-semibold text-slate-900">{u.nombre}</span>
              <span className="block text-xs font-medium text-wine">{ROL_NOMBRE[u.rol]}</span>
              <span className="mt-1 block text-xs text-slate-500">{INFO[u.rol].desc}</span>
            </span>
            <ChevronRight size={18} className="mt-1 text-slate-300 group-hover:text-blue-600" />
          </button>
        ))}
      </div>
      <p className="mt-5 text-xs text-muted">Los datos de la demo se guardan en este navegador.</p>
    </MarcoAcceso>
  );
}
