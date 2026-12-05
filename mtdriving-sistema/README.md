# MTDRIVING · Sistema web de gestión integral

Prototipo funcional del entregable del proyecto. Reúne en una sola aplicación los 7 componentes:
panel de indicadores, interesados (TikTok/WhatsApp), alumnos, clases y horarios, pagos,
flota y mantenimiento, e inventario de accesorios.

## Abrir sin instalar nada
Doble clic en `../MTDRIVING_Sistema_Web.html` (archivo único, funciona sin internet).
Los datos se guardan en el navegador (localStorage). La primera vez se cargan datos de demostración.

## Usuarios (roles)
| Usuario | Acceso |
|---|---|
| Dueño de la academia (Administrador) | Todo, incluida Configuración y respaldo |
| Coordinador e instructor | Interesados, alumnos y clases; registra pagos y préstamos |
| Contabilidad | Pagos completo; alumnos y clases solo lectura |
| Mantenimiento de flota | Flota e inventario; alertas en el panel |

## Desarrollo
```bash
npm install
npm run dev      # servidor local con recarga
npm run build    # genera dist/index.html (archivo único)
```
Tecnologías: React 19, TypeScript, Vite, Tailwind CSS. Toda la lectura y escritura de datos pasa por
`src/data/repositorio.ts`, que es la única pieza a reemplazar para usar una base de datos en la nube.
Las reglas de negocio (cruces de horario, saldos, alertas) están en `src/lib/reglas.ts`.
