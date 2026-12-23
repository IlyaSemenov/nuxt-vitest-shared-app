// Checks the packed package in a Nuxt project that installs it; the `test:package` script builds it first.

import { join } from "node:path"

import { type Consumer, createConsumer } from "npm-consumer"
import { afterAll, beforeAll, expect, test } from "vitest"

// `vue-tsc`, which Nuxt projects use, does not support TypeScript 7.
const compiler = "typescript-6"

let consumer: Consumer

beforeAll(async () => {
  consumer = await createConsumer({
    fixtures: join(import.meta.dirname, "fixtures"),
    dependencies: ["happy-dom"],
    // With linked dependencies, Nuxt also resolves the imports of the package from this repository, which hides undeclared ones.
    install: ["bun", "install", "--ignore-scripts"],
  })
  await consumer.run("nuxt", ["prepare"])
})

afterAll(() => consumer?.dispose())

test("runs the tests of the project", async () => {
  const { stdout } = await consumer.run("vitest", ["run"], {
    env: { NO_COLOR: "1" },
  })
  expect(stdout).toMatch(/Tests +4 passed \(4\)/)
})

// The configuration that Nuxt generates includes only the tests in `tests/nuxt/`.
test("type-checks the tests of the project", () =>
  consumer.tsc({ compiler, project: ".nuxt/tsconfig.app.json" }))

// Many packages that the types of Nuxt import have errors of their own.
test("emits declarations of the test helpers and the Vitest config", () =>
  consumer.checkDeclarations({
    compiler,
    include: ["helpers.ts", "vitest.config.ts"],
    compilerOptions: { skipLibCheck: true },
  }))
