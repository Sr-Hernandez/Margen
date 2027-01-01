<script setup lang="ts">
import { ref, computed } from "vue";
import { useRoute } from "vue-router";
import { Plus } from "lucide-vue-next";
import AnimatedCurrency from "@/components/interactions/AnimatedCurrency.vue";
import { usePaymentView } from "@/composables/usePaymentView";
import EntryRow from "@/components/financial/EntryRow.vue";
import Button from "@/components/ui/button/Button.vue";
import { useSheet } from "@/stores/sheet";
import { useFinance } from "@/stores/finance";
import { categories } from "@/mocks/demo";
import { label } from "@/utils/finance";
const path = useRoute().path,
  s = useFinance(),
  sheet = useSheet();
const reserve = path === "/apartados",
  history = path === "/movimientos",
  salary = path === "/ingresos";
const query = ref(""),
  category = ref(""),
  type = ref("");
const list = computed(() =>
  history
    ? view.value.transactions.filter(
        (e) =>
          e.name.toLowerCase().includes(query.value.toLowerCase()) &&
          (!category.value || e.category === category.value) &&
          (!type.value || (e.paid ? "expense" : e.kind) === type.value),
      )
    : salary
      ? s.salaries
      : reserve
        ? view.value.due
        : view.value.bills,
);
const { view, animate, completing } = usePaymentView();
</script>
<template>
  <section class="panel">
    <div v-if="history" class="filters">
      <input
        v-model="query"
        type="search"
        aria-label="Buscar"
        placeholder="Buscar movimiento"
      /><select v-model="category" aria-label="Categoría">
        <option value="">Categorías</option>
        <option v-for="c in categories" :key="c">{{ c }}</option></select
      ><select v-model="type" aria-label="Tipo">
        <option value="">Todos</option>
        <option value="expense">Gastos</option>
        <option value="income">Ingresos</option>
      </select>
    </div>
    <template v-else-if="reserve"
      ><h2>
        Total apartado
        <span class="accent"
          ><AnimatedCurrency :value="view.sum.reserved" :animate="animate"
        /></span>
      </h2>
      <p>Selecciona una obligación para aportar o retirar dinero.</p></template
    >
    <Button v-else class="mb-4" @click="sheet.add(salary ? 'salary' : 'bill')"
      ><Plus />{{
        salary ? "Nuevo ingreso recurrente" : "Nueva obligación"
      }}</Button
    >
    <TransitionGroup name="paid" :css="animate"
      ><div v-for="(entry, i) in list" :key="entry.id" class="record">
        <h4 v-if="history && entry.date !== list[i - 1]?.date">
          {{ label(entry.date, "EEEE d 'de' MMMM yyyy") }}
        </h4>
        <EntryRow
          :entry="entry"
          :reserve="reserve"
          :completing="completing === entry.id"
        />
      </div>
    </TransitionGroup>
    <p v-if="!list.length" class="py-6">Sin registros para mostrar.</p>
  </section>
</template>
