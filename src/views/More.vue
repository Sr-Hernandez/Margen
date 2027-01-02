<script setup lang="ts">
import { links } from "@/router";
import { ChevronRight } from "lucide-vue-next";
</script>
<template>
  <section class="panel">
    <RouterLink
      v-for="link in links.slice(3, -1)"
      :key="link.path"
      class="row"
      :to="link.path"
      ><component :is="link.icon" class="accent" />{{ link.name
      }}<ChevronRight class="ml-auto"
    /></RouterLink>
  </section>
</template>
