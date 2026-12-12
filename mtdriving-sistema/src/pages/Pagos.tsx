import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, ImageIcon, Upload, Trash2, AlertTriangle, Wallet } from 'lucide-react';
import { useStore } from '../data/store';
import { comprimirImagen, nuevoId } from '../data/repositorio';
import type { MedioPago, Pago } from '../types';
import { hoy, fmtFecha, soles, mesDe, nombreMes, ultimosMeses, fmtDiaLargo } from '../lib/fechas';
import { cajaPorMedio, inscripcionesDe, operacionDuplicada, precioContratado, saldo, saldoInscripcion, totalPagado } from '../lib/reglas';
import { Badge, Button, Card, CardHeader, Empty, Field, Modal, PageHeader, SearchBox, Table, Tabs, inputCls, tdCls, thCls, useToast, SoloLectura, type Tone } from '../components/ui';

const MEDIOS: MedioPago[] = ['Yape', 'Plin', 'Efectivo', 'Transferencia'];
const medioTone: Record<MedioPago, Tone> = { Yape: 'violet', Plin: 'cyan', Efectivo: 'green', Transferencia: 'blue' };

export default function Pagos() {
  const { db, update, puede, usuario } = useStore();
  const nivel = puede('pagos');
  const puedeRegistrar = nivel === 'completo' || nivel === 'parcial';
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'pagos' | 'caja' | 'deudas'>((params.get('tab') as 'deudas') || 'pagos');
  const [mes, setMes] = useState(mesDe(hoy()));
  const [medio, setMedio] = useState<MedioPago | ''>('');
  const [q, setQ] = useState('');
  const [nuevo, setNuevo] = useState<string | null>(() => params.get('alumno'));
  const [img, setImg] = useState<string | null>(null);
  const [cajaDia, setCajaDia] = useState(hoy());

  const nombre = (id: string) => db.alumnos.find((a) => a.id === id)?.nombres ?? '—';
  const delMes = db.pagos.filter((p) => mesDe(p.fecha) === mes);
  const lista = useMemo(() => delMes.filter((p) => (!medio || p.medio === medio) &&
    (nombre(p.alumnoId).toLowerCase().includes(q.toLowerCase()) || p.operacion.includes(q))),
  [delMes, medio, q]);
  const deudores = db.alumnos.filter((a) => a.activo && saldo(db, a) > 0).sort((a, b) => saldo(db, b) - saldo(db, a));

  const eliminar = (p: Pago) => {
    if (!confirm(`¿Eliminar el pago de ${soles(p.monto)} de ${nombre(p.alumnoId)}?`)) return;
    update((d) => ({ ...d, pagos: d.pagos.filter((x) => x.id !== p.id) }));
    toast('Pago eliminado.');
  };

  const cajaMes = cajaPorMedio(delMes);
  const pagosDia = db.pagos.filter((p) => p.fecha === cajaDia);
  const cajaD = cajaPorMedio(pagosDia);

  return (
    <>
      <PageHeader title="Pagos" subtitle="Registro de cada pago con su comprobante, saldos de alumnos y cierre de caja."
        actions={puedeRegistrar ? <Button icon={<Plus size={16} />} onClick={() => setNuevo('')}>Registrar pago</Button> : <SoloLectura />} />
      <div className="mb-4"><Tabs value={tab} onChange={setTab} items={[{ value: 'pagos', label: 'Pagos' }, { value: 'caja', label: 'Caja' }, { value: 'deudas', label: 'Saldos pendientes', count: deudores.length }]} /></div>

      {tab !== 'deudas' && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <select className={inputCls + ' w-44!'} value={mes} onChange={(e) => setMes(e.target.value)} aria-label="Mes">
            {ultimosMeses(12).reverse().map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
          </select>
          {tab === 'pagos' && <>
            <select className={inputCls + ' w-40!'} value={medio} onChange={(e) => setMedio(e.target.value as MedioPago | '')} aria-label="Medio">
              <option value="">Todos los medios</option>{MEDIOS.map((m) => <option key={m}>{m}</option>)}
            </select>
            <SearchBox value={q} onChange={setQ} placeholder="Alumno o N.° de operación" />
          </>}
        </div>
      )}

      {tab === 'pagos' && (
        <Card>
          <Table head={<><th className={thCls}>Fecha</th><th className={thCls}>Alumno</th><th className={thCls}>Medio</th><th className={thCls}>N.° operación</th><th className={thCls + ' text-right'}>Monto</th><th className={thCls}>Comprobante</th><th className={thCls}></th></>}>
            {lista.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/60">
                <td className={tdCls + ' whitespace-nowrap text-xs'}>{fmtFecha(p.fecha)}</td>
                <td className={tdCls}><button className="font-medium text-slate-900 hover:text-blue-700" onClick={() => navigate(`/alumnos/${p.alumnoId}`)}>{nombre(p.alumnoId)}</button><p className="text-xs text-muted">{db.inscripciones.find((i) => i.id === p.inscripcionId)?.nombrePaquete}</p></td>
                <td className={tdCls}><Badge tone={medioTone[p.medio]}>{p.medio}</Badge></td>
                <td className={tdCls + ' font-mono text-xs'}>{p.operacion || '—'}</td>
                <td className={tdCls + ' text-right font-semibold text-slate-900'}>{soles(p.monto)}</td>
                <td className={tdCls}>{p.comprobante
                  ? <button onClick={() => setImg(p.comprobante!)} className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"><ImageIcon size={14} /> Ver</button>
                  : <span className="text-xs text-slate-400">Sin imagen</span>}</td>
                <td className={tdCls + ' text-right'}>{nivel === 'completo' && <button title="Eliminar" onClick={() => eliminar(p)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>}</td>
              </tr>
            ))}
          </Table>
          {!lista.length && <Empty text="No hay pagos con esos filtros." />}
          <div className="flex justify-between border-t border-slate-100 px-4 py-3 text-sm">
            <span className="text-slate-500">{lista.length} pago(s)</span>
            <span className="font-semibold text-slate-900">Total: {soles(lista.reduce((s, p) => s + p.monto, 0))}</span>
          </div>
        </Card>
      )}

      {tab === 'caja' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader title="Caja diaria" subtitle={fmtDiaLargo(cajaDia)} actions={<input type="date" className={inputCls + ' w-40! py-1.5'} value={cajaDia} onChange={(e) => setCajaDia(e.target.value)} />} />
            <CajaTabla caja={cajaD} n={pagosDia.length} />
          </Card>
          <Card>
            <CardHeader title="Caja mensual" subtitle={nombreMes(mes)} />
            <CajaTabla caja={cajaMes} n={delMes.length} />
          </Card>
          <p className="text-xs text-slate-500 lg:col-span-2">Compare el total de Yape y Plin con los movimientos de la aplicación para conciliar la caja. Cada pago tiene su número de operación único.</p>
        </div>
      )}

      {tab === 'deudas' && (
        <Card>
          <Table head={<><th className={thCls}>Alumno</th><th className={thCls}>Teléfono</th><th className={thCls + ' text-right'}>Precio</th><th className={thCls + ' text-right'}>Pagado</th><th className={thCls + ' text-right'}>Saldo</th><th className={thCls}></th></>}>
            {deudores.map((a) => (
              <tr key={a.id}>
                <td className={tdCls}><button className="font-medium text-slate-900 hover:text-blue-700" onClick={() => navigate(`/alumnos/${a.id}`)}>{a.nombres}</button></td>
                <td className={tdCls + ' text-xs'}>{a.telefono}</td>
                <td className={tdCls + ' text-right'}>{soles(precioContratado(db, a.id))}</td>
                <td className={tdCls + ' text-right'}>{soles(totalPagado(db, a.id))}</td>
                <td className={tdCls + ' text-right font-semibold text-amber-700'}>{soles(saldo(db, a))}</td>
                <td className={tdCls + ' text-right'}>{puedeRegistrar && <Button size="sm" variant="secondary" onClick={() => setNuevo(a.id)}>Registrar pago</Button>}</td>
              </tr>
            ))}
          </Table>
          {!deudores.length && <Empty text="Ningún alumno tiene saldo pendiente." />}
          <div className="flex justify-end border-t border-slate-100 px-4 py-3 text-sm font-semibold text-slate-900">
            Deuda total: {soles(deudores.reduce((s, a) => s + saldo(db, a), 0))}
          </div>
        </Card>
      )}

      {nuevo !== null && <PagoModal alumnoInicial={nuevo} inscripcionInicial={params.get('inscripcion') ?? ''} registradoPor={usuario?.nombre ?? ''}
        onClose={() => { setNuevo(null); if (params.get('alumno')) setParams({}); }} />}
      <Modal open={!!img} onClose={() => setImg(null)} title="Comprobante de pago">{img && <img src={img} alt="Comprobante" className="mx-auto max-h-[70vh] rounded-lg" />}</Modal>
    </>
  );
}

function CajaTabla({ caja, n }: { caja: Record<string, number>; n: number }) {
  const total = Object.values(caja).reduce((s, x) => s + x, 0);
  return (
    <div className="p-5">
      {MEDIOS.map((m) => (
        <div key={m} className="flex items-center justify-between border-b border-slate-100 py-2.5 text-sm">
          <Badge tone={medioTone[m]}>{m}</Badge>
          <span className="font-medium text-slate-800">{soles(caja[m] ?? 0)}</span>
        </div>
      ))}
      <div className="flex items-center justify-between pt-3">
        <span className="text-sm text-slate-500">{n} pago(s)</span>
        <span className="text-xl font-bold text-slate-900">{soles(total)}</span>
      </div>
    </div>
  );
}

function PagoModal({ alumnoInicial, inscripcionInicial, registradoPor, onClose }: { alumnoInicial: string; inscripcionInicial: string; registradoPor: string; onClose: () => void }) {
  const { db, update } = useStore();
  const toast = useToast();
  const alumnos = db.alumnos.filter((a) => a.activo || a.id === alumnoInicial)
    .sort((a, b) => saldo(db, b) - saldo(db, a) || a.nombres.localeCompare(b.nombres));

  function elegirInscripcion(alumnoId: string, sugerida = '') {
    const todas = inscripcionesDe(db, alumnoId);
    const conSaldo = todas.filter((i) => saldoInscripcion(db, i) > 0);
    return todas.find((i) => i.id === sugerida)
      ?? (conSaldo.length === 1 ? conSaldo[0] : todas.length === 1 ? todas[0] : undefined);
  }

  const [p, setP] = useState<Omit<Pago, 'id'>>(() => {
    const inicial = elegirInscripcion(alumnoInicial, inscripcionInicial);
    return { alumnoId: alumnoInicial, inscripcionId: inicial?.id ?? '', monto: inicial ? saldoInscripcion(db, inicial) : 0,
      medio: 'Yape', operacion: '', fecha: hoy(), registradoPor };
  });
  const [err, setErr] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const inscripciones = inscripcionesDe(db, p.alumnoId);
  const inscripcion = inscripciones.find((i) => i.id === p.inscripcionId);
  const dup = operacionDuplicada(db, p.operacion);

  const guardar = () => {
    if (!p.alumnoId) return setErr('Seleccione el alumno.');
    if (!inscripcion) return setErr('Seleccione la inscripción para este pago.');
    if (!(p.monto > 0)) return setErr('El monto debe ser mayor que cero.');
    if (p.medio !== 'Efectivo' && !p.operacion.trim()) return setErr('Ingrese el número de operación del comprobante.');
    if (dup) return setErr('Ese número de operación ya fue registrado. Posible pago duplicado.');
    update((d) => ({ ...d, pagos: [{ ...p, operacion: p.operacion.trim(), id: nuevoId('pg') }, ...d.pagos] }));
    toast(`Pago de ${soles(p.monto)} registrado.`);
    onClose();
  };

  const subir = async (f?: File) => {
    if (!f) return;
    setCargando(true);
    try { setP({ ...p, comprobante: await comprimirImagen(f) }); } catch { setErr('No se pudo leer la imagen.'); }
    setCargando(false);
  };

  return (
    <Modal open onClose={onClose} title="Registrar pago"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={guardar} disabled={cargando} icon={<Wallet size={16} />}>Guardar pago</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Alumno" className="sm:col-span-2">
          <select className={inputCls} value={p.alumnoId} onChange={(e) => {
            const alumnoId = e.target.value;
            const i = elegirInscripcion(alumnoId);
            setErr(null);
            setP({ ...p, alumnoId, inscripcionId: i?.id ?? '', monto: i ? saldoInscripcion(db, i) : 0 });
          }}>
            <option value="">Seleccione…</option>
            {alumnos.map((a) => <option key={a.id} value={a.id}>{a.nombres} · DNI {a.dni}{saldo(db, a) > 0 ? ` · debe ${soles(saldo(db, a))}` : ''}</option>)}
          </select>
        </Field>
        <Field label="Inscripción" className="sm:col-span-2"
          hint={inscripcion ? `Precio ${soles(inscripcion.precioTotal)} · saldo pendiente ${soles(saldoInscripcion(db, inscripcion))}` : undefined}>
          <select className={inputCls} value={p.inscripcionId} disabled={!p.alumnoId} onChange={(e) => {
            const i = inscripciones.find((x) => x.id === e.target.value);
            setErr(null);
            setP({ ...p, inscripcionId: i?.id ?? '', monto: i ? saldoInscripcion(db, i) : 0 });
          }}>
            <option value="">Seleccione…</option>
            {inscripciones.map((i) => <option key={i.id} value={i.id}>{i.nombrePaquete} · {fmtFecha(i.fechaInscripcion)} · saldo {soles(saldoInscripcion(db, i))}</option>)}
          </select>
        </Field>
        <Field label="Monto (S/)"><input type="number" min={0} step="0.10" className={inputCls} value={p.monto || ''} onChange={(e) => setP({ ...p, monto: Number(e.target.value) })} /></Field>
        <Field label="Medio de pago">
          <select className={inputCls} value={p.medio} onChange={(e) => setP({ ...p, medio: e.target.value as MedioPago })}>{MEDIOS.map((m) => <option key={m}>{m}</option>)}</select>
        </Field>
        <Field label="N.° de operación" error={dup ? 'Este número ya está registrado.' : null} hint={p.medio === 'Efectivo' ? 'Opcional para efectivo' : 'Figura en la captura de Yape o Plin'}>
          <input className={inputCls} value={p.operacion} onChange={(e) => { setErr(null); setP({ ...p, operacion: e.target.value }); }} placeholder="Ej.: 12345678" />
        </Field>
        <Field label="Fecha"><input type="date" className={inputCls} value={p.fecha} onChange={(e) => setP({ ...p, fecha: e.target.value })} /></Field>
        <div className="sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-slate-700">Comprobante (captura o foto)</span>
          <label className="flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed border-slate-200 p-3 hover:border-blue-400">
            {p.comprobante ? <img src={p.comprobante} alt="Comprobante" className="h-20 w-20 rounded-md object-cover" />
              : <span className="flex h-20 w-20 items-center justify-center rounded-md bg-slate-50 text-slate-400"><Upload size={22} /></span>}
            <span className="text-sm text-slate-600">{cargando ? 'Procesando imagen…' : p.comprobante ? 'Cambiar imagen' : 'Subir la captura del pago'}
              <span className="block text-xs text-slate-400">JPG o PNG. Se reduce automáticamente.</span></span>
            <input type="file" accept="image/*" className="hidden" onChange={(e) => subir(e.target.files?.[0])} />
          </label>
          {!p.comprobante && p.medio !== 'Efectivo' && <p className="mt-1 flex items-center gap-1 text-xs text-amber-700"><AlertTriangle size={12} /> Se recomienda adjuntar la captura para la conciliación.</p>}
        </div>
        {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
      </div>
    </Modal>
  );
}
