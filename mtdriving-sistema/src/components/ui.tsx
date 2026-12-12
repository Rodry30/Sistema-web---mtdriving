import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { X, Search, CheckCircle2, AlertTriangle, Inbox } from 'lucide-react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ---------------- Botones ---------------- */
type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-wine text-white hover:bg-wine-dark',
  secondary: 'border border-wine/30 bg-lilac text-ink hover:bg-lilac-soft',
  ghost: 'text-ink hover:bg-slate-100',
  danger: 'border border-red-200 bg-red-50 text-red-800 hover:bg-red-100',
  success: 'bg-wine text-white hover:bg-wine-dark',
};

export function Button({ variant = 'primary', size = 'md', icon, children, className, ...p }:
  { variant?: BtnVariant; size?: 'sm' | 'md'; icon?: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...p}
      className={cx('inline-flex items-center justify-center gap-2 font-medium transition-colors',
        'disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        size === 'sm' ? 'min-h-8 rounded-lg px-2.5 py-1.5 text-xs' : 'min-h-11 rounded-2xl px-4 py-2 text-sm', BTN[variant], className)}
    >
      {icon}
      {children}
    </button>
  );
}

/* ---------------- Formularios ---------------- */
export const inputCls =
  'w-full min-w-0 rounded-lg border border-slate-300 bg-paper px-3.5 py-2.5 text-sm text-ink placeholder:text-muted ' +
  'focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:bg-slate-100';

export function Field({ label, hint, error, children, className }:
  { label: string; hint?: string; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1 block text-xs font-semibold text-slate-700">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-red-600">{error}</span>
        : hint ? <span className="mt-1 block text-xs text-slate-500">{hint}</span> : null}
    </label>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full sm:w-72">
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input className={cx(inputCls, 'pl-9')} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}

/* ---------------- Contenedores ---------------- */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('min-w-0 rounded-2xl border border-line bg-paper', className)}>{children}</div>;
}

export function CardHeader({ title, subtitle, actions, icon }: { title: string; subtitle?: string; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="flex items-center gap-2.5">
        {icon && <span className="text-slate-500">{icon}</span>}
        <div>
          <h3 className="text-base font-[540] tracking-tight text-ink">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {actions}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-[clamp(2rem,4.2vw,3rem)] font-[460] leading-[1.05] tracking-[-0.045em] text-ink">{title}</h1>
        {subtitle && <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/* ---------------- Etiquetas ---------------- */
export type Tone = 'slate' | 'blue' | 'green' | 'amber' | 'red' | 'violet' | 'cyan';
const TONE: Record<Tone, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200',
  cyan: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
};
export function Badge({ tone = 'slate', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', TONE[tone])}>{children}</span>;
}

/* ---------------- Indicadores ---------------- */
export function StatCard({ label, value, hint, icon, tone = 'blue' }:
  { label: string; value: ReactNode; hint?: ReactNode; icon: ReactNode; tone?: Tone }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-2 break-words text-[clamp(1.45rem,3vw,2rem)] font-[460] leading-tight tracking-[-0.045em] text-ink tabular-nums">{value}</p>
        </div>
        <span className={cx('shrink-0 rounded-lg p-2 text-ink', TONE[tone])}>{icon}</span>
      </div>
      {hint && <p className="mt-2 text-xs text-slate-500">{hint}</p>}
    </Card>
  );
}

export function Empty({ text, icon }: { text: string; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center text-sm text-slate-500">
      <span className="text-slate-300">{icon ?? <Inbox size={32} />}</span>
      {text}
    </div>
  );
}

/* ---------------- Tablas ---------------- */
export const thCls = 'px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-slate-500';
export const tdCls = 'px-4 py-3 text-sm text-slate-700';

export function Table({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full divide-y divide-slate-100">
        <thead className="bg-slate-50/70"><tr>{head}</tr></thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, children, footer, wide }:
  { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className={cx('flex max-h-[92vh] w-full flex-col rounded-t-2xl border border-line bg-paper sm:rounded-2xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-[540] tracking-tight text-ink">{title}</h2>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------------- Avisos (toasts) ---------------- */
type ToastMsg = { id: number; text: string; tipo: 'ok' | 'error' };
const ToastCtx = createContext<(text: string, tipo?: 'ok' | 'error') => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msgs, setMsgs] = useState<ToastMsg[]>([]);
  const push = useCallback((text: string, tipo: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setMsgs((m) => [...m, { id, text, tipo }]);
    setTimeout(() => setMsgs((m) => m.filter((x) => x.id !== id)), 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
        {msgs.map((m) => (
          <div key={m.id} className={cx('pointer-events-auto flex max-w-sm items-start gap-2 rounded-xl px-4 py-3 text-sm text-white',
            m.tipo === 'ok' ? 'bg-wine' : 'bg-red-600')}>
            {m.tipo === 'ok' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-400" /> : <AlertTriangle size={18} className="mt-0.5 shrink-0" />}
            {m.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------------- Pestañas ---------------- */
export function Tabs<T extends string>({ value, onChange, items }:
  { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
      {items.map((it) => (
        <button key={it.value} type="button" aria-pressed={value === it.value} onClick={() => onChange(it.value)}
          className={cx('whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
            value === it.value ? 'bg-lilac text-wine' : 'text-slate-600 hover:text-slate-900')}>
          {it.label}
          {it.count !== undefined && <span className="ml-1.5 text-xs text-slate-400">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------------- Gráfico de barras simple (SVG) ---------------- */
export function BarChart({ data, format = (n) => String(n), color = 'var(--color-wine)' }:
  { data: { label: string; value: number }[]; format?: (n: number) => string; color?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="flex h-48 items-end gap-1.5 px-1 sm:gap-3">
      {data.map((d, i) => (
        <div key={d.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <span className="text-center text-[10px] font-medium text-slate-700 tabular-nums sm:text-[11px]">{format(d.value)}</span>
          <div className="flex h-32 w-full items-end">
            <div title={`${d.label}: ${format(d.value)}`} className="w-full rounded-t-md transition-all"
              style={{ height: `${Math.max(2, (d.value / max) * 100)}%`, background: color, opacity: i === data.length - 1 ? 1 : 0.55 }} />
          </div>
          <span className="text-[11px] text-slate-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
}

export function SoloLectura() {
  return <Badge tone="slate">Solo lectura</Badge>;
}
