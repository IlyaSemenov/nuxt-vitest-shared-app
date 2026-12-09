import type { RouteLocationNormalized } from "vue-router"

/** Names of the probe middleware that ran, in order; tests reset it. */
export const middlewareTrace: string[] = []

/** Records `name` and returns the outcome that the `name` query parameter of `to` selects. */
export function runProbeMiddleware(name: string, to: RouteLocationNormalized) {
  middlewareTrace.push(name)
  switch (to.query[name]) {
    case "redirect":
      return navigateTo(`/items/${name}`)
    case "abort":
      return abortNavigation()
    case "error":
      return abortNavigation({ statusCode: 403, message: `probe: ${name} denied` })
    case "throw":
      throw new Error(`probe: ${name} failed`)
  }
}
