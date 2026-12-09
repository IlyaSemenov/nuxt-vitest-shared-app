<script setup lang="ts">
definePageMeta({ middleware: ["guard", to => runProbeMiddleware("inline", to)] })
</script>

<template>
  <NuxtPage />
</template>
