import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, ArrowLeft, Pencil, CalendarPlus, Wallet, MessageCircle, Power, ImageIcon } from 'lucide-react';
import { useStore } from '../data/store';
import { nuevoId } from '../data/repositorio';
import type { Alumno, Inscripcion, Paquete } from '../types';
import { hoy, fmtFecha, soles } from '../lib/fechas';
import { horasRestantes, horasUsadas, horasProgramadas, horasInscripcion, inscripcionesDe, precioContratado, saldo, saldoInscripcion, totalPagado, validarDni, prestamosPendientes } from '../lib/reglas';
import { Badge, Button, Card, CardHeader, Empty, Field, Modal, PageHeader, SearchBox, Table, Tabs, inputCls, tdCls, thCls, useToast, SoloLectura, StatCard } from '../components/ui';
import { waLink } from './Interesados';

type Filtro = 'activos' | 'deuda' | 'sinhoras' | 'inactivos' | 'todos';

export default function Alumnos() {
  const { db, puede } = useStore();
  const editable = puede('alumnos') === 'completo';
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [f, setF] = useState<Filtro>('activos');
  const [form, setForm] = useState<Alumno | null>(null);

  const lista = useMemo(() => db.alumnos.filter((a) => {
    const txt = q.toLowerCase();
    if (txt && !a.nombres.toLowerCase().includes(txt) && !a.dni.includes(txt)) return false;
    if (f === 'activos') return a.activo && horasRestantes(db, a) > 0;
    if (f === 'deuda') return a.activo && saldo(db, a) > 0;
    if (f === 'sinhoras') return a.activo && horasRestantes(db, a) <= 0;
    if (f === 'inactivos') return !a.activo;
    return true;
  }), [db, q, f]);

  return (
    <>
      <PageHeader title="Alumnos" subtitle="Consulta los paquetes contratados, el avance de horas y el saldo de cada alumno."
        actions={editable ? <Button icon={<Plus size={16} />} disabled={!db.paquetes.length} onClick={() => setForm(nuevoAlumno())}>Nuevo alumno</Button> : <SoloLectura />} />
      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={f} onChange={setF} items={[
            { value: 'activos', label: 'Con horas' }, { value: 'deuda', label: 'Con deuda' },
            { value: 'sinhoras', label: 'Paquete terminado' }, { value: 'inactivos', label: 'Inactivos' }, { value: 'todos', label: 'Todos', count: db.alumnos.length }]} />
          <SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre o DNI" />
        </div>
        <Table head={<><th className={thCls}>Alumno</th><th className={thCls}>DNI</th><th className={thCls}>Paquete</th><th className={thCls}>Avance de horas</th><th className={thCls}>Saldo</th><th className={thCls}></th></>}>
          {lista.map((a) => {
            const usadas = horasUsadas(db, a.id);
            const inscripciones = inscripcionesDe(db, a.id);
            const contratadas = inscripciones.reduce((sum, i) => sum + i.horasContratadas, 0);
            const s = saldo(db, a);
            return (
              <tr key={a.id} className="cursor-pointer hover:bg-slate-50/60" onClick={() => navigate(`/alumnos/${a.id}`)}>
                <td className={tdCls}>
                  <p className="font-medium text-slate-900">{a.nombres}</p>
                  <p className="text-xs text-slate-500">{a.telefono} · desde {fmtFecha(a.fechaInscripcion)}</p>
                </td>
                <td className={tdCls + ' font-mono text-xs'}>{a.dni}</td>
                <td className={tdCls + ' text-xs'}>{inscripciones.length > 1 ? `${inscripciones.length} inscripciones` : inscripciones[0]?.nombrePaquete}</td>
                <td className={tdCls}>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-24 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-blue-600" style={{ width: `${Math.min(100, (usadas / Math.max(1, contratadas)) * 100)}%` }} /></div>
                    <span className="text-xs text-slate-600">{usadas}/{contratadas} h</span>
                  </div>
                </td>
                <td className={tdCls}>{s > 0 ? <Badge tone="amber">{soles(s)}</Badge> : <Badge tone="green">Pagado</Badge>}</td>
                <td className={tdCls + ' text-right text-xs font-medium text-blue-700'}>Ver ficha →</td>
              </tr>
            );
          })}
        </Table>
        {!lista.length && <Empty text="No se encontraron alumnos." />}
        <p className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">{lista.length} alumno(s)</p>
      </Card>
      {form && <AlumnoForm alumno={form} onClose={() => setForm(null)} />}
    </>
  );
}

function nuevoAlumno(): Alumno {
  return { id: '', nombres: '', dni: '', telefono: '', fechaInscripcion: hoy(), activo: true, notas: '' };
}

type DatosInscripcion = Pick<Inscripcion, 'paqueteId' | 'nombrePaquete' | 'horasContratadas' | 'precioTotal' | 'fechaInscripcion'>;

function datosDePaquete(paquete?: Paquete, fechaInscripcion = hoy()): DatosInscripcion {
  return { paqueteId: paquete?.id ?? '', nombrePaquete: paquete ? paquete.nombre.trim() || `Paquete ${paquete.id}` : '',
    horasContratadas: paquete?.horas ?? 0, precioTotal: paquete?.precio ?? 0, fechaInscripcion };
}

function validarInscripcion(datos: DatosInscripcion, paquetes: Paquete[], desde?: string) {
  if (!paquetes.some((p) => p.id === datos.paqueteId)) return 'Seleccione un paquete.';
  if (!Number.isInteger(datos.horasContratadas) || datos.horasContratadas < 1) return 'Ingrese una cantidad entera de horas, mayor que cero.';
  if (!Number.isFinite(datos.precioTotal) || datos.precioTotal < 0) return 'Ingrese un precio válido.';
  if (!datos.fechaInscripcion || (desde && datos.fechaInscripcion < desde)) return 'Ingrese una fecha de inscripción válida.';
  return null;
}

function CamposInscripcion({ paquetes, datos, onChange, desde }: {
  paquetes: Paquete[]; datos: DatosInscripcion; onChange: (datos: DatosInscripcion) => void; desde?: string;
}) {
  return (
    <>
      <Field label="Paquete" className="sm:col-span-2">
        <select className={inputCls} value={datos.paqueteId} onChange={(e) => onChange(
          datosDePaquete(paquetes.find((p) => p.id === e.target.value), datos.fechaInscripcion),
        )}>
          {paquetes.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {soles(p.precio)}</option>)}
        </select>
      </Field>
      <Field label="Horas contratadas"><input type="number" min={1} step={1} className={inputCls} value={datos.horasContratadas} onChange={(e) => onChange({ ...datos, horasContratadas: Number(e.target.value) })} /></Field>
      <Field label="Precio total (S/)" hint="Puedes ajustar el precio acordado"><input type="number" min={0} step="0.01" className={inputCls} value={datos.precioTotal} onChange={(e) => onChange({ ...datos, precioTotal: Number(e.target.value) })} /></Field>
      <Field label="Fecha de inscripción"><input type="date" min={desde} className={inputCls} value={datos.fechaInscripcion} onChange={(e) => onChange({ ...datos, fechaInscripcion: e.target.value })} /></Field>
    </>
  );
}

function AlumnoForm({ alumno, onClose }: { alumno: Alumno; onClose: () => void }) {
  const { db, update } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [a, setA] = useState(alumno);
  const [datos, setDatos] = useState(() => datosDePaquete(db.paquetes[2] ?? db.paquetes[0]));
  const [err, setErr] = useState<string | null>(null);
  const guardar = () => {
    if (!a.nombres.trim()) return setErr('Ingrese los nombres y apellidos.');
    const e = validarDni(db, a.dni, a.id || undefined);
    if (e) return setErr(e);
    if (!/^9\d{8}$/.test(a.telefono)) return setErr('El teléfono debe tener 9 dígitos y empezar con 9.');
    if (a.id) {
      update((d) => ({ ...d, alumnos: d.alumnos.map((x) => (x.id === a.id ? a : x)) }));
    } else {
      const error = validarInscripcion(datos, db.paquetes);
      if (error) return setErr(error);
      const id = nuevoId('a');
      update((d) => ({ ...d, alumnos: [{ ...a, id, fechaInscripcion: datos.fechaInscripcion }, ...d.alumnos],
        inscripciones: [{ ...datos, precioTotal: Math.round(datos.precioTotal * 100) / 100, id: nuevoId('ins'), alumnoId: id, principal: true }, ...d.inscripciones] }));
      navigate(`/alumnos/${id}`);
    }
    toast(a.id ? 'Datos del alumno actualizados.' : 'Alumno registrado.');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={a.id ? 'Editar alumno' : 'Nuevo alumno'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombres y apellidos" className="sm:col-span-2"><input className={inputCls} value={a.nombres} autoFocus onChange={(e) => setA({ ...a, nombres: e.target.value })} /></Field>
        <Field label="DNI" hint="8 dígitos, no se puede repetir"><input className={inputCls} inputMode="numeric" maxLength={8} value={a.dni} onChange={(e) => setA({ ...a, dni: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Teléfono"><input className={inputCls} inputMode="numeric" maxLength={9} value={a.telefono} onChange={(e) => setA({ ...a, telefono: e.target.value.replace(/\D/g, '') })} placeholder="9XXXXXXXX" /></Field>
        {!a.id && <CamposInscripcion paquetes={db.paquetes} datos={datos} onChange={setDatos} />}
        <Field label="Notas" className="sm:col-span-2"><textarea rows={2} className={inputCls} value={a.notas} onChange={(e) => setA({ ...a, notas: e.target.value })} /></Field>
        {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
      </div>
    </Modal>
  );
}

function ContratarPaquete({ alumno, onClose }: { alumno: Alumno; onClose: () => void }) {
  const { db, update } = useStore();
  const toast = useToast();
  const [datos, setDatos] = useState(() => datosDePaquete(db.paquetes[0]));
  const [error, setError] = useState<string | null>(null);

  function contratar() {
    const mensaje = validarInscripcion(datos, db.paquetes, alumno.fechaInscripcion);
    if (mensaje) return setError(mensaje);
    const inscripcion: Inscripcion = { ...datos, precioTotal: Math.round(datos.precioTotal * 100) / 100, id: nuevoId('ins'), alumnoId: alumno.id, principal: true };
    update((d) => ({ ...d, inscripciones: [inscripcion, ...d.inscripciones.map((i) =>
      i.alumnoId === alumno.id && i.principal ? { ...i, principal: false } : i)] }));
    toast('Nueva inscripción añadida.');
    onClose();
  }

  return (
    <Modal open onClose={onClose} title="Contratar otro paquete"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={contratar}>Guardar inscripción</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <CamposInscripcion paquetes={db.paquetes} datos={datos} onChange={setDatos} desde={alumno.fechaInscripcion} />
        {error && <p role="alert" className="text-sm text-red-600 sm:col-span-2">{error}</p>}
      </div>
    </Modal>
  );
}

export function FichaAlumno() {
  const { id } = useParams();
  const { db, update, puede } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [edit, setEdit] = useState(false);
  const [contratar, setContratar] = useState(false);
  const [img, setImg] = useState<string | null>(null);
  const a = db.alumnos.find((x) => x.id === id);
  if (!a) return <Card className="p-8"><Empty text="El alumno no existe." /><div className="text-center"><Link to="/alumnos" className="text-sm text-blue-700">Volver</Link></div></Card>;

  const editable = puede('alumnos') === 'completo';
  const clases = db.clases.filter((c) => c.alumnoId === a.id).sort((x, y) => (y.fecha + y.hora).localeCompare(x.fecha + x.hora));
  const pagos = db.pagos.filter((p) => p.alumnoId === a.id);
  const puedeVerPrestamos = puede('inventario') !== 'ninguno';
  const prestamos = puedeVerPrestamos ? prestamosPendientes(db).filter((p) => p.alumnoId === a.id) : [];
  const s = saldo(db, a);
  const inscripciones = inscripcionesDe(db, a.id);
  const mostrarPago = puede('pagos') === 'completo' || puede('pagos') === 'parcial';
  const inscripcionDe = (id: string) => inscripciones.find((i) => i.id === id);
  const inst = (i: string) => db.instructores.find((x) => x.id === i)?.nombre ?? '—';
  const moto = (i: string) => db.motos.find((x) => x.id === i);
  const toggle = () => {
    update((d) => ({ ...d, alumnos: d.alumnos.map((x) => (x.id === a.id ? { ...x, activo: !x.activo } : x)) }));
    toast(a.activo ? 'Alumno desactivado.' : 'Alumno reactivado.');
  };
  const tone = { programada: 'blue', realizada: 'green', falta: 'red', reprogramada: 'slate' } as const;

  return (
    <>
      <Link to="/alumnos" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft size={16} /> Alumnos</Link>
      <PageHeader title={a.nombres} subtitle={`DNI ${a.dni} · ${a.telefono} · inscrito el ${fmtFecha(a.fechaInscripcion)}`}
        actions={<>
          {!a.activo && <Badge tone="slate">Inactivo</Badge>}
          <Button variant="secondary" icon={<MessageCircle size={16} />} onClick={() => window.open(waLink(a.telefono, `Hola ${a.nombres.split(' ')[0]}, te escribimos de MTDRIVING.`), '_blank')}>WhatsApp</Button>
          {puede('clases') === 'completo' && a.activo && <Button variant="secondary" icon={<CalendarPlus size={16} />} onClick={() => navigate(`/clases?alumno=${a.id}`)}>Programar clase</Button>}
          {puede('pagos') !== 'ninguno' && puede('pagos') !== 'lectura' && <Button variant="secondary" icon={<Wallet size={16} />} onClick={() => navigate(`/pagos?alumno=${a.id}`)}>Registrar pago</Button>}
          {editable && a.activo && db.paquetes.length > 0 && <Button icon={<Plus size={16} />} onClick={() => setContratar(true)}>Contratar otro paquete</Button>}
          {editable && <Button variant="secondary" icon={<Pencil size={16} />} onClick={() => setEdit(true)}>Editar</Button>}
          {editable && <Button variant="ghost" icon={<Power size={16} />} onClick={toggle}>{a.activo ? 'Desactivar' : 'Reactivar'}</Button>}
        </>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Horas restantes" value={`${horasRestantes(db, a)} h`} icon={<CalendarPlus size={20} />} hint={`${horasUsadas(db, a.id)} usadas totales · ${horasProgramadas(db, a.id)} programadas`} />
        <StatCard label="Inscripciones" value={inscripciones.length} tone="violet" icon={<CalendarPlus size={20} />} hint={inscripciones[0]?.nombrePaquete} />
        <StatCard label="Total pagado" value={soles(totalPagado(db, a.id))} tone="green" icon={<Wallet size={20} />} hint={`Precio total ${soles(precioContratado(db, a.id))}`} />
        <StatCard label="Saldo pendiente" value={soles(s)} tone={s > 0 ? 'amber' : 'green'} icon={<Wallet size={20} />} hint={s > 0 ? 'Debe regularizar' : 'Sin deuda'} />
      </div>

      <Card className="mt-4">
        <CardHeader title="Inscripciones" subtitle="Paquetes contratados e historial" />
        <Table head={<><th className={thCls}>Paquete</th><th className={thCls}>Fecha</th><th className={thCls}>Horas</th><th className={thCls}>Precio</th><th className={thCls}>Saldo</th><th className={thCls}>Acciones</th></>}>
          {inscripciones.map((i) => {
            const horas = horasInscripcion(db, i);
            return (
              <tr key={i.id}>
                <td className={tdCls}><span className="font-medium">{i.nombrePaquete}</span>{i.principal && <span className="ml-2"><Badge tone="violet">Principal</Badge></span>}</td>
                <td className={tdCls + ' whitespace-nowrap'}>{fmtFecha(i.fechaInscripcion)}</td>
                <td className={tdCls + ' whitespace-nowrap'}>{horas.usadas}/{i.horasContratadas} usadas · {horas.disponibles} libres</td>
                <td className={tdCls}>{soles(i.precioTotal)}</td>
                <td className={tdCls}>{soles(saldoInscripcion(db, i))}</td>
                <td className={tdCls}>
                  <div className="flex gap-2 whitespace-nowrap">
                    {puede('clases') === 'completo' && a.activo && horas.disponibles > 0 && (
                      <Button size="sm" variant="secondary" onClick={() => navigate(`/clases?alumno=${a.id}&inscripcion=${i.id}`)}>Programar clase</Button>
                    )}
                    {mostrarPago && <Button size="sm" variant="ghost" onClick={() => navigate(`/pagos?alumno=${a.id}&inscripcion=${i.id}`)}>Registrar pago</Button>}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Historial de clases" subtitle={`${clases.length} registro(s)`} />
          <Table head={<><th className={thCls}>Fecha</th><th className={thCls}>Hora</th><th className={thCls}>Paquete</th><th className={thCls}>Instructor</th><th className={thCls}>Moto</th><th className={thCls}>Estado</th></>}>
            {clases.map((c) => (
              <tr key={c.id}>
                <td className={tdCls + ' whitespace-nowrap'}>{fmtFecha(c.fecha)}</td>
                <td className={tdCls + ' font-mono text-xs'}>{c.hora}</td>
                <td className={tdCls + ' text-xs'}>{inscripcionDe(c.inscripcionId)?.nombrePaquete}</td>
                <td className={tdCls + ' text-xs'}>{inst(c.instructorId)}</td>
                <td className={tdCls + ' text-xs'}>{moto(c.motoId)?.placa}</td>
                <td className={tdCls}><Badge tone={tone[c.estado]}>{c.estado}</Badge></td>
              </tr>
            ))}
          </Table>
          {!clases.length && <Empty text="Aún no tiene clases." />}
        </Card>
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Pagos" subtitle={`${pagos.length} pago(s)`} />
            <ul className="divide-y divide-slate-100">
              {pagos.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <div className="flex-1">
                    <p className="font-medium text-slate-800">{soles(p.monto)} <span className="font-normal text-slate-500">· {p.medio}</span>
                      {p.anulacion && <span className="ml-2"><Badge tone="red">Anulado</Badge></span>}</p>
                    <p className="text-xs text-slate-500">{fmtFecha(p.fecha)} · {inscripcionDe(p.inscripcionId)?.nombrePaquete}{p.operacion && ` · Op. ${p.operacion}`}</p>
                  </div>
                  {p.comprobante && <button onClick={() => setImg(p.comprobante!)} className="rounded-lg p-1.5 text-blue-700 hover:bg-blue-50" title="Ver comprobante"><ImageIcon size={16} /></button>}
                </li>
              ))}
              {!pagos.length && <Empty text="Sin pagos registrados." />}
            </ul>
          </Card>
          {puedeVerPrestamos && <Card>
            <CardHeader title="Accesorios prestados" />
            <ul className="divide-y divide-slate-100">
              {prestamos.map((p) => (
                <li key={p.accesorioId} className="px-5 py-2.5 text-sm text-slate-700">{p.cantidad} × {db.accesorios.find((x) => x.id === p.accesorioId)?.nombre}</li>
              ))}
              {!prestamos.length && <Empty text="No tiene accesorios pendientes de devolución." />}
            </ul>
          </Card>}
          {a.notas && <Card className="p-5 text-sm text-slate-600"><p className="mb-1 text-xs font-semibold text-slate-500">Notas</p>{a.notas}</Card>}
        </div>
      </div>
      {contratar && <ContratarPaquete alumno={a} onClose={() => setContratar(false)} />}
      {edit && <AlumnoForm alumno={a} onClose={() => setEdit(false)} />}
      <Modal open={!!img} onClose={() => setImg(null)} title="Comprobante de pago">{img && <img src={img} alt="Comprobante" className="mx-auto max-h-[70vh] rounded-lg" />}</Modal>
    </>
  );
}
