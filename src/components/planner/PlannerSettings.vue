<script setup lang="ts">
import { useFinance } from "@/stores/finance";
import { bankName } from "@/adapters/financeAdapter";
import { cents } from "@/utils/finance";
const s = useFinance();
function update(event: Event, key: "fixedMinimum" | "basisPoints" | "direct") {
  const input = event.target as HTMLInputElement;
  if (input.value && input.validity.valid)
    s.data.planning[key] = cents(input.valueAsNumber);
  input.value = String(s.data.planning[key] / 100);
}
</script>
<template>
  <fieldset
    id="proteccion"
    class="grid gap-4 border-t border-[var(--line)] pt-4"
  >
    <legend class="text-lg font-semibold pr-3">Protección semanal</legend>
    <label
      >Modalidad<select v-model="s.data.planning.mode">
        <option value="COMBINED">Combinada</option>
        <option value="FIXED">Mínimo fijo</option>
        <option value="PERCENTAGE">Porcentaje</option>
        <option value="DISABLED">Desactivada</option>
      </select></label
    >
    <p v-if="s.data.planning.mode === 'COMBINED'">
      Se protege el mayor entre el mínimo y el porcentaje del ingreso semanal.
    </p>
    <label v-if="['FIXED', 'COMBINED'].includes(s.data.planning.mode)"
      >Mínimo semanal (MXN)<input
        type="number"
        inputmode="decimal"
        min="0"
        max="999999999"
        step=".01"
        :value="s.data.planning.fixedMinimum / 100"
        @change="update($event, 'fixedMinimum')"
    /></label>
    <label v-if="['PERCENTAGE', 'COMBINED'].includes(s.data.planning.mode)"
      >Porcentaje protegido (%)<input
        type="number"
        inputmode="decimal"
        min="0"
        max="100"
        step=".01"
        :value="s.data.planning.basisPoints / 100"
        @change="update($event, 'basisPoints')"
    /></label>
    <label
      >Gasto directo de cada viernes (MXN)<input
        type="number"
        inputmode="decimal"
        min="0"
        max="999999999"
        step=".01"
        :value="s.data.planning.direct / 100"
        @change="update($event, 'direct')"
    /></label>
    <p>
      Usa este importe para gastos previstos como gasolina. No se incluyen en
      los apartados ni se concilian automáticamente con los movimientos.
    </p>
    <h3>Distribución en BBVA y efectivo</h3>
    <label v-for="bill in s.due" :key="bill.id"
      >{{ bill.name }}
      <select
        :value="bankName(s.data.planning.groups, bill.id, bill.name)"
        @change="
          s.data.planning.groups[bill.id] = (
            $event.target as HTMLSelectElement
          ).value
        "
      >
        <option>Renta</option>
        <option>Extras</option>
        <option>Efectivo</option>
      </select></label
    >
  </fieldset>
</template>
