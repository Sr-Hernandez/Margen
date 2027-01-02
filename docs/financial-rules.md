# Reglas financieras

## Demo

Todos los montos de dominio son centavos enteros. Los formularios aceptan pesos con dos decimales. Intl.NumberFormat presenta MXN con configuración es-MX.

- Saldo = ingresos registrados menos gastos y obligaciones pagadas. El saldo inicial figura como ingreso. Un ingreso programado todavía no cuenta.
- Apartado = suma de reservas de obligaciones sin pagar. Disponible = saldo menos apartado. Puede ser negativo. Es una fotografía actual y no garantiza la cobertura de futuros vencimientos.
- Aportar mueve dinero disponible a la reserva hasta el menor entre disponible y pendiente. Retirar libera como máximo lo reservado. Ninguna de las dos acciones modifica el saldo.
- Pagar liquida la obligación completa, libera la reserva y registra el importe una sola vez mediante el mismo registro. La fecha de pago se muestra en movimientos y los nuevos pagos conservan el vencimiento original en dueOn. Solo los registros sin vínculos se pueden eliminar.
- Las recomendaciones de Inicio provienen del mismo plan semanal que la pantalla de edición.
- Al iniciar la demo se muestran $13,430.50 de saldo, $3,850.00 apartados y $9,580.50 disponibles.

## Motor aislado · Fase 2.1

Las reglas siguientes se aplican a [project](financial-engine.md). El adaptador de 2.3B integra estas reglas en el planificador.

### Dinero y hechos

Todos los importes se expresan en centavos MXN enteros seguros. Se valida cada suma. La presentación en pesos se realiza fuera del dominio. Solo los resultados de flujo o insuficiencia pueden representar una posición negativa.

Para un vencimiento, sea T el objetivo, P la suma de pagos, R la reserva vigente y A las aportaciones confirmadas.

- R = fondo base + A − importes de pagos tomados del fondo.
- Cubierto = P + R.
- Pendiente = máximo entre 0 y T − cubierto.
- Excedente = máximo entre 0 y cubierto − T. Se conserva hasta una instrucción explícita.
- Saldo real = saldo inicial + ingresos recibidos del día todavía no incluidos − pagos del día.
- Libre real = saldo real − suma de reservas vigentes.

Una sugerencia solo existe en el informe. Confirmar una aportación transfiere efectivo libre al fondo sin cambiar el saldo. Pagar reduce el saldo por el total y reduce el fondo por la porción utilizada. Por ejemplo, al pagar $1,500 usando $1,200 reservados, el libre disminuye $300. La misma porción no puede seguir contándose como reserva y pago.

### Reparto y recálculo

Para pendiente M y n ingresos elegibles positivos, calcular r = M módulo n y q = (M − r) / n. Los primeros r ingresos reciben q + 1 centavos y el resto recibe q. La suma vale nq + r = M. Por ejemplo, 100000 centavos entre tres dan 33334, 33333 y 33333. El orden es cronológico y los empates mantienen el orden de definición. El límite técnico es un millón de partes. La función de reparto rechaza n igual a cero. El plan evita dividir en ese caso y emite no-income si queda pendiente con fecha conocida.

Cada confirmación fija un par ingreso-vencimiento, incluso si la aportación real fue cero. Ese par no se vuelve a financiar. El mismo ingreso puede aportar a distintos vencimientos mientras la suma confirmada no lo exceda. En una renta de $3,000 con cuatro viernes, confirmar $450 deja tres partes de $850. Confirmar $1,200 deja tres de $600.

### Fechas, ciclos y ventanas

- Cada fecha representa un día civil local YYYY-MM-DD. date-fns opera al mediodía local, sin convertir el día en un instante UTC. El llamador determina el día de referencia en su zona, por ejemplo America/Chihuahua. Nunca se usa el reloj de la máquina para decidir qué día es hoy.
- anchor fija la primera fecha posible y el día de recepción o vencimiento. start y end son límites inclusivos opcionales que no reinician la cadencia. Se soportan once, week, month, year y explicit. every es un intervalo entero positivo. Dos meses equivalen a month con every igual a 2.
- Cada fecha se calcula desde el ancla. El 31 de enero se ajusta al 28 o 29 de febrero y recupera el 31 en marzo. Un 29 de febrero anual recupera su día en el próximo año bisiesto.
- Se incluyen los ciclos desde el ancla hasta el primer objetivo posterior al corte por definición. Declarar los pagos históricos o ajustar el inicio de la serie evita falsos atrasos. Cada ciclo usa ingresos estrictamente posteriores al objetivo anterior. Se permite limitar adicionalmente la financiación con fundingFrom.
- Se incluye el ingreso confirmado de la referencia y los futuros previstos ordinarios. Un ingreso de hoy pendiente requiere confirmación. Se excluyen omitidos, montos cero y extraordinarios pendientes. La coincidencia de ingreso futuro y objetivo se excluye salvo allowExpectedOnTarget. Un ingreso ya recibido puede usarse el mismo día.
- La fecha objetivo guía el reparto. La fecha límite determina el atraso. En una ventana del 17 al 21 se intenta completar el 17 y hay atraso desde el 22 si queda pendiente. windowIncomeIds enumera candidatos tardíos hasta el día 21 inclusive, sin asignarlos ni garantizar su disponibilidad. Un candidato puede tener otros compromisos.
- Si se desconoce la fecha, schedule es null. El intervalo en meses es informativo. Con weeklyAmount se propone al primer ingreso elegible de cada semana de lunes a domingo el menor entre la cuota y el remanente proyectado. Sin cuota el objetivo queda fuera del reparto. No se genera vencimiento. resolvedDate permite recalcular el mismo identificador undated preservando sus hechos.

### Proyección e insuficiencia

Comprometido por ingreso = confirmaciones + sugerencias + gastos previstos asociados. Libre del ingreso = importe − comprometido. El acumulado suma los libres al sobrante previo, descontando pagos del día hechos con efectivo no reservado y gastos sin ingreso asociado. El sobrante nunca aumenta automáticamente las aportaciones.

1. Déficit del reparto = máximo entre 0 y comprometido − ingreso, calculado por fila. Un ingreso de $1,500 frente a $1,760 deja un déficit de $260. El importe se conserva como necesidad sin confirmar. Los planes que dependen de una fila saturada quedan en riesgo.
2. Déficit por fecha límite = faltante acumulado al enfrentar los pendientes exigibles y gastos con el efectivo libre confirmado y las entradas futuras ordinarias hasta ese día. Es una cota optimista que admite entradas el mismo día. Un cobro posterior puede equilibrar el total sin resolver el atraso.
3. Déficit del horizonte = máximo entre 0 y demanda obligatoria extendida − recursos extendidos. La demanda incluye pendientes con fecha y gastos del intervalo de cálculo. Los recursos incluyen el libre real y los ingresos previstos elegibles de ese intervalo. Se excluyen objetivos flexibles sin fecha. Un valor positivo demuestra insuficiencia para los compromisos considerados incluso agrupando el dinero. Cero no garantiza viabilidad del reparto ni orden intradía.

Estas tres medidas no se suman. La fase 2.1 no redistribuye aportaciones, aplica mínimos ni decide prioridades.

## Fase 2.2 · Margen semanal

| Política | Mínimo solicitado |
| --- | --- |
| DISABLED | Cero. Sin edición, se conserva el comportamiento 2.1 |
| FIXED | fixedMinimum |
| PERCENTAGE | Techo de ingreso × basisPoints / 10000 |
| COMBINED | Mayor entre el fijo y el porcentual |

Se admiten de 0 a 10000 puntos básicos. El producto usa BigInt y el redondeo hacia arriba se realiza una vez por semana, incluso si hay varios ingresos. Para Chihuahua se usan $2,000 y 4000 puntos básicos. La protección se calcula sobre el ingreso bruto y se compara con el efectivo restante tras obligaciones inmutables y gastos.

### Capacidad y disponibilidad

Los ingresos ordinarios se agrupan de lunes a domingo según sus fechas civiles. Solo cuentan cobros positivos disponibles según la fase 2.1. No se genera un mínimo para semanas sin ingreso utilizable. Cada cobro conserva su fecha y límite individual. Con I como suma semanal, P como mínimo solicitado, L como gastos previstos más aportaciones confirmadas y pagos ejecutados desde dinero libre, y M como edición manual de la semana:

- Máximo comprometible = max(0, I − P).
- Capacidad inicial de aportación = max(0, I − L − P).
- Capacidad automática restante = max(0, capacidad inicial − M).
- Protección alcanzable = min(P, max(0, I − L − M)).
- Insuficiencia de protección = P − protección alcanzable.
- Compromiso final = L + M + aportaciones automáticas. Libre semanal = I − compromiso final.

Los pagos de hoy desde reserva ya se descontaron al preparar el saldo. Solo su parte pagada desde dinero libre se imputa a ingresos recibidos, primero ordinarios y en orden de entrada. El remanente se atribuye a efectivo anterior. La imputación limita la capacidad y aparece en el compromiso del ingreso. No se descuenta por segunda vez del acumulado. Un gasto previo al primer ingreso se trata como en 2.1 y se avisa si el efectivo inicial no lo cubre.

Desde 2.3A, un extraordinario confirmado incrementa el saldo y queda fuera del reparto automático en todas las modalidades, incluso DISABLED. Solo una orden explícita puede destinarlo a una obligación. Esta es una modificación intencional de la elegibilidad de 2.1. La proyección original de Chihuahua conserva sus cifras.

### Prioridad y simulación

Los pagos y confirmaciones son inmutables. Primero se descuentan gastos y compromisos ejecutados. Luego se atienden objetivos ya alcanzados en el calendario o inmediatos, menos ingresos elegibles, límite más cercano e identificador. Un atraso con límite ya pasado se informa sin inventar un pago retroactivo. La ventana permite recursos hasta su último día inclusive. El siguiente ciclo comparte capacidad real con el anterior si sus intervalos se superponen. Se mantienen al final los fondos provisionales con cuota semanal. Un ahorro manual se representa como objetivo sin fecha y sin cuota automática.

Cada edición fija su par ingreso-vencimiento. El conjunto se valida antes de volver a repartir el resto entre los demás candidatos. El motor permite ensayar una excepción al mínimo con efectivo real. protectionImpact cuantifica la reducción adicional del mínimo. Las confirmaciones existentes conservan prioridad aunque ya incumplan la regla. Reducir voluntariamente la protección no cambia el porcentaje configurado.

### Lectura de los faltantes

- originalExcess cuantifica la presión del reparto inicial por semana. Puede desaparecer al mover cuotas.
- shortfall suma una vez el pendiente sin financiar de los ciclos con fecha. Los fondos provisionales muestran su propio missing fuera de esta suma. expenseShortfall cuantifica gastos que no caben en los recursos asignados. additionalRequired suma ambos déficits obligatorios, en efectivo neto utilizable.
- withoutProtection repite la asignación sin mínimo con los mismos hechos, fechas y exclusiones. protectionGap mide la diferencia. incomeGap compara demanda y capacidad ordinaria global sin protección. dateGap es la parte restante que obedece a fechas, ciclos o restricciones de elegibilidad. En modo activo, la suma de estas tres causas cuantitativas coincide con shortfall.
- protectionShortfall cuantifica el mínimo que no puede conservarse. No se suma a la falta de financiación de obligaciones. Una semana con $1,500 y gasolina de $500 conserva $1,000 y queda $1,000 por debajo de un mínimo de $2,000.
- Para detectar influencia manual, se compara la edición contra el mismo escenario sin ella. Para confirmaciones, se contrasta sin las aportaciones ordinarias del día en ciclos sin consumos de reservas. confirmedImpact es la mayor reducción observada en el déficit de cobertura o protección, no otra partida sumable. El análisis es conservador y no atribuye individualmente efectos combinados. Nunca cambia el historial.
- Los avisos de 2.1 permanecen bajo original. Los diagnósticos de capacidad aplican al horizonte extendido. Una cifra de libre positiva no implica que todos los vencimientos estén financiados. Consultar siempre missing y deadline.

## Consolidación · Fase 2.3A

### Recepción y corte semanal

La fecha programada identifica el ingreso, aunque changes[].receivedOn sea posterior. El monto real y la fecha efectiva determinan capacidad y semana. Solo se acepta receivedOn para un ingreso recibido entre su fecha programada y la referencia. Los omitidos y los extraordinarios pendientes no habilitan aportaciones.

Al comenzar a mitad de semana, se consultan las recepciones desde el lunes. Un cobro anterior a from ya está integrado en openingBalance. Su parte aún disponible puede participar en la semana abierta. Los cobros de semanas anteriores quedan en el saldo sin ser fuentes de nuevas aportaciones. Los pagos anteriores ya reflejados en el saldo se tienen en cuenta al reconstruir el neto semanal. Si falta efectivo frente al ingreso neto anterior, la diferencia restringe la capacidad. Los gastos previstos desde el primer cobro ordinario de la semana siguen pendientes hasta que la entrada de planificación los sustituya por hechos. No representar simultáneamente un gasto pagado como previsto.

### Ediciones y autorización

Para cada vencimiento, restar del pendiente la suma de todas sus elecciones y excluir los pares fijados del nuevo reparto. Para cada ingreso, descontar la suma elegida de su efectivo restante. Los límites de semana se comparten. Rechazar el lote si excede un pendiente, la capacidad física por ingreso o el efectivo de la semana. Un cero confirmado procesa el par y no aumenta el apartado. Restablecer elimina la elección temporal y permite volver a sugerir.

El impacto de la excepción se mide una vez por semana como max(0, manual ordinario − capacidad inicial). No sumar avisos repetidos por par. El motor no considera excepción una insuficiencia personal previa que la edición no aumenta. La reducción mínima adicional para objetivos fechados es el faltante de flujo protegido si el flujo relajado puede cubrirlos y los gastos están cubiertos. Cada centavo liberado aumenta como máximo en uno el flujo y la red relajada permite completar la diferencia por caminos residuales sin perder la financiación previa. minimumProtectionReduction suma ese faltante y las excepciones manuales de la selección. Devuelve null si reducir el mínimo no basta. Es una cantidad conjunta, no una nueva política ni una propuesta automática de porcentajes.

### Diagnósticos independientes

| Campo de summary | Significado |
| --- | --- |
| datedShortfall | Pendiente obligatorio sin financiar al límite |
| provisionalGap | Resto estimado de fondos sin fecha y con cuota |
| protectionShortfall | Diferencia del mínimo personal |
| uncoveredExpenses | Gastos necesarios sin recursos asignables |
| flexibleDebt | Resto de objetivos manuales sin cuota ni fecha |
| futureDependent | Ciclos que dependen de ingresos aún previstos |
| unknownDeadlines | Objetivos pendientes sin fecha cierta |
| excesses | Excedentes por ocurrencia que siguen reservados |
| actual y projectedFree | Saldo, apartado y efectivo confirmado frente al libre al corte proyectado |

Las categorías pueden compartir causas y no se suman como una sola pérdida. En low faltan $0 con fecha, $125 para electricidad y $1,000 para el mínimo personal. Los $3,000 de agua son deuda flexible. La electricidad conserva $875 proyectados sin marcarse vencida. En multi-edit, elegir $100 en lugar de $125 deja $25 provisionales pendientes porque las otras semanas ya alcanzan su cuota.

La política de extraordinarios es independiente de la protección. Si se reciben $19,500 y se eligen $3,000 para renta, $570 para internet y $1,000 para electricidad, el remanente de ese cobro es $14,930. La reserva efectiva aumenta $4,570 solo al confirmar. Los ingresos ordinarios se recalculan sobre el nuevo pendiente.

## Integración local · Fase 2.3B

Los ingresos recurrentes respetan su ancla. Quincenal equivale a cada dos semanas. Las obligaciones del registro local representan un único vencimiento cada una. Crear series a partir de su antigua etiqueta de frecuencia podría duplicar deudas. Los ingresos sueltos con categoría Salario se consideran ordinarios y los demás extraordinarios. Ante una coincidencia de nombre con una nómina pendiente se solicita vincular el movimiento. La confirmación de un ingreso nuevo agrega un movimiento y se incluye una sola vez en el saldo. La vinculación y la opción ya incluido conservan el saldo. La elección individual de importe no cambia la plantilla.

El gasto directo configurado para los viernes empieza en cero. La gasolina de Chihuahua es una previsión de $500. Los gastos directos quedan fuera de BBVA y efectivo. El usuario debe evitar incluir un gasto ejecutado también en la previsión, pues aún no hay conciliación automática. Renta y Extras son agrupaciones predeterminadas, configurables por obligación. La agrupación nunca genera un segundo saldo. Las semanas cerradas se consultan como historial de hechos, sin reconstruir una simulación retroactiva. Las semanas futuras son de solo lectura.
