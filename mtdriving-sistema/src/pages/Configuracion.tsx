import { useRef, useState } from 'react';
import { Download, Upload, RotateCcw, Plus, Save } from 'lucide-react';
import { useStore } from '../data/store';
import { exportar, importar, restablecer, nuevoId } from '../data/repositorio';
import type { Config } from '../types';
import { horaDeClaseValida } from '../lib/agenda';
import { Badge, Button, Card, CardHeader, Field, PageHeader, inputCls, useToast } from '../components/ui';

export default function Configuracion() {
  const { db, update, reemplazar, guardando } = useStore();
  const postgres = import.meta.env.VITE_PERSISTENCIA === 'postgres';
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [cfg, setCfg] = useState<Config>(db.config);
  const [horasTxt, setHorasTxt] = useState(db.config.horas.join(', '));
  const [nuevoInst, setNuevoInst] = useState('');

  const guardarCfg = () => {
    const horas = horasTxt.split(',').map((h) => h.trim()).filter(Boolean).sort();
    if (!horas.length || !horas.every(horaDeClaseValida) || new Set(horas).size !== horas.length) {
      return toast('Ingrese horas sin repetir entre las 08:30 y las 16:00, en formato HH:MM.', 'error');
    }
    if (!Number.isInteger(cfg.cupoPorHora) || cfg.cupoPorHora < 1 || !Number.isInteger(cfg.alumnosPorInstructor) || cfg.alumnosPorInstructor < 1) return toast('Los cupos deben ser números enteros mayores que cero.', 'error');
    update((d) => ({ ...d, config: { ...cfg, horas } }));
    setHorasTxt(horas.join(', '));
    toast('Reglas de operación guardadas.');
  };

  const tamano = new Blob([JSON.stringify(db)]).size / 1024;

  return (
    <>
      <PageHeader title="Configuración" subtitle="Reglas de operación, paquetes, instructores y respaldo de la información." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Reglas de operación" subtitle="Usadas para validar cruces de horario y alertas" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Cupo máximo de alumnos por hora"><input type="number" min={1} className={inputCls} value={cfg.cupoPorHora} onChange={(e) => setCfg({ ...cfg, cupoPorHora: Number(e.target.value) })} /></Field>
            <Field label="Alumnos por instructor a la vez"><input type="number" min={1} className={inputCls} value={cfg.alumnosPorInstructor} onChange={(e) => setCfg({ ...cfg, alumnosPorInstructor: Number(e.target.value) })} /></Field>
            <Field label="Alertar mantenimiento con (días de anticipación)"><input type="number" min={0} className={inputCls} value={cfg.diasAlertaMantenimiento} onChange={(e) => setCfg({ ...cfg, diasAlertaMantenimiento: Number(e.target.value) })} /></Field>
            <Field label="Alertar mantenimiento con (km de anticipación)"><input type="number" min={0} className={inputCls} value={cfg.kmAlertaMantenimiento} onChange={(e) => setCfg({ ...cfg, kmAlertaMantenimiento: Number(e.target.value) })} /></Field>
            <Field label="Horas de inicio de clase" className="sm:col-span-2" hint="Separadas por comas. Último inicio a las 16:00 para terminar a las 17:00.">
              <input className={inputCls} value={horasTxt} onChange={(e) => setHorasTxt(e.target.value)} />
            </Field>
            <div className="sm:col-span-2"><Button icon={<Save size={16} />} onClick={guardarCfg}>Guardar reglas</Button></div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Respaldo de datos" subtitle={postgres ? "La información se guarda en PostgreSQL" : "La información se guarda en este navegador"} />
          <div className="space-y-4 p-5 text-sm text-slate-600">
            <p>Exporte un respaldo cada semana. Si se borra el historial del navegador o se cambia de equipo, puede recuperar todo importando el archivo.</p>
            <p className="text-xs text-slate-500">Tamaño actual de los datos: {tamano.toFixed(0)} KB · {db.alumnos.length} alumnos · {db.pagos.length} pagos · {db.clases.length} clases</p>
            <div className="flex flex-wrap gap-2">
              <Button icon={<Download size={16} />} onClick={() => { exportar(db); toast('Respaldo descargado.'); }}>Exportar respaldo</Button>
              <Button variant="secondary" icon={<Upload size={16} />} disabled={guardando} onClick={() => file.current?.click()}>Importar respaldo</Button>
              <input ref={file} type="file" accept="application/json" className="hidden" onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                try {
                  const nuevo = await importar(f);
                  if (!confirm('Se reemplazarán todos los datos actuales por los del respaldo. ¿Continuar?')) return;
                  await reemplazar(nuevo); setCfg(nuevo.config); setHorasTxt(nuevo.config.horas.join(', '));
                  toast('Respaldo importado correctamente.');
                } catch (err) { toast((err as Error).message || 'Archivo inválido.', 'error'); }
              }} />
              {!postgres && <Button variant="ghost" icon={<RotateCcw size={16} />} onClick={async () => {
                if (!confirm('Se borrarán los datos actuales y se cargarán los datos de demostración. ¿Continuar?')) return;
                const d = restablecer();
                try {
                  await reemplazar(d);
                  setCfg(d.config);
                  setHorasTxt(d.config.horas.join(', '));
                  toast('Datos de demostración restablecidos.');
                } catch (error) {
                  toast(error instanceof Error ? error.message : 'No se pudo restablecer la demo.', 'error');
                }
              }}>Restablecer demo</Button>}
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Paquetes de clases" subtitle={`Precio referencial: S/ ${db.config.precioHora} por hora`}
            actions={<Button size="sm" variant="secondary" icon={<Plus size={14} />} onClick={() => update((d) => ({ ...d, paquetes: [...d.paquetes, { id: nuevoId('p'), nombre: 'Nuevo paquete', horas: 2, precio: 80 }] }))}>Agregar</Button>} />
          <div className="divide-y divide-slate-100">
            {db.paquetes.map((p) => (
              <div key={p.id} className="grid grid-cols-6 items-center gap-2 px-5 py-2.5">
                <input className={inputCls + ' col-span-3'} value={p.nombre} onChange={(e) => update((d) => ({ ...d, paquetes: d.paquetes.map((x) => (x.id === p.id ? { ...x, nombre: e.target.value } : x)) }))} aria-label="Nombre del paquete" />
                <label className="col-span-1 text-xs text-slate-500">Horas<input type="number" min={1} className={inputCls} value={p.horas} onChange={(e) => update((d) => ({ ...d, paquetes: d.paquetes.map((x) => (x.id === p.id ? { ...x, horas: Number(e.target.value) } : x)) }))} /></label>
                <label className="col-span-2 text-xs text-slate-500">Precio S/<input type="number" min={0} className={inputCls} value={p.precio} onChange={(e) => update((d) => ({ ...d, paquetes: d.paquetes.map((x) => (x.id === p.id ? { ...x, precio: Number(e.target.value) } : x)) }))} /></label>
              </div>
            ))}
          </div>
          <p className="px-5 pb-4 pt-2 text-xs text-slate-500">Los cambios se guardan automáticamente y aplican a las nuevas inscripciones.</p>
        </Card>

        <Card>
          <CardHeader title="Instructores" />
          <ul className="divide-y divide-slate-100">
            {db.instructores.map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="flex-1 text-slate-800">{i.nombre}</span>
                <Badge tone={i.activo ? 'green' : 'slate'}>{i.activo ? 'Activo' : 'Inactivo'}</Badge>
                <Button size="sm" variant="ghost" onClick={() => update((d) => ({ ...d, instructores: d.instructores.map((x) => (x.id === i.id ? { ...x, activo: !x.activo } : x)) }))}>
                  {i.activo ? 'Desactivar' : 'Activar'}</Button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2 border-t border-slate-100 p-4">
            <input className={inputCls} placeholder="Nombre del nuevo instructor" value={nuevoInst} onChange={(e) => setNuevoInst(e.target.value)} />
            <Button icon={<Plus size={16} />} disabled={!nuevoInst.trim()} onClick={() => {
              update((d) => ({ ...d, instructores: [...d.instructores, { id: nuevoId('i'), nombre: nuevoInst.trim(), telefono: '', activo: true }] }));
              setNuevoInst(''); toast('Instructor agregado.');
            }}>Agregar</Button>
          </div>
        </Card>
      </div>
    </>
  );
}
