# Motor de planificación · Fase 2.3A

El módulo `src/domain/finance` responde cuánto apartar de cada ingreso. Recibe datos explícitos y devuelve un informe nuevo. No lee el reloj, las pantallas, el almacenamiento ni la red. No necesita reconstruir el historial de gastos cotidianos. El usuario proporciona un saldo confirmado y los gastos futuros que desea contemplar. Para integrar aplicaciones, usar el contrato 2.3A al final de este documento. Este contrato actualiza el corte semanal y la política de ingresos extraordinarios de las fases anteriores.

## Arquitectura y API

| Archivo o carpeta | Responsabilidad |
| --- | --- |
| `models/index.ts` | Contratos de entrada, definiciones, ocurrencias, hechos y estados |
| `recurrence/calendar.ts` | Fechas civiles, semanas, meses y límites |
| `recurrence/generate.ts` | Identidad de los ciclos e ingresos modificados |
| `calculations/money.ts` | Validación, sumas seguras y reparto de residuos |
| `calculations/plan.ts` | Elegibilidad, cobertura y sugerencias por ciclo |
| `projections/validate.ts` | Referencias y coherencia de los hechos |
| `projections/cash.ts` | Saldo confirmado y desglose de cada ingreso |
| `projections/project.ts` | Horizonte, calendario, totales y advertencias |
| `scenarios/chihuahua.ts` y `tests/` | Caso reproducible y pruebas de invariantes |

Importar desde `src/domain/finance/index.ts`. Se exportan los tipos de dominio y `Projection`, inferido a partir de la función pública.

| Función | Resultado |
| --- | --- |
| `dates(schedule, from, to, includeNext?)` | Días del intervalo inclusivo y, opcionalmente, el primero posterior |
| `occurrenceId(id, date)` | Clave estable de ingreso o vencimiento, con null para una fecha inicialmente desconocida |
| `incomesBetween(incomes, changes, from, to)` | Ocurrencias ordenadas, incluidas las omitidas para consulta |
| `obligationsThrough(obligations, to)` | Ciclos desde el ancla y primer ciclo posterior por definición |
| `coverage(target, paid, reserved)` | Pendiente y excedente usando la reserva neta |
| `distribute(amount, count)` | Vector de centavos exactos |
| `project(input)` | Informe completo de la proyección |

### Ejemplo mínimo

```ts
import { project, occurrenceId, type ProjectionInput } from "@/domain/finance";

const input: ProjectionInput = {
  from: "2027-01-08", to: "2027-01-31", openingBalance: 0,
  incomes: [{
    id: "salary", name: "Sueldo", amount: 550000,
    schedule: { unit: "week", anchor: "2027-01-08" }
  }],
  changes: [{ incomeId: "salary", date: "2027-01-08", status: "received" }],
  obligations: [{
    id: "rent", name: "Renta", amount: 300000,
    schedule: { unit: "month", anchor: "2027-02-01" }
  }]
};
const original = project(input);
const revised = project({
  ...input,
  confirmed: [{
    incomeId: occurrenceId("salary", input.from),
    occurrenceId: occurrenceId("rent", "2027-02-01"),
    amount: 45000
  }]
});
// original.rows.map(r => r.suggested) → [75000, 75000, 75000, 75000]
// revised.rows.map(r => r.suggested) → [0, 85000, 85000, 85000]
// revised.actual → { balance: 550000, reserved: 45000, free: 505000 }
```

## Contrato de entrada

- `from` es la fecha de referencia y primer día visible. `to` es el último día visible. Son días civiles, sin hora ni sufijo de zona.
- `openingBalance` es el efectivo total, incluidas las reservas, después de los hechos anteriores a `from` y antes de sus pagos. Para un ingreso del día ya incluido, marcar `includedInBalance: true`. Las demás entradas confirmadas del día se suman una vez. Un saldo que ya incluye pagos de hoy debe normalizarse al corte indicado antes de llamar al motor.
- `incomes` define el importe habitual. `changes` identifica **la definición** por incomeId y fecha, permite reemplazar su monto y fija expected, received o skipped. Solo se pueden confirmar hechos hasta la referencia. Una fuente única es extraordinaria por defecto. Se puede declarar extraordinaria explícitamente.
- `obligations` usa amount como objetivo conocido o estimado según estimated. Una definición con schedule crea vencimientos independientes. La ventana opcional usa endDay dentro del mismo mes o days como desplazamiento desde el objetivo. fundingFrom limita el primer día de financiación.
- `reserves` es el fondo base por ocurrencia antes de los hechos enumerados. `confirmed` añade aportaciones reales identificadas por **ocurrencia de ingreso** y vencimiento. No incluir un mismo depósito en ambos. Se puede representar el procesamiento de un ingreso con cero. Para conservar una confirmación histórica, incluir el ingreso original como recibido en changes.
- `payments` contiene pagos ya realizados. fromReserve especifica la porción que consume una reserva aquí declarada. Si se proporciona un snapshot de reservas ya netas, omitir los movimientos que las formaron y no volver a descontar lo consumido antes del corte. Cada pago histórico sigue contando para el monto cubierto.
- `expenses` recoge gastos previstos independientes que se atribuyen al último ingreso disponible en o antes de su fecha. Con varios ingresos el mismo día se conserva el orden de entrada. Un gasto previo al primer ingreso se descuenta una vez del acumulado y genera un aviso. No introducir también como gasto el pago de una obligación modelada.
- Se rechazan identificadores repetidos dentro de una colección, montos inválidos, confirmaciones sin respaldo, depósitos que exceden su ingreso, consumos de reservas inexistentes y fechas inválidas. Los hechos deben corresponder a ocurrencias generadas. Solo enviar hechos de definiciones activas y del horizonte relevante. Los errores de entrada lanzan RangeError. Una insuficiencia del plan futuro se devuelve como dato.

## Interpretación del resultado

- `actual` contiene balance, reserved y free confirmados. `previousFree` separa el sobrante anterior. `paidFromFree` es la parte de los pagos de hoy financiada fuera de los apartados.
- `timeline` enumera ingresos con su estado, objetivos, cierres de ventanas, pagos del día, gastos, sugerencias y confirmaciones visibles. No es un libro contable que deba sumarse. `incomesByDate` indexa las recepciones visibles y `obligationsByDate` los objetivos calculados, incluidos los de anticipación.
- `rows` muestra ingresos utilizables, desglose proposed y fixed, importes suggested, confirmed y expense, compromiso required, neto free, saldo anterior prior, acumulado accumulated y faltante shortfall. Un neto negativo cuantifica un déficit.
- `plans` desglosa cada vencimiento, los pagos y reservas netas, el pendiente, el excedente y alternativas en ventana. `coverage` usa solo hechos. `forecast` distingue covered, projected, uncertain, insufficient y undated. Una reserva suficiente para una estimación sin fecha no garantiza el vencimiento.
- `byObligation` agrupa las aportaciones visibles por definición. `totals` resume el periodo y expone por separado el déficit del horizonte extendido. `projection` conserva ingresos, gastos y filas de cálculo extendidas, recursos y demanda obligatoria. Sus filas posteriores al corte solo financian los ciclos seleccionados para este informe.
- `warnings` agrupa los avisos. `deadlineGaps` mide déficits acumulados por fecha límite. No sumar estas observaciones entre sí.

## Reproducción

Desde la raíz, ejecutar `TZ=America/Chihuahua pnpm test` y `TZ=America/Chihuahua pnpm finance:simulate`. El comando usa runnerImport de Vite para ejecutar los mismos módulos TypeScript sin iniciar un servidor. La salida aplica formato MXN al final.

El escenario cubre del 8 de enero al 28 de febrero de 2027. Se confirmó únicamente el primer sueldo. La renta de enero se pagó antes del corte. Los consumos de gas son cuatro objetivos explícitos de $200 los sábados 16 y 30 de enero y 13 y 27 de febrero, después del segundo viernes de cada par. La electricidad tiene un objetivo estimado de $1,000 y aporta hasta $125 por semana. El agua permanece fuera de la financiación obligatoria.

El motor prolonga el cálculo hasta el 21 de marzo por internet. Los viernes 19 y 26 de febrero y 5 y 12 de marzo comparten los $570 de marzo. Solo los primeros dos cuentan en el resumen visible. Los ocho sueldos suman $44,000. Los compromisos son $6,000 de renta, $1,425 de internet, $1,000 de electricidad, $800 de gas y $4,000 de gasolina. Quedan $30,775 proyectados. El efectivo libre confirmado al inicio es $5,500.

## Límites

Se modela efectivo no negativo, sin sobregiros confirmados. El contrato exige identificadores coherentes y no puede reconocer el mismo hecho presentado con dos identificadores diferentes. No se reconstruyen horas, conciliaciones externas ni gastos omitidos. Los recorridos por ciclo e ingreso priorizan la legibilidad para historiales personales acotados. No hay optimización global ni garantía de cobro. Desde la fase 2.3B la interfaz usa el adaptador de la demo local. Ver [reglas](financial-rules.md) y [hoja de ruta](roadmap.md).

## Fase 2.2 · Protección y redistribución

La función project sigue siendo el cálculo original. La API adicional se importa del mismo index.ts. La configuración está en centavos y puntos básicos, sin dependencias nuevas. No hay efectos laterales.

```ts
import {
  planWithProtection, protectedAmount, confirmContribution,
  type Protection
} from "@/domain/finance";
import { scenario } from "@/domain/finance/scenarios/chihuahua";

const policy: Protection = {
  mode: "COMBINED", fixedMinimum: 200000, basisPoints: 4000
};
const minimum = protectedAmount(350000, policy); // 200000
const report = planWithProtection(scenario, policy);
const choice = {
  occurrenceId: "rent@2027-02-01", incomeId: "salary@2027-01-08",
  amount: 45000
};
const preview = planWithProtection(scenario, policy, choice);
if (preview.preview?.canConfirm) {
  const revised = confirmContribution(scenario, policy, choice);
  const updated = planWithProtection(revised, policy);
}
```

- `planWithProtection(input, policy?, edit?)` devuelve ProtectedProjection. Sin configuración y sin edición conserva el reparto base. Desde 2.3A se excluyen los extraordinarios del reparto automático en todas las modalidades.
- `protectedAmount(income, policy)` obtiene el mínimo de la semana completa.
- `confirmContribution(input, policy, edit, authorizeException?)` valida el ingreso recibido y la capacidad en el momento de la llamada. Devuelve otra entrada con la confirmación añadida. El cuarto argumento solo puede ser verdadero tras el consentimiento para ese par y monto. No se guarda ni se reutiliza. No se permiten fechas futuras, registros duplicados, montos superiores al pendiente ni efectivo inexistente.
- `rows` compara los ingresos visibles y sus propuestas original y ajustada. `weeks` agrupa los ingresos ordinarios del horizonte extendido. No sumar las capacidades individuales de ingresos de una misma semana. El límite conjunto es weeks[].capacity. `plans` identifica el pendiente real, la asignación proyectada, lo usado en ventana y el faltante de cada ciclo. coverage conserva los hechos. forecast resume solo la proyección.
- `events` proporciona códigos, identidad de la definición y del vencimiento, diferencias con signo y fechas afectadas. Los textos de presentación viven en scripts/finance.mjs. `totals.redistributed` cuenta el mínimo entre aumentos y reducciones por ciclo en todo el horizonte, una sola vez. El resto de una reducción sin destino queda pendiente. `totals.free` mide el acumulado al corte visible.
- `preview` representa un único valor temporal, incluso cero. Está separado de proposed y fixed. `diagnostics` separa causas, déficit de objetivos fechados, déficit de gastos y protección incumplida. Ver las [reglas](financial-rules.md).

### Red de capacidad

1. capacity.ts calcula límites reales por recepción y un límite compartido por semana. Descuenta hechos antes de crear aristas. Los saldos anteriores y fondos reservados no son fuentes del grafo.
2. allocate.ts crea nodos de obligaciones, ingresos y semanas. Cada ingreso conecta con su semana y cada semana con el sumidero. Solo hay aristas de obligación a ingreso cuando el ciclo, la fecha y los hechos permiten esa asignación. Una edición fija se resta de ambos extremos antes de distribuir el pendiente restante.
3. Los objetivos con fecha se procesan por urgencia, cantidad de ingresos elegibles, fecha límite e identificador. Cada uno inyecta tanto flujo como admita la red residual. Una arista inversa permite cambiar el ingreso que cubre una obligación anterior sin disminuir el total ya financiado de esa obligación. Así se pueden anticipar y aplazar aportaciones.
4. flow.ts busca caminos de costo mínimo con Bellman-Ford y envía el cuello de botella entero. Las aristas inversas tienen costo negativo. Los costos BigInt separan tres objetivos en orden lexicográfico. Primero minimizar centavos dentro de la ventana tras el objetivo, después minimizar centavos que exceden el reparto preferido y finalmente favorecer cambios en objetivos flexibles. Las primeras unidades hasta la cuota preferida cuestan cero. En empates se conserva el primer camino encontrado, según orden de entrada y fechas.
5. Los fondos provisionales añaden un límite por semana. Pueden inducir movimientos de cuotas ordinarias pero no reducir financiación fechada ni incrementar el uso de ventanas. El dinero manual sin cuota ni fecha permanece fuera del reparto.
6. report.ts reconcilia el resultado y repite el cálculo sin mínimo, conservando los demás límites. explain.ts genera los eventos tipados. Nunca se devuelve el contrafactual como plan autorizado.

### Garantías y complejidad

Para un conjunto fijo de ciclos, ingresos, gastos asignados y ediciones, cada unidad de flujo representa un centavo. Una asignación admisible de objetivos fechados equivale a un flujo que respeta esas capacidades. Al añadir una obligación, si existe un camino de aumento se conserva el suministro neto anterior y se aumenta el nuevo. Si ya no existe, el corte residual impide enviar más sin reducir lo previamente asignado. Al finalizar, cualquier aumento del total tendría que comenzar en una obligación con demanda sin cubrir. Una aumentación posterior no vuelve alcanzable el sumidero desde una fuente bloqueada, porque todos los nodos del camino aumentado ya podían alcanzar el sumidero. Se obtiene un máximo total con prioridad lexicográfica entre demandas. En particular, se encuentra cobertura completa cuando existe dentro de esta red. La búsqueda exhaustiva independiente contrasta la cobertura máxima en 160 instancias pequeñas reproducibles.

Con V nodos, E aristas incluyendo inversas y A aumentos, el costo del solucionador es O((A + B)VE) por corrida con B objetivos. La memoria de la red es O(V + E). Cada aumento mueve al menos un centavo y A está acotado por la demanda total en centavos. Es una cota seudopolinomial. Los informes usan recorridos adicionales de filas y ciclos. Se ejecutan corridas adicionales para contrastar mínimos o decisiones manuales. Conviene medir antes de usar historiales largos.

Las garantías se limitan al horizonte generado y al efectivo ordinario modelado. No garantizan ingresos futuros, gastos omitidos, orden intradía, distribución uniforme, maximización del número de recibos completos ni optimalidad para objetivos futuros aún no generados. El prefijo se conserva ante cortes que no introducen competencia adicional ni cambian los límites semanales. Un recálculo con nuevos compromisos puede cambiarlo. Se mantiene la fecha de corte de la fase 2.1 y se considera la primera ocurrencia posterior de cada serie. Una semana incompleta usa los ingresos presentes en el horizonte, sin inferir cobros anteriores a from. La API de simulación admite una colección de ediciones temporales por llamada.

### Comando de terminal

```sh
pnpm finance:simulate
pnpm finance:simulate --scenario=vacation
pnpm finance:simulate --scenario=all
```

La primera llamada conserva la tabla de Chihuahua. Los valores disponibles son default, protected, vacation, low, anticipation, insufficient, unavoidable, manual, surplus, extra, competition y window. Los últimos once habilitan protección. El selector all incluye también los seis escenarios de 2.3A. El caso de sueldo reducido mueve $260 de renta del 8 al 15 de enero. La distribución no requiere que todos los viernes queden iguales.

## Contrato para integración · Fase 2.3A

El punto de entrada es `src/domain/finance/index.ts`. No requiere Vue, Pinia ni almacenamiento. En `planning/`, edits.ts trata las decisiones temporales, preview.ts prepara consultas y diferencias y batch.ts valida y aplica operaciones completas. La interfaz debe conservar por separado la entrada confirmada, la política y las ediciones. El informe es derivado.

| API | Uso |
| --- | --- |
| setContribution(edits, choice) | Inserta o reemplaza exclusivamente el par ingreso-vencimiento |
| resetContributions(edits, pair?) | Retira un par o todas las ediciones si se omite pair |
| previewContributions(input, policy?, edits?) | Devuelve ContributionPreview con filas, próximos vencimientos, diferencias, resumen, versión y necesidad de autorización |
| incomeDistribution(preview, incomeId) | Consulta la fila de una ocurrencia de ingreso utilizable |
| weekPlan(preview, date) | Recupera datos, ingresos previstos y omitidos, estado, gastos y protección de la semana civil |
| financialSummary(report) | Construye los diagnósticos que también se entregan en preview.summary |
| prepareBatch(preview, id) | Copia únicamente las elecciones explícitas y su versión esperada |
| authorizeException(batch) | Asocia la autorización del usuario al contenido exacto de ese lote |
| confirmContributions(input, policy, batch) | Devuelve state, preview recalculada y replayed, o rechaza el lote completo |

### Ejemplo de uso

```ts
import {
  previewContributions, setContribution, resetContributions, incomeDistribution,
  weekPlan, prepareBatch, confirmContributions, authorizeException,
  type Contribution, type ProjectionInput, type Protection,
} from "@/domain/finance";

function prepare(input: ProjectionInput, policy: Protection, id: string) {
  let edits: Contribution[] = [];
  const incomeId = "salary@2027-01-08";
  edits = setContribution(edits, { incomeId, occurrenceId: "rent@2027-02-01", amount: 50000 });
  edits = setContribution(edits, { incomeId, occurrenceId: "internet@2027-01-17", amount: 40000 });
  const draft = previewContributions(input, policy, edits);
  const row = incomeDistribution(draft, incomeId);
  const week = weekPlan(draft, input.from);
  const undoRent = resetContributions(edits, edits.find(e => e.occurrenceId === "rent@2027-02-01")!);
  return { draft, row, week, undoRent, command: prepareBatch(draft, id) };
}

function commit(input: ProjectionInput, policy: Protection,
                command: ReturnType<typeof prepareBatch>, consentForThisBatch: boolean) {
  const operation = consentForThisBatch ? authorizeException(command) : command;
  return confirmContributions(input, policy, operation);
}
```

Solicitar consentimiento solo si draft.requiresAuthorization es verdadero y mostrar draft.protectionImpact. La confirmación recibe el estado vigente. Una versión obsoleta exige revisar las nuevas sugerencias. Para confirmar también sugerencias intactas, convertir cada propuesta deseada del ingreso recibido en una elección explícita y volver a previsualizar. Nunca confirmar automáticamente sugerencias de otros ingresos.

### Identidad, atomicidad y reintentos

La clave lógica de un ajuste es (incomeId, occurrenceId). El orden canónico evita resultados dependientes de la secuencia de edición. Se preservan ceros. Un par repetido en la misma entrada es un error. Cada registro confirmado lleva el operationId del lote. Una repetición con los mismos pares e importes es inocua incluso después de serializar el estado. Reutilizar ese ID con importes diferentes falla. Mantener el mismo ID durante reintentos y emitir otro para una decisión nueva.

La versión compara JSON canónico del estado y la política. La autorización incluye versión, ID y elecciones, y no se almacena en los movimientos. Es una comprobación de coherencia local, sin autenticación ni garantías de concurrencia entre dispositivos. La versión contiene información financiera y debe permanecer en memoria, fuera de los registros de telemetría. Los reintentos dependen de conservar el historial de identificadores. En una integración remota se necesitarán versiones transaccionales y unicidad de operaciones.

Todas las validaciones y la nueva proyección se ejecutan antes de devolver el estado nuevo. Ninguna fase escribe sobre los parámetros. El llamador solo reemplaza el estado después del retorno exitoso. Se comparten referencias de datos que no cambiaron, por lo que las entradas se deben tratar como inmutables.

### Ciclo y presentación

El estado semanal se deriva de fechas, recepción, confirmaciones y propuestas. No se persiste una copia del estado. UPCOMING se aplica a semanas futuras, INCOME_PENDING a la semana sin cobro utilizable, READY_TO_PLAN a un cobro aún sin confirmar, PARTIALLY_CONFIRMED cuando quedan pares o cobros por resolver y CONFIRMED cuando los cobros relevantes ya no tienen propuestas abiertas tras la confirmación. CLOSED corresponde a semanas pasadas o cerradas expresamente mediante closedThrough, inclusive. Usar el domingo como cierre semanal. La colección skipped identifica omisiones sin generar dinero. Una deuda insuficientemente financiada puede coexistir con una semana procesada. Consultar siempre summary.risks.

En cada distribución, selected son elecciones temporales, proposed contiene las sugerencias ajustables, fixed son hechos y reserved suma las tres partes para fines de planificación. expense contiene gastos previstos. summary.actual.reserved es el fondo confirmado. differences compara la selección frente al plan ya protegido sin ediciones y contiene también los cambios de semanas futuras. upcoming lista ciclos fechados pendientes. report.events conserva las explicaciones del motor respecto al reparto base.

### Simulación y medición

`pnpm finance:simulate --scenario=all` ejecuta los doce casos anteriores y multi-edit, batch-confirm, partial-week, override, extra-manual y diagnostics. Cada nombre se puede usar de forma individual. El lote de Chihuahua reserva $1,150 y deja $4,350 libres reales. Tras contemplar $500 de gasolina quedan $3,850 planificados.

`TZ=America/Chihuahua pnpm finance:benchmark` mide la API completa de previsualización con performance.now(), sin incluir la carga de Vite ni impresión de tablas. Cada variante tiene cuatro calentamientos y veinte mediciones. La mediana promedia las dos posiciones centrales y el p95 corresponde al rango 19. Las 12 combinaciones usan 1, 3, 6 o 12 meses y 5, 15 o 30 definiciones mensuales. Se comparan cero, uno y cinco ajustes de $50. Una variante adicional reduce el primer ingreso de $5,500 a $2,600 para forzar competencia. La medición inicial es una proyección sin ediciones tras calentamiento, no el arranque en frío del proceso.

El perfil inicial de 12 meses y 30 obligaciones mostró barridos repetidos de Bellman-Ford, incluso para repartos completos de costo cero. La red conserva el algoritmo residual. Antes de buscar caminos, tryPreferred verifica conjuntamente los límites individuales y semanales de todas las cuotas preferidas de la obligación. Si caben, satura esas cuotas y actualiza también los arcos inversos. El suministro anterior ya es de costo mínimo y una asignación adicional de costo cero es óptima porque las aristas originales no tienen costos negativos. Ante cualquier conflicto se ejecuta la búsqueda anterior. Las pruebas comparan ambas rutas en los escenarios existentes y mantienen la verificación exhaustiva de 160 redes. Se reutiliza la proyección sin editar y se omite el contrafactual de cobertura cuando ya se logró financiar todo lo fechado.

En la medición local con Node 26.12.0, el p95 con cinco ajustes fue de 4.53 ms para 3 meses y 30 obligaciones, 22.22 ms para 12 meses y 30 obligaciones y 42.07 ms al reducir el primer sueldo del último caso. Son referencias de CPU local, sin renderizado. La complejidad de peor caso de la red no cambia.

## Uso desde la aplicación · Fase 2.3B

La entrada local y la revisión bancaria se construyen en src/adapters/financeAdapter.ts. El dominio expone la misma comprobación de elegibilidad del asignador mediante canAllocate. Las filas incluyen cash, efectivo del ingreso después de compromisos inmutables y antes de descontar el mínimo, y toReserve, suma de elecciones y propuestas pendientes. El control de importe también respeta el efectivo confirmado, el límite compartido y las demás elecciones. La validación final sigue en el motor. Se conserva la estrategia de asignación de 2.3A.

El simulador de Vue utiliza tres meses desde el corte, mientras que el caso histórico de terminal termina el 28 de febrero. Un objetivo provisional puede recuperar cuotas después de febrero. Los faltantes de ambos horizontes pueden diferir aunque los apartados de hoy coincidan. Ver [arquitectura](architecture.md) y [reglas](financial-rules.md).
