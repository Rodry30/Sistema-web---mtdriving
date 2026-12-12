CREATE TABLE cuentas (
  id uuid PRIMARY KEY,
  nombre text NOT NULL CHECK (length(btrim(nombre)) BETWEEN 2 AND 100),
  correo text NOT NULL UNIQUE CHECK (correo = lower(btrim(correo))),
  rol text NOT NULL CHECK (rol IN ('admin', 'coordinador', 'contabilidad', 'mantenimiento')),
  clave_hash text NOT NULL,
  activa boolean NOT NULL DEFAULT true,
  creada_en timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sesiones (
  token_hash text PRIMARY KEY,
  cuenta_id uuid NOT NULL REFERENCES cuentas(id) ON DELETE CASCADE,
  expira_en timestamptz NOT NULL
);
CREATE INDEX sesiones_por_cuenta ON sesiones (cuenta_id);
CREATE INDEX sesiones_por_vencimiento ON sesiones (expira_en);
