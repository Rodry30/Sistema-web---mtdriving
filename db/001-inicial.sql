CREATE TABLE estado_aplicacion (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  version integer NOT NULL CHECK (version > 0)
);

CREATE TABLE configuracion (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  "cupoPorHora" integer NOT NULL CHECK ("cupoPorHora" > 0),
  "alumnosPorInstructor" integer NOT NULL CHECK ("alumnosPorInstructor" > 0),
  horas text[] NOT NULL CHECK (cardinality(horas) > 0),
  "precioHora" numeric(12,2) NOT NULL CHECK ("precioHora" >= 0),
  "diasAlertaMantenimiento" integer NOT NULL CHECK ("diasAlertaMantenimiento" >= 0),
  "kmAlertaMantenimiento" integer NOT NULL CHECK ("kmAlertaMantenimiento" >= 0)
);

CREATE TABLE usuarios (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  rol text NOT NULL CHECK (rol IN ('admin', 'coordinador', 'contabilidad', 'mantenimiento')),
  orden integer NOT NULL
);

CREATE TABLE paquetes (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  horas integer NOT NULL CHECK (horas > 0),
  precio numeric(12,2) NOT NULL CHECK (precio >= 0),
  orden integer NOT NULL
);

CREATE TABLE interesados (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  telefono text NOT NULL,
  canal text NOT NULL CHECK (canal IN ('TikTok', 'WhatsApp', 'Referido', 'Otro')),
  servicio text NOT NULL,
  estado text NOT NULL CHECK (estado IN ('nuevo', 'contactado', 'interesado', 'inscrito', 'descartado')),
  fecha date NOT NULL,
  notas text NOT NULL,
  orden integer NOT NULL
);

CREATE TABLE alumnos (
  id text PRIMARY KEY,
  nombres text NOT NULL,
  dni text NOT NULL UNIQUE CHECK (dni ~ '^[0-9]{8}$'),
  telefono text NOT NULL,
  activo boolean NOT NULL,
  "interesadoId" text UNIQUE REFERENCES interesados(id),
  notas text NOT NULL,
  orden integer NOT NULL
);

CREATE TABLE inscripciones (
  id text PRIMARY KEY,
  "alumnoId" text NOT NULL REFERENCES alumnos(id),
  "paqueteId" text NOT NULL REFERENCES paquetes(id),
  "fechaInscripcion" date NOT NULL,
  "horasContratadas" integer NOT NULL CHECK ("horasContratadas" > 0),
  "precioTotal" numeric(12,2) NOT NULL CHECK ("precioTotal" >= 0),
  principal boolean NOT NULL
);
CREATE UNIQUE INDEX inscripcion_principal_por_alumno ON inscripciones ("alumnoId") WHERE principal;

CREATE TABLE instructores (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  telefono text NOT NULL,
  activo boolean NOT NULL,
  orden integer NOT NULL
);

CREATE TABLE motos (
  id text PRIMARY KEY,
  placa text NOT NULL UNIQUE,
  modelo text NOT NULL,
  tipo text NOT NULL,
  km integer NOT NULL CHECK (km >= 0),
  "intervaloKm" integer NOT NULL CHECK ("intervaloKm" > 0),
  "intervaloDias" integer NOT NULL CHECK ("intervaloDias" > 0),
  "proximoKm" integer NOT NULL CHECK ("proximoKm" >= 0),
  "proximaFecha" date NOT NULL,
  estado text NOT NULL CHECK (estado IN ('operativa', 'mantenimiento')),
  orden integer NOT NULL
);

CREATE TABLE clases (
  id text PRIMARY KEY,
  fecha date NOT NULL,
  hora text NOT NULL CHECK (hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  "inscripcionId" text NOT NULL REFERENCES inscripciones(id),
  "instructorId" text NOT NULL REFERENCES instructores(id),
  "motoId" text NOT NULL REFERENCES motos(id),
  estado text NOT NULL CHECK (estado IN ('programada', 'realizada', 'falta', 'reprogramada')),
  orden integer NOT NULL
);
CREATE UNIQUE INDEX moto_por_turno ON clases (fecha, hora, "motoId") WHERE estado <> 'reprogramada';
CREATE UNIQUE INDEX inscripcion_por_turno ON clases (fecha, hora, "inscripcionId") WHERE estado <> 'reprogramada';
CREATE INDEX instructor_por_turno ON clases (fecha, hora, "instructorId");

CREATE TABLE pagos (
  id text PRIMARY KEY,
  "inscripcionId" text NOT NULL REFERENCES inscripciones(id),
  monto numeric(12,2) NOT NULL CHECK (monto > 0),
  medio text NOT NULL CHECK (medio IN ('Yape', 'Plin', 'Efectivo', 'Transferencia')),
  operacion text NOT NULL CHECK (medio = 'Efectivo' OR btrim(operacion) <> ''),
  fecha date NOT NULL,
  comprobante text CHECK (comprobante IS NULL OR comprobante ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'),
  "registradoPor" text NOT NULL,
  orden integer NOT NULL
);
CREATE UNIQUE INDEX referencia_pago ON pagos (btrim(operacion)) WHERE btrim(operacion) <> '';
CREATE INDEX pagos_por_inscripcion ON pagos ("inscripcionId");

CREATE TABLE mantenimientos (
  id text PRIMARY KEY,
  "motoId" text NOT NULL REFERENCES motos(id),
  fecha date NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('Preventivo', 'Correctivo')),
  descripcion text NOT NULL,
  costo numeric(12,2) NOT NULL CHECK (costo >= 0),
  km integer NOT NULL CHECK (km >= 0),
  orden integer NOT NULL
);

CREATE TABLE accesorios (
  id text PRIMARY KEY,
  nombre text NOT NULL,
  categoria text NOT NULL,
  stock integer NOT NULL CHECK (stock >= 0),
  minimo integer NOT NULL CHECK (minimo >= 0),
  orden integer NOT NULL
);

CREATE TABLE movimientos (
  id text PRIMARY KEY,
  "accesorioId" text NOT NULL REFERENCES accesorios(id),
  tipo text NOT NULL CHECK (tipo IN ('entrada', 'prestamo', 'devolucion', 'baja')),
  cantidad integer NOT NULL CHECK (cantidad > 0),
  fecha date NOT NULL,
  "alumnoId" text REFERENCES alumnos(id),
  motivo text NOT NULL,
  CHECK ((tipo IN ('prestamo', 'devolucion')) = ("alumnoId" IS NOT NULL)),
  orden integer NOT NULL
);
CREATE INDEX movimientos_por_accesorio ON movimientos ("accesorioId");
