# Margen

PWA de planificación financiera en español de México. La demo empieza en Inicio y conserva los cambios en este navegador. Usa únicamente datos inventados. Para probar el acceso simulado, abre Configuración y elige Cerrar sesión.

## Desarrollo

Probado con Node 26.12.0 y pnpm 9.0.6. Si mise selecciona otro Node que carece de pnpm, usa `mise exec node@26.12.0 -- pnpm dev` o activa ese entorno en tu terminal.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

## Verificación

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm preview --host 127.0.0.1
```

En otra terminal, con la vista previa activa, ejecuta `node scripts/check.mjs http://127.0.0.1:4173`. Usa Chromium en /usr/bin/chromium o define CHROMIUM con la ruta del ejecutable. Sin argumento prueba el servidor de desarrollo en 127.0.0.1:5173 y omite el modo offline. El script usa un perfil temporal y guarda capturas en /tmp. Para aplicar Prettier al código de la app ejecuta `pnpm format`.

## Prueba de la PWA

Usa la compilación de producción en localhost o HTTPS. Tras la primera carga con conexión, espera a que el service worker se active. Usa la opción de instalación del navegador o Agregar a inicio en iOS. El servidor debe redirigir las rutas de la SPA a index.html.

En Más → Configuración puedes restablecer los datos. Esto elimina los cambios locales de la demo y genera fechas relativas al día actual. Cerrar sesión conserva el estado local. La demo carece de protección de acceso.

Consulta [arquitectura](docs/architecture.md), [reglas financieras](docs/financial-rules.md) y [siguientes fases](docs/roadmap.md).

## Experiencia de pago

En Obligaciones, abre una pendiente y elige **Marcar como pagado**. Desliza la flecha y suelta al llegar al 90 % o activa **Confirmar sin deslizar** con teclado o toque. Puedes cerrar la confirmación sin cambios. Al ver el éxito, cerrar o pulsar Continuar conserva el registro. No se transfiere dinero.

En Configuración → Experiencia se ajustan animaciones, sonido, vibración y celebraciones. Las pruebas explícitas de efectos permiten escucharlos o verlos aunque estén desactivados para los pagos. El movimiento reducido del sistema tiene prioridad.

En desarrollo, abre [el simulador](http://127.0.0.1:5173/dev/animations) con la sesión ficticia iniciada. Permite repetir un pago aislado, provocar un fallo, probar efectos o restablecer la simulación. No se incluye en la compilación de producción. Con Vite activo, ejecuta `node scripts/payment.mjs` para probar los gestos y la persistencia en perfiles temporales de Chromium.

## Planificador semanal · 2.3B

Desde Inicio o Más abre [Planificador](http://127.0.0.1:5173/planificador). Elige la semana con las flechas y pulsa el periodo para volver a la actual. Cuando llegue la nómina, indica si es nueva, si ya está incluida en tu saldo o si corresponde a un movimiento existente. En Configuración → Protección semanal puedes elegir la modalidad, el gasto directo previsto de los viernes y el destino de cada reserva.

Los controles aceptan centavos y cero. Revisar apartados muestra las instrucciones manuales del ingreso seleccionado. Confirma una sola vez después de organizar tu dinero. Si el almacenamiento falla, revisa el estado antes de reintentar. Margen no realiza transferencias. Los cambios temporales se descartan al cambiar de ingreso, semana o pantalla.

En desarrollo visita [el simulador semanal](http://127.0.0.1:5173/dev/planner). Elige un caso de Chihuahua y usa Reiniciar escenario para empezar de nuevo. Las decisiones del simulador viven en memoria. La configuración general y la navegación de la aplicación siguen siendo las del perfil local.

Con Vite activo ejecuta `node scripts/planner.mjs http://127.0.0.1:5173`. La prueba crea un perfil temporal, verifica la confirmación, los gestos, ambos temas y la recarga. Guarda capturas en /tmp/margen-*.png e imprime tiempos en milisegundos. Consulta [el contrato de integración](docs/architecture.md).
