import { MODULOS_API } from '../mtdriving-sistema/src/data/modulos.ts';

const texto = { type: 'string' };
const id = { type: 'string', minLength: 1 };
const entero = { type: 'integer' };
const monto = { type: 'number', minimum: 0 };
const booleano = { type: 'boolean' };
const fecha = { type: 'string', format: 'date' };
const correo = { type: 'string', format: 'email', maxLength: 254 };
const clave = { type: 'string', format: 'password', maxLength: 128 };
const opcion = (...valores) => ({ type: 'string', enum: valores });
const rol = opcion('admin', 'coordinador', 'contabilidad', 'mantenimiento');
const medio = opcion('Yape', 'Plin', 'Efectivo', 'Transferencia');
const arreglo = (items) => ({ type: 'array', items });
const ref = (nombre) => ({ $ref: `#/components/schemas/${nombre}` });
const opcional = (esquema) => ({ anyOf: [esquema, { type: 'null' }] });
const objeto = (properties, required = Object.keys(properties)) => ({ type: 'object', properties, required });
const json = (schema) => ({ 'application/json': { schema } });
const cuerpo = (schema) => ({ required: true, content: json(schema) });
const respuesta = (description, schema) => ({ description, content: json(schema) });
const revision = { type: 'integer', minimum: 0 };

const cuenta = objeto({ id, nombre: texto, correo, rol, activa: booleano });
const evento = {
  fecha: opcional({ type: 'string', format: 'date-time' }), usuarioId: opcional(id),
  usuario: opcional(texto), origen: opcion('registro', 'historico', 'importacion'),
};
const catalogo = {
  alumnos: ['Alumno', objeto({
    id, nombres: texto, dni: { type: 'string', pattern: '^[0-9]{8}$' }, telefono: texto,
    activo: booleano, interesadoId: opcional(id), notas: texto, fechaInscripcion: fecha,
  }, ['id', 'nombres', 'dni', 'telefono', 'activo', 'notas'])],
  inscripciones: ['Inscripcion', objeto({
    id, alumnoId: id, paqueteId: id, nombrePaquete: texto, fechaInscripcion: fecha,
    horasContratadas: { type: 'integer', minimum: 1 }, precioTotal: monto, principal: booleano,
  })],
  interesados: ['Interesado', objeto({
    id, nombre: texto, telefono: texto, canal: opcion('TikTok', 'WhatsApp', 'Referido', 'Otro'),
    servicio: texto, estado: opcion('nuevo', 'contactado', 'interesado', 'inscrito', 'descartado'),
    fecha, notas: texto, alumnoId: opcional(id),
  }, ['id', 'nombre', 'telefono', 'canal', 'servicio', 'estado', 'fecha', 'notas'])],
  clases: ['Clase', objeto({
    id, alumnoId: id, inscripcionId: id, instructorId: id, motoId: id, fecha,
    hora: { type: 'string', pattern: '^[0-9]{2}:[0-9]{2}$' },
    estado: opcion('programada', 'realizada', 'falta', 'reprogramada'),
  })],
  pagos: ['Pago', objeto({
    id, alumnoId: id, inscripcionId: id, monto: { type: 'number', exclusiveMinimum: 0 }, medio,
    operacion: texto, fecha, registradoPor: texto, comprobante: opcional(texto),
    registro: opcional(objeto(evento)),
    anulacion: opcional(objeto({ motivo: { type: 'string', minLength: 5, maxLength: 300 }, ...evento }, ['motivo'])),
  }, ['id', 'alumnoId', 'inscripcionId', 'monto', 'medio', 'operacion', 'fecha'])],
  motos: ['Moto', objeto({
    id, placa: texto, modelo: texto, tipo: texto, km: entero, intervaloKm: entero,
    intervaloDias: entero, proximoKm: entero, proximaFecha: fecha, estado: opcion('operativa', 'mantenimiento'),
  })],
  mantenimientos: ['Mantenimiento', objeto({
    id, motoId: id, fecha, tipo: opcion('Preventivo', 'Correctivo'), descripcion: texto, costo: monto, km: entero,
  })],
  accesorios: ['Accesorio', objeto({ id, nombre: texto, categoria: texto, stock: entero, minimo: entero })],
  movimientos: ['Movimiento', objeto({
    id, accesorioId: id, tipo: opcion('entrada', 'prestamo', 'devolucion', 'baja'), cantidad: entero, fecha,
    alumnoId: opcional(id), motivo: texto,
  }, ['id', 'accesorioId', 'tipo', 'cantidad', 'fecha', 'motivo'])],
  paquetes: ['Paquete', objeto({ id, nombre: texto, horas: entero, precio: monto })],
  instructores: ['Instructor', objeto({ id, nombre: texto, telefono: texto, activo: booleano })],
  config: ['Configuracion', objeto({
    cupoPorHora: entero, alumnosPorInstructor: entero, horas: arreglo(texto),
    precioHora: monto, diasAlertaMantenimiento: entero, kmAlertaMantenimiento: entero,
  })],
};

const coleccion = (clave) => clave === 'config' ? ref('Configuracion') : arreglo(ref(catalogo[clave][0]));
const cambios = (claves) => objeto({
  cambios: {
    type: 'array', minItems: 1, maxItems: 500,
    items: { oneOf: claves.map((clave) => {
      const fila = ref(catalogo[clave][0]);
      return objeto({
        coleccion: { const: clave },
        antes: clave === 'config' ? fila : opcional(fila),
        despues: clave === 'config' ? fila : opcional(fila),
        posicion: opcion('inicio', 'fin'),
      }, ['coleccion', 'antes', 'despues']);
    }) },
  },
});
const estado = objeto({
  version: { const: 2 }, usuarios: arreglo(objeto({ id, nombre: texto, rol })),
  ...Object.fromEntries(Object.keys(catalogo).map((clave) => [clave, coleccion(clave)])),
});
const errores = Object.fromEntries(Object.entries({
  400: 'Solicitud inválida', 401: 'Sesión requerida o credenciales inválidas', 403: 'Acceso denegado',
  404: 'Recurso inexistente', 409: 'Conflicto con el estado actual', 413: 'Cuerpo demasiado grande',
  415: 'Usa application/json', 422: 'Datos o reglas de negocio inválidos', 429: 'Demasiados intentos',
  503: 'Servicio no disponible',
}).map(([codigo, mensaje]) => [codigo, respuesta(mensaje, ref('Error'))]));
const operacion = (tag, operationId, summary, codigo, schema, extra = {}) => ({
  tags: [tag], operationId, summary,
  responses: { [codigo]: respuesta('Operación completada', schema), ...errores }, ...extra,
});

const resultado = objeto({ revision, pagos: arreglo(ref('Pago')) }, ['revision']);
const nombres = {
  alumnos: 'Alumnos e inscripciones', interesados: 'Interesados y conversión', agenda: 'Agenda',
  pagos: 'Pagos y auditoría', flota: 'Flota y mantenimiento', inventario: 'Inventario', configuracion: 'Configuración',
};
const rutasModulos = Object.entries(MODULOS_API).map(([nombre, modulo]) => {
  const etiqueta = nombres[nombre];
  return [`/api/modulos/${nombre}`, {
    get: operacion(etiqueta, `consultar_${nombre}`, `Consultar ${etiqueta.toLowerCase()}`, 200,
      objeto({ revision, datos: objeto(Object.fromEntries(modulo.colecciones.map((clave) => [clave, coleccion(clave)]))) }),
    ),
    patch: operacion(etiqueta, `guardar_${nombre}`, `Guardar cambios en ${etiqueta.toLowerCase()}`, 200, resultado, {
      description: 'Envía el valor leído en antes y el nuevo registro completo en despues. Usa antes igual a null al crear y despues igual a null al eliminar. Las reglas, permisos y claves foráneas se comprueban en una sola transacción. Para anular un pago, conserva sus datos y añade anulacion.motivo. El servidor genera los datos de auditoría.',
      requestBody: cuerpo(cambios(modulo.colecciones)),
    }),
  }];
});

export const openapi = {
  openapi: '3.1.1',
  info: { title: 'MTDRIVING API', version: '1.0.0',
    description: 'API del sistema de la escuela de manejo. Inicia sesión en MTDRIVING o ejecuta POST /api/auth/login en esta página para usar la cookie del mismo sitio.' },
  servers: [{ url: '/' }],
  security: [{ sesion: [] }],
  paths: {
    '/api/health': { get: operacion('Sistema', 'salud', 'Verificar conexión con PostgreSQL', 200, objeto({ status: { const: 'ok' } }), { security: [] }) },
    '/api/auth/login': { post: operacion('Sesión', 'iniciarSesion', 'Iniciar sesión', 200, objeto({ usuario: ref('Cuenta') }), {
      security: [], requestBody: cuerpo(objeto({ correo, clave })),
    }) },
    '/api/auth/logout': { post: operacion('Sesión', 'cerrarSesion', 'Cerrar sesión', 200, objeto({ ok: booleano }), {
      security: [], requestBody: cuerpo(objeto({})),
    }) },
    '/api/usuarios': {
      get: operacion('Usuarios', 'listarUsuarios', 'Listar cuentas como administrador', 200, arreglo(ref('Cuenta'))),
      post: operacion('Usuarios', 'crearUsuario', 'Registrar una cuenta', 201, ref('Cuenta'), {
        requestBody: cuerpo(objeto({ nombre: { type: 'string', minLength: 2, maxLength: 100 }, correo, clave: { ...clave, minLength: 12 }, rol })),
      }),
    },
    '/api/usuarios/{id}': { patch: operacion('Usuarios', 'editarUsuario', 'Cambiar rol o estado de la cuenta', 200, ref('Cuenta'), {
      parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
      requestBody: cuerpo(objeto({ rol, activa: booleano })),
    }) },
    '/api/estado': {
      get: operacion('Sistema', 'leerEstado', 'Cargar los datos iniciales visibles para la sesión', 200,
        objeto({ revision, usuario: ref('Cuenta'), db: { type: 'object', description: 'Proyección del estado y datos de referencia según los permisos del rol.' } })),
      put: operacion('Sistema', 'guardarEstadoAnterior', 'Guardar por la interfaz de compatibilidad', 200, resultado, {
        deprecated: true, requestBody: cuerpo(objeto({ revision, db: ref('Estado'), restauracion: booleano }, ['revision', 'db'])),
      }),
    },
    '/api/respaldos/restaurar': { post: operacion('Respaldos', 'restaurarRespaldo', 'Restaurar un respaldo operativo como administrador', 200, resultado, {
      requestBody: cuerpo(objeto({ revision, db: ref('Estado') })),
    }) },
    '/api/modulos/lote': { patch: operacion('Sistema', 'guardarLote', 'Guardar varios módulos en una transacción', 200, resultado, {
      requestBody: cuerpo(objeto({
        operaciones: { type: 'array', minItems: 1, maxItems: Object.keys(MODULOS_API).length,
          items: { oneOf: Object.entries(MODULOS_API).map(([nombre, modulo]) => objeto({
            modulo: { const: nombre }, cambios: cambios(modulo.colecciones).properties.cambios,
          })) },
        },
      })),
    }) },
    ...Object.fromEntries(rutasModulos),
  },
  components: {
    securitySchemes: { sesion: { type: 'apiKey', in: 'cookie', name: 'mtdriving_sesion' } },
    schemas: {
      Error: objeto({ error: texto }), Cuenta: cuenta, Estado: estado,
      ...Object.fromEntries(Object.values(catalogo)),
    },
  },
};

