# MTDRIVING con PostgreSQL

La aplicación React sirve la interfaz desde el mismo puerto que la API Node.js.
Docker Compose levanta PostgreSQL, aplica las migraciones y después arranca la
aplicación. El HTML portátil de la raíz se mantiene como demo independiente.

## Iniciar y verificar

1. Inicia Docker Desktop o un motor compatible con Docker Compose v2.
2. Edita el archivo local `.env`. Si no existe, copia `.env.example` a `.env`.
   Cambia la contraseña antes de crear el volumen. Ajusta `APP_PORT` si el
   puerto predeterminado está ocupado. Completa el nombre, el correo y la
   contraseña inicial de administración. Para poblar una base nueva con datos
   ficticios, define `SEED_DEMO=true` antes del primer arranque.
3. Ejecuta desde la raíz:

   ```powershell
   docker compose config --quiet
   docker compose up --build -d
   docker compose ps
   Invoke-RestMethod http://localhost:8080/api/health
   ```

4. Abre `http://localhost:8080` o el puerto definido en `.env`.
   Entra con `ADMIN_INICIAL_CORREO` y `ADMIN_INICIAL_CLAVE`. Registra
   instructores en Configuración y motos en Flota antes de programar clases.
   Reemplaza `8080` en los comandos si usas otro puerto.

## Usuarios y acceso

- El primer administrador se crea durante la migración. Cambiar `ADMIN_INICIAL_*`
  después de crear la cuenta no cambia sus credenciales. El entorno de la
  aplicación recibe solo la configuración de la cookie, sin la contraseña inicial.
- El administrador usa **Usuarios → Registrar usuario** para crear cuentas
  individuales y asignar uno de los cuatro roles. Puede editar el rol y activar
  o desactivar las demás cuentas. Las sesiones de la cuenta afectada se revocan.
- El coordinador gestiona interesados, alumnos y clases, registra pagos y
  gestiona préstamos y devoluciones. Contabilidad gestiona pagos y consulta
  alumnos y clases. Mantenimiento gestiona flota e inventario y ve las alertas.
  Solo Administración registra usuarios y cambia roles.
- Las sesiones usan cookies `HttpOnly` y `SameSite=Strict`, con una vigencia de
  ocho horas. La aplicación se publica en `127.0.0.1` y PostgreSQL permanece en
  la red interna de Compose. Para exponer el sistema mediante HTTPS, activa
  `COOKIE_SEGURA=true` y conserva el encabezado Host al reenviar solicitudes.
- Los respaldos JSON de Configuración solo contienen datos de operación y
  perfiles de la demo. El respaldo PostgreSQL incluye también las cuentas,
  sus hashes y las sesiones. Guarda ese archivo con acceso restringido.

## Operación

| Acción | Comando desde la raíz |
| --- | --- |
| Aplicar migraciones pendientes | `docker compose run --rm migrate` |
| Revisar arranque y migraciones | `docker compose logs db migrate app` |
| Exportar un respaldo PostgreSQL | `node scripts/backup.mjs` |
| Detener conservando los datos | `docker compose down` |

El respaldo queda en `backups/` como un archivo `pg_dump` en formato
personalizado. El volumen `postgres_data` conserva los datos entre arranques.
El usuario y la contraseña del contenedor de PostgreSQL se aplican al
inicializar un volumen nuevo. Para cambiar credenciales en un volumen
existente hay que actualizar también el rol en PostgreSQL.

Si quieres trasladar datos de la demo local, exporta su respaldo JSON desde
Configuración y luego impórtalo desde Configuración en la aplicación Docker.
La importación reemplaza el estado actual después de la confirmación y queda
sujeta a las restricciones del esquema. Conserva el respaldo original si
PostgreSQL rechaza algún registro.

## Trazabilidad de pagos

- Administrador y Contabilidad pueden **Anular** un pago con un motivo de
  entre 5 y 300 caracteres. Coordinación puede registrar pagos y consultar
  su historial.
- El pago anulado conserva el monto, la inscripción, la referencia y el
  comprobante. La caja y los ingresos se recalculan con los pagos vigentes
  y el importe anulado vuelve al saldo pendiente de su inscripción.
- La bitácora usa la hora del servidor y la cuenta autenticada. Los pagos
  previos conservan el registrador disponible y su fecha de operación.
  La fecha exacta de alta solo aparece cuando quedó registrada en la bitácora.
- La importación conserva todos los pagos existentes. Si el respaldo omite
  alumnos o inscripciones necesarios para esos pagos, la API lo rechaza.
  Las anulaciones importadas quedan identificadas como tales en el historial.

## API y OpenAPI

- Abre `http://localhost:8080/docs` para consultar Swagger UI. El contrato
  OpenAPI está en `/api/openapi.json`. Inicia sesión en la aplicación desde
  el mismo origen para probar operaciones protegidas.
- `GET /api/modulos/{modulo}` devuelve las colecciones visibles del módulo.
  `PATCH /api/modulos/{modulo}` recibe cambios por registro con su valor
  anterior y su valor nuevo. El servidor valida la sesión, los permisos y
  el estado de cada registro antes de guardar el conjunto en una transacción.
- Los módulos son alumnos, interesados, agenda, pagos, flota, inventario y
  configuración. La conversión de interesados y los movimientos de inventario
  agrupan varios registros en un solo guardado.
- `GET /api/estado` es la lectura inicial de la aplicación. La restauración
  completa está en `POST /api/respaldos/restaurar`. `PUT /api/estado` se
  conserva como interfaz de compatibilidad y está marcada como obsoleta.

## Reglas de agenda

- Cada clase ocupa una hora y los turnos configurados deben empezar entre
  las 08:30 y las 16:00 para terminar dentro del horario de atención.
- Al guardar, la API comprueba dentro de la transacción el cupo simultáneo,
  los cruces de alumno y moto, la capacidad del instructor, la disponibilidad
  de los recursos y las horas de la inscripción.
- Reprogramar guarda el nuevo turno y conserva el anterior en el historial.
  La interfaz confirma la reserva, reprogramación o asistencia después de
  recibir respuesta de PostgreSQL.
- La restauración de un respaldo es una operación explícita de administrador
  que conserva el historial y aplica las restricciones relacionales.
- Ejecuta `npm --prefix server test` para comprobar las reglas de agenda.

## Modelo y alcance

- El esquema relacional `db/001-inicial.sql` separa alumnos, interesados,
  paquetes, inscripciones, clases, pagos, flota, inventario, usuarios y
  configuración. Las claves foráneas vinculan clases y pagos a la inscripción.
- React sigue usando una lectura inicial agrupada y guarda por módulo.
  PostgreSQL actualiza las filas afectadas. Las escrituras concurrentes sobre
  el mismo registro responden con un conflicto de actualización. La
  restauración completa usa la revisión global como control adicional.
- Desde la ficha de un alumno, **Contratar otro paquete** crea una inscripción y
  conserva las anteriores. Cada inscripción conserva el nombre, las horas y el
  precio acordados. Clases y pagos permiten elegir la inscripción, y el historial
  muestra a qué paquete pertenece cada registro.
- La migración `003-inscripciones-multiples.sql` conserva las inscripciones, clases y
  pagos existentes. Los respaldos JSON de la versión 1 se convierten al
  formato nuevo al importarlos y conservan la relación con el paquete original.
- `npm run dev` desde `mtdriving-sistema/` conserva el modo local.
  La imagen Docker compila React con `VITE_PERSISTENCIA=postgres`.
