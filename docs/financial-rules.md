# Reglas financieras

## Demo

Todos los montos de dominio son centavos enteros. Los formularios aceptan pesos con dos decimales. Intl.NumberFormat presenta MXN con configuración es-MX.

- Saldo = ingresos registrados menos gastos y obligaciones pagadas. El saldo inicial figura como ingreso. Un ingreso programado todavía no cuenta.
- Apartado = suma de reservas de obligaciones sin pagar. Disponible = saldo menos apartado. Puede ser negativo. Es una fotografía actual y no garantiza la cobertura de futuros vencimientos.
- Aportar mueve dinero disponible a la reserva hasta el menor entre disponible y pendiente. Retirar libera como máximo lo reservado. Ninguna de las dos acciones modifica el saldo.
- Pagar liquida la obligación completa, libera la reserva y registra el importe una sola vez mediante el mismo registro. En esta demo la fecha de pago sustituye al vencimiento. Eliminar el registro revierte su efecto.
- La sugerencia simulada toma el primer vencimiento con faltante y propone hasta $500 MXN, sin superar el faltante ni el disponible positivo. Se recalcula tras cada operación. La frecuencia se guarda como metadato.
- Al iniciar la demo se muestran $13,430.50 de saldo, $3,850.00 apartados y $9,580.50 disponibles.

## Planificación prevista

Proyectar ingresos antes de cada vencimiento y distribuir el faltante entre ellos. Respetar tanto el porcentaje máximo por ingreso como el mínimo de efectivo disponible. Si la capacidad es insuficiente, mostrar monto faltante y fecha de riesgo. Las preferencias se guardan hoy, pero aún no condicionan la sugerencia.

Validar antes de implementar la prioridad de eventos del mismo día, meses cortos, redondeo de centavos residuales, pagos parciales y tratamiento de atrasos.
