<script setup>
import { routes } from './routes.js'
import { getSession } from './session.js'
import LoginView from './views/LoginView.vue'

const session = getSession()

const navItems = routes.filter((r) => r.meta.nav !== false)
</script>

<template>
  <LoginView v-if="!session" />
  <div v-else class="min-h-dvh flex flex-col md:flex-row bg-zinc-950 text-zinc-100">
    <!-- Navigatie: onderaan op gsm, links op pc -->
    <nav
      class="order-2 md:order-1 sticky bottom-0 md:static md:w-56 md:min-h-dvh shrink-0
             border-t md:border-t-0 md:border-r border-zinc-800 bg-zinc-900
             pb-[env(safe-area-inset-bottom)]"
    >
      <div class="hidden md:block px-5 py-5 text-xl font-bold text-orange-500">GymLog</div>
      <ul class="flex md:flex-col justify-around md:justify-start md:gap-1 md:px-3">
        <!-- Instellingen staat op gsm niet in de balk (te weinig plaats), maar via het tandwiel op de startpagina -->
        <li v-for="r in navItems" :key="r.name" class="flex-1 md:flex-none" :class="{ 'hidden md:block': r.meta.desktopOnly }">
          <RouterLink
            :to="r.path"
            class="flex flex-col md:flex-row items-center gap-0.5 md:gap-3 px-1 py-2 md:px-3 md:py-2.5
                   rounded-lg text-[11px] md:text-sm text-zinc-400 hover:text-zinc-100"
            active-class="!text-orange-500 md:bg-zinc-800"
          >
            <span class="text-lg md:text-base" aria-hidden="true">{{ r.meta.icon }}</span>
            <span>{{ r.meta.title }}</span>
          </RouterLink>
        </li>
      </ul>
    </nav>

    <main class="order-1 md:order-2 flex-1 p-4 md:p-8">
      <!-- :key zorgt dat een pagina opnieuw geladen wordt als alleen het id in de link verandert -->
      <RouterView :key="$route.fullPath" />
    </main>
  </div>
</template>
