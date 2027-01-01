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
