export type Rol = 'admin' | 'coordinador' | 'contabilidad' | 'mantenimiento';

export interface Usuario {
  id: string;
  nombre: string;
  rol: Rol;
}

export type Canal = 'TikTok' | 'WhatsApp' | 'Referido' | 'Otro';
export type EstadoInteresado = 'nuevo' | 'contactado' | 'interesado' | 'inscrito' | 'descartado';

export interface Interesado {
  id: string;
  nombre: string;
  telefono: string;
  canal: Canal;
  servicio: string;
  estado: EstadoInteresado;
  fecha: string; // YYYY-MM-DD
  notas: string;
  alumnoId?: string;
}

export interface Paquete {
  id: string;
  nombre: string;
  horas: number;
  precio: number;
}

export interface Alumno {
  id: string;
  nombres: string;
  dni: string;
  telefono: string;
  fechaInscripcion: string;
  activo: boolean;
  interesadoId?: string;
  notas: string;
}

export interface Inscripcion {
  id: string;
  alumnoId: string;
  paqueteId: string;
  nombrePaquete: string;
  fechaInscripcion: string;
  horasContratadas: number;
  precioTotal: number;
  principal: boolean;
}

export interface Instructor {
  id: string;
  nombre: string;
  telefono: string;
  activo: boolean;
}

export type EstadoMoto = 'operativa' | 'mantenimiento';

export interface Moto {
  id: string;
  placa: string;
  modelo: string;
  tipo: string;
  km: number;
  intervaloKm: number;
  intervaloDias: number;
  proximoKm: number;
  proximaFecha: string;
  estado: EstadoMoto;
}

export type EstadoClase = 'programada' | 'realizada' | 'falta' | 'reprogramada';

export interface Clase {
  id: string;
  fecha: string;
  hora: string; // HH:MM
  alumnoId: string;
  inscripcionId: string;
  instructorId: string;
  motoId: string;
  estado: EstadoClase;
}

export type MedioPago = 'Yape' | 'Plin' | 'Efectivo' | 'Transferencia';

export interface EventoPago {
  fecha: string | null;
  usuarioId: string | null;
  usuario: string | null;
  origen: 'registro' | 'historico' | 'importacion';
}

export interface AnulacionPago extends EventoPago {
  motivo: string;
}

export interface Pago {
  id: string;
  alumnoId: string;
  inscripcionId: string;
  monto: number;
  medio: MedioPago;
  operacion: string;
  fecha: string;
  comprobante?: string; // data URL
  registradoPor: string;
  registro?: EventoPago | null;
  anulacion?: AnulacionPago | null;
}

export interface Mantenimiento {
  id: string;
  motoId: string;
  fecha: string;
  tipo: 'Preventivo' | 'Correctivo';
  descripcion: string;
  costo: number;
  km: number;
}

export interface Accesorio {
  id: string;
  nombre: string;
  categoria: string;
  stock: number; // disponible
  minimo: number;
}

export type TipoMovimiento = 'entrada' | 'prestamo' | 'devolucion' | 'baja';

export interface Movimiento {
  id: string;
  accesorioId: string;
  tipo: TipoMovimiento;
  cantidad: number;
  fecha: string;
  alumnoId?: string;
  motivo: string;
}

export interface Config {
  cupoPorHora: number;
  alumnosPorInstructor: number;
  horas: string[];
  precioHora: number;
  diasAlertaMantenimiento: number;
  kmAlertaMantenimiento: number;
}

export interface DB {
  version: number;
  usuarios: Usuario[];
  interesados: Interesado[];
  paquetes: Paquete[];
  alumnos: Alumno[];
  inscripciones: Inscripcion[];
  instructores: Instructor[];
  motos: Moto[];
  clases: Clase[];
  pagos: Pago[];
  mantenimientos: Mantenimiento[];
  accesorios: Accesorio[];
  movimientos: Movimiento[];
  config: Config;
}
