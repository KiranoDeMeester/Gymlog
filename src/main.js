import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import { registerSW } from 'virtual:pwa-register'
import './style.css'
import App from './App.vue'
import { routes } from './routes.js'
import { seedIfNeeded } from './db.js'
import { getSession } from './session.js'
import { startSync } from './sync.js'

// Hash-routing (#/pad) zodat vernieuwen ook werkt op statische hosting zoals GitHub Pages.
const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

// Service worker: zorgt voor offline gebruik en automatische updates.
registerSW({ immediate: true })

// Vraag de browser om de lokale data te beschermen tegen automatisch opruimen.
navigator.storage?.persist?.()

// Eerste start: de startlijst oefeningen inladen (daarna gebeurt dit niet meer).
if (getSession()) {
  seedIfNeeded()
  startSync()
}

createApp(App).use(router).mount('#app')
