import type { NuxtApp, RouteMiddleware } from "nuxt/app"
import { reactive } from "vue"
import type { RouteLocationNormalized, Router } from "vue-router"

import { getRealRouter } from "../runtime/router"

/** Options of {@link runRouteMiddleware}. */
export interface RunRouteMiddlewareOptions {
  /** The path that the navigation starts from; the current route of the app when omitted. */
  from?: string
}

/** The outcome of route middleware: a redirect location, `false` for an aborted navigation, or `undefined` when the navigation would proceed. */
export type RouteMiddlewareResult =
  | Exclude<Awaited<ReturnType<RouteMiddleware>>, boolean | Error | void>
  | false
  | undefined

/** A middleware entry as Nuxt collects it: a function, or the name of a named middleware. */
type MiddlewareEntry = RouteMiddleware | string

/**
 * Runs the route middleware for the route that `path` resolves to and returns its outcome, without navigating.
 *
 * It runs the middleware in the order of the Nuxt router: global middleware, then the named and inline middleware of every matched route record from the outermost one, adjusted by the `appMiddleware` route rules.
 * It stops at the first middleware that redirects or aborts and returns its result.
 * Middleware runs in the app context as in a real navigation: `navigateTo` returns the location of an in-app redirect and `abortNavigation()` returns `false`.
 * Stub `navigateTo` when the middleware uses `external: true` or the `open` option.
 *
 * @throws The error that a middleware throws, converted to a Nuxt error, e.g. from `abortNavigation(error)`, or the `Error` that it returns.
 * @throws When a named middleware does not exist.
 * @throws When route middleware is already running, e.g. in another call that was not awaited.
 */
export async function runRouteMiddleware(
  path: string,
  options: RunRouteMiddlewareOptions = {},
): Promise<RouteMiddlewareResult> {
  const [{ createError, getRouteRules, useNuxtApp }, { globalMiddleware, namedMiddleware }] =
    await Promise.all([import("nuxt/app"), import("#build/middleware")])
  const nuxtApp = useNuxtApp()
  // The marker belongs to the whole app, so an overlapping run would clear it while this one still runs.
  // It is checked and set with no await in between, so an overlapping call sees it.
  if (nuxtApp._processingMiddleware) {
    throw new Error(
      "nuxt-vitest-shared-app: runRouteMiddleware was called while route middleware is running; await the previous call or navigation first.",
    )
  }
  nuxtApp._processingMiddleware = true
  try {
    const router = getRealRouter(nuxtApp)
    const to = resolveNavigatedRoute(router, path)
    const from =
      options.from === undefined
        ? router.currentRoute.value
        : resolveNavigatedRoute(router, options.from)

    // Mirrors the middleware guard of the Nuxt router plugin, https://github.com/nuxt/nuxt/blob/v4.6.2/packages/nuxt/src/pages/runtime/plugins/router.ts, which tests compare with a real navigation.
    // Unlike the guard, it leaves out the side effects of a navigation: loading hooks and showing fatal errors.
    const entries = new Set<MiddlewareEntry>([...globalMiddleware, ...nuxtApp._middleware.global])
    for (const record of to.matched) {
      const middleware = record.meta.middleware as MiddlewareEntry | MiddlewareEntry[] | undefined
      if (!middleware) continue
      for (const entry of Array.isArray(middleware) ? middleware : [middleware]) entries.add(entry)
    }
    const { appMiddleware } = getRouteRules({ path: to.path })
    for (const name in appMiddleware) {
      if (appMiddleware[name]) entries.add(name)
      else entries.delete(name)
    }

    for (const entry of entries) {
      const middleware =
        typeof entry === "string"
          ? await resolveNamedMiddleware(nuxtApp, namedMiddleware, entry)
          : entry
      // The middleware path names the middleware in Nuxt development warnings.
      nuxtApp._processingMiddleware =
        (middleware as { _path?: string })._path || (typeof entry === "string" ? entry : true)
      let result: Awaited<ReturnType<RouteMiddleware>>
      try {
        result = await nuxtApp.runWithContext(() => middleware(to, from))
      } catch (error) {
        // A real navigation rejects with the thrown error converted the same way.
        throw createError(error as Error)
      }
      if (result instanceof Error) throw result
      // As in the Nuxt router, `true` and falsy results other than `false` let the next middleware run.
      if (result === false) return false
      if (result && result !== true) return result
    }
    return undefined
  } finally {
    delete nuxtApp._processingMiddleware
  }
}

/**
 * Resolves `path` to the location that middleware receives in a navigation, whose `meta` the Nuxt router makes reactive.
 */
function resolveNavigatedRoute(router: Router, path: string): RouteLocationNormalized {
  // Middleware is typed with normalized locations; resolved ones differ only in allowing a `null` name.
  const route = router.resolve(path) as RouteLocationNormalized
  route.meta = reactive(route.meta)
  return route
}

/**
 * Returns the named middleware `name`, preferring one added with `addRouteMiddleware` over one registered at build time, as the Nuxt router does.
 *
 * @throws When no middleware has that name.
 */
async function resolveNamedMiddleware(
  nuxtApp: NuxtApp,
  namedMiddleware: typeof import("#build/middleware").namedMiddleware,
  name: string,
): Promise<RouteMiddleware> {
  const added = nuxtApp._middleware.named[name]
  if (added) return added
  const loaded = await namedMiddleware[name]?.()
  const middleware = loaded && "default" in loaded ? loaded.default : loaded
  if (!middleware) {
    throw new Error(`nuxt-vitest-shared-app: unknown route middleware "${name}".`)
  }
  return middleware
}
