import { createRouter, createWebHistory } from "vue-router";
import {
  House,
  ArrowLeftRight,
  CalendarDays,
  ReceiptText,
  Wallet,
  ChartPie,
  Settings,
  Ellipsis,
} from "lucide-vue-next";
import Home from "@/views/Home.vue";
import Ledger from "@/views/Ledger.vue";
import Calendar from "@/views/Calendar.vue";
import Preferences from "@/views/Preferences.vue";
import More from "@/views/More.vue";
export const links = [
  { path: "/", name: "Inicio", icon: House, component: Home },
  {
    path: "/movimientos",
    name: "Movimientos",
    icon: ArrowLeftRight,
    component: Ledger,
  },
  {
    path: "/calendario",
    name: "Calendario",
    icon: CalendarDays,
    component: Calendar,
  },
  {
    path: "/obligaciones",
    name: "Obligaciones",
    icon: ReceiptText,
    component: Ledger,
  },
  {
    path: "/ingresos",
    name: "Ingresos recurrentes",
    icon: Wallet,
    component: Ledger,
  },
  { path: "/apartados", name: "Apartados", icon: ChartPie, component: Ledger },
  {
    path: "/configuracion",
    name: "Configuración",
    icon: Settings,
    component: Preferences,
  },
  { path: "/mas", name: "Más", icon: Ellipsis, component: More },
];
export default createRouter({
  history: createWebHistory(),
  routes: [
    ...links,
    ...(import.meta.env.DEV
      ? [
          {
            path: "/dev/animations",
            name: "Pruebas de pago",
            component: () => import("@/views/AnimationLab.vue"),
          },
        ]
      : []),
  ],
  scrollBehavior: () => ({ top: 0 }),
});
