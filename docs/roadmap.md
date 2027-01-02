# Siguientes fases

1. Validar con usuarios la lectura del disponible, el significado de apartar y la captura con una mano. Probar instalación en iOS y Android físicos, lector de pantalla y cambio de fecha.
2. Separar plantillas recurrentes, ocurrencias, pagos y transferencias. Conservar historial y evitar duplicados. Probar proyecciones y alertas de insuficiencia con las reglas acordadas.
3. Evaluar Supabase Auth y PostgreSQL con aislamiento por usuario, migraciones, recuperación de errores y sincronización offline. Definir la transición desde datos ficticios antes de aceptar datos reales.
4. Preparar pruebas de integración y publicación en Vercel cuando se autorice. Evaluar notificaciones reales con consentimiento.

## Estado de planificación

La fase 2.1 ya separa definiciones, vencimientos y hechos en un dominio aislado. Incluye recurrencias, reparto exacto, recálculo, ventanas, proyecciones y avisos. La demo visual continúa con sus cálculos y persistencia previos.

### Fase 2.2 implementada

Planificación aislada con mínimo semanal fijo, porcentual y combinado, redistribución por flujo, ventanas, simulación de una edición y diagnóstico de faltantes. DISABLED mantiene disponible la proyección anterior. No se integró con la aplicación visual ni se migraron datos.

### Fase 2.3A implementada

El dominio incorpora edición simultánea, confirmación conjunta, detección de reintentos y datos obsoletos, consultas semanales, diagnósticos separados y mediciones reproducibles. La asignación de extraordinarios requiere intención explícita en cualquier modalidad. La aplicación visual y su persistencia continúan sin integración.

### Fase 2.3B implementada

Inicio y Planificador comparten el motor. Se integraron la confirmación local de ingresos, ediciones simultáneas, protección, distribución por apartado, revisión, historial y un simulador exclusivo de desarrollo. Las descripciones anteriores corresponden a cada fase en el momento de su entrega.

### Próximas validaciones

1. Cronometrar con usuarios el flujo de viernes en iOS y Android físicos. Revisar teclado virtual, lector de pantalla, vibración y cambio de fecha.
2. Separar plantillas de obligaciones del registro de vencimientos y permitir corregir hechos vinculados mediante operaciones reversibles con historial.
3. Conciliar gastos directos con movimientos y revisar nóminas tardías de semanas cerradas. Evaluar concurrencia transaccional cuando se autorice sincronización.
4. Medir horizontes largos en hardware móvil antes de considerar un Web Worker.

La persistencia remota, los fondos generales de reposición, el crédito y las integraciones bancarias quedan fuera de esta fase.
