// Datos de demostración generados en relación con la fecha actual,
// para que el sistema siempre se vea "vivo" al presentarlo.
import type { Alumno, Canal, Clase, DB, EstadoInteresado, Interesado, Mantenimiento, MedioPago, Movimiento, Pago } from '../types';
import { addDays, hoy, inicioSemana, toISO, fromISO } from '../lib/fechas';
import { validarClase } from '../lib/reglas';

export const DB_VERSION = 2;

function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const NOMBRES = ['Luis', 'María', 'José', 'Rosa', 'Carlos', 'Ana', 'Jorge', 'Lucía', 'Miguel', 'Carmen', 'Pedro',
  'Diana', 'Andrés', 'Valeria', 'Renzo', 'Milagros', 'Kevin', 'Fiorella', 'Diego', 'Karina', 'Jhon', 'Sandra',
  'Bruno', 'Paola', 'César', 'Gabriela', 'Óscar', 'Patricia', 'Raúl', 'Yesenia', 'Martín', 'Elena', 'Franco',
  'Silvia', 'Alonso', 'Nataly', 'Hugo', 'Jimena', 'Iván', 'Roxana'];
const APELLIDOS = ['Quispe', 'Flores', 'Huamán', 'Rojas', 'Sánchez', 'García', 'Ramírez', 'Torres', 'Mendoza',
  'Vargas', 'Castillo', 'Chávez', 'Gutiérrez', 'Ramos', 'Paredes', 'Salazar', 'Espinoza', 'Cruz', 'Córdova',
  'Ríos', 'Medina', 'Aguilar', 'Vásquez', 'Herrera', 'Zapata'];

export function crearSeed(): DB {
  const r = rng(20261204);
  const pick = <T,>(arr: T[]) => arr[Math.floor(r() * arr.length)];
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  let n = 0;
  const id = (p: string) => `${p}${(++n).toString(36)}`;
  const today = hoy();
  const telefono = () => `9${int(10, 99)}${int(100, 999)}${int(100, 999)}`;
  const dnis = new Set<string>();
  const dni = () => {
    let d = '';
    do d = String(int(40000000, 79999999)); while (dnis.has(d));
    dnis.add(d);
    return d;
  };
  const nombre = () => `${pick(NOMBRES)} ${pick(APELLIDOS)} ${pick(APELLIDOS)}`;

  const paquetes = [
    { id: 'p1', nombre: 'Clase suelta (1 h)', horas: 1, precio: 40 },
    { id: 'p2', nombre: 'Paquete básico (4 h)', horas: 4, precio: 150 },
    { id: 'p3', nombre: 'Paquete completo (8 h)', horas: 8, precio: 290 },
    { id: 'p4', nombre: 'Paquete examen (12 h)', horas: 12, precio: 420 },
  ];
  const instructores = [
    { id: 'i1', nombre: 'Instructor principal (dueño)', telefono: '987654321', activo: true },
    { id: 'i2', nombre: 'Instructor de apoyo (hermano)', telefono: '976543210', activo: true },
  ];
  const motos = [
    { id: 'm1', placa: '4821-1B', modelo: 'Honda Wave 110', tipo: 'Semiautomática', km: 18450, intervaloKm: 2000, intervaloDias: 60 },
    { id: 'm2', placa: '5307-2C', modelo: 'Honda Wave 110', tipo: 'Semiautomática', km: 15120, intervaloKm: 2000, intervaloDias: 60 },
    { id: 'm3', placa: '6142-4A', modelo: 'Yamaha Crypton 115', tipo: 'Semiautomática', km: 9870, intervaloKm: 2000, intervaloDias: 60 },
    { id: 'm4', placa: '3390-7D', modelo: 'Bajaj Platina 125', tipo: 'Mecánica', km: 22310, intervaloKm: 2500, intervaloDias: 60 },
    { id: 'm5', placa: '7715-5F', modelo: 'Ronco Vortex 125', tipo: 'Semiautomática', km: 4120, intervaloKm: 2000, intervaloDias: 60 },
  ].map((m, i) => {
    // m1 vencida por km, m4 próxima por fecha, el resto en regla
    const ultimoKm = i === 0 ? m.km - 2150 : i === 3 ? m.km - 900 : m.km - int(300, 1200);
    const ultimaFecha = i === 3 ? addDays(today, -55) : addDays(today, -int(10, 35));
    return { ...m, proximoKm: ultimoKm + m.intervaloKm, proximaFecha: addDays(ultimaFecha, m.intervaloDias),
      estado: 'operativa' as const, _ultimoKm: ultimoKm, _ultimaFecha: ultimaFecha };
  });
  const mantenimientos: Mantenimiento[] = motos.flatMap((m): Mantenimiento[] => [
    { id: id('mt'), motoId: m.id, fecha: m._ultimaFecha, tipo: 'Preventivo' as const,
      descripcion: 'Cambio de aceite, ajuste de cadena y revisión de frenos', costo: int(60, 95), km: m._ultimoKm },
    { id: id('mt'), motoId: m.id, fecha: addDays(m._ultimaFecha, -m.intervaloDias), tipo: 'Preventivo' as const,
      descripcion: 'Cambio de aceite y revisión general', costo: int(55, 80), km: m._ultimoKm - m.intervaloKm },
  ]).concat([{ id: id('mt'), motoId: 'm2', fecha: addDays(today, -20), tipo: 'Correctivo', descripcion:
    'Cambio de palanca de freno dañada en práctica', costo: 45, km: motos[1].km - 400 }]);
  const motosLimpias = motos.map(({ _ultimoKm: _a, _ultimaFecha: _b, ...m }) => m);

  const db: DB = {
    version: DB_VERSION,
    usuarios: [
      { id: 'u1', nombre: 'Dueño de la academia', rol: 'admin' },
      { id: 'u2', nombre: 'Coordinador e instructor', rol: 'coordinador' },
      { id: 'u3', nombre: 'Contabilidad', rol: 'contabilidad' },
      { id: 'u4', nombre: 'Mantenimiento de flota', rol: 'mantenimiento' },
    ],
    interesados: [], paquetes, alumnos: [], inscripciones: [], instructores, motos: motosLimpias, clases: [], pagos: [],
    mantenimientos, accesorios: [], movimientos: [],
    config: {
      cupoPorHora: 3, alumnosPorInstructor: 2, precioHora: 40,
      horas: ['08:30', '09:30', '10:30', '11:30', '12:30', '13:30', '14:30', '15:30'],
      diasAlertaMantenimiento: 7, kmAlertaMantenimiento: 200,
    },
  };

  const ops = new Set<string>();
  const operacion = () => {
    let o = '';
    do o = String(int(10000000, 99999999)); while (ops.has(o));
    ops.add(o);
    return o;
  };
  const medio = (): MedioPago => {
    const x = r();
    return x < 0.72 ? 'Yape' : x < 0.82 ? 'Plin' : x < 0.94 ? 'Efectivo' : 'Transferencia';
  };
  const pago = (alumnoId: string, monto: number, fecha: string): Pago => {
    const m = medio();
    return { id: id('pg'), alumnoId, inscripcionId: alumnoId, monto, medio: m, operacion: m === 'Efectivo' ? '' : operacion(), fecha,
      registradoPor: 'Contabilidad' };
  };

  // Programa una clase respetando las reglas; prueba varias horas/motos/instructores.
  const programar = (alumnoId: string, fecha: string, estado: Clase['estado']) => {
    for (let t = 0; t < 25; t++) {
      const c = { fecha, hora: pick(db.config.horas), alumnoId, inscripcionId: alumnoId, instructorId: pick(instructores).id,
        motoId: pick(motosLimpias).id };
      if (validarClase(db, c).length === 0) {
        db.clases.push({ id: id('c'), ...c, estado: 'programada' });
        db.clases[db.clases.length - 1].estado = estado;
        return true;
      }
    }
    return false;
  };

  // ---------- Alumnos de los últimos 6 meses ----------
  const ini = fromISO(today);
  const porMes = [9, 11, 10, 13, 16, 12]; // del más antiguo al actual
  porMes.forEach((cantidad, idx) => {
    const offset = 5 - idx;
    const primerDia = new Date(ini.getFullYear(), ini.getMonth() - offset, 1);
    const esActual = offset === 0;
    for (let k = 0; k < cantidad; k++) {
      const maxDia = esActual ? ini.getDate() : new Date(primerDia.getFullYear(), primerDia.getMonth() + 1, 0).getDate();
      const fecha = toISO(new Date(primerDia.getFullYear(), primerDia.getMonth(), int(1, Math.max(1, maxDia))));
      const p = paquetes[r() < 0.15 ? 0 : r() < 0.45 ? 1 : r() < 0.85 ? 2 : 3];
      const a: Alumno = { id: id('a'), nombres: nombre(), dni: dni(), telefono: telefono(), fechaInscripcion: fecha,
        activo: true, notas: '' };
      db.alumnos.push(a);
      db.inscripciones.push({ id: a.id, alumnoId: a.id, paqueteId: p.id, nombrePaquete: p.nombre,
        fechaInscripcion: fecha, horasContratadas: p.horas, precioTotal: p.precio, principal: true });
      // pagos: mayoría completo, algunos con saldo pendiente (sobre todo recientes)
      const parcial = offset <= 1 ? r() < 0.4 : r() < 0.08;
      if (parcial && p.precio > 40) {
        db.pagos.push(pago(a.id, Math.round(p.precio / 2 / 10) * 10, fecha));
      } else if (p.precio >= 290 && r() < 0.5) {
        const mitad = Math.round(p.precio / 2 / 10) * 10;
        db.pagos.push(pago(a.id, mitad, fecha));
        const segunda = addDays(fecha, int(3, 8));
        db.pagos.push(pago(a.id, p.precio - mitad, segunda > today ? today : segunda));
      } else {
        db.pagos.push(pago(a.id, p.precio, fecha));
      }
      // clases
      const totalHoras = offset >= 2 ? p.horas : Math.max(0, p.horas - int(1, Math.min(4, p.horas)));
      let dia = addDays(fecha, 1);
      let hechas = 0;
      while (hechas < totalHoras && dia < today) {
        if (programar(a.id, dia, r() < 0.06 ? 'falta' : 'realizada')) hechas++;
        dia = addDays(dia, int(1, 3));
      }
    }
  });
  // clases programadas para esta semana y la próxima (alumnos con horas pendientes)
  const pendientes = db.alumnos.filter((a) => a.fechaInscripcion >= addDays(today, -45));
  const lunes = inicioSemana(today);
  for (const a of pendientes) {
    const usadas = db.clases.filter((c) => c.alumnoId === a.id && c.estado === 'realizada').length;
    const quedan = Math.min(3, db.inscripciones.find((i) => i.alumnoId === a.id)!.horasContratadas - usadas);
    for (let k = 0; k < quedan; k++) {
      const f = addDays(today, int(0, 10));
      if (f >= lunes) programar(a.id, f, 'programada');
    }
  }
  // algunas clases de hoy ya realizadas (horas pasadas)
  const horaActual = new Date().toTimeString().slice(0, 5);
  db.clases.forEach((c) => { if (c.fecha === today && c.hora < horaActual && r() < 0.8) c.estado = 'realizada'; });

  // ---------- Interesados ----------
  const servicios = ['Clases desde cero', 'Preparación para examen', 'Alquiler de circuito', 'Repaso de circuito'];
  const recientes = db.alumnos.filter((a) => a.fechaInscripcion >= addDays(today, -40));
  for (const a of recientes) {
    const canal: Canal = r() < 0.7 ? 'TikTok' : r() < 0.85 ? 'WhatsApp' : 'Referido';
    const it: Interesado = { id: id('l'), nombre: a.nombres, telefono: a.telefono, canal,
      servicio: db.inscripciones.find((i) => i.alumnoId === a.id)?.paqueteId === 'p4' ? 'Preparación para examen' : 'Clases desde cero', estado: 'inscrito',
      fecha: addDays(a.fechaInscripcion, -int(0, 4)), notas: 'Se inscribió tras consultar precios.', alumnoId: a.id };
    a.interesadoId = it.id;
    db.interesados.push(it);
  }
  const estados: EstadoInteresado[] = ['nuevo', 'nuevo', 'contactado', 'contactado', 'interesado', 'interesado', 'descartado'];
  const notas: Record<EstadoInteresado, string[]> = {
    nuevo: ['Escribió desde el live de TikTok.', 'Preguntó por el precio.', ''],
    contactado: ['Se le envió precios y horarios.', 'Pidió la ubicación del circuito.'],
    interesado: ['Quiere empezar el fin de semana.', 'Consultará con su familia.', 'Pidió separar horario.'],
    inscrito: [''],
    descartado: ['Le queda lejos el circuito.', 'Buscaba clases de auto.'],
  };
  for (let k = 0; k < 26; k++) {
    const est = pick(estados);
    db.interesados.push({ id: id('l'), nombre: nombre(), telefono: telefono(),
      canal: r() < 0.68 ? 'TikTok' : r() < 0.88 ? 'WhatsApp' : r() < 0.95 ? 'Referido' : 'Otro',
      servicio: pick(servicios), estado: est, fecha: addDays(today, -int(0, est === 'nuevo' ? 4 : 35)),
      notas: pick(notas[est]) });
  }
  db.interesados.sort((a, b) => b.fecha.localeCompare(a.fecha));

  // ---------- Inventario ----------
  db.accesorios = [
    { id: 'x1', nombre: 'Casco integral', categoria: 'Seguridad', stock: 10, minimo: 6 },
    { id: 'x2', nombre: 'Guantes (par)', categoria: 'Seguridad', stock: 8, minimo: 6 },
    { id: 'x3', nombre: 'Rodilleras (par)', categoria: 'Seguridad', stock: 8, minimo: 4 },
    { id: 'x4', nombre: 'Coderas (par)', categoria: 'Seguridad', stock: 8, minimo: 4 },
    { id: 'x5', nombre: 'Chaleco reflectivo', categoria: 'Seguridad', stock: 6, minimo: 4 },
    { id: 'x6', nombre: 'Conos de circuito', categoria: 'Circuito', stock: 20, minimo: 16 },
  ];
  const mov = (m: Omit<Movimiento, 'id'>) => db.movimientos.push({ id: id('mv'), ...m });
  db.accesorios.forEach((a) => mov({ accesorioId: a.id, tipo: 'entrada', cantidad: a.stock, fecha: addDays(today, -150),
    motivo: 'Inventario inicial' }));
  const bajas: [string, number, string][] = [['x2', 3, 'Guantes rotos por uso'], ['x6', 5, 'Conos aplastados']];
  bajas.forEach(([acc, c, motivo]) => {
    mov({ accesorioId: acc, tipo: 'baja', cantidad: c, fecha: addDays(today, -int(5, 25)), motivo });
    db.accesorios.find((a) => a.id === acc)!.stock -= c;
  });
  const deHoy = db.clases.filter((c) => c.fecha === today && c.estado === 'programada').slice(0, 2);
  deHoy.forEach((c) => {
    for (const acc of ['x1', 'x2']) {
      mov({ accesorioId: acc, tipo: 'prestamo', cantidad: 1, fecha: today, alumnoId: c.alumnoId, motivo: 'Clase del día' });
      db.accesorios.find((a) => a.id === acc)!.stock -= 1;
    }
  });
  db.movimientos.sort((a, b) => b.fecha.localeCompare(a.fecha));
  db.pagos.sort((a, b) => b.fecha.localeCompare(a.fecha));
  db.alumnos.sort((a, b) => b.fechaInscripcion.localeCompare(a.fechaInscripcion));
  return db;
}
