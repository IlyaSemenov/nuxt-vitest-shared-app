import { type RouteMiddlewareResult, runRouteMiddleware } from "nuxt-vitest-shared-app"
import { expect, expectTypeOf, it } from "vitest"

it("runs the named middleware of a page", async () => {
  const result = await runRouteMiddleware("/admin")
  expectTypeOf(result).toEqualTypeOf<RouteMiddlewareResult>()
  expect(result).toBe("/")
})
