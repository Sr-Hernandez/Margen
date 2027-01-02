# Reglas financieras

## Demo

Todos los montos de dominio son centavos enteros. Los formularios aceptan pesos con dos decimales. Intl.NumberFormat presenta MXN con configuración es-MX.

- Saldo = ingresos registrados menos gastos y obligaciones pagadas. El saldo inicial figura como ingreso. Un ingreso programado todavía no cuenta.
- Apartado = suma de reservas de obligaciones sin pagar. Disponible = saldo menos apartado. Puede ser negativo. Es una fotografía actual y no garantiza la cobertura de futuros vencimientos.
- Aportar mueve dinero disponible a la reserva hasta el menor entre disponible y pendiente. Retirar libera como máximo lo reservado. Ninguna de las dos acciones modifica el saldo.
- Pagar liquida la obligación completa, libera la reserva y registra el importe una sola vez mediante el mismo registro. En esta demo la fecha de pago sustituye al vencimiento. Eliminar el registro revierte su efecto.
- La sugerencia simulada toma el primer vencimiento con faltante y propone hasta $500 MXN, sin superar el faltante ni el disponible positivo. Se recalcula tras cada operación. La frecuencia se guarda como metadato.
- Al iniciar la demo se muestran $13,430.50 de saldo, $3,850.00 apartados y $9,580.50 disponibles.

## Motor aislado · Fase 2.1

Las reglas siguientes se aplican a [project](financial-engine.md). La interfaz mantiene los cálculos anteriores.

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
