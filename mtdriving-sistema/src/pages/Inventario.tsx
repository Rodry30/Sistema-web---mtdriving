import { useState } from 'react';
import { Plus, ArrowDownUp, Undo2, Pencil } from 'lucide-react';
import { useStore } from '../data/store';
import { nuevoId } from '../data/repositorio';
import type { Accesorio, Movimiento, TipoMovimiento } from '../types';
import { hoy, fmtFecha } from '../lib/fechas';
import { prestamosPendientes, stockBajo } from '../lib/reglas';
import { Badge, Button, Card, CardHeader, Empty, Field, Modal, PageHeader, Table, inputCls, tdCls, thCls, useToast, type Tone } from '../components/ui';

const TIPOS: { value: TipoMovimiento; label: string; tone: Tone; signo: 1 | -1 }[] = [
  { value: 'prestamo', label: 'Préstamo a alumno', tone: 'violet', signo: -1 },
  { value: 'devolucion', label: 'Devolución', tone: 'cyan', signo: 1 },
  { value: 'entrada', label: 'Entrada (compra)', tone: 'green', signo: 1 },
  { value: 'baja', label: 'Baja (daño o pérdida)', tone: 'red', signo: -1 },
];

export default function Inventario() {
  const { db, update, puede } = useStore();
  const nivel = puede('inventario');
  const completo = nivel === 'completo';
  const toast = useToast();
  const [mov, setMov] = useState<Omit<Movimiento, 'id'> | null>(null);
  const [acc, setAcc] = useState<Accesorio | null>(null);
  const pendientes = prestamosPendientes(db);
  const prestados = (id: string) => pendientes.filter((p) => p.accesorioId === id).reduce((s, p) => s + p.cantidad, 0);
  const nombreAl = (id?: string) => db.alumnos.find((a) => a.id === id)?.nombres ?? '—';
  const nombreAcc = (id: string) => db.accesorios.find((a) => a.id === id)?.nombre ?? '—';

  const devolver = (alumnoId: string, accesorioId: string, cantidad: number) => {
    update((d) => ({
      ...d,
      movimientos: [{ id: nuevoId('mv'), accesorioId, tipo: 'devolucion', cantidad, fecha: hoy(), alumnoId, motivo: 'Devolución al terminar la clase' }, ...d.movimientos],
      accesorios: d.accesorios.map((a) => (a.id === accesorioId ? { ...a, stock: a.stock + cantidad } : a)),
    }));
    toast('Devolución registrada.');
  };

  return (
    <>
      <PageHeader title="Inventario de accesorios" subtitle="Stock de cascos, guantes, protecciones y conos; préstamos por clase y alertas de stock mínimo."
        actions={<>
          {completo && <Button variant="secondary" icon={<Plus size={16} />} onClick={() => setAcc({ id: '', nombre: '', categoria: 'Seguridad', stock: 0, minimo: 1 })}>Nuevo accesorio</Button>}
          <Button icon={<ArrowDownUp size={16} />} onClick={() => setMov({ accesorioId: db.accesorios[0]?.id ?? '', tipo: 'prestamo', cantidad: 1, fecha: hoy(), motivo: '' })}>Registrar movimiento</Button>
        </>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {db.accesorios.map((a) => {
          const bajo = stockBajo(a);
          return (
            <Card key={a.id} className={`p-5 ${bajo ? 'border-amber-300' : ''}`}>
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-slate-900">{a.nombre}</p>
                  <p className="text-xs text-slate-500">{a.categoria}</p>
                </div>
                {bajo ? <Badge tone="amber">Stock bajo</Badge> : <Badge tone="green">En regla</Badge>}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg bg-slate-50 py-2"><p className={`text-xl font-bold ${bajo ? 'text-amber-700' : 'text-slate-900'}`}>{a.stock}</p><p className="text-[11px] text-slate-500">Disponible</p></div>
                <div className="rounded-lg bg-slate-50 py-2"><p className="text-xl font-bold text-slate-900">{prestados(a.id)}</p><p className="text-[11px] text-slate-500">Prestados</p></div>
                <div className="rounded-lg bg-slate-50 py-2"><p className="text-xl font-bold text-slate-900">{a.minimo}</p><p className="text-[11px] text-slate-500">Mínimo</p></div>
              </div>
              <div className="mt-3 flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setMov({ accesorioId: a.id, tipo: 'prestamo', cantidad: 1, fecha: hoy(), motivo: '' })}>Prestar</Button>
                {completo && <Button size="sm" variant="secondary" onClick={() => setMov({ accesorioId: a.id, tipo: 'entrada', cantidad: 1, fecha: hoy(), motivo: '' })}>Entrada</Button>}
                {completo && <Button size="sm" variant="ghost" onClick={() => setMov({ accesorioId: a.id, tipo: 'baja', cantidad: 1, fecha: hoy(), motivo: '' })}>Baja</Button>}
                {completo && <button title="Editar" onClick={() => setAcc(a)} className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"><Pencil size={15} /></button>}
              </div>
            </Card>
          );
        })}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Préstamos pendientes de devolución" subtitle={`${pendientes.length} préstamo(s)`} />
          <Table head={<><th className={thCls}>Alumno</th><th className={thCls}>Accesorio</th><th className={thCls}>Cant.</th><th className={thCls}></th></>}>
            {pendientes.map((p) => (
              <tr key={p.alumnoId + p.accesorioId}>
                <td className={tdCls}>{nombreAl(p.alumnoId)}</td>
                <td className={tdCls + ' text-xs'}>{nombreAcc(p.accesorioId)}</td>
                <td className={tdCls}>{p.cantidad}</td>
                <td className={tdCls + ' text-right'}><Button size="sm" variant="secondary" icon={<Undo2 size={13} />} onClick={() => devolver(p.alumnoId, p.accesorioId, p.cantidad)}>Devolvió</Button></td>
              </tr>
            ))}
          </Table>
          {!pendientes.length && <Empty text="Todos los accesorios fueron devueltos." />}
        </Card>
        <Card>
          <CardHeader title="Últimos movimientos" />
          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
            {db.movimientos.slice(0, 40).map((m) => {
              const t = TIPOS.find((x) => x.value === m.tipo)!;
              return (
                <li key={m.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <Badge tone={t.tone}>{t.label.split(' ')[0]}</Badge>
                  <div className="flex-1">
                    <p className="text-slate-800">{t.signo > 0 ? '+' : '−'}{m.cantidad} {nombreAcc(m.accesorioId)}</p>
                    <p className="text-xs text-slate-500">{fmtFecha(m.fecha)}{m.alumnoId && ` · ${nombreAl(m.alumnoId)}`}{m.motivo && ` · ${m.motivo}`}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {mov && <MovForm inicial={mov} soloPrestamos={!completo} onClose={() => setMov(null)} />}
      {acc && <AccForm inicial={acc} onClose={() => setAcc(null)} />}
    </>
  );
}

function MovForm({ inicial, soloPrestamos, onClose }: { inicial: Omit<Movimiento, 'id'>; soloPrestamos: boolean; onClose: () => void }) {
  const { db, update } = useStore();
  const toast = useToast();
  const [m, setM] = useState(inicial);
  const [err, setErr] = useState<string | null>(null);
  const tipos = TIPOS.filter((t) => !soloPrestamos || t.value === 'prestamo' || t.value === 'devolucion');
  const acc = db.accesorios.find((a) => a.id === m.accesorioId);
  const conAlumno = m.tipo === 'prestamo' || m.tipo === 'devolucion';
  const pendiente = prestamosPendientes(db).find((p) => p.alumnoId === m.alumnoId && p.accesorioId === m.accesorioId)?.cantidad ?? 0;

  const guardar = () => {
    if (!acc) return setErr('Seleccione el accesorio.');
    if (!(m.cantidad > 0)) return setErr('La cantidad debe ser mayor que cero.');
    if (conAlumno && !m.alumnoId) return setErr('Seleccione el alumno.');
    if ((m.tipo === 'prestamo' || m.tipo === 'baja') && m.cantidad > acc.stock) return setErr(`Solo hay ${acc.stock} disponible(s).`);
    if (m.tipo === 'devolucion' && m.cantidad > pendiente) return setErr(`El alumno solo tiene ${pendiente} pendiente(s) de devolución.`);
    if (m.tipo === 'baja' && !m.motivo.trim()) return setErr('Indique el motivo de la baja.');
    const signo = TIPOS.find((t) => t.value === m.tipo)!.signo;
    const nuevoStock = acc.stock + signo * m.cantidad;
    update((d) => ({
      ...d,
      movimientos: [{ ...m, alumnoId: conAlumno ? m.alumnoId : undefined, id: nuevoId('mv') }, ...d.movimientos],
      accesorios: d.accesorios.map((a) => (a.id === acc.id ? { ...a, stock: nuevoStock } : a)),
    }));
    toast(nuevoStock < acc.minimo ? `Movimiento registrado. Atención: ${acc.nombre} quedó por debajo del mínimo.` : 'Movimiento registrado.',
      nuevoStock < acc.minimo ? 'error' : 'ok');
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Registrar movimiento"
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={guardar}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Accesorio" hint={acc ? `Disponible: ${acc.stock} · mínimo ${acc.minimo}` : undefined}>
          <select className={inputCls} value={m.accesorioId} onChange={(e) => setM({ ...m, accesorioId: e.target.value })}>
            {db.accesorios.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
          </select>
        </Field>
        <Field label="Tipo de movimiento">
          <select className={inputCls} value={m.tipo} onChange={(e) => setM({ ...m, tipo: e.target.value as TipoMovimiento })}>
            {tipos.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </Field>
        {conAlumno && (
          <Field label="Alumno" className="sm:col-span-2" hint={m.tipo === 'devolucion' && m.alumnoId ? `Pendiente de devolver: ${pendiente}` : undefined}>
            <select className={inputCls} value={m.alumnoId ?? ''} onChange={(e) => setM({ ...m, alumnoId: e.target.value })}>
              <option value="">Seleccione…</option>
              {db.alumnos.filter((a) => a.activo).sort((a, b) => a.nombres.localeCompare(b.nombres)).map((a) => <option key={a.id} value={a.id}>{a.nombres}</option>)}
            </select>
          </Field>
        )}
        <Field label="Cantidad"><input type="number" min={1} className={inputCls} value={m.cantidad} onChange={(e) => setM({ ...m, cantidad: Number(e.target.value) })} /></Field>
        <Field label="Fecha"><input type="date" className={inputCls} value={m.fecha} onChange={(e) => setM({ ...m, fecha: e.target.value })} /></Field>
        <Field label="Motivo u observación" className="sm:col-span-2"><input className={inputCls} value={m.motivo} onChange={(e) => setM({ ...m, motivo: e.target.value })} placeholder={m.tipo === 'baja' ? 'Ej.: casco con visor roto' : 'Opcional'} /></Field>
        {err && <p className="text-sm text-red-600 sm:col-span-2">{err}</p>}
      </div>
    </Modal>
  );
}

function AccForm({ inicial, onClose }: { inicial: Accesorio; onClose: () => void }) {
  const { update } = useStore();
  const toast = useToast();
  const [a, setA] = useState(inicial);
  const guardar = () => {
    if (!a.nombre.trim()) return;
    update((d) => {
      if (a.id) return { ...d, accesorios: d.accesorios.map((x) => (x.id === a.id ? { ...x, nombre: a.nombre, categoria: a.categoria, minimo: a.minimo } : x)) };
      const id = nuevoId('x');
      return { ...d, accesorios: [...d.accesorios, { ...a, id }],
        movimientos: a.stock > 0 ? [{ id: nuevoId('mv'), accesorioId: id, tipo: 'entrada', cantidad: a.stock, fecha: hoy(), motivo: 'Registro inicial' }, ...d.movimientos] : d.movimientos };
    });
    toast(a.id ? 'Accesorio actualizado.' : 'Accesorio registrado.');
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={a.id ? 'Editar accesorio' : 'Nuevo accesorio'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={guardar} disabled={!a.nombre.trim()}>Guardar</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre" className="sm:col-span-2"><input className={inputCls} value={a.nombre} onChange={(e) => setA({ ...a, nombre: e.target.value })} autoFocus /></Field>
        <Field label="Categoría"><select className={inputCls} value={a.categoria} onChange={(e) => setA({ ...a, categoria: e.target.value })}><option>Seguridad</option><option>Circuito</option><option>Otros</option></select></Field>
        <Field label="Stock mínimo"><input type="number" min={0} className={inputCls} value={a.minimo} onChange={(e) => setA({ ...a, minimo: Number(e.target.value) })} /></Field>
        {!a.id && <Field label="Stock inicial"><input type="number" min={0} className={inputCls} value={a.stock} onChange={(e) => setA({ ...a, stock: Number(e.target.value) })} /></Field>}
      </div>
    </Modal>
  );
}
