import type { Rol } from '../types.ts';

export type Modulo = 'panel' | 'interesados' | 'alumnos' | 'clases' | 'pagos' | 'flota' | 'inventario' | 'config' | 'usuarios';
export type Nivel = 'completo' | 'lectura' | 'parcial' | 'ninguno';

export const PERMISOS: Record<Rol, Record<Modulo, Nivel>> = {
  admin: { panel: 'completo', interesados: 'completo', alumnos: 'completo', clases: 'completo',
    pagos: 'completo', flota: 'completo', inventario: 'completo', config: 'completo', usuarios: 'completo' },
  coordinador: { panel: 'lectura', interesados: 'completo', alumnos: 'completo', clases: 'completo',
    pagos: 'parcial', flota: 'lectura', inventario: 'parcial', config: 'ninguno', usuarios: 'ninguno' },
  contabilidad: { panel: 'lectura', interesados: 'ninguno', alumnos: 'lectura', clases: 'lectura',
    pagos: 'completo', flota: 'ninguno', inventario: 'ninguno', config: 'ninguno', usuarios: 'ninguno' },
  mantenimiento: { panel: 'parcial', interesados: 'ninguno', alumnos: 'ninguno', clases: 'ninguno',
    pagos: 'ninguno', flota: 'completo', inventario: 'completo', config: 'ninguno', usuarios: 'ninguno' },
};

export const ROL_NOMBRE: Record<Rol, string> = {
  admin: 'Administrador', coordinador: 'Coordinador', contabilidad: 'Contabilidad', mantenimiento: 'Mantenimiento',
};
