<script setup lang="ts">
import {
  Eye,
  EyeOff,
  Wallet,
  LockKeyhole,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
} from "lucide-vue-next";
import { useFinance } from "@/stores/finance";
import { useSheet } from "@/stores/sheet";
import PlanningCard from "@/components/planner/PlanningCard.vue";
import AnimatedCurrency from "@/components/interactions/AnimatedCurrency.vue";
import { usePaymentView } from "@/composables/usePaymentView";
import EntryRow from "@/components/financial/EntryRow.vue";
const s = useFinance(),
  sheet = useSheet();
const { view, animate, completing } = usePaymentView();
</script>
<template>
  <div class="overview">
    <section class="hero">
      <svg viewBox="0 0 640 300" preserveAspectRatio="none" aria-hidden="true">
        <path
          v-for="i in 36"
          :key="i"
          :d="`M 130 ${330 + i * 2} C 385 ${350 - i * 10},470 ${-170 + i * 15},690 ${108 - i * 5}`"
          fill="none"
          stroke="#54f7bf"
          stroke-width=".85"
          :opacity="0.16 + i * 0.011"
        />
      </svg>
      <button
        class="flex items-center gap-3"
        :aria-label="
          s.data.hidden ? 'Mostrar cantidades' : 'Ocultar cantidades'
        "
        @click="s.data.hidden = !s.data.hidden"
      >
        Disponible para gastar hoy
        <component :is="s.data.hidden ? EyeOff : Eye" :size="18" />
      </button>
      <div class="amount">
        <AnimatedCurrency :value="view.sum.available" :animate="animate" />
        <span>MXN</span>
      </div>
      <div class="stats">
        <div>
          <p><Wallet />Saldo actual</p>
          <strong
            ><AnimatedCurrency :value="view.sum.balance" :animate="animate"
          /></strong>
        </div>
        <div>
          <p><LockKeyhole />Apartado</p>
          <strong
            ><AnimatedCurrency :value="view.sum.reserved" :animate="animate"
          /></strong>
        </div>
      </div>
      <div class="quick">
        <button @click="sheet.add('income')"><ArrowDownLeft />Ingreso</button
        ><button @click="sheet.add()"><ArrowUpRight />Gasto</button>
      </div>
    </section>
    <PlanningCard />
  </div>
  <div class="lists">
    <section v-for="due in [true, false]" :key="String(due)" class="panel">
      <h2>
        {{ due ? "Próximos vencimientos" : "Últimos movimientos"
        }}<RouterLink class="link" :to="due ? '/obligaciones' : '/movimientos'"
          >Ver todos <ChevronRight
        /></RouterLink>
      </h2>
      <TransitionGroup name="paid" :css="animate"
        ><div
          class="payment-row"
          v-for="e in (due ? view.due : view.transactions).slice(0, 4)"
          :key="e.id"
        >
          <EntryRow :entry="e" compact :completing="completing === e.id" /></div
      ></TransitionGroup>
      <p v-if="!(due ? view.due : view.transactions).length">Sin registros</p>
    </section>
  </div>
</template>
