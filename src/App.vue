<script setup lang="ts">
import { computed, onMounted, onScopeDispose } from "vue";
import { useRoute } from "vue-router";
import { Plus, Bell, ChevronRight } from "lucide-vue-next";
import { links } from "@/router";
import { usePlanner } from "@/stores/planner";
import { useFinance } from "@/stores/finance";
import { useSheet } from "@/stores/sheet";
import { label } from "@/utils/finance";
import Button from "@/components/ui/button/Button.vue";
import Sheet from "@/components/layout/Sheet.vue";
const s = useFinance(),
  sheet = useSheet(),
  route = useRoute();
const planner = usePlanner();
onMounted(() => window.addEventListener("focus", planner.refresh));
onScopeDispose(() => window.removeEventListener("focus", planner.refresh));
const initials = computed(() =>
  s.data.profile
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase(),
);
</script>
<template>
  <div class="shell" :class="{ light: s.data.light }">
    <template v-if="s.data.logged">
      <aside>
        <div class="brand"><img src="/mark.svg" alt="" />Margen</div>
        <nav>
          <template v-for="(link, i) in links.slice(0, -1)" :key="link.path">
            <small v-if="i === 3">Planificación</small>
            <RouterLink :to="link.path"
              ><component :is="link.icon" />{{ link.name }}</RouterLink
            >
          </template>
        </nav>
        <RouterLink class="profile" to="/configuracion"
          ><b class="avatar">{{ initials }}</b
          ><span class="truncate">{{ s.data.profile }}</span
          ><ChevronRight
        /></RouterLink>
      </aside>
      <main>
        <header>
          <div class="min-w-0">
            <h1>
              {{
                route.path === "/"
                  ? "Hola, " + s.data.profile.split(" ")[0]
                  : route.name
              }}
            </h1>
            <p class="first-letter:uppercase">
              {{ label(planner.today, "EEEE, d 'de' MMMM 'de' yyyy") }}
            </p>
          </div>
          <div class="flex items-center gap-3">
            <button
              class="bell"
              aria-label="Notificaciones"
              :class="{ dot: s.data.alerts && s.due.length }"
              @click="sheet.mode = 'alerts'"
            >
              <Bell /></button
            ><Button class="desktop" @click="sheet.add()"
              ><Plus />Nuevo movimiento</Button
            ><RouterLink class="avatar mobile" to="/configuracion">{{
              initials
            }}</RouterLink>
          </div>
        </header>
        <p v-if="s.storageError" role="alert">
          No se guardaron los cambios. Revisa el almacenamiento y recarga la
          aplicación.
        </p>
        <RouterView :key="route.path" />
      </main>
      <footer>
        <template v-for="i in [0, 1, 2, 8]" :key="i"
          ><button
            v-if="i === 2"
            aria-label="Nuevo movimiento"
            @click="sheet.add()"
          >
            <Plus /></button
          ><RouterLink :to="links[i].path"
            ><component :is="links[i].icon" />{{ links[i].name }}</RouterLink
          ></template
        >
      </footer>
      <Sheet v-if="sheet.mode" :key="sheet.mode" />
    </template>
    <form v-else class="panel login" @submit.prevent="s.data.logged = true">
      <div class="brand"><img src="/mark.svg" alt="" />Margen</div>
      <h1>Iniciar sesión</h1>
      <p>Acceso simulado. Usa un correo ficticio.</p>
      <label
        >Correo electrónico<input
          type="email"
          required
          value="demo@example.com" /></label
      ><Button>Entrar a la demo</Button>
    </form>
  </div>
</template>
