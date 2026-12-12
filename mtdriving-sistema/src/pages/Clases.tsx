import { useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Check, X, RotateCcw, AlertTriangle, CheckCircle2, Trash2 } from 'lucide-react';
import { useStore } from '../data/store';
import { nuevoId } from '../data/repositorio';
import type { Clase } from '../types';
import { addDays, hoy, inicioSemana, fmtFecha, fmtDiaCorto, fmtDiaLargo } from '../lib/fechas';
import { horasInscripcion, inscripcionesDe } from '../lib/reglas';
import { clasesCoincidentes, ocupacionTurno, validarClase, type NuevaClase } from '../lib/agenda';
import { Badge, Button, Card, Field, Modal, PageHeader, Tabs, inputCls, useToast, SoloLectura, cx } from '../components/ui';

const TONO = { programada: 'blue', realizada: 'green', falta: 'red', reprogramada: 'slate' } as const;

export default function Clases() {
  const { db, guardarClases, guardando, puede } = useStore();
  const editable = puede('clases') === 'completo';
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [vista, setVista] = useState<'dia' | 'semana'>('dia');
  const [fecha, setFecha] = useState(hoy());
  const [nueva, setNueva] = useState<NuevaClase | null>(() => {
    if (!editable) return null;
    const al = params.get('alumno');
    const inscripcion = opcionesDeClase(db, al ?? '').find((i) => i.id === params.get('inscripcion'));
    return al ? { inscripcionId: inscripcion?.id ?? opcionesDeClase(db, al)[0]?.id ?? '', fecha: hoy(), hora: db.config.horas[0], alumnoId: al, instructorId: db.instructores.find((i) => i.activo)?.id ?? '', motoId: '' } : null;
  });
  const [reprog, setReprog] = useState<Clase | null>(null);

  const delDia = (f: string) => db.clases.filter((c) => c.fecha === f && c.estado !== 'reprogramada');
  const alumno = (id: string) => db.alumnos.find((a) => a.id === id);
  const inst = (id: string) => db.instructores.find((a) => a.id === id)?.nombre ?? '—';
  const moto = (id: string) => db.motos.find((a) => a.id === id);

  const abrir = (h?: string, f = fecha) => setNueva({ fecha: f, hora: h ?? db.config.horas[0], alumnoId: '', inscripcionId: '', instructorId: db.instructores.find((i) => i.activo)?.id ?? '', motoId: '' });
  const cerrar = () => { setNueva(null); setReprog(null); if (params.get('alumno')) setParams({}); };

  const marcar = async (c: Clase, estado: Clase['estado']) => {
    try {
      await guardarClases((clases) => clases.map((x) => (x.id === c.id ? { ...x, estado } : x)));
      toast(estado === 'realizada' ? 'Asistencia registrada: se descontó 1 hora al alumno.' : estado === 'falta' ? 'Falta registrada.' : 'Estado actualizado.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo actualizar la clase.', 'error');
    }
  };
  const eliminar = async (c: Clase) => {
    if (!confirm('¿Eliminar esta clase programada?')) return;
    try {
      await guardarClases((clases) => clases.filter((x) => x.id !== c.id));
      toast('Clase eliminada.');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo eliminar la clase.', 'error');
    }
  };

  const lunes = inicioSemana(fecha);
  const semana = Array.from({ length: 7 }, (_, i) => addDays(lunes, i));
  const paso = vista === 'dia' ? 1 : 7;

  return (
    <>
      <PageHeader title="Clases y horarios" subtitle={`Agenda con control de cupo (máx. ${db.config.cupoPorHora} por hora), instructores y motos.`}
        actions={editable ? <Button icon={<Plus size={16} />} onClick={() => abrir()}>Programar clase</Button> : <SoloLectura />} />

      <Card className="mb-4 flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setFecha(addDays(fecha, -paso))} aria-label="Anterior"><ChevronLeft size={16} /></Button>
          <Button variant="secondary" size="sm" onClick={() => setFecha(hoy())}>Hoy</Button>
          <Button variant="secondary" size="sm" onClick={() => setFecha(addDays(fecha, paso))} aria-label="Siguiente"><ChevronRight size={16} /></Button>
          <input type="date" className={inputCls + ' w-40! py-1.5'} value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} />
          <span className="hidden whitespace-nowrap text-sm font-semibold text-slate-800 first-letter:uppercase md:inline-block">
            {vista === 'dia' ? fmtDiaLargo(fecha) : `Semana del ${fmtDiaCorto(lunes)} al ${fmtDiaCorto(addDays(lunes, 6))}`}
          </span>
        </div>
        <Tabs value={vista} onChange={setVista} items={[{ value: 'dia', label: 'Día' }, { value: 'semana', label: 'Semana' }]} />
      </Card>

      {vista === 'dia' ? (
        <div className="space-y-3">
          {db.config.horas.map((h) => {
            const cs = delDia(fecha).filter((c) => c.hora === h);
            const ocupados = ocupacionTurno(clasesCoincidentes(db.clases, fecha, h), h);
            const lleno = ocupados >= db.config.cupoPorHora;
            return (
              <Card key={h} className="flex flex-col sm:flex-row">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 sm:w-40 sm:flex-col sm:items-start sm:justify-center sm:border-b-0 sm:border-r">
                  <span className="font-mono text-lg font-bold text-slate-900">{h}</span>
                  <span className={cx('text-xs font-medium', lleno ? 'text-red-600' : ocupados ? 'text-amber-600' : 'text-emerald-600')}>
                    {ocupados}/{db.config.cupoPorHora} {lleno ? '· lleno' : 'cupos'}
                  </span>
                </div>
                <div className="flex flex-1 flex-wrap items-center gap-2 p-3">
                  {cs.map((c) => {
                    const a = alumno(c.alumnoId);
                    const i = db.inscripciones.find((x) => x.id === c.inscripcionId);
                    return (
                      <div key={c.id} className="min-w-56 flex-1 rounded-lg border border-slate-200 bg-slate-50/50 p-3 sm:max-w-xs">
                        <div className="flex items-start justify-between gap-2">
                          <button className="text-left text-sm font-semibold text-slate-900 hover:text-blue-700" onClick={() => navigate(`/alumnos/${c.alumnoId}`)}>{a?.nombres}</button>
                          <Badge tone={TONO[c.estado]}>{c.estado}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{inst(c.instructorId)}</p>
                        <p className="text-xs text-slate-500">{moto(c.motoId)?.modelo} · {moto(c.motoId)?.placa}</p>
                        {i && <p className="text-xs text-slate-500">{i.nombrePaquete} · {horasInscripcion(db, i).disponibles} h libres</p>}
                        {editable && c.estado === 'programada' && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            <Button size="sm" variant="success" icon={<Check size={13} />} disabled={guardando} onClick={() => marcar(c, 'realizada')}>Realizada</Button>
                            <Button size="sm" variant="secondary" icon={<X size={13} />} disabled={guardando} onClick={() => marcar(c, 'falta')}>Falta</Button>
                            <Button size="sm" variant="secondary" icon={<RotateCcw size={13} />} onClick={() => { setReprog(c); setNueva({ fecha: addDays(c.fecha, 1), hora: c.hora, alumnoId: c.alumnoId, inscripcionId: c.inscripcionId, instructorId: c.instructorId, motoId: c.motoId }); }}>Reprogramar</Button>
                            <button title="Eliminar" disabled={guardando} onClick={() => eliminar(c)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={14} /></button>
                          </div>
                        )}
                        {editable && c.estado !== 'programada' && (
                          <button className="mt-2 text-xs text-slate-500 underline hover:text-slate-800" onClick={() => marcar(c, 'programada')}>Deshacer</button>
                        )}
                      </div>
                    );
                  })}
                  {editable && !lleno && (
                    <button onClick={() => abrir(h)} className="flex min-h-20 min-w-32 items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-200 px-4 text-sm text-slate-400 hover:border-blue-400 hover:text-blue-600">
                      <Plus size={16} /> Agregar
                    </button>
                  )}
                  {!cs.length && !editable && <span className="text-sm text-slate-400">Libre</span>}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-20 border-b border-slate-200 p-2 text-xs text-slate-500">Hora</th>
                {semana.map((d) => (
                  <th key={d} className={cx('border-b border-slate-200 p-2 text-xs font-semibold capitalize', d === hoy() ? 'text-blue-700' : 'text-slate-600')}>
                    <button onClick={() => { setFecha(d); setVista('dia'); }} className="hover:underline">{fmtDiaCorto(d)}</button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {db.config.horas.map((h) => (
                <tr key={h}>
                  <td className="border-b border-slate-100 p-2 text-center font-mono text-xs font-semibold text-slate-600">{h}</td>
                  {semana.map((d) => {
                    const n = ocupacionTurno(clasesCoincidentes(db.clases, d, h), h);
                    const pct = n / db.config.cupoPorHora;
                    return (
                      <td key={d} className="border-b border-l border-slate-100 p-1">
                        <button onClick={() => { setFecha(d); setVista('dia'); }}
                          className={cx('h-11 w-full rounded-md text-xs font-semibold transition hover:ring-2 hover:ring-blue-400',
                            n === 0 ? 'bg-slate-50 text-slate-300' : pct >= 1 ? 'bg-red-100 text-red-700' : pct >= 0.6 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800')}>
                          {n ? `${n}/${db.config.cupoPorHora}` : '—'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap gap-4 p-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-emerald-100" /> Con cupo</span>
            <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-amber-100" /> Casi lleno</span>
            <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-red-100" /> Lleno</span>
            <span>Haga clic en una celda para ver el detalle del día.</span>
          </div>
        </Card>
      )}

      {editable && nueva && (
        <ProgramarModal inicial={nueva} reprogramando={reprog} onClose={cerrar}
          onSaved={(f) => { setFecha(f); setVista('dia'); }} />
      )}
    </>
  );
}

function opcionesDeClase(db: Parameters<typeof inscripcionesDe>[0], alumnoId: string, reprogramando?: Clase | null) {
  return inscripcionesDe(db, alumnoId).filter((i) =>
    reprogramando ? i.id === reprogramando.inscripcionId : horasInscripcion(db, i).disponibles > 0);
}

function ProgramarModal({ inicial, reprogramando, onClose, onSaved }:
  { inicial: NuevaClase; reprogramando: Clase | null; onClose: () => void; onSaved: (fecha: string) => void }) {
  const { db, guardarClases, guardando } = useStore();
  const toast = useToast();
  const [errorGuardado, setErrorGuardado] = useState('');
  const [c, setC] = useState<NuevaClase>(inicial);
  const errores = useMemo(() => validarClase(db, c, reprogramando?.id), [db, c, reprogramando]);
  const opciones = opcionesDeClase(db, c.alumnoId, reprogramando);
  const alumnos = db.alumnos.filter((a) => a.id === c.alumnoId || (a.activo && opcionesDeClase(db, a.id).length > 0))
    .sort((a, b) => a.nombres.localeCompare(b.nombres));
  const ocupadas = clasesCoincidentes(db.clases, c.fecha, c.hora, reprogramando?.id);

  const guardar = async () => {
    if (errores.length || guardando) return;
    setErrorGuardado('');
    try {
      await guardarClases((clases) => [
        ...clases.map((x) => x.id === reprogramando?.id ? { ...x, estado: 'reprogramada' as const } : x),
        { id: nuevoId('c'), ...c, estado: 'programada' },
      ]);
      toast(reprogramando ? 'Clase reprogramada.' : 'Clase programada sin cruces.');
      onSaved(c.fecha);
      onClose();
    } catch (error) {
      setErrorGuardado(error instanceof Error ? error.message : 'No se pudo guardar la clase.');
    }
  };

  return (
    <Modal open onClose={() => { if (!guardando) onClose(); }} title={reprogramando ? 'Reprogramar clase' : 'Programar clase'}
      footer={<><Button variant="secondary" onClick={onClose} disabled={guardando}>Cancelar</Button><Button onClick={guardar} disabled={guardando || errores.length > 0}>{guardando ? 'Guardando…' : 'Guardar clase'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Alumno" className="sm:col-span-2" hint="Solo se listan alumnos activos con horas disponibles">
          <select className={inputCls} value={c.alumnoId} onChange={(e) => {
            const alumnoId = e.target.value;
            setC({ ...c, alumnoId, inscripcionId: opcionesDeClase(db, alumnoId)[0]?.id ?? '' });
          }} disabled={!!reprogramando}>
            <option value="">Seleccione…</option>
            {alumnos.map((a) => <option key={a.id} value={a.id}>{a.nombres}</option>)}
          </select>
        </Field>
        <Field label="Inscripción" className="sm:col-span-2">
          <select className={inputCls} value={c.inscripcionId} disabled={!!reprogramando || !c.alumnoId}
            onChange={(e) => setC({ ...c, inscripcionId: e.target.value })}>
            <option value="">Seleccione…</option>
            {opciones.map((i) => <option key={i.id} value={i.id}>
              {i.nombrePaquete} · {fmtFecha(i.fechaInscripcion)} · {horasInscripcion(db, i, reprogramando?.id).disponibles} h libres
            </option>)}
          </select>
        </Field>
        <Field label="Fecha"><input type="date" className={inputCls} value={c.fecha} onChange={(e) => setC({ ...c, fecha: e.target.value })} /></Field>
        <Field label="Hora" hint={`${ocupacionTurno(ocupadas, c.hora)}/${db.config.cupoPorHora} cupos ocupados`}>
          <select className={inputCls} value={c.hora} onChange={(e) => setC({ ...c, hora: e.target.value })}>
            {db.config.horas.map((h) => {
              const n = ocupacionTurno(clasesCoincidentes(db.clases, c.fecha, h, reprogramando?.id), h);
              return <option key={h} value={h}>{h} ({n}/{db.config.cupoPorHora})</option>;
            })}
          </select>
        </Field>
        <Field label="Instructor">
          <select className={inputCls} value={c.instructorId} onChange={(e) => setC({ ...c, instructorId: e.target.value })}>
            <option value="">Seleccione…</option>
            {db.instructores.filter((i) => i.activo).map((i) => {
              const n = ocupacionTurno(ocupadas.filter((x) => x.instructorId === i.id), c.hora);
              return <option key={i.id} value={i.id}>{i.nombre} ({n}/{db.config.alumnosPorInstructor})</option>;
            })}
          </select>
        </Field>
        <Field label="Moto">
          <select className={inputCls} value={c.motoId} onChange={(e) => setC({ ...c, motoId: e.target.value })}>
            <option value="">Seleccione…</option>
            {db.motos.map((m) => {
              const ocupada = ocupadas.some((x) => x.motoId === m.id);
              return <option key={m.id} value={m.id}>{m.placa} · {m.modelo}{m.estado === 'mantenimiento' ? ' (en taller)' : ocupada ? ' (ocupada)' : ''}</option>;
            })}
          </select>
        </Field>
      </div>
      {errorGuardado && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{errorGuardado}</p>}
      <div className={cx('mt-4 rounded-lg p-3 text-sm', errores.length ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-800')}>
        {errores.length ? (
          <ul className="space-y-1">{errores.map((e) => <li key={e} className="flex gap-2"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{e}</li>)}</ul>
        ) : (
          <p className="flex items-center gap-2"><CheckCircle2 size={16} /> Turno disponible según la agenda cargada.</p>
        )}
      </div>
    </Modal>
  );
}
