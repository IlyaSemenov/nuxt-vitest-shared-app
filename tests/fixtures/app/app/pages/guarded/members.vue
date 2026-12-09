<script setup lang="ts">
// `guard` repeats the middleware of the parent page, which runs once.
definePageMeta({ middleware: ["guard", to => runProbeMiddleware("child", to)] })
</script>

<template>
  <p>members</p>
</template>
