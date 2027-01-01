# Margen

Mantén el foco en cuánto se puede gastar hoy sin comprometer pagos futuros. Esta fase valida la experiencia con datos ficticios. Lee README.md y docs/ antes de modificar reglas o persistencia.

- Trabaja en la raíz con pnpm. Usa Vue 3, script setup, TypeScript estricto sin any y Composition API.
- Escribe identificadores y archivos en inglés. Usa español mexicano en la interfaz, MXN en centavos enteros y fechas civiles locales.
- Mantén los ejemplos en src/mocks, las operaciones puras en src/utils, el estado en Pinia y el acceso a almacenamiento en src/services.
- Identifica recomendaciones simuladas. Un apartado nunca genera otro gasto. Evita datos personales reales, conexiones externas, autenticación real y despliegues en esta fase.
- Prioriza pantallas táctiles, navegación inferior, áreas seguras, contraste y teclado. Verifica los anchos de 375, 390, 430, 768 y 1440 px y ambos temas al modificar la interfaz.
- Ejecuta pnpm lint, pnpm test y pnpm build. El build incluye typecheck. Para cambios visuales y de PWA usa scripts/check.mjs como indica README.md.
- Documenta modificaciones de reglas o esquema. No hagas commits ni pushes automáticos.
