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
  { path: '/', name: 'landing', component: () => import('../views/LandingView.vue'), meta: { public: true } },
  { path: '/my-welfare', name: 'welfare', component: () => import('../views/BeneficiaryPortalView.vue'), meta: { requiresAuth: true, roles: ['Beneficiary', 'System Admin'] } },
  { path: '/register', name: 'register', component: RegistrationForm, meta: { requiresAuth: true, roles: ['System Admin', 'Registration Officer'] } },
  { path: '/beneficiaries', name: 'directory', component: BeneficiaryDirectory, meta: { requiresAuth: true, roles: ['System Admin', 'Registration Officer', 'Institution Admin'] } },
  { path: '/institutions', name: 'institutions', component: InstitutionManagementView, meta: { requiresAuth: true, roles: ['System Admin', 'Registration Officer', 'Institution Admin'] } },
  { path: '/geographical-overview', name: 'geographical', component: GeographicalOverview, meta: { requiresAuth: true, roles: ['System Admin', 'Emergency Response Officer'] } },
  { path: '/vulnerabilities', name: 'vulnerability', component: VulnerabilityManagementView, meta: { requiresAuth: true, roles: ['System Admin', 'Emergency Response Officer'] } },
  { path: '/assistance-tracking', name: 'assistance', component: AssistanceTracking, meta: { requiresAuth: true, roles: ['System Admin', 'Institution Admin', 'Emergency Response Officer'] } },
  { path: '/duplicates', name: 'duplicates', component: DuplicatesQueue, meta: { requiresAuth: true, roles: ['System Admin', 'Registration Officer'] } },
  { path: '/reports', name: 'reports', component: ReportsView, meta: { requiresAuth: true, roles: ['System Admin', 'Institution Admin'] } },
  { path: '/dashboard', name: 'dashboard', component: AdminDashboard, meta: { requiresAuth: true, roles: ['System Admin', 'Institution Admin', 'Emergency Response Officer'] } },
  { path: '/admin/users', name: 'user-management', component: () => import('../components/UserManagement.vue'), meta: { requiresAuth: true, roles: ['System Admin'] } },
  { path: '/profile', alias: '/settings', name: 'profile', component: ProfileSettingsView, meta: { requiresAuth: true } },
  { path: '/unauthorized', name: 'unauthorized', component: () => import('../views/UnauthorizedView.vue') },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

function waitForAuth0(auth0) {
  return new Promise((resolve) => {
    if (!auth0.isLoading.value) return resolve()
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

  const isAuthenticated = auth0.isAuthenticated.value
  const user = auth0.user.value
  const userRoles = user ? user['https://sbms.org/roles'] || [] : []

  // 1. If user is authenticated and hits public landing page ('/'), route directly to their authorized home
  if (to.path === '/' && isAuthenticated) {
    if (userRoles.includes('System Admin')) {
      return { path: '/beneficiaries' }
    } else if (userRoles.includes('Beneficiary')) {
      return { path: '/my-welfare' }
    } else if (userRoles.includes('Emergency Response Officer')) {
      return { path: '/geographical-overview' }
    } else if (userRoles.includes('Registration Officer')) {
      return { path: '/register' }
    } else if (userRoles.includes('Institution Admin')) {
      return { path: '/beneficiaries' }
    } else {
      return { name: 'unauthorized' }
    }
  }

  if (to.meta.public) return true

  // 2. Authentication Guard
  if (to.meta.requiresAuth) {
    if (!isAuthenticated) {
      await auth0.loginWithRedirect()
      return false
    }

    // 3. Pending Account check
    if (userRoles.includes('Pending Approval') || userRoles.length === 0) {
      if (to.name !== 'unauthorized') return { name: 'unauthorized' }
      return true
    }

    // 4. Role Authorization check
    if (to.meta.roles) {
      const hasRequiredRole = to.meta.roles.some(role => userRoles.includes(role))
      if (!hasRequiredRole) {
        if (to.name !== 'unauthorized') return { name: 'unauthorized' }
        return true
      }
    }
  }

  return true
})

export default router
