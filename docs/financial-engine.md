# Motor de planificación · Fase 2.1

El módulo `src/domain/finance` responde cuánto apartar de cada ingreso. Recibe datos explícitos y devuelve un informe nuevo. No lee el reloj, las pantallas, el almacenamiento ni la red. No necesita reconstruir el historial de gastos cotidianos. El usuario proporciona un saldo confirmado y los gastos futuros que desea contemplar.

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

Se modela efectivo no negativo, sin sobregiros confirmados. El contrato exige identificadores coherentes y no puede reconocer el mismo hecho presentado con dos identificadores diferentes. No se reconstruyen horas, conciliaciones externas ni gastos omitidos. Los recorridos por ciclo e ingreso priorizan la legibilidad para historiales personales acotados. No hay optimización global ni garantía de cobro. La interfaz sigue usando su propia demo. Ver [reglas](financial-rules.md) y [hoja de ruta](roadmap.md).
