# Arquitectura

Vite compila una SPA Vue. App.vue contiene la navegación y el acceso simulado. Vue Router define rutas y enlaces en src/router. Cada vista en src/views consume los mismos datos desde Pinia. La vista Ledger comparte la presentación de movimientos, obligaciones, apartados e ingresos.

## Flujo de datos

1. src/services/storage.ts carga la clave margen.demo.v1 de localStorage o llama a src/mocks/demo.ts.
2. src/stores/finance.ts mantiene los registros tipados en src/types y deriva listas y totales. src/utils/finance.ts implementa operaciones comprobables sin Vue. La fecha civil usa yyyy-MM-dd en hora local.
3. src/stores/sheet.ts coordina acciones. Sheet.vue usa un diálogo nativo modal, inferior en móvil y centrado en escritorio. La edición trabaja sobre una copia hasta guardar.
4. Un observador persiste el estado financiero completo. No se sincronizan pestañas. Para incorporar Supabase habrá que hacer asíncrona la carga, gestionar errores y versionar la migración del esquema.

## Interfaz e instalación

Tailwind 4 y variables CSS definen los temas. src/components/ui contiene el botón adaptado al patrón de código local de shadcn-vue con Reka UI, CVA y cn. components.json configura los alias. EntryRow centraliza la lectura de importes y estados. Lucide aporta iconos e Inter se sirve localmente.

vite-plugin-pwa genera manifiesto y service worker con Workbox. El precaché incluye el shell, JavaScript, CSS, fuente e iconos. Los cambios de usuario viven en localStorage. La caché no constituye un respaldo.

## Confirmación de obligaciones

Sheet abre PaymentConfirmation con una función de registro. usePayment bloquea confirmaciones concurrentes, espera el resultado y permite reintentar tras un error. finance.pay comprueba que la obligación siga pendiente y persiste el cambio antes de publicarlo en Pinia. El observador omite escrituras idénticas. El simulador de desarrollo inyecta una función sobre una copia independiente de la demo.

usePaymentView conserva temporalmente la vista anterior para animar la lista y los totales al cerrar el diálogo. No escribe en el estado financiero. El gesto usa Pointer Events, el trazo usa SVG y las partículas usan Web Animations. useFeedback administra Web Audio y vibración bajo activación del usuario. La clave experience se completa con valores predeterminados al cargar datos anteriores. Los efectos son opcionales y no condicionan el registro.

## Planificador semanal · Fase 2.3B

El adaptador financeAdapter traduce movimientos a ProjectionInput y modela tres meses civiles. useFinance conserva los hechos. usePlanner deriva la entrada, la política, previewContributions y weekPlan para Inicio y la vista semanal. El composable useWeeklyPlanner mantiene ediciones y selección efímeras. Los componentes reciben modelos de lectura. La ruta de desarrollo inyecta una copia independiente del escenario en la misma vista, sin escribir sus resultados en Pinia ni localStorage.

Cada edición usa setContribution o resetContributions. requestAnimationFrame agrupa los cambios y la revisión procesa el último cuadro pendiente. El adaptador convierte las propuestas visibles del ingreso elegido en elecciones explícitas, vuelve a simular y crea el lote con prepareBatch. La revisión agrupa únicamente ese lote. El consentimiento habilita authorizeException para la operación revisada. confirmContributions valida contra la entrada vigente. Una escritura fallida impide publicar el nuevo estado y mostrar la celebración. Al reintentar se conserva el ID. Una diferencia respecto de la última copia leída de localStorage bloquea la escritura y exige recargar. Esta comparación no es un bloqueo entre pestañas.

### Migración compatible

Se conserva la clave margen.demo.v1 y se agrega planning.version = 2 al cargar un documento anterior, sin escribir hasta el siguiente guardado. Se conservan movimientos, perfil y preferencias. Los campos históricos limit y minimum quedan inactivos. La política efectiva usa mode, fixedMinimum y basisPoints. direct representa una previsión semanal y groups relaciona cada identificador de obligación con su destino. receipts contiene la fecha programada, la fecha efectiva y la referencia al movimiento o el monto ya incluido. Sin movimiento ni monto indica omisión. confirmed guarda pares, centavos e identificador de operación. No se guardan versiones de simulación, autorizaciones, totales ni borradores.

Cada entrada de obligación conserva saved como reserva base. ledger suma los depósitos del planificador una sola vez para las vistas del registro. Al pagar se conserva dueOn para reconstruir el vencimiento, se registra el pago en la fecha efectiva y se consume su reserva. Los registros vinculados quedan protegidos de edición y eliminación. El retiro manual se limita al fondo base. Los pagos anteriores a la migración ya están en el saldo, sin reconstruir fechas desconocidas.

### Verificación

scripts/planner.mjs usa Chromium con cinco anchos, dos temas y un perfil temporal. En desarrollo se miden la llamada síncrona del motor y el intervalo hasta nextTick, sin incluir pintura de pantalla ni latencia de hardware. No se registran datos financieros en las mediciones. Se descartan cinco muestras iniciales y se conservan veinte. En una ejecución local del escenario ajustado la mediana fue 2 ms para el motor y 1.3 ms para Vue, con p95 de 2.6 y 1.9 ms respectivamente.
