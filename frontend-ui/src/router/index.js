import { createRouter, createWebHistory } from 'vue-router'
import AdminDashboard from '../components/AdminDashboard.vue'
import RegistrationForm from '../components/RegistrationForm.vue'
import DuplicatesQueue from '../components/DuplicatesQueue.vue'
import ReportsView from '../components/ReportsView.vue'

const routes = [
  { path: '/', name: 'Home', component: AdminDashboard },
  { path: '/register', name: 'Register', component: RegistrationForm },
  { path: '/duplicates', name: 'Duplicates', component: DuplicatesQueue },
  { path: '/reports', name: 'Reports', component: ReportsView }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router