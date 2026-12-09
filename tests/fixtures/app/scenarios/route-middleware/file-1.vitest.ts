import type { RouteMiddleware } from "nuxt/app"
import { onNuxtTestCleanup, runRouteMiddleware } from "nuxt-vitest-shared-app"
import { beforeEach, describe, expect, it } from "vitest"
import { isReactive } from "vue"

import { middlewareTrace } from "~/utils/probe-middleware"

const MEMBERS = "/guarded/members"
const RULED = "/guarded/ruled"

beforeEach(() => {
  middlewareTrace.length = 0
})

/** Adds global middleware for the current test. */
function addGlobalMiddleware(middleware: RouteMiddleware) {
  addRouteMiddleware(middleware, { global: true })
  // Middleware added at runtime stays in the shared app.
  onNuxtTestCleanup(() => {
    const added = useNuxtApp()._middleware.global
    added.splice(added.indexOf(middleware), 1)
  })
}

/** Adds global middleware for the current test, which records the navigation it sees. */
function addTracingGlobalMiddleware() {
  const seen: string[] = []
  addGlobalMiddleware((to, from) => {
    middlewareTrace.push("added")
    seen.push(`${from.fullPath} -> ${to.fullPath}`)
  })
  return seen
}

describe("runRouteMiddleware", () => {
  it("runs global middleware, then the middleware of matched records from the outermost one, without navigating", async () => {
    addTracingGlobalMiddleware()

    expect(await runRouteMiddleware(MEMBERS)).toBeUndefined()

    expect(middlewareTrace).toEqual(["global", "added", "named", "inline", "child"])
    expect(useRouter().currentRoute.value.fullPath).toBe("/")
    expect(useNuxtApp()._processingMiddleware).toBeUndefined()
  })

  it("applies the appMiddleware route rules", async () => {
    expect(await runRouteMiddleware(RULED)).toBeUndefined()
    expect(middlewareTrace).toEqual(["global", "inline", "audit"])
  })

  it("prefers named middleware added with addRouteMiddleware", async () => {
    addRouteMiddleware("guard", () => {
      middlewareTrace.push("added")
    })
    onNuxtTestCleanup(() => {
      delete useNuxtApp()._middleware.named.guard
    })

    await runRouteMiddleware(MEMBERS)

    expect(middlewareTrace).toEqual(["global", "added", "inline", "child"])
  })

  it("passes reactive meta of to and from", async () => {
    const reactiveMeta: boolean[] = []
    addGlobalMiddleware((to, from) => {
      reactiveMeta.push(isReactive(to.meta), isReactive(from.meta))
    })

    await runRouteMiddleware(MEMBERS, { from: "/items/1" })

    expect(reactiveMeta).toEqual([true, true])
  })

  it("returns the navigateTo target of the first redirecting middleware", async () => {
    expect(await runRouteMiddleware(`${MEMBERS}?named=redirect&child=redirect`)).toBe(
      "/items/named",
    )
    expect(middlewareTrace).toEqual(["global", "named"])
  })

  it("returns false for abortNavigation()", async () => {
    expect(await runRouteMiddleware(`${MEMBERS}?inline=abort`)).toBe(false)
    expect(middlewareTrace).toEqual(["global", "named", "inline"])
  })

  it("rejects with the error of abortNavigation(error)", async () => {
    await expect(runRouteMiddleware(`${MEMBERS}?child=error`)).rejects.toMatchObject({
      statusCode: 403,
      message: "probe: child denied",
    })
  })

  it("rejects with a thrown error as a Nuxt error", async () => {
    const error: unknown = await runRouteMiddleware(`${MEMBERS}?global=throw`).catch(
      (error: unknown) => error,
    )
    expect(isNuxtError(error)).toBe(true)
    expect(error).toMatchObject({ message: "probe: global failed" })
    expect(useNuxtApp()._processingMiddleware).toBeUndefined()
  })

  it("rejects with a returned error as it is", async () => {
    const error = new Error("probe: returned")
    addGlobalMiddleware(() => error)

    await expect(runRouteMiddleware(MEMBERS)).rejects.toBe(error)
  })

  it("passes the current route as from", async () => {
    await useRouter().push("/items/1")
    const seen = addTracingGlobalMiddleware()

    await runRouteMiddleware(MEMBERS)

    expect(seen).toEqual([`/items/1 -> ${MEMBERS}`])
  })

  it("passes the specified route as from", async () => {
    const seen = addTracingGlobalMiddleware()

    await runRouteMiddleware(MEMBERS, { from: "/items/2" })

    expect(seen).toEqual([`/items/2 -> ${MEMBERS}`])
  })

  it("rejects a call while another one runs", async () => {
    let enter!: () => void
    const entered = new Promise<void>(resolve => (enter = resolve))
    let release!: () => void
    const held = new Promise<void>(resolve => (release = resolve))
    addGlobalMiddleware(to => {
      if (to.query.hold === undefined) return
      enter()
      return held
    })

    const first = runRouteMiddleware(`${MEMBERS}?hold&named=redirect`)
    try {
      await entered
      await expect(runRouteMiddleware(MEMBERS)).rejects.toThrow(
        "runRouteMiddleware was called while route middleware is running",
      )
    } finally {
      release()
      await first.catch(() => {})
    }

    expect(await first).toBe("/items/named")
    expect(useNuxtApp()._processingMiddleware).toBeUndefined()
  })
})

describe("a real navigation", () => {
  /** The outcome of a navigation to `path`, as the route it ends on, an abort, or an error message. */
  async function navigate(path: string) {
    const router = useRouter()
    try {
      const failure = await router.push(path)
      return failure ? { aborted: true } : { route: router.currentRoute.value.fullPath }
    } catch (error) {
      return { error: (error as Error).message }
    }
  }

  /** The outcome of a navigation to `path` that `runRouteMiddleware` predicts, in the form of {@link navigate}. */
  async function predict(path: string) {
    try {
      const result = await runRouteMiddleware(path)
      return result === false
        ? { aborted: true }
        : { route: useRouter().resolve(result ?? path).fullPath, redirected: !!result }
    } catch (error) {
      return { error: (error as Error).message }
    }
  }

  it.for([
    MEMBERS,
    RULED,
    `${MEMBERS}?global=redirect`,
    `${MEMBERS}?named=redirect`,
    `${MEMBERS}?inline=abort`,
    `${MEMBERS}?child=error`,
    `${MEMBERS}?named=throw`,
  ])("runs the same middleware with the same outcome as runRouteMiddleware for %s", async path => {
    const { redirected, ...predicted } = await predict(path)
    // A redirected navigation goes on to run the global middleware of its target.
    const predictedTrace = [...middlewareTrace, ...(redirected ? ["global"] : [])]
    middlewareTrace.length = 0

    expect(await navigate(path)).toEqual(predicted)
    expect(middlewareTrace).toEqual(predictedTrace)
  })
})
