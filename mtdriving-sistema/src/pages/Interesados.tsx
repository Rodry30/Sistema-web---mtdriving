import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, MessageCircle, UserCheck, Pencil, Trash2 } from 'lucide-react';
import { useStore } from '../data/store';
import { nuevoId } from '../data/repositorio';
import type { Canal, EstadoInteresado, Interesado } from '../types';
import { hoy, fmtFecha } from '../lib/fechas';
import { validarDni } from '../lib/reglas';
import { Badge, Button, Card, Empty, Field, Modal, PageHeader, SearchBox, Table, Tabs, inputCls, tdCls, thCls, useToast, SoloLectura, type Tone } from '../components/ui';

export const ESTADOS: { value: EstadoInteresado; label: string; tone: Tone }[] = [
  { value: 'nuevo', label: 'Nuevo', tone: 'blue' },
  { value: 'contactado', label: 'Contactado', tone: 'cyan' },
  { value: 'interesado', label: 'Interesado', tone: 'violet' },
  { value: 'inscrito', label: 'Inscrito', tone: 'green' },
  { value: 'descartado', label: 'Descartado', tone: 'slate' },
];
const CANALES: Canal[] = ['TikTok', 'WhatsApp', 'Referido', 'Otro'];
const SERVICIOS = ['Clases desde cero', 'Preparación para examen', 'Repaso de circuito', 'Alquiler de circuito'];
const canalTone: Record<Canal, Tone> = { TikTok: 'red', WhatsApp: 'green', Referido: 'amber', Otro: 'slate' };

export const waLink = (tel: string, texto: string) =>
  `https://wa.me/51${tel.replace(/\D/g, '').slice(-9)}?text=${encodeURIComponent(texto)}`;

const vacio = (): Interesado => ({ id: '', nombre: '', telefono: '', canal: 'TikTok', servicio: SERVICIOS[0], estado: 'nuevo', fecha: hoy(), notas: '' });

export default function Interesados() {
  const { db, update, puede } = useStore();
  const editable = puede('interesados') === 'completo';
  const toast = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState<EstadoInteresado | 'todos'>('todos');
  const [q, setQ] = useState('');
  const [canal, setCanal] = useState<Canal | ''>('');
  const [form, setForm] = useState<Interesado | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [conv, setConv] = useState<Interesado | null>(null);

  const lista = useMemo(() => db.interesados.filter((i) =>
    (tab === 'todos' || i.estado === tab) && (!canal || i.canal === canal) &&
    (i.nombre.toLowerCase().includes(q.toLowerCase()) || i.telefono.includes(q))), [db.interesados, tab, canal, q]);

  const guardar = () => {
    if (!form) return;
    if (!form.nombre.trim()) return setErr('Ingrese el nombre.');
    if (!/^9\d{8}$/.test(form.telefono)) return setErr('El teléfono debe tener 9 dígitos y empezar con 9.');
    update((d) => ({ ...d, interesados: form.id
      ? d.interesados.map((i) => (i.id === form.id ? form : i))
      : [{ ...form, id: nuevoId('l') }, ...d.interesados] }));
    toast(form.id ? 'Interesado actualizado.' : 'Interesado registrado.');
    setForm(null);
  };

  const cambiarEstado = (i: Interesado, estado: EstadoInteresado) => {
    if (estado === 'inscrito' && !i.alumnoId) return setConv(i);
    update((d) => ({ ...d, interesados: d.interesados.map((x) => (x.id === i.id ? { ...x, estado } : x)) }));
  };

  const eliminar = (i: Interesado) => {
    if (!confirm(`¿Eliminar a ${i.nombre} de la lista de interesados?`)) return;
    update((d) => ({ ...d, interesados: d.interesados.filter((x) => x.id !== i.id) }));
    toast('Interesado eliminado.');
  };

  const cuenta = (e: EstadoInteresado) => db.interesados.filter((i) => i.estado === e).length;

  return (
    <>
      <PageHeader title="Interesados" subtitle="Personas que consultaron por TikTok o WhatsApp: seguimiento hasta su inscripción."
        actions={editable ? <Button icon={<Plus size={16} />} onClick={() => { setErr(null); setForm(vacio()); }}>Nuevo interesado</Button> : <SoloLectura />} />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {ESTADOS.map((e) => (
          <button key={e.value} onClick={() => setTab(e.value)}
            className={`rounded-xl border bg-white p-3 text-left shadow-sm transition hover:border-blue-400 ${tab === e.value ? 'border-blue-600 ring-2 ring-blue-600/15' : 'border-slate-200'}`}>
            <p className="text-xs text-slate-500">{e.label}</p>
            <p className="text-xl font-bold text-slate-900">{cuenta(e.value)}</p>
          </button>
        ))}
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <Tabs value={tab} onChange={setTab} items={[{ value: 'todos', label: 'Todos', count: db.interesados.length }, ...ESTADOS.map((e) => ({ value: e.value, label: e.label }))]} />
          <div className="flex gap-2">
            <select className={inputCls + ' w-36!'} value={canal} onChange={(e) => setCanal(e.target.value as Canal | '')} aria-label="Filtrar por canal">
              <option value="">Todos los canales</option>
              {CANALES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre o teléfono" />
          </div>
        </div>
        <Table head={<><th className={thCls}>Interesado</th><th className={thCls}>Canal</th><th className={thCls}>Servicio</th><th className={thCls}>Fecha</th><th className={thCls}>Estado</th><th className={thCls + ' text-right'}>Acciones</th></>}>
          {lista.map((i) => {
            const est = ESTADOS.find((e) => e.value === i.estado)!;
            return (
              <tr key={i.id} className="hover:bg-slate-50/60">
                <td className={tdCls}>
                  <p className="font-medium text-slate-900">{i.nombre}</p>
                  <p className="text-xs text-slate-500">{i.telefono}{i.notas && ` · ${i.notas}`}</p>
                </td>
                <td className={tdCls}><Badge tone={canalTone[i.canal]}>{i.canal}</Badge></td>
                <td className={tdCls + ' text-xs'}>{i.servicio}</td>
                <td className={tdCls + ' whitespace-nowrap text-xs'}>{fmtFecha(i.fecha)}</td>
                <td className={tdCls}>
                  {editable && i.estado !== 'inscrito' ? (
                    <select value={i.estado} onChange={(e) => cambiarEstado(i, e.target.value as EstadoInteresado)}
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs" aria-label="Estado">
                      {ESTADOS.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
                    </select>
                  ) : <Badge tone={est.tone}>{est.label}</Badge>}
                </td>
                <td className={tdCls}>
                  <div className="flex justify-end gap-1">
                    <a href={waLink(i.telefono, `Hola ${i.nombre.split(' ')[0]}, te saludamos de MTDRIVING Moto Driving School. ¿Te ayudamos a separar tu clase de manejo?`)}
                      target="_blank" rel="noreferrer" title="Escribir por WhatsApp"
                      className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"><MessageCircle size={16} /></a>
                    {editable && i.estado !== 'inscrito' && i.estado !== 'descartado' && (
                      <Button size="sm" variant="success" icon={<UserCheck size={14} />} onClick={() => setConv(i)}>Inscribir</Button>
                    )}
                    {i.alumnoId && <Button size="sm" variant="secondary" onClick={() => navigate(`/alumnos/${i.alumnoId}`)}>Ver alumno</Button>}
                    {editable && <button title="Editar" onClick={() => { setErr(null); setForm(i); }} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><Pencil size={16} /></button>}
                    {editable && !i.alumnoId && <button title="Eliminar" onClick={() => eliminar(i)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>}
                  </div>
                </td>
              </tr>
            );
          })}
        </Table>
        {!lista.length && <Empty text="No hay interesados con esos filtros." />}
      </Card>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Editar interesado' : 'Nuevo interesado'}
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre completo" className="sm:col-span-2"><input className={inputCls} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} autoFocus /></Field>
            <Field label="Teléfono (WhatsApp)"><input className={inputCls} inputMode="numeric" maxLength={9} value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value.replace(/\D/g, '') })} placeholder="9XXXXXXXX" /></Field>
            <Field label="Canal de origen">
              <select className={inputCls} value={form.canal} onChange={(e) => setForm({ ...form, canal: e.target.value as Canal })}>{CANALES.map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
            <Field label="Servicio de interés">
              <select className={inputCls} value={form.servicio} onChange={(e) => setForm({ ...form, servicio: e.target.value })}>{SERVICIOS.map((c) => <option key={c}>{c}</option>)}</select>
            </Field>
            <Field label="Fecha de contacto"><input type="date" className={inputCls} value={form.fecha} onChange={(e) => setForm({ ...form, fecha: e.target.value })} /></Field>
            <Field label="Notas" className="sm:col-span-2"><textarea className={inputCls} rows={2} value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} placeholder="Ej.: preguntó por horarios del fin de semana" /></Field>
            {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
          </div>
        )}
      </Modal>

      {conv && <ConvertirModal interesado={conv} onClose={() => setConv(null)} />}
    </>
  );
}

function ConvertirModal({ interesado, onClose }: { interesado: Interesado; onClose: () => void }) {
  const { db, update } = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const [dni, setDni] = useState('');
  const [paqueteId, setPaqueteId] = useState(db.paquetes[2]?.id ?? db.paquetes[0].id);
  const [err, setErr] = useState<string | null>(null);
  const paquete = db.paquetes.find((p) => p.id === paqueteId)!;

  const confirmar = () => {
    const e = validarDni(db, dni);
    if (e) return setErr(e);
    const alumnoId = nuevoId('a');
    const fechaInscripcion = hoy();
    update((d) => ({
      ...d,
      alumnos: [{ id: alumnoId, nombres: interesado.nombre, dni, telefono: interesado.telefono, fechaInscripcion,
        activo: true, interesadoId: interesado.id,
        notas: interesado.notas }, ...d.alumnos],
      inscripciones: [{ id: nuevoId('ins'), alumnoId, paqueteId, nombrePaquete: paquete.nombre.trim() || `Paquete ${paquete.id}`,
        fechaInscripcion, horasContratadas: paquete.horas, precioTotal: paquete.precio, principal: true }, ...d.inscripciones],
      interesados: d.interesados.map((i) => (i.id === interesado.id ? { ...i, estado: 'inscrito', alumnoId } : i)),
    }));
    toast(`${interesado.nombre} ahora es alumno.`);
    onClose();
    navigate(`/alumnos/${alumnoId}`);
  };

  return (
    <Modal open onClose={onClose} title="Inscribir como alumno"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button variant="success" onClick={confirmar}>Confirmar inscripción</Button></>}>
      <p className="mb-4 rounded-lg bg-blue-50 p-3 text-sm text-blue-900">
        Se creará el alumno con los datos ya registrados de <b>{interesado.nombre}</b> ({interesado.telefono}). Solo falta el DNI y el paquete.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="DNI" error={err}><input className={inputCls} inputMode="numeric" maxLength={8} value={dni} autoFocus onChange={(e) => { setErr(null); setDni(e.target.value.replace(/\D/g, '')); }} placeholder="8 dígitos" /></Field>
        <Field label="Paquete" hint={`${paquete.horas} h · S/ ${paquete.precio}`}>
          <select className={inputCls} value={paqueteId} onChange={(e) => setPaqueteId(e.target.value)}>{db.paquetes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
        </Field>
      </div>
    </Modal>
  );
}
