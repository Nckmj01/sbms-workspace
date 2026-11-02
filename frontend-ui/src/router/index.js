import { createRouter, createWebHistory } from 'vue-router'
import AdminDashboard from '../components/AdminDashboard.vue'
import RegistrationForm from '../components/RegistrationForm.vue'
import DuplicatesQueue from '../components/DuplicatesQueue.vue'
import ReportsView from '../components/ReportsView.vue'
import ProfileSettingsView from '../components/ProfileSettingsView.vue'
import BeneficiaryDirectory from '../components/BeneficiaryDirectory.vue'
import InstitutionManagementView from '../components/InstitutionManagementView.vue'
import GeographicalOverview from '../components/GeographicalOverview.vue'
import VulnerabilityManagementView from '../components/VulnerabilityManagement.vue'


const routes = [
  { path: '/', name: 'Home', component: AdminDashboard },
  { path: '/register', name: 'Register', component: RegistrationForm },
  { path: '/duplicates', name: 'Duplicates', component: DuplicatesQueue },
  { path: '/reports', name: 'Reports', component: ReportsView },
  { path: '/settings', name: 'Settings', component: ProfileSettingsView },
  { path: '/beneficiaries', name: 'BeneficiaryDirectory', component: BeneficiaryDirectory },
  { path: '/institutions', name: 'InstitutionManagement', component: InstitutionManagementView },
  { path: '/geographical-overview', name: 'GeographicalOverview', component: GeographicalOverview },
  { path: '/vulnerabilities', name: 'VulnerabilityManagement', component: VulnerabilityManagementView }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router