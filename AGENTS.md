# Margen

Mantén el foco en cuánto se puede gastar hoy sin comprometer pagos futuros. Esta fase valida la experiencia con datos ficticios. Lee README.md y docs/ antes de modificar reglas o persistencia.

- Trabaja en la raíz con pnpm. Usa Vue 3, script setup, TypeScript estricto sin any y Composition API.
- Escribe identificadores y archivos en inglés. Usa español mexicano en la interfaz, MXN en centavos enteros y fechas civiles locales.
- Mantén los ejemplos en src/mocks, las operaciones puras en src/utils, el estado en Pinia y el acceso a almacenamiento en src/services.
- Identifica recomendaciones simuladas. Un apartado nunca genera otro gasto. Evita datos personales reales, conexiones externas, autenticación real y despliegues en esta fase.
- Prioriza pantallas táctiles, navegación inferior, áreas seguras, contraste y teclado. Verifica los anchos de 375, 390, 430, 768 y 1440 px y ambos temas al modificar la interfaz.
- Ejecuta pnpm lint, pnpm test y pnpm build. El build incluye typecheck. Para cambios visuales y de PWA usa scripts/check.mjs como indica README.md.
- Documenta modificaciones de reglas o esquema. No hagas commits ni pushes automáticos.

## Dominio financiero desde la fase 2.1

- Lee docs/financial-engine.md y docs/financial-rules.md antes de tocar src/domain/finance. Su API pública se exporta en index.ts. Mantén el módulo independiente de Vue, Pinia, DOM, persistencia, red y reloj implícito.
- Separa el escenario de dominio en src/domain/finance/scenarios de los datos de la interfaz en src/mocks. Mantén la integración autorizada de 2.3B en el adaptador y versiona los cambios de esquema.
- Conserva las fechas civiles, los centavos enteros seguros y la separación entre hechos y sugerencias. Protege la identidad de cada ocurrencia, los pagos parciales y los saldos ya incluidos.
- Ejecuta también pnpm typecheck, TZ=America/Chihuahua pnpm test y pnpm finance:simulate. Verifica los ocho viernes, el saldo proyectado de $30,775 y la independencia del horizonte visible. La fase 2.2 se usa mediante planWithProtection. Conserva el escenario Chihuahua. Desde 2.3A project y DISABLED también excluyen extraordinarios del reparto automático.
- Para cambios en protección, ejecuta pnpm finance:simulate --scenario=all. Valida el reparto contra la búsqueda exhaustiva de semilla fija. No uses saldo previo ni extraordinarios de forma automática en ninguna modalidad. Las autorizaciones de excepción pertenecen a una sola operación y no se persisten.

## Fase 2.3A

- Usa previewContributions como entrada de simulación y prepareBatch / confirmContributions para aplicar decisiones explícitas. Mantén separados los borradores y los hechos. Las sugerencias y gastos previstos nunca se confirman por inferencia.
- No incluyas ingresos extraordinarios en el reparto automático ni siquiera en DISABLED. La fecha efectiva de recepción puede cambiar sin alterar el identificador previsto.
- Conserva las pruebas de equivalencia de la red residual. Ejecuta también TZ=America/Chihuahua pnpm finance:benchmark y los 18 escenarios. No registres versiones ni autorizaciones de lotes en telemetría.

## Fase 2.3B

- Conserva la integración de Inicio y Planificador mediante usePlanner y financeAdapter. El dominio sigue siendo independiente. No dupliques aportaciones confirmadas en Entry.saved ni persistas borradores.
- Ejecuta también node scripts/planner.mjs http://127.0.0.1:5173 con Vite activo. La simulación de /dev/planner se inyecta en memoria y solo está disponible durante el desarrollo.
