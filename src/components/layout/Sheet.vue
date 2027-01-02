<script setup lang="ts">
import { ref, onMounted, computed } from "vue";
import PaymentConfirmation from "@/components/financial/PaymentConfirmation.vue";
import { X } from "lucide-vue-next";
import Button from "@/components/ui/button/Button.vue";
import { useSheet } from "@/stores/sheet";
import { useFinance } from "@/stores/finance";
import { categories } from "@/mocks/demo";
import { deposited } from "@/adapters/financeAdapter";
import { label, cents, transfer, day } from "@/utils/finance";
const sheet = useSheet(),
  s = useFinance(),
  dialog = ref<HTMLDialogElement>();
const item = sheet.item;
const draft = ref(item ? { ...item } : undefined);
const reserve = sheet.mode === "reserve",
  withdraw = ref(false);
const value = ref((reserve ? sheet.initial : item?.amount || 0) / 100 || "");
const exists = s.data.entries.some((e) => e.id === item?.id);
const error = ref("");
const movement = computed(
  () => draft.value?.kind === "expense" || draft.value?.kind === "income",
);
onMounted(() => dialog.value?.showModal());
function close() {
  sheet.mode = null;
}
function submit() {
  const e = draft.value;
  if (!e || !item) return;
  const amount = cents(Number(value.value));
  if (reserve) {
    const copy = { ...item };
    const fixed = deposited(s.data, item);
    if (
      !transfer(copy, withdraw.value ? -amount : amount, s.sum.available) ||
      copy.saved < fixed
    ) {
      error.value = "Revisa el disponible, el apartado y el monto pendiente.";
      return;
    }
    s.put({ ...copy, saved: copy.saved - fixed });
  } else {
    if (amount < e.saved) {
      error.value = "El importe es menor al dinero apartado.";
      return;
    }
    s.put({ ...e, amount, name: e.name.trim() || e.category });
  }
  close();
}
function remove() {
  s.data.entries = s.data.entries.filter((e) => e.id !== item?.id);
  close();
}
</script>
<template>
  <PaymentConfirmation
    v-if="sheet.mode === 'payment' && item"
    :entry="item"
    :before="s.sum"
    :register="() => s.pay(item!)"
    @close="close"
  />
  <dialog
    v-else
    ref="dialog"
    aria-label="Operación financiera"
    @cancel="close"
    @click.self="close"
  >
    <div class="panel form">
      <button class="close" aria-label="Cerrar" @click="close"><X /></button>
      <template v-if="sheet.mode === 'alerts'"
        ><h2>Notificaciones</h2>
        <p v-if="!s.data.alerts">Notificaciones desactivadas.</p>
        <template v-else
          ><p>Recordatorios simulados</p>
          <button
            v-for="e in s.due.slice(0, 3)"
            :key="e.id"
            class="row"
            @click="sheet.open(e)"
          >
            {{ e.name }} · {{ label(e.date) }}
            <strong class="ml-auto">{{ s.show(e.amount) }}</strong>
          </button></template
        ></template
      >
      <template v-else-if="item && draft">
        <template v-if="sheet.mode === 'delete'"
          ><h2>¿Eliminar {{ item.name }}?</h2>
          <p>El saldo y los apartados se actualizarán.</p>
          <Button @click="remove">Confirmar eliminación</Button
          ><Button variant="secondary" @click="close"
            >Cancelar</Button
          ></template
        >
        <template v-else-if="sheet.mode === 'detail'">
          <h2>{{ item.name }}</h2>
          <b class="text-3xl">{{ s.show(item.amount) }}</b>
          <p>{{ item.category }} · {{ item.frequency }}</p>
          <p>
            {{
              item.paid
                ? "Pagado"
                : item.kind === "bill"
                  ? "Vencimiento"
                  : item.kind === "salary"
                    ? "Próximo ingreso"
                    : "Fecha"
            }}
            · {{ label(item.date, "EEEE d MMM yyyy") }}
          </p>
          <template v-if="item.kind === 'bill' && !item.paid">
            <p>
              Apartado {{ s.show(item.saved) }} · Pendiente
              {{ s.show(item.amount - item.saved) }}
            </p>
            <Button @click="sheet.open(item, 'reserve')"
              >Gestionar apartado</Button
            >
            <Button variant="secondary" @click="sheet.mode = 'payment'"
              >Marcar como pagado</Button
            >
          </template>
          <Button
            v-if="!item.paid && !s.locked(item)"
            variant="secondary"
            @click="sheet.mode = 'edit'"
            >Editar</Button
          >
          <p v-if="s.locked(item)">
            Vinculado al planificador. Los apartados confirmados se conservan
            hasta el pago.
          </p>
          <button
            v-else
            class="text-red-400 py-2"
            @click="sheet.mode = 'delete'"
          >
            Eliminar
          </button>
        </template>
        <form v-else @submit.prevent="submit">
          <h2>
            {{
              reserve
                ? item.name
                : (exists ? "Editar " : "Registrar ") +
                  (movement
                    ? "movimiento"
                    : item.kind === "bill"
                      ? "obligación"
                      : "ingreso recurrente")
            }}
          </h2>
          <div v-if="reserve" class="seg">
            <button
              type="button"
              :aria-pressed="!withdraw"
              @click="withdraw = false"
            >
              Aportar</button
            ><button
              type="button"
              :aria-pressed="withdraw"
              @click="withdraw = true"
            >
              Retirar
            </button>
          </div>
          <div v-else-if="movement" class="seg">
            <button
              type="button"
              :aria-pressed="draft.kind === 'expense'"
              @click="
                draft.kind = 'expense';
                draft.category = 'Alimentos';
              "
            >
              Gasto</button
            ><button
              type="button"
              :aria-pressed="draft.kind === 'income'"
              @click="
                draft.kind = 'income';
                draft.category = 'Salario';
              "
            >
              Ingreso
            </button>
          </div>
          <label
            >Cantidad (MXN)<input
              v-model="value"
              autofocus
              class="capture"
              inputmode="decimal"
              type="number"
              min="0.01"
              max="999999999.99"
              step="0.01"
              placeholder="0.00"
              required
          /></label>
          <template v-if="reserve"
            ><p>
              Disponible {{ s.show(s.sum.available) }} · Apartado
              {{ s.show(item.saved) }} · Pendiente
              {{ s.show(item.amount - item.saved) }}
            </p></template
          >
          <template v-else>
            <label
              >{{ movement ? "Descripción (opcional)" : "Nombre"
              }}<input
                v-model="draft.name"
                maxlength="55"
                :required="!movement"
                :pattern="movement ? undefined : '.*\\S.*'"
            /></label>
            <label
              >Categoría<select v-model="draft.category">
                <option v-for="c in categories" :key="c">{{ c }}</option>
              </select></label
            >
            <label
              >{{
                movement
                  ? "Fecha"
                  : draft.kind === "bill"
                    ? "Vencimiento"
                    : "Próxima fecha de ingreso"
              }}<input
                v-model="draft.date"
                type="date"
                :max="movement ? day() : undefined"
                :min="draft.kind === 'salary' ? day() : undefined"
                required
            /></label>
            <small v-if="draft.kind === 'salary' && draft.date"
              >Día de pago ·
              {{
                label(draft.date, draft.frequency === "Mensual" ? "d" : "EEEE")
              }}</small
            >
            <label
              >Frecuencia<select v-model="draft.frequency">
                <option v-if="movement">Única</option>
                <option>Semanal</option>
                <option>Quincenal</option>
                <option>Mensual</option>
                <option>Anual</option>
              </select></label
            >
          </template>
          <p v-if="error" role="alert">{{ error }}</p>
          <Button type="submit">{{
            reserve ? (withdraw ? "Retirar" : "Apartar") : "Guardar"
          }}</Button>
        </form>
      </template>
    </div>
  </dialog>
</template>
