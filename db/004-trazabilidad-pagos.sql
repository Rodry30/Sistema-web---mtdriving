CREATE TABLE eventos_pago (
  pago_id text NOT NULL REFERENCES pagos(id) DEFERRABLE INITIALLY DEFERRED,
  tipo text NOT NULL CHECK (tipo IN ('registro', 'anulacion')),
  origen text NOT NULL CHECK (origen IN ('registro', 'historico', 'importacion')),
  fecha timestamptz,
  cuenta_id uuid REFERENCES cuentas(id),
  usuario text,
  motivo text,
  PRIMARY KEY (pago_id, tipo),
  CHECK (
    (origen = 'historico' AND tipo = 'registro' AND fecha IS NULL AND cuenta_id IS NULL AND usuario IS NULL)
    OR (origen <> 'historico' AND fecha IS NOT NULL AND cuenta_id IS NOT NULL AND usuario IS NOT NULL)
  ),
  CHECK ((tipo = 'registro' AND motivo IS NULL)
         OR (tipo = 'anulacion' AND motivo IS NOT NULL AND length(btrim(motivo)) BETWEEN 5 AND 300))
);

INSERT INTO eventos_pago (pago_id, tipo, origen)
SELECT id, 'registro', 'historico' FROM pagos;

UPDATE estado_aplicacion SET revision = revision + 1;

