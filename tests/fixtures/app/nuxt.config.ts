export default defineNuxtConfig({
  devtools: { enabled: false },
  compatibilityDate: "2026-09-23",
  routeRules: {
    // Replaces the `guard` middleware of the parent page with `audit` for the `route-middleware` scenario.
    "/guarded/ruled": { appMiddleware: { guard: false, audit: true } },
  },
})
