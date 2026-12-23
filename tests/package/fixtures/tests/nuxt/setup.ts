import { mockNuxtImport } from "@nuxt/test-utils/runtime"
import { overridableNuxtImport } from "nuxt-vitest-shared-app"

import type { useUser } from "~/composables/user"

declare module "nuxt-vitest-shared-app" {
  interface TestNuxtImports {
    useUser: typeof useUser
  }
}

mockNuxtImport(
  "useUser",
  overridableNuxtImport("useUser", () => ref(null)),
)
