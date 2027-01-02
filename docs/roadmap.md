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

### Fase 2.3B recomendada

1. Crear un adaptador Vue externo al dominio que mantenga independientes la entrada confirmada, la política y las ediciones temporales. Derivar los datos de pantalla con previewContributions, incomeDistribution y weekPlan.
2. Mostrar los importes confirmados y planificados con etiquetas distintas. Explicar por separado riesgos de vencimientos, estimaciones sin fecha y límites personales.
3. Agrupar eventos de edición por cuadro. Medir en teléfonos y evaluar un Web Worker para horizontes largos. Descartar respuestas antiguas comparando revisión y secuencia de edición.
4. Antes de confirmar, revisar el lote exacto. Solicitar consentimiento si se requiere, reutilizar el identificador al reintentar y reemplazar el estado solo tras un retorno exitoso.
5. Probar cierre semanal, ingresos tardíos, cambios simultáneos y accesibilidad. Definir más adelante control de concurrencia remoto y conciliación de gastos reales.

La persistencia remota, los fondos generales de reposición, el crédito y las integraciones bancarias quedan fuera de esta fase.
