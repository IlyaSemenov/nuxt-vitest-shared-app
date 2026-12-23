import {
  mountNuxtComposable,
  onNuxtTestCleanup,
  overrideNuxtImport,
  runRouteMiddleware,
} from "nuxt-vitest-shared-app"
import { expect, it } from "vitest"

let cleanedUp = false

it("overrides an auto-import for one test", async () => {
  onNuxtTestCleanup(() => {
    cleanedUp = true
  })
  overrideNuxtImport("useUser", () => ref({ name: "Ann" }))
  const { result } = await mountNuxtComposable(() => useUser().value)
  expect(result).toEqual({ name: "Ann" })
})

it("cleans up after the previous test", async () => {
  expect(cleanedUp).toBe(true)
  const { result } = await mountNuxtComposable(() => useUser().value)
  expect(result).toBeNull()
})

it("runs the middleware of a page", async () => {
  expect(await runRouteMiddleware("/admin")).toBe("/")
})

it("types overrides with the augmented registry", () => {
  // @ts-expect-error `useUser` returns a ref.
  overrideNuxtImport("useUser", () => ({ name: "Ann" }))
})
