import { useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, ImageIcon, Upload, Ban, History, Smartphone, Banknote, Landmark, AlertTriangle, Wallet } from 'lucide-react';
import { useStore } from '../data/store';
import { comprimirImagen, nuevoId } from '../data/repositorio';
import type { EventoPago, MedioPago, Pago, Usuario } from '../types';
import { hoy, fmtFecha, soles, mesDe, nombreMes, ultimosMeses, fmtDiaLargo } from '../lib/fechas';
import { cajaPorMedio, inscripcionesDe, operacionDuplicada, precioContratado, pagoVigente, saldo, saldoInscripcion, totalPagado } from '../lib/reglas';
import { Badge, Button, Card, CardHeader, Empty, Field, Modal, PageHeader, SearchBox, Table, Tabs, inputCls, tdCls, thCls, useToast, SoloLectura, type Tone } from '../components/ui';

const MEDIOS: MedioPago[] = ['Yape', 'Plin', 'Efectivo', 'Transferencia'];
const medioTone: Record<MedioPago, Tone> = { Yape: 'violet', Plin: 'cyan', Efectivo: 'green', Transferencia: 'blue' };

const formatoEvento = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' });

function fechaDelEvento(fecha: string | null | undefined) {
  if (!fecha) return '';
  const instante = new Date(fecha);
  return Number.isFinite(instante.getTime()) ? formatoEvento.format(instante) : '';
}

function eventoLocal(usuario: Usuario | null): EventoPago {
  return { origen: 'registro', fecha: new Date().toISOString(), usuario: usuario?.nombre ?? null,
    usuarioId: usuario?.id ?? null };
}

function MedioVisual({ medio }: { medio: MedioPago }) {
  const Icono = medio === 'Efectivo' ? Banknote : medio === 'Transferencia' ? Landmark : Smartphone;
  return <Badge tone={medioTone[medio]}><Icono size={13} aria-hidden="true" />{medio}</Badge>;
}

export default function Pagos() {
  const { db, puede } = useStore();
  const nivel = puede('pagos');
  const puedeRegistrar = nivel === 'completo' || nivel === 'parcial';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState<'pagos' | 'caja' | 'deudas'>((params.get('tab') as 'deudas') || 'pagos');
  const [mes, setMes] = useState(mesDe(hoy()));
  const [medio, setMedio] = useState<MedioPago | ''>('');
  const [q, setQ] = useState('');
  const [estado, setEstado] = useState<'' | 'vigente' | 'anulado'>('');
  const [anular, setAnular] = useState<Pago | null>(null);
  const [historial, setHistorial] = useState<Pago | null>(null);
  const [nuevo, setNuevo] = useState<string | null>(() => params.get('alumno'));
  const [img, setImg] = useState<string | null>(null);
  const [cajaDia, setCajaDia] = useState(hoy());

  const nombre = (id: string) => db.alumnos.find((a) => a.id === id)?.nombres ?? '—';
  const delMes = db.pagos.filter((p) => mesDe(p.fecha) === mes);
  const texto = q.trim().toLowerCase();
  const lista = delMes.filter((p) => (!medio || p.medio === medio)
    && (!estado || estado === (pagoVigente(p) ? 'vigente' : 'anulado'))
    && (nombre(p.alumnoId).toLowerCase().includes(texto) || p.operacion.toLowerCase().includes(texto)));
  const vigentes = lista.filter(pagoVigente);
  const deudores = db.alumnos.filter((a) => a.activo && saldo(db, a) > 0).sort((a, b) => saldo(db, b) - saldo(db, a));

  const cajaMes = cajaPorMedio(delMes);
  const pagosDia = db.pagos.filter((p) => p.fecha === cajaDia && pagoVigente(p));
  const cajaD = cajaPorMedio(pagosDia);

  return (
    <>
      <PageHeader title="Pagos" subtitle="Consulta cobros, comprobantes, anulaciones y saldos de alumnos."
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
            <select className={inputCls + ' w-36!'} value={estado} onChange={(e) => setEstado(e.target.value as typeof estado)} aria-label="Estado del pago">
              <option value="">Todos los estados</option>
              <option value="vigente">Vigentes</option>
              <option value="anulado">Anulados</option>
            </select>
            <SearchBox value={q} onChange={setQ} placeholder="Alumno o N.° de operación" />
          </>}
        </div>
      )}

      {tab === 'pagos' && (
        <Card>
          <Table head={<><th className={thCls}>Fecha</th><th className={thCls}>Alumno</th><th className={thCls}>Medio</th><th className={thCls}>N.° operación</th><th className={thCls + ' text-right'}>Monto</th><th className={thCls}>Estado</th><th className={thCls}>Comprobante</th><th className={thCls}>Acciones</th></>}>
            {lista.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/60">
                <td className={tdCls + ' whitespace-nowrap text-xs'}>{fmtFecha(p.fecha)}</td>
                <td className={tdCls}><button className="font-medium text-slate-900 hover:text-blue-700" onClick={() => navigate(`/alumnos/${p.alumnoId}`)}>{nombre(p.alumnoId)}</button><p className="text-xs text-muted">{db.inscripciones.find((i) => i.id === p.inscripcionId)?.nombrePaquete}</p></td>
                <td className={tdCls}><MedioVisual medio={p.medio} /></td>
                <td className={tdCls + ' font-mono text-xs'}>{p.operacion || '—'}</td>
                <td className={tdCls + ' text-right font-semibold text-slate-900'}>{soles(p.monto)}</td>
                <td className={tdCls}><Badge tone={p.anulacion ? 'red' : 'green'}>{p.anulacion ? 'Anulado' : 'Vigente'}</Badge></td>
                <td className={tdCls}>{p.comprobante
                  ? <button onClick={() => setImg(p.comprobante!)} className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"><ImageIcon size={14} /> Ver</button>
                  : <span className="text-xs text-slate-400">Sin imagen</span>}</td>
                <td className={tdCls}>
                  <div className="flex gap-2 whitespace-nowrap">
                    <Button variant="ghost" size="sm" icon={<History size={15} />} onClick={() => setHistorial(p)}>Historial</Button>
                    {nivel === 'completo' && !p.anulacion && <Button variant="danger" size="sm" icon={<Ban size={15} />}
                      onClick={() => setAnular(p)}>Anular</Button>}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
          {!lista.length && <Empty text="No hay pagos con esos filtros." />}
          <div className="flex justify-between border-t border-slate-100 px-4 py-3 text-sm">
            <span className="text-slate-500">{vigentes.length} vigentes · {lista.length - vigentes.length} anulados</span>
            <span className="font-semibold text-slate-900">Total vigente · {soles(vigentes.reduce((s, p) => s + p.monto, 0))}</span>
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
            <CajaTabla caja={cajaMes} n={delMes.filter(pagoVigente).length} />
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

      {nuevo !== null && <PagoModal alumnoInicial={nuevo} inscripcionInicial={params.get('inscripcion') ?? ''}
        onClose={() => { setNuevo(null); if (params.get('alumno')) setParams({}); }} />}
      {anular && <AnularPago pago={anular} alumno={nombre(anular.alumnoId)} onClose={() => setAnular(null)} />}
      {historial && <HistorialPago pago={historial} onClose={() => setHistorial(null)} />}
      <Modal open={!!img} onClose={() => setImg(null)} title="Comprobante de pago">{img && <img src={img} alt="Comprobante" className="mx-auto max-h-[70vh] rounded-lg" />}</Modal>
    </>
  );
}

function HistorialPago({ pago, onClose }: { pago: Pago; onClose: () => void }) {
  const registro = pago.registro;
  const anulacion = pago.anulacion;
  return (
    <Modal open onClose={onClose} title="Historial del pago">
      <p className="mb-4 font-medium">{soles(pago.monto)} · {pago.medio} · {fmtFecha(pago.fecha)}</p>
      <ol className="divide-y divide-line">
        <li className="py-3">
          <p className="font-medium">{registro?.origen === 'importacion' ? 'Pago importado' : 'Pago registrado'}</p>
          <p className="mt-1 text-sm text-muted">
            {registro?.usuario || pago.registradoPor || 'Usuario sin identificar'}
            {registro?.fecha ? ` · ${fechaDelEvento(registro.fecha)}` : ' · Registro anterior a la bitácora'}
          </p>
        </li>
        {anulacion && <li className="py-3">
          <p className="font-medium">{anulacion.origen === 'importacion' ? 'Anulación importada' : 'Pago anulado'}</p>
          <p className="mt-1 text-sm text-muted">
            {anulacion.usuario || 'Usuario sin identificar'}
            {anulacion.fecha && ` · ${fechaDelEvento(anulacion.fecha)}`}
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{anulacion.motivo}</p>
        </li>}
      </ol>
    </Modal>
  );
}

function AnularPago({ pago, alumno, onClose }: { pago: Pago; alumno: string; onClose: () => void }) {
  const { guardarPagos, guardando, usuario } = useStore();
  const toast = useToast();
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const cerrar = () => { if (!guardando) onClose(); };

  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const detalle = motivo.trim();
    if (detalle.length < 5) return setError('El motivo debe tener al menos 5 caracteres.');
    setError('');
    try {
      await guardarPagos((pagos) => pagos.map((p) => p.id === pago.id
        ? { ...p, anulacion: { ...eventoLocal(usuario), motivo: detalle } } : p));
      toast('Pago anulado. El saldo y la caja se actualizaron.');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo anular el pago.');
    }
  }

  return (
    <Modal open onClose={cerrar} title="Anular pago">
      <p className="mb-4 text-sm text-muted">{alumno} · {soles(pago.monto)} · {pago.medio}</p>
      <form className="space-y-4" onSubmit={guardar}>
        <Field label="Motivo de anulación" hint="El motivo quedará en el historial.">
          <textarea className={inputCls} value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3}
            minLength={5} maxLength={300} required autoFocus />
        </Field>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={guardando} onClick={cerrar}>Cancelar</Button>
          <Button type="submit" variant="danger" disabled={guardando}>{guardando ? 'Guardando…' : 'Confirmar anulación'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function CajaTabla({ caja, n }: { caja: Record<string, number>; n: number }) {
  const total = Object.values(caja).reduce((s, x) => s + x, 0);
  return (
    <div className="p-5">
      {MEDIOS.map((m) => (
        <div key={m} className="flex items-center justify-between border-b border-slate-100 py-2.5 text-sm">
          <MedioVisual medio={m} />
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

function PagoModal({ alumnoInicial, inscripcionInicial, onClose }: { alumnoInicial: string; inscripcionInicial: string; onClose: () => void }) {
  const { db, guardarPagos, guardando, usuario } = useStore();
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
      medio: 'Yape', operacion: '', fecha: hoy(), registradoPor: usuario?.nombre ?? '' };
  });
  const [err, setErr] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const inscripciones = inscripcionesDe(db, p.alumnoId);
  const inscripcion = inscripciones.find((i) => i.id === p.inscripcionId);
  const dup = operacionDuplicada(db, p.operacion);

  const guardar = async () => {
    if (!p.alumnoId) return setErr('Seleccione el alumno.');
    if (!inscripcion) return setErr('Seleccione la inscripción para este pago.');
    if (!Number.isFinite(p.monto) || p.monto < 0.01) return setErr('El monto debe ser mayor que cero.');
    if (p.medio !== 'Efectivo' && !p.operacion.trim()) return setErr('Ingrese el número de operación del comprobante.');
    if (dup) return setErr('Ese número de operación ya fue registrado. Posible pago duplicado.');
    const pago = { ...p, monto: Math.round(p.monto * 100) / 100, operacion: p.operacion.trim(),
      id: nuevoId('pg'), registro: eventoLocal(usuario) };
    try {
      await guardarPagos((pagos) => [pago, ...pagos]);
      toast(`Pago de ${soles(pago.monto)} registrado.`);
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'No se pudo registrar el pago.');
    }
  };

  const subir = async (f?: File) => {
    if (!f) return;
    setCargando(true);
    try { setP({ ...p, comprobante: await comprimirImagen(f) }); } catch { setErr('No se pudo leer la imagen.'); }
    setCargando(false);
  };

  return (
    <Modal open onClose={() => { if (!guardando) onClose(); }} title="Registrar pago"
      footer={<><Button variant="secondary" onClick={onClose} disabled={guardando}>Cancelar</Button><Button onClick={guardar} disabled={guardando || cargando} icon={<Wallet size={16} />}>Guardar pago</Button></>}>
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
        <Field label="Monto (S/)"><input type="number" min={0} step="0.01" className={inputCls} value={p.monto || ''} onChange={(e) => setP({ ...p, monto: Number(e.target.value) })} /></Field>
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
