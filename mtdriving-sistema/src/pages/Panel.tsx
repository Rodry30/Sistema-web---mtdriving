import { Link } from 'react-router-dom';
import { GraduationCap, Wallet, CalendarDays, TrendingUp, AlertCircle, Bike, Package, Clock, CheckCircle2, ArrowUpRight } from 'lucide-react';
import { useStore } from '../data/store';
import { indicadores, alertasFlota, alertasStock, clasesActivas, pagoVigente } from '../lib/reglas';
import { hoy, mesDe, ultimosMeses, fmtMes, soles, fmtDiaLargo, nombreMes } from '../lib/fechas';
import { Badge, BarChart, Card, CardHeader, Empty, StatCard } from '../components/ui';

export default function Panel() {
  const { db, usuario, puede } = useStore();
  const soloAlertas = puede('panel') === 'parcial';
  const mostrarAlertas = puede('flota') !== 'ninguno' || puede('inventario') !== 'ninguno';
  const flota = puede('flota') === 'ninguno' ? [] : alertasFlota(db);
  const stock = puede('inventario') === 'ninguno' ? [] : alertasStock(db);
  const today = hoy();
  const clasesHoy = clasesActivas(db.clases).filter((c) => c.fecha === today).sort((a, b) => a.hora.localeCompare(b.hora));

  const alertas = (
    <Card>
      <CardHeader title="Alertas" subtitle="Mantenimiento de flota y stock de accesorios" icon={<AlertCircle size={18} />}
        actions={<Badge tone={flota.length + stock.length ? 'amber' : 'green'}>{flota.length + stock.length}</Badge>} />
      <ul className="divide-y divide-slate-100">
        {flota.map((a) => (
          <li key={a.moto.id} className="flex items-start gap-3 px-5 py-3">
            <Bike size={18} className={a.nivel === 'vencido' ? 'mt-0.5 text-red-600' : 'mt-0.5 text-amber-600'} />
            <div className="flex-1 text-sm">
              <p className="font-medium text-slate-800">{a.moto.modelo} · {a.moto.placa}</p>
              <p className="text-xs text-slate-500">{a.motivo}</p>
            </div>
            <Badge tone={a.nivel === 'vencido' ? 'red' : 'amber'}>{a.nivel === 'vencido' ? 'Vencido' : 'Próximo'}</Badge>
          </li>
        ))}
        {stock.map((s) => (
          <li key={s.id} className="flex items-start gap-3 px-5 py-3">
            <Package size={18} className="mt-0.5 text-amber-600" />
            <div className="flex-1 text-sm">
              <p className="font-medium text-slate-800">{s.nombre}</p>
              <p className="text-xs text-slate-500">Stock disponible {s.stock}, mínimo {s.minimo}</p>
            </div>
            <Badge tone="amber">Stock bajo</Badge>
          </li>
        ))}
        {!flota.length && !stock.length && <Empty text="Sin alertas. Flota e inventario en regla." icon={<CheckCircle2 size={28} />} />}
      </ul>
      <div className="flex gap-4 border-t border-slate-100 px-5 py-3 text-xs font-medium">
        {puede('flota') !== 'ninguno' && <Link to="/flota" className="text-accent hover:underline">Ver flota →</Link>}
        {puede('inventario') !== 'ninguno' && <Link to="/inventario" className="text-accent hover:underline">Ver inventario →</Link>}
      </div>
    </Card>
  );

  const hero = (
    <section className="panel-photo mb-7 flex min-h-72 flex-col justify-between gap-5 overflow-hidden rounded-2xl px-5 py-6 text-white sm:mb-8 sm:min-h-80 sm:flex-row sm:items-end sm:p-9 lg:p-10" aria-labelledby="titulo-panel">
      <div className="min-w-0 max-w-lg">
        <p className="mb-4 text-xs font-medium tracking-wide text-white/90 first-letter:uppercase">{fmtDiaLargo(today)}</p>
        <h1 id="titulo-panel" className="max-w-[13ch] text-[clamp(2.15rem,5.3vw,4rem)] font-[460] leading-[1.02] tracking-[-0.035em]">
          {soloAlertas ? 'Panel de mantenimiento' : 'Panel de indicadores'}
        </h1>
        <p className="mt-3 max-w-[30ch] text-sm leading-relaxed text-white/90 sm:text-base">
          {soloAlertas ? `Hola, ${usuario?.nombre ?? ''}.` : `Resumen de ${nombreMes(mesDe(today))}`}
        </p>
      </div>
      {puede('clases') !== 'ninguno' && (
        <Link to="/clases" className="w-fit min-w-44 shrink-0 rounded-2xl border border-white/45 bg-white/90 p-3.5 text-ink backdrop-blur-md transition-colors hover:bg-paper sm:p-4">
          <div className="flex items-center justify-between gap-4 text-xs font-medium"><CalendarDays size={16} /> Agenda de hoy <ArrowUpRight size={15} /></div>
          <p className="mt-2 text-sm"><strong className="mr-1 text-2xl font-[460] tabular-nums">{clasesHoy.length}</strong> {clasesHoy.length === 1 ? 'clase' : 'clases'}</p>
        </Link>
      )}
    </section>
  );

  if (soloAlertas) {
    return (
      <>
        {hero}
        <div className="max-w-2xl">{alertas}</div>
      </>
    );
  }

  const k = indicadores(db);
  const meses = ultimosMeses(6);
  const ingresos = meses.map((m) => ({ label: fmtMes(m), value: db.pagos.filter((p) => pagoVigente(p) && mesDe(p.fecha) === m).reduce((s, p) => s + p.monto, 0) }));
  const nuevos = meses.map((m) => ({ label: fmtMes(m), value: db.alumnos.filter((a) => mesDe(a.fechaInscripcion) === m).length }));
  const alumno = (id: string) => db.alumnos.find((a) => a.id === id)?.nombres ?? '—';
  const moto = (id: string) => db.motos.find((m) => m.id === id);
  const canales = ['TikTok', 'WhatsApp', 'Referido', 'Otro'].map((c) => ({
    label: c, value: db.interesados.filter((i) => i.canal === c && mesDe(i.fecha) === mesDe(today)).length,
  }));

  return (
    <>
      {hero}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 sm:gap-4">
        <StatCard label="Alumnos nuevos del mes" value={k.alumnosNuevosMes} icon={<GraduationCap size={20} />}
          hint={`${k.alumnosActivos} alumnos con horas por usar`} />
        <StatCard label="Ingresos del mes" value={soles(k.ingresosMes)} icon={<Wallet size={20} />} tone="green"
          hint="Pagos registrados con su medio y operación" />
        <StatCard label="Clases esta semana" value={k.clasesSemana} icon={<CalendarDays size={20} />} tone="violet"
          hint={`${k.clasesSemanaRealizadas} realizadas`} />
        {puede('interesados') !== 'ninguno' && <StatCard label="Conversión de interesados" value={`${k.conversion} %`} icon={<TrendingUp size={20} />} tone="cyan"
          hint={`${k.interesadosMes} interesados registrados este mes`} />}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Ingresos por mes" subtitle="Últimos 6 meses" />
          <div className="p-5"><BarChart data={ingresos} format={(n) => `S/ ${Math.round(n / 100) / 10}k`} /></div>
        </Card>
        <Card>
          <CardHeader title="Deuda pendiente" subtitle="Saldos de alumnos activos" />
          <div className="p-5">
            <p className="text-3xl font-[460] tracking-tight text-ink tabular-nums">{soles(k.deuda)}</p>
            <p className="mt-1 text-sm text-slate-500">{k.alumnosConDeuda} alumnos con saldo por pagar</p>
            {puede('pagos') !== 'ninguno' && <Link to="/pagos?tab=deudas" className="mt-4 inline-block text-xs font-medium text-accent hover:underline">Ver alumnos con deuda →</Link>}
            {puede('interesados') !== 'ninguno' && <div className="mt-6 border-t border-slate-100 pt-4">
              <p className="mb-2 text-xs font-semibold text-slate-500">Interesados del mes por canal</p>
              {canales.map((c) => (
                <div key={c.label} className="mb-1.5 flex items-center gap-2 text-xs">
                  <span className="w-16 text-slate-600">{c.label}</span>
                  <div className="h-2 flex-1 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-lilac" style={{ width: `${(c.value / Math.max(1, ...canales.map((x) => x.value))) * 100}%` }} />
                  </div>
                  <span className="w-5 text-right font-semibold text-slate-700">{c.value}</span>
                </div>
              ))}
            </div>}
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Clases de hoy" subtitle={fmtDiaLargo(today)} icon={<Clock size={18} />}
            actions={<Badge tone="violet">{clasesHoy.length}</Badge>} />
          <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {clasesHoy.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                <span className="w-12 font-mono text-xs font-semibold text-slate-500">{c.hora}</span>
                <span className="flex-1 truncate text-slate-800">{alumno(c.alumnoId)}</span>
                <span className="hidden text-xs text-slate-500 sm:inline">{moto(c.motoId)?.placa}</span>
                <Badge tone={c.estado === 'realizada' ? 'green' : c.estado === 'falta' ? 'red' : 'blue'}>{c.estado}</Badge>
              </li>
            ))}
            {!clasesHoy.length && <Empty text="No hay clases programadas para hoy." />}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Alumnos nuevos por mes" subtitle="Últimos 6 meses" />
          <div className="p-5"><BarChart data={nuevos} color="var(--color-lilac)" /></div>
        </Card>
        {mostrarAlertas && alertas}
      </div>
    </>
  );
}
