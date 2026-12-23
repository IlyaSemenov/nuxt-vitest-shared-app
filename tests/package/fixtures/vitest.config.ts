import { defineSharedNuxtVitestConfig } from "nuxt-vitest-shared-app/config"

export default defineSharedNuxtVitestConfig({
  test: {
    include: ["tests/nuxt/*.vitest.ts"],
    environment: "nuxt",
    isolate: false,
    setupFiles: ["./tests/nuxt/setup.ts"],
  },
})
