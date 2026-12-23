// Test helpers of a project, whose declarations name the types of the package.

import { mountNuxtComponent, mountNuxtComposable, runRouteMiddleware } from "nuxt-vitest-shared-app"
import { defineComponent } from "vue"

const Greeting = defineComponent({ props: { name: { type: String, required: true } } })

export const mountGreeting = (name: string) => mountNuxtComponent(Greeting, { props: { name } })

export const mountNumber = () => mountNuxtComposable(() => 1)

export const visitAdmin = () => runRouteMiddleware("/admin")
