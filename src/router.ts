import { createRouter, createWebHistory } from 'vue-router'
import Overview from './pages/Overview.vue'
import Merge from './pages/Merge.vue'
import Tickets from './pages/Tickets.vue'
import Handoff from './pages/Handoff.vue'
import { routes } from './core/workspace'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: routes[0], component: Overview },
    { path: routes[1], component: Merge },
    { path: routes[2], component: Tickets },
    { path: routes[3], component: Handoff },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})
