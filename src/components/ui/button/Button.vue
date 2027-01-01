<script setup lang="ts">
import { Primitive, type PrimitiveProps } from "reka-ui";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";
const props = withDefaults(
  defineProps<
    PrimitiveProps & { variant?: "default" | "secondary"; class?: string }
  >(),
  { as: "button" },
);
const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 font-semibold transition active:scale-95 min-h-11 text-sm",
  {
    variants: {
      variant: {
        default: "bg-[var(--mint)] text-[#05261e]",
        secondary: "bg-[var(--raised)] text-[var(--ink)]",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
</script>
<template>
  <Primitive
    :as="as"
    :as-child="asChild"
    :class="cn(styles({ variant }), props.class)"
    ><slot
  /></Primitive>
</template>
