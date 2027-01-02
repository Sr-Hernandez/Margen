<script setup lang="ts">
import { ref, computed } from "vue";
import type { Entry } from "@/types";
import type { Receipt } from "@/domain/finance";
import { money, cents, label } from "@/utils/finance";
import Button from "@/components/ui/button/Button.vue";
const props = defineProps<{
  receipt: Receipt;
  matches: Entry[];
  demo: boolean;
}>();
const emit = defineEmits<{
  record: [receipt: Receipt, amount: number, source: string];
}>();
const amount = ref((props.receipt.amount / 100).toFixed(2));
const source = ref(
  props.matches.find(
    (e) => e.name === props.receipt.name && e.amount === props.receipt.amount,
  )?.id ?? "new",
);
const linked = computed(() => props.matches.find((e) => e.id === source.value));
const field = ref<HTMLInputElement>();
</script>
<template>
  <form
    class="panel grid gap-4"
    @submit.prevent="
      emit('record', receipt, linked?.amount ?? cents(Number(amount)), source)
    "
  >
    <div>
      <h2>¿Cuánto recibiste?</h2>
      <p>Ingreso habitual · {{ money(receipt.amount) }}</p>
    </div>
    <label v-if="!demo"
      >Registro del ingreso<select v-model="source">
        <option value="new">Nuevo ingreso · sumar al saldo</option>
        <option value="included">Ya incluido en mi saldo · no sumar</option>
        <option v-for="e in matches" :key="e.id" :value="e.id">
          Vincular {{ e.name }} · {{ label(e.date) }} · {{ money(e.amount) }}
        </option>
      </select></label
    >
    <p v-if="matches.length">
      Si ya registraste el cobro, vincula ese movimiento para evitar duplicarlo.
    </p>
    <label v-if="!linked"
      >Importe recibido (MXN)<input
        ref="field"
        type="number"
        min=".01"
        max="999999999"
        step=".01"
        required
        inputmode="decimal"
        v-model="amount"
    /></label>
    <p v-else>Ya contabilizado · {{ money(linked.amount) }}</p>
    <button
      type="button"
      v-if="!linked"
      class="link"
      @click="
        field?.focus();
        field?.select();
      "
    >
      Registrar importe diferente
    </button>
    <Button type="submit">Confirmar ingreso</Button>
    <button
      type="button"
      class="muted min-h-11"
      @click="emit('record', receipt, 0, 'skip')"
    >
      Marcar ingreso como omitido
    </button>
  </form>
</template>
