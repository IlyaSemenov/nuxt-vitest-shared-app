import { expect, it } from "vitest"

import { expectPassed, runFixture } from "./helpers/fixture"

it("isolates tests with every cleanup step", async () => {
  expectPassed(await runFixture("cleanup"))
})

it("runs project resets under real timers and drops pending fake timers", async () => {
  const run = await runFixture("fake-timers")
  expectPassed(run)
  expect(run.reports("fake-timers-reset")).toEqual([{ fakeTimers: false }])
  expect(run.reports("fake-timers")).toEqual([{ fakeTimers: false, fired: false }])
})

it("cancels a navigation that a test leaves in flight", async () => {
  expectPassed(await runFixture("pending-navigation"))
})

it("cleans up after a failing project afterEach hook", async () => {
  const run = await runFixture("failing-hook")
  const failed = run.test("dirties the environment, then its afterEach fails")
  expect(failed?.status).toBe("failed")
  expect(failed?.errors).toContain("probe: project afterEach failed")
  expect(run.test("runs on a cleaned up environment")?.status, run.output).toBe("passed")
})

it("runs test cleanups registered by one test in its cleanup", async () => {
  expectPassed(await runFixture("test-cleanups"))
})

it("overrides auto-imports through the mockNuxtImport macro", async () => {
  expectPassed(await runFixture("overrides"))
})

it("keeps the plugin singleton identity across files", async () => {
  expectPassed(await runFixture("singleton"))
})

it("stubs a visible IntersectionObserver for one test", async () => {
  expectPassed(await runFixture("intersection-observer"))
})

it("mounts a composable on the current route and unmounts it in the cleanup", async () => {
  expectPassed(await runFixture("composable"))
})

it("mounts components and composables inside the root set for the environment", async () => {
  expectPassed(await runFixture("mount"))
})

it("runs route middleware without navigating", async () => {
  expectPassed(await runFixture("route-middleware"))
})

it("binds state to the environment window and supports files with other environments", async () => {
  expectPassed(await runFixture("environments"))
})

it("rejects concurrent tests", async () => {
  const run = await runFixture("concurrent")
  for (const name of ["concurrent suite first", "concurrent suite second", "concurrent test"]) {
    expect(run.test(name)?.errors).toContain("concurrent tests are not supported")
  }
  expect(run.test("sequential test")?.status).toBe("passed")
})
