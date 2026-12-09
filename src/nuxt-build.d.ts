// Types of the Nuxt build modules that the library imports at runtime; the app's build provides them through the `#build` alias.

declare module "#build/middleware" {
  import type { RouteMiddleware } from "nuxt/app"

  /** Global middleware registered at build time, e.g. by `*.global` files of the `middleware/` directory and by modules. */
  export const globalMiddleware: RouteMiddleware[]
  /** Loaders of the named middleware registered at build time, by middleware name. */
  export const namedMiddleware: Record<
    string,
    () => Promise<RouteMiddleware | { default: RouteMiddleware }>
  >
}
