import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, ArrowLeft, Pencil, CalendarPlus, Wallet, MessageCircle, Power, ImageIcon } from 'lucide-react';
import { useStore } from '../data/store';
import { nuevoId } from '../data/repositorio';
import type { Alumno } from '../types';
import { hoy, fmtFecha, soles } from '../lib/fechas';
import { horasRestantes, horasUsadas, horasProgramadas, saldo, totalPagado, validarDni, prestamosPendientes } from '../lib/reglas';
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
      <PageHeader title="Alumnos" subtitle="Registro único de alumnos con su paquete, avance de horas y saldo."
        actions={editable ? <Button icon={<Plus size={16} />} onClick={() => setForm(nuevoAlumno(db.paquetes[2]?.id ?? db.paquetes[0].id, db))}>Nuevo alumno</Button> : <SoloLectura />} />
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
            const s = saldo(db, a);
            return (
              <tr key={a.id} className="cursor-pointer hover:bg-slate-50/60" onClick={() => navigate(`/alumnos/${a.id}`)}>
                <td className={tdCls}>
                  <p className="font-medium text-slate-900">{a.nombres}</p>
                  <p className="text-xs text-slate-500">{a.telefono} · desde {fmtFecha(a.fechaInscripcion)}</p>
                </td>
                <td className={tdCls + ' font-mono text-xs'}>{a.dni}</td>
                <td className={tdCls + ' text-xs'}>{db.paquetes.find((p) => p.id === a.paqueteId)?.nombre ?? `${a.horasContratadas} h`}</td>
                <td className={tdCls}>
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-24 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-blue-600" style={{ width: `${Math.min(100, (usadas / a.horasContratadas) * 100)}%` }} /></div>
                    <span className="text-xs text-slate-600">{usadas}/{a.horasContratadas} h</span>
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

function nuevoAlumno(paqueteId: string, db: { paquetes: { id: string; horas: number; precio: number }[] }): Alumno {
  const p = db.paquetes.find((x) => x.id === paqueteId)!;
  return { id: '', nombres: '', dni: '', telefono: '', fechaInscripcion: hoy(), paqueteId, horasContratadas: p.horas,
    precioTotal: p.precio, activo: true, notas: '' };
}

function AlumnoForm({ alumno, onClose }: { alumno: Alumno; onClose: () => void }) {
  const { db, update } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [a, setA] = useState(alumno);
  const [err, setErr] = useState<string | null>(null);
  const guardar = () => {
    if (!a.nombres.trim()) return setErr('Ingrese los nombres y apellidos.');
    const e = validarDni(db, a.dni, a.id || undefined);
    if (e) return setErr(e);
    if (!/^9\d{8}$/.test(a.telefono)) return setErr('El teléfono debe tener 9 dígitos y empezar con 9.');
    if (a.horasContratadas < 1) return setErr('Las horas contratadas deben ser al menos 1.');
    const id = a.id || nuevoId('a');
    update((d) => ({ ...d, alumnos: a.id ? d.alumnos.map((x) => (x.id === a.id ? a : x)) : [{ ...a, id }, ...d.alumnos] }));
    toast(a.id ? 'Datos del alumno actualizados.' : 'Alumno registrado.');
    onClose();
    if (!a.id) navigate(`/alumnos/${id}`);
  };
  const setPaquete = (id: string) => {
    const p = db.paquetes.find((x) => x.id === id)!;
    setA({ ...a, paqueteId: id, horasContratadas: p.horas, precioTotal: p.precio });
  };
  return (
    <Modal open onClose={onClose} title={a.id ? 'Editar alumno' : 'Nuevo alumno'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombres y apellidos" className="sm:col-span-2"><input className={inputCls} value={a.nombres} autoFocus onChange={(e) => setA({ ...a, nombres: e.target.value })} /></Field>
        <Field label="DNI" hint="8 dígitos, no se puede repetir"><input className={inputCls} inputMode="numeric" maxLength={8} value={a.dni} onChange={(e) => setA({ ...a, dni: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Teléfono"><input className={inputCls} inputMode="numeric" maxLength={9} value={a.telefono} onChange={(e) => setA({ ...a, telefono: e.target.value.replace(/\D/g, '') })} placeholder="9XXXXXXXX" /></Field>
        <Field label="Paquete" className="sm:col-span-2">
          <select className={inputCls} value={a.paqueteId} onChange={(e) => setPaquete(e.target.value)}>{db.paquetes.map((p) => <option key={p.id} value={p.id}>{p.nombre} · S/ {p.precio}</option>)}</select>
        </Field>
        <Field label="Horas contratadas"><input type="number" min={1} className={inputCls} value={a.horasContratadas} onChange={(e) => setA({ ...a, horasContratadas: Number(e.target.value) })} /></Field>
        <Field label="Precio total (S/)" hint="Puede ajustarse si hay descuento"><input type="number" min={0} className={inputCls} value={a.precioTotal} onChange={(e) => setA({ ...a, precioTotal: Number(e.target.value) })} /></Field>
        <Field label="Fecha de inscripción"><input type="date" className={inputCls} value={a.fechaInscripcion} onChange={(e) => setA({ ...a, fechaInscripcion: e.target.value })} /></Field>
        <Field label="Notas" className="sm:col-span-2"><textarea rows={2} className={inputCls} value={a.notas} onChange={(e) => setA({ ...a, notas: e.target.value })} /></Field>
        {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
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
  const [img, setImg] = useState<string | null>(null);
  const a = db.alumnos.find((x) => x.id === id);
  if (!a) return <Card className="p-8"><Empty text="El alumno no existe." /><div className="text-center"><Link to="/alumnos" className="text-sm text-blue-700">Volver</Link></div></Card>;

  const editable = puede('alumnos') === 'completo';
  const clases = db.clases.filter((c) => c.alumnoId === a.id).sort((x, y) => (y.fecha + y.hora).localeCompare(x.fecha + x.hora));
  const pagos = db.pagos.filter((p) => p.alumnoId === a.id);
  const prestamos = prestamosPendientes(db).filter((p) => p.alumnoId === a.id);
  const s = saldo(db, a);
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
          {editable && <Button variant="secondary" icon={<Pencil size={16} />} onClick={() => setEdit(true)}>Editar</Button>}
          {editable && <Button variant="ghost" icon={<Power size={16} />} onClick={toggle}>{a.activo ? 'Desactivar' : 'Reactivar'}</Button>}
        </>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Horas restantes" value={`${horasRestantes(db, a)} h`} icon={<CalendarPlus size={20} />} hint={`${horasUsadas(db, a.id)} usadas de ${a.horasContratadas} · ${horasProgramadas(db, a.id)} programadas`} />
        <StatCard label="Paquete" value={`${a.horasContratadas} h`} tone="violet" icon={<CalendarPlus size={20} />} hint={db.paquetes.find((p) => p.id === a.paqueteId)?.nombre} />
        <StatCard label="Total pagado" value={soles(totalPagado(db, a.id))} tone="green" icon={<Wallet size={20} />} hint={`Precio total ${soles(a.precioTotal)}`} />
        <StatCard label="Saldo pendiente" value={soles(s)} tone={s > 0 ? 'amber' : 'green'} icon={<Wallet size={20} />} hint={s > 0 ? 'Debe regularizar' : 'Sin deuda'} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader title="Historial de clases" subtitle={`${clases.length} registro(s)`} />
          <Table head={<><th className={thCls}>Fecha</th><th className={thCls}>Hora</th><th className={thCls}>Instructor</th><th className={thCls}>Moto</th><th className={thCls}>Estado</th></>}>
            {clases.map((c) => (
              <tr key={c.id}>
                <td className={tdCls + ' whitespace-nowrap'}>{fmtFecha(c.fecha)}</td>
                <td className={tdCls + ' font-mono text-xs'}>{c.hora}</td>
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
                    <p className="font-medium text-slate-800">{soles(p.monto)} <span className="font-normal text-slate-500">· {p.medio}</span></p>
                    <p className="text-xs text-slate-500">{fmtFecha(p.fecha)}{p.operacion && ` · Op. ${p.operacion}`}</p>
                  </div>
                  {p.comprobante && <button onClick={() => setImg(p.comprobante!)} className="rounded-lg p-1.5 text-blue-700 hover:bg-blue-50" title="Ver comprobante"><ImageIcon size={16} /></button>}
                </li>
              ))}
              {!pagos.length && <Empty text="Sin pagos registrados." />}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Accesorios prestados" />
            <ul className="divide-y divide-slate-100">
              {prestamos.map((p) => (
                <li key={p.accesorioId} className="px-5 py-2.5 text-sm text-slate-700">{p.cantidad} × {db.accesorios.find((x) => x.id === p.accesorioId)?.nombre}</li>
              ))}
              {!prestamos.length && <Empty text="No tiene accesorios pendientes de devolución." />}
            </ul>
          </Card>
          {a.notas && <Card className="p-5 text-sm text-slate-600"><p className="mb-1 text-xs font-semibold text-slate-500">Notas</p>{a.notas}</Card>}
        </div>
      </div>
      {edit && <AlumnoForm alumno={a} onClose={() => setEdit(false)} />}
      <Modal open={!!img} onClose={() => setImg(null)} title="Comprobante de pago">{img && <img src={img} alt="Comprobante" className="mx-auto max-h-[70vh] rounded-lg" />}</Modal>
    </>
  );
}
