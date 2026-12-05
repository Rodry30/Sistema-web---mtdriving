import { useState } from 'react';
import { Plus, Wrench, Gauge, Pencil, CalendarClock } from 'lucide-react';
import { useStore } from '../data/store';
import { nuevoId } from '../data/repositorio';
import type { Mantenimiento, Moto } from '../types';
import { addDays, diffDias, hoy, fmtFecha, soles } from '../lib/fechas';
import { alertaMoto } from '../lib/reglas';
import { Badge, Button, Card, CardHeader, Empty, Field, Modal, PageHeader, Table, inputCls, tdCls, thCls, useToast, SoloLectura, cx } from '../components/ui';

export default function Flota() {
  const { db, update, puede } = useStore();
  const editable = puede('flota') === 'completo';
  const toast = useToast();
  const [motoForm, setMotoForm] = useState<Moto | null>(null);
  const [mant, setMant] = useState<Omit<Mantenimiento, 'id'> | null>(null);
  const [kmMoto, setKmMoto] = useState<Moto | null>(null);
  const [filtro, setFiltro] = useState('');

  const setEstado = (m: Moto) => {
    const estado = m.estado === 'operativa' ? 'mantenimiento' : 'operativa';
    update((d) => ({ ...d, motos: d.motos.map((x) => (x.id === m.id ? { ...x, estado } : x)) }));
    toast(estado === 'mantenimiento' ? `${m.placa} enviada a taller: no podrá asignarse a clases.` : `${m.placa} vuelve a estar operativa.`);
  };
  const historial = db.mantenimientos.filter((x) => !filtro || x.motoId === filtro).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const costoTotal = historial.reduce((s, x) => s + x.costo, 0);

  return (
    <>
      <PageHeader title="Flota y mantenimiento" subtitle="Mantenimiento preventivo con alertas por kilometraje y por fecha."
        actions={editable ? <>
          <Button variant="secondary" icon={<Plus size={16} />} onClick={() => setMotoForm({ id: '', placa: '', modelo: '', tipo: 'Semiautomática', km: 0, intervaloKm: 2000, intervaloDias: 60, proximoKm: 2000, proximaFecha: addDays(hoy(), 60), estado: 'operativa' })}>Nueva moto</Button>
          <Button icon={<Wrench size={16} />} onClick={() => setMant({ motoId: db.motos[0]?.id ?? '', fecha: hoy(), tipo: 'Preventivo', descripcion: '', costo: 0, km: db.motos[0]?.km ?? 0 })}>Registrar mantenimiento</Button>
        </> : <SoloLectura />} />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.motos.map((m) => {
          const al = alertaMoto(db, m);
          const recorrido = m.intervaloKm - (m.proximoKm - m.km);
          const pct = Math.min(100, Math.max(0, (recorrido / m.intervaloKm) * 100));
          const dias = diffDias(m.proximaFecha, hoy());
          return (
            <Card key={m.id} className={cx('p-5', al?.nivel === 'vencido' && 'border-red-300', al?.nivel === 'proximo' && 'border-amber-300')}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-semibold text-slate-900">{m.modelo}</p>
                  <p className="text-xs text-slate-500">Placa {m.placa} · {m.tipo}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Badge tone={m.estado === 'operativa' ? 'green' : 'slate'}>{m.estado === 'operativa' ? 'Operativa' : 'En taller'}</Badge>
                  {al && <Badge tone={al.nivel === 'vencido' ? 'red' : 'amber'}>{al.nivel === 'vencido' ? 'Mantenimiento vencido' : 'Mantenimiento próximo'}</Badge>}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div><p className="text-xs text-slate-500">Kilometraje</p><p className="font-semibold text-slate-900">{m.km.toLocaleString('es-PE')} km</p></div>
                <div><p className="text-xs text-slate-500">Próximo mantenimiento</p><p className="font-semibold text-slate-900">{m.proximoKm.toLocaleString('es-PE')} km</p></div>
              </div>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-xs text-slate-500"><span>Uso desde el último mantenimiento</span><span>{Math.round(pct)} %</span></div>
                <div className="h-2 rounded-full bg-slate-100"><div className={cx('h-2 rounded-full', pct >= 100 ? 'bg-red-500' : pct >= 90 ? 'bg-amber-500' : 'bg-emerald-500')} style={{ width: `${pct}%` }} /></div>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-600"><CalendarClock size={14} />
                {dias >= 0 ? `Fecha límite: ${fmtFecha(m.proximaFecha)} (en ${dias} días)` : `Venció el ${fmtFecha(m.proximaFecha)}`}</p>
              {al && <p className={cx('mt-2 rounded-md px-2.5 py-1.5 text-xs', al.nivel === 'vencido' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800')}>{al.motivo}</p>}
              {editable && (
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                  <Button size="sm" variant="secondary" icon={<Gauge size={13} />} onClick={() => setKmMoto(m)}>Actualizar km</Button>
                  <Button size="sm" variant="secondary" icon={<Wrench size={13} />} onClick={() => setMant({ motoId: m.id, fecha: hoy(), tipo: 'Preventivo', descripcion: '', costo: 0, km: m.km })}>Mantenimiento</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEstado(m)}>{m.estado === 'operativa' ? 'Enviar a taller' : 'Marcar operativa'}</Button>
                  <button title="Editar" onClick={() => setMotoForm(m)} className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><Pencil size={15} /></button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Card className="mt-6">
        <CardHeader title="Historial de mantenimientos" subtitle={`${historial.length} registro(s) · costo total ${soles(costoTotal)}`}
          actions={<select className={inputCls + ' w-48! py-1.5'} value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar moto">
            <option value="">Todas las motos</option>{db.motos.map((m) => <option key={m.id} value={m.id}>{m.placa} · {m.modelo}</option>)}</select>} />
        <Table head={<><th className={thCls}>Fecha</th><th className={thCls}>Moto</th><th className={thCls}>Tipo</th><th className={thCls}>Descripción</th><th className={thCls}>Km</th><th className={thCls + ' text-right'}>Costo</th></>}>
          {historial.map((x) => {
            const m = db.motos.find((y) => y.id === x.motoId);
            return (
              <tr key={x.id}>
                <td className={tdCls + ' whitespace-nowrap text-xs'}>{fmtFecha(x.fecha)}</td>
                <td className={tdCls + ' text-xs'}>{m?.placa} · {m?.modelo}</td>
                <td className={tdCls}><Badge tone={x.tipo === 'Preventivo' ? 'blue' : 'amber'}>{x.tipo}</Badge></td>
                <td className={tdCls + ' text-xs'}>{x.descripcion}</td>
                <td className={tdCls + ' text-xs'}>{x.km.toLocaleString('es-PE')}</td>
                <td className={tdCls + ' text-right'}>{soles(x.costo)}</td>
              </tr>
            );
          })}
        </Table>
        {!historial.length && <Empty text="Sin mantenimientos registrados." />}
      </Card>

      {motoForm && <MotoForm moto={motoForm} onClose={() => setMotoForm(null)} />}
      {mant && <MantForm inicial={mant} onClose={() => setMant(null)} />}
      {kmMoto && <KmForm moto={kmMoto} onClose={() => setKmMoto(null)} />}
    </>
  );
}

function MotoForm({ moto, onClose }: { moto: Moto; onClose: () => void }) {
  const { db, update } = useStore();
  const toast = useToast();
  const [m, setM] = useState(moto);
  const [err, setErr] = useState<string | null>(null);
  const guardar = () => {
    if (!m.placa.trim() || !m.modelo.trim()) return setErr('Ingrese placa y modelo.');
    if (db.motos.some((x) => x.placa.toUpperCase() === m.placa.toUpperCase() && x.id !== m.id)) return setErr('Ya existe una moto con esa placa.');
    const nueva = { ...m, placa: m.placa.toUpperCase(), proximoKm: m.id ? m.proximoKm : m.km + m.intervaloKm };
    update((d) => ({ ...d, motos: m.id ? d.motos.map((x) => (x.id === m.id ? nueva : x)) : [...d.motos, { ...nueva, id: nuevoId('m') }] }));
    toast(m.id ? 'Moto actualizada.' : 'Moto registrada.');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={m.id ? 'Editar moto' : 'Nueva moto'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Placa"><input className={inputCls} value={m.placa} onChange={(e) => setM({ ...m, placa: e.target.value })} placeholder="1234-AB" autoFocus /></Field>
        <Field label="Modelo"><input className={inputCls} value={m.modelo} onChange={(e) => setM({ ...m, modelo: e.target.value })} /></Field>
        <Field label="Tipo"><select className={inputCls} value={m.tipo} onChange={(e) => setM({ ...m, tipo: e.target.value })}><option>Semiautomática</option><option>Mecánica</option><option>Automática</option></select></Field>
        <Field label="Kilometraje actual"><input type="number" min={0} className={inputCls} value={m.km} onChange={(e) => setM({ ...m, km: Number(e.target.value) })} disabled={!!m.id} /></Field>
        <Field label="Mantenimiento cada (km)"><input type="number" min={100} className={inputCls} value={m.intervaloKm} onChange={(e) => setM({ ...m, intervaloKm: Number(e.target.value) })} /></Field>
        <Field label="Mantenimiento cada (días)"><input type="number" min={7} className={inputCls} value={m.intervaloDias} onChange={(e) => setM({ ...m, intervaloDias: Number(e.target.value) })} /></Field>
        <Field label="Próximo mantenimiento (fecha)" className="sm:col-span-2"><input type="date" className={inputCls} value={m.proximaFecha} onChange={(e) => setM({ ...m, proximaFecha: e.target.value })} /></Field>
        {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
      </div>
    </Modal>
  );
}

function MantForm({ inicial, onClose }: { inicial: Omit<Mantenimiento, 'id'>; onClose: () => void }) {
  const { db, update } = useStore();
  const toast = useToast();
  const [x, setX] = useState(inicial);
  const [err, setErr] = useState<string | null>(null);
  const moto = db.motos.find((m) => m.id === x.motoId);
  const guardar = () => {
    if (!moto) return setErr('Seleccione la moto.');
    if (!x.descripcion.trim()) return setErr('Describa el trabajo realizado.');
    if (x.km < 0) return setErr('Kilometraje inválido.');
    update((d) => ({
      ...d,
      mantenimientos: [{ ...x, id: nuevoId('mt') }, ...d.mantenimientos],
      motos: d.motos.map((m) => m.id !== x.motoId ? m : {
        ...m, km: Math.max(m.km, x.km), estado: 'operativa',
        ...(x.tipo === 'Preventivo' ? { proximoKm: x.km + m.intervaloKm, proximaFecha: addDays(x.fecha, m.intervaloDias) } : {}),
      }),
    }));
    toast(x.tipo === 'Preventivo' ? `Mantenimiento registrado. Próximo a los ${(x.km + moto.intervaloKm).toLocaleString('es-PE')} km.` : 'Reparación registrada.');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Registrar mantenimiento"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Moto" className="sm:col-span-2">
          <select className={inputCls} value={x.motoId} onChange={(e) => { const m = db.motos.find((y) => y.id === e.target.value); setX({ ...x, motoId: e.target.value, km: m?.km ?? 0 }); }}>
            {db.motos.map((m) => <option key={m.id} value={m.id}>{m.placa} · {m.modelo}</option>)}
          </select>
        </Field>
        <Field label="Tipo" hint={x.tipo === 'Preventivo' ? 'Reinicia el contador del próximo mantenimiento' : 'Reparación por falla'}>
          <select className={inputCls} value={x.tipo} onChange={(e) => setX({ ...x, tipo: e.target.value as Mantenimiento['tipo'] })}><option>Preventivo</option><option>Correctivo</option></select>
        </Field>
        <Field label="Fecha"><input type="date" className={inputCls} value={x.fecha} onChange={(e) => setX({ ...x, fecha: e.target.value })} /></Field>
        <Field label="Kilometraje"><input type="number" min={0} className={inputCls} value={x.km} onChange={(e) => setX({ ...x, km: Number(e.target.value) })} /></Field>
        <Field label="Costo (S/)"><input type="number" min={0} className={inputCls} value={x.costo || ''} onChange={(e) => setX({ ...x, costo: Number(e.target.value) })} /></Field>
        <Field label="Trabajo realizado" className="sm:col-span-2"><textarea rows={2} className={inputCls} value={x.descripcion} onChange={(e) => setX({ ...x, descripcion: e.target.value })} placeholder="Ej.: cambio de aceite, ajuste de cadena y frenos" /></Field>
        {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
      </div>
    </Modal>
  );
}

function KmForm({ moto, onClose }: { moto: Moto; onClose: () => void }) {
  const { update } = useStore();
  const toast = useToast();
  const [km, setKm] = useState(moto.km);
  const guardar = () => {
    if (km < moto.km) return;
    update((d) => ({ ...d, motos: d.motos.map((m) => (m.id === moto.id ? { ...m, km } : m)) }));
    toast(km >= moto.proximoKm ? `Kilometraje actualizado. ${moto.placa} requiere mantenimiento.` : 'Kilometraje actualizado.');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={`Actualizar kilometraje · ${moto.placa}`}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={guardar} disabled={km < moto.km}>Guardar</Button></>}>
      <Field label="Kilometraje actual del tablero" error={km < moto.km ? `No puede ser menor que ${moto.km.toLocaleString('es-PE')} km.` : null}
        hint={`Próximo mantenimiento a los ${moto.proximoKm.toLocaleString('es-PE')} km`}>
        <input type="number" className={inputCls} value={km} onChange={(e) => setKm(Number(e.target.value))} autoFocus />
      </Field>
    </Modal>
  );
}
