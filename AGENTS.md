# MTDRIVING · Memoria del proyecto

## Interfaz editorial

- El tema usa Inter incluido como recurso local, fondo pergamino, acciones vino, selección lila y fotografía original de motociclismo al atardecer.
- La navegación es horizontal en escritorio y se abre desde un menú en móvil. El panel, las pantallas de acceso y los componentes compartidos usan el mismo tema.
- Docker y el HTML portátil comparten las fuentes React. Para actualizar el archivo portátil, genera la compilación sin `VITE_PERSISTENCIA=postgres` y copia `dist/index.html` a `MTDRIVING_Sistema_Web.html`.

## Integración local con PostgreSQL

- El despliegue Docker inicia la API Node.js y PostgreSQL 17. La base aplica las migraciones de `db/` antes de servir la interfaz. La aplicación queda en el puerto local configurado en `.env`.
- Docker compila React en modo PostgreSQL. El desarrollo con Vite y el HTML portátil se mantienen como demo local. `.env.example` documenta las variables y `.env` queda fuera de Git y de la imagen.
- El esquema separa las inscripciones del alumno. Las clases y los pagos apuntan a la inscripción. La migración 003 permite contratar varias inscripciones desde la ficha del alumno y conserva las clases y pagos vinculados a la inscripción original.
- El guardado por módulo usa transacciones y compara las filas afectadas. La restauración usa control de revisión global. Se verificaron el arranque de Docker, la lectura y escritura de la API, el conflicto concurrente, la reversión por clave foránea, la semilla demostrativa, la repetición de la migración y la generación de un respaldo. También compilaron ambos modos y se verificó el alta de un interesado desde un navegador con tamaño móvil y su lectura desde otra sesión.
- La migración `db/002-cuentas.sql` crea cuentas individuales y sesiones. Docker crea el primer administrador con `ADMIN_INICIAL_*` en `.env`. El módulo Usuarios permite registrar cuentas, asignar los cuatro roles y cambiar el estado de acceso. La API protege escrituras y oculta los datos fuera del rol. El HTML portátil mantiene los perfiles de demostración.
- Los cambios de rol y las desactivaciones revocan las sesiones existentes. La versión PostgreSQL se verificó con los cuatro roles, pagos consecutivos, préstamos, rechazo de acciones sin permiso y cierre de sesión.
- La API valida los turnos de una hora dentro de la transacción, incluidos solapamientos, recursos activos, cupos y horas por inscripción. La interfaz espera la confirmación de PostgreSQL al guardar clases. El guardado operativo usa cambios por registro a través de módulos, con conflictos por registro y documentación en `/docs`.

## Trazabilidad de pagos

- La migración 004 conserva los pagos y añade `eventos_pago` para registrar altas y anulaciones. El servidor obtiene la identidad de la sesión y guarda cada evento en la misma transacción que el pago.
- Administrador y Contabilidad pueden anular con motivo. Los pagos anulados permanecen visibles y quedan excluidos de ingresos, caja y abonos. La importación protege los pagos que ya existen.
- El emblema de casco se usa en el acceso, la navegación y el icono del navegador. Los medios de pago tienen iconos propios en el listado y la caja.

## Validación integral de roles al 12 de diciembre de 2026

- Se validaron inicio y cierre de sesión con Administrador, Coordinador, Contabilidad y Mantenimiento en Docker con PostgreSQL y datos de prueba. La matriz automatizada ejecutó 114 solicitudes a la API, incluyó operaciones permitidas, rechazos por rol, ocultación de datos y revocación de sesiones.
- En navegador se comprobaron los módulos habilitados, las redirecciones de rutas restringidas y una operación principal de cada rol. Se corrigieron el panel de Mantenimiento con alumnos inscritos, el formulario de agenda accesible por enlace directo para Contabilidad y la visibilidad del apartado de préstamos en la ficha del alumno.
- Pasaron las 13 pruebas del servidor. Se reconstruyeron la imagen Docker y el HTML portátil y se actualizó la instancia Docker local.
- Para repetir la matriz API, ejecuta `node scripts/verificar-roles.mjs` contra una instancia Docker aislada con base propia, sin datos de demostración, en un puerto local de 18000 a 18999. Configura `MTD_ROLES_PUERTO`, `ADMIN_INICIAL_CORREO` y `ADMIN_INICIAL_CLAVE` con los valores de esa instancia de prueba. El script crea datos de prueba.

## Estado al 5 de diciembre de 2026

MTDRIVING es un prototipo para gestionar una escuela de manejo. La rama local `main` y la referencia local `origin/main` apuntaban a `42b616d` (`feat: first commit`). Los 30 archivos rastreados en el directorio coincidían con el contenido de ese commit al momento de la revisión. La aplicación vive en `mtdriving-sistema/` y el archivo `MTDRIVING_Sistema_Web.html` de la raíz es el entregable para abrir directamente en el navegador.

## Funcionalidad implementada

| Módulo | Alcance |
| --- | --- |
| Panel | Indicadores de inscripciones, ingresos, clases, conversión y deudas. Alertas de flota y stock. |
| Interesados | Registro por canal, seguimiento por estado, enlace de contacto por WhatsApp y conversión en alumno. TikTok funciona como canal de origen registrado. |
| Alumnos | Alta y edición, DNI de ocho dígitos y único, ficha, paquete contratado, horas, saldo e historial. |
| Clases | Agenda diaria y semanal, programación, asistencia y reprogramación. Control de capacidad, horario, horas disponibles y cruces por alumno, instructor y moto. |
| Pagos | Registro por Yape, Plin, efectivo y transferencia, control de operaciones duplicadas, comprobantes de imagen, saldos y caja. |
| Flota | Motos, kilometraje, estado operativo, mantenimientos y alertas por fecha o kilometraje. |
| Inventario | Accesorios, entradas, préstamos, devoluciones, bajas y alertas de stock. |
| Configuración | Horarios, cupos, paquetes, instructores y respaldo, importación y restablecimiento de los datos de demostración. |

Los perfiles de demostración son administrador, coordinador, contabilidad y mantenimiento. El coordinador registra pagos y gestiona préstamos y devoluciones. Contabilidad administra pagos y consulta alumnos y clases. Mantenimiento administra flota e inventario y ve las alertas en el panel. El administrador accede a todos los módulos.

## Arquitectura y desarrollo

- React, TypeScript, React Router con rutas hash, Vite y Tailwind CSS. Vite integra los recursos en un HTML que se puede abrir sin servidor. El enlace a WhatsApp requiere conexión.
- `src/App.tsx` define las rutas. `src/data/store.tsx` concentra el estado global, la sesión y la matriz de permisos. `src/pages/` aplica esas reglas a la navegación y a las acciones de cada módulo.
- `src/data/repositorio.ts` persiste una base JSON completa en `localStorage` bajo la clave `mtdriving-db`. El perfil activo se conserva en `sessionStorage`. `src/data/seed.ts` genera datos de demostración y `src/types.ts` define el modelo.
- `src/lib/reglas.ts` reúne validaciones y cálculos de negocio. `src/lib/fechas.ts` concentra fechas y formato en soles.
- Desde `mtdriving-sistema/`, usar `npm ci` para reproducir la instalación, `npm run dev` para desarrollo, `npm run build` para TypeScript y empaquetado, y `npm run preview` para consultar la salida compilada.

## Verificaciones de esta revisión

- El entregable de la raíz y el `dist/index.html` existente tenían el mismo SHA-256. Eso verifica que ambas copias coincidían.
- Pasaron 11 comprobaciones puntuales con Node sobre datos de demostración, validación de DNI, agenda, motos en mantenimiento, saldos, operaciones duplicadas, préstamos, stock y alertas.
- Se reprodujo que la importación acepta un respaldo sin `usuarios`. La comprobación solo exigía siete claves y omitía la validación de estructura y tipos. Un respaldo así puede dejar inutilizable el acceso al recargar.
- La compilación en copia temporal no quedó verificada. TypeScript no resolvió `lucide-react` y `react-router-dom` con la copia de dependencias disponible. La reinstalación falló por caché incompleta y porque el entorno no pudo resolver `registry.npmjs.org`. El repositorio no define un script de pruebas ni se realizaron pruebas de interfaz en navegador en esta revisión.

## Pendientes para retomar

1. Validar el esquema JSON, la versión y las referencias del respaldo antes de reemplazar la base. Conservar los datos actuales si la importación falla.
2. Completar la instalación y reproducir la compilación. Incorporar cobertura automatizada para agenda, pagos, préstamos, restauración y permisos. Revisar la regeneración del HTML de la raíz y el seguimiento de `tsconfig.tsbuildinfo`.
3. Si el prototipo pasa a operación real, incorporar autenticación y autorización en servidor, persistencia compartida y una estrategia de respaldo y migración. El acceso actual permite elegir un perfil de demostración y el navegador conserva datos personales y comprobantes en forma local.

