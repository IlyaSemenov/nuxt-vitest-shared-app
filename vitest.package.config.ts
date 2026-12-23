import { defineConfig } from "vitest/config"

// The test of the packed package, which the `test:package` script runs after the build, apart from the tests of `vitest.config.ts`.
export default defineConfig({
  test: {
    include: ["tests/package/*.package-test.ts"],
    // Installing the packages and running the tests of the consumer take longer than unit tests.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
})
