ALTER TABLE inscripciones ADD COLUMN "nombrePaquete" text;
UPDATE inscripciones i SET "nombrePaquete" = COALESCE(NULLIF(btrim(p.nombre), ''), 'Paquete ' || p.id)
FROM paquetes p WHERE p.id = i."paqueteId";
ALTER TABLE inscripciones ALTER COLUMN "nombrePaquete" SET NOT NULL;
ALTER TABLE inscripciones ADD CONSTRAINT inscripcion_alumno_unico UNIQUE (id, "alumnoId");

ALTER TABLE clases ADD COLUMN "alumnoId" text;
UPDATE clases c SET "alumnoId" = i."alumnoId"
FROM inscripciones i WHERE i.id = c."inscripcionId";
ALTER TABLE clases ALTER COLUMN "alumnoId" SET NOT NULL;
ALTER TABLE clases ADD CONSTRAINT clase_inscripcion_del_alumno
  FOREIGN KEY ("inscripcionId", "alumnoId") REFERENCES inscripciones (id, "alumnoId");
CREATE UNIQUE INDEX alumno_por_turno ON clases (fecha, hora, "alumnoId") WHERE estado <> 'reprogramada';

UPDATE estado_aplicacion SET version = 2, revision = revision + 1 WHERE version = 1;

