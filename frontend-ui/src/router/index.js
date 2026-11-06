import { createRouter, createWebHistory } from 'vue-router'
import { useAuth0 } from '@auth0/auth0-vue'
import { watch } from 'vue'

import AdminDashboard from '../components/AdminDashboard.vue'
import RegistrationForm from '../components/RegistrationForm.vue'
import DuplicatesQueue from '../components/DuplicatesQueue.vue'
import ReportsView from '../components/ReportsView.vue'
import ProfileSettingsView from '../components/ProfileSettingsView.vue'
import BeneficiaryDirectory from '../components/BeneficiaryDirectory.vue'
import InstitutionManagementView from '../components/InstitutionManagementView.vue'
import GeographicalOverview from '../components/GeographicalOverview.vue'
import VulnerabilityManagementView from '../components/VulnerabilityManagement.vue'
import AssistanceTracking from '../components/AssistanceTracking.vue'

const routes = [
  { path: '/', name: 'register', component: RegistrationForm, meta: { requiresAuth: true, roles: ['System Admin', 'Registration Officer'] } },
  { path: '/beneficiaries', name: 'directory', component: BeneficiaryDirectory, meta: { requiresAuth: true, roles: ['System Admin', 'Registration Officer', 'Institution Admin'] } },
  { path: '/institutions', name: 'institutions', component: InstitutionManagementView, meta: { requiresAuth: true, roles: ['System Admin', 'Institution Admin'] } },
  { path: '/geographical-overview', name: 'geographical', component: GeographicalOverview, meta: { requiresAuth: true, roles: ['System Admin', 'Emergency Response Officer'] } },
  { path: '/vulnerabilities', name: 'vulnerability', component: VulnerabilityManagementView, meta: { requiresAuth: true, roles: ['System Admin', 'Emergency Response Officer'] } },
  { path: '/assistance-tracking', name: 'assistance', component: AssistanceTracking, meta: { requiresAuth: true, roles: ['System Admin', 'Institution Admin', 'Emergency Response Officer'] } },
  { path: '/duplicates', name: 'duplicates', component: DuplicatesQueue, meta: { requiresAuth: true, roles: ['System Admin', 'Registration Officer'] } },
  { path: '/reports', name: 'reports', component: ReportsView, meta: { requiresAuth: true, roles: ['System Admin', 'Institution Admin'] } },
  { path: '/dashboard', name: 'dashboard', component: AdminDashboard, meta: { requiresAuth: true } },
  { path: '/settings', name: 'settings', component: ProfileSettingsView, meta: { requiresAuth: true } },
  { path: '/unauthorized', name: 'unauthorized', component: () => import('../components/UnauthorizedView.vue') }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

// Helper function to wait until Auth0 finishes initializing
function waitForAuth0(auth0) {
  return new Promise((resolve) => {
    if (!auth0.isLoading.value) {
      return resolve()
    }
    const unwatch = watch(auth0.isLoading, (loading) => {
      if (!loading) {
        unwatch()
        resolve()
      }
    })
  })
}

router.beforeEach(async (to) => {
  const auth0 = useAuth0()

  await waitForAuth0(auth0)

  if (to.meta.requiresAuth) {
    if (!auth0.isAuthenticated.value) {
      await auth0.loginWithRedirect()
      return false
    }

    const user = auth0.user.value
    const userRoles = user ? user['https://sbms.org/roles'] || [] : []

    // If pending approval, redirect to unauthorized view
    if (userRoles.includes('Pending Approval') || userRoles.length === 0) {
      if (to.name !== 'unauthorized') {
        return { name: 'unauthorized' }
      }
    }

    if (to.meta.roles) {
      const hasRequiredRole = to.meta.roles.some(role => userRoles.includes(role))
      if (!hasRequiredRole) {
        return { name: 'unauthorized' }
      }
    }
  }

  return true
})

export default router