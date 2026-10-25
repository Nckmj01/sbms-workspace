<template>
  <div class="admin-dashboard">
    <div class="dashboard-header-text">
      <h2>Dashboard</h2>
      <p>Plan, prioritize, and manage beneficiary records with ease.</p>
    </div>

    <!-- Live Dynamic Metrics -->
    <section class="metrics-section">
      <div class="metric-card primary-card">
        <div class="card-header">
          <h4>Total Registered Beneficiaries</h4>
          <span class="icon-arrow">↗</span>
        </div>
        <p class="metric-value">{{ isLoading ? '...' : metrics.totalBeneficiaries.toLocaleString() }}</p>
      </div>

      <div class="metric-card alert-card">
        <div class="card-header">
          <h4>Pending Duplicate Flags</h4>
          <span class="icon-arrow dark">↗</span>
        </div>
        <p class="metric-value alert-text">{{ isLoading ? '...' : metrics.pendingFlags }}</p>
        <p class="metric-trend">Action required</p>
      </div>

      <div class="metric-card">
        <div class="card-header">
          <h4>Active Institutions</h4>
          <span class="icon-arrow dark">↗</span>
        </div>
        <p class="metric-value dark-text">{{ isLoading ? '...' : metrics.activeInstitutions }}</p>
        <p class="metric-trend"><span>↑ {{ metrics.institutionsAddedThisMonth }}</span> Added this month</p>
      </div>
    </section>

    <div class="dashboard-grid">
      <section class="quick-actions-section dashboard-panel">
        <div class="panel-header">
          <h3>Quick-Action Shortcuts</h3>
        </div>
        <div class="action-buttons">
          <button @click="router.push('/duplicates')" class="btn primary">
            <font-awesome-icon icon="copy" /> Open Batch Scan Engine
          </button>
          <button @click="router.push('/register')" class="btn secondary">
            <font-awesome-icon icon="user-plus" /> Register New Beneficiary
          </button>
        </div>
      </section>

      <!-- Live Audit Stream -->
      <section class="audit-section dashboard-panel">
        <div class="panel-header">
          <h3>Recent Activity & Audit Stream</h3>
        </div>
        <div class="table-responsive">
          <table class="audit-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>User</th>
                <th>Action Performed</th>
              </tr>
            </thead>
            <tbody v-if="auditLogs.length > 0">
              <tr v-for="log in auditLogs" :key="log.id">
                <td class="text-muted text-nowrap">{{ formatDate(log.timestamp) }}</td>
                <td class="font-medium text-nowrap">{{ log.user }}</td>
                <td>{{ log.action }}</td>
              </tr>
            </tbody>
            <tbody v-else>
              <tr>
                <td colspan="3" class="empty-state-cell">No recent system activity recorded.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const router = useRouter()
const { getDashboardMetrics, getAuditLogs } = useApi()
const { addToast } = useToast()

const isLoading = ref(true)
const metrics = ref({
  totalBeneficiaries: 0,
  pendingFlags: 0,
  activeInstitutions: 0,
  institutionsAddedThisMonth: 0
})
const auditLogs = ref([])

const formatDate = (dateStr) => {
  if (!dateStr) return '-'
  return new Date(dateStr).toLocaleString('sv-SE')
}

const loadDashboardData = async () => {
  isLoading.value = true
  try {
    const [metricsRes, logsRes] = await Promise.all([
      getDashboardMetrics(),
      getAuditLogs()
    ])
    metrics.value = metricsRes.data
    auditLogs.value = logsRes.data
  } catch (error) {
    addToast('Failed to load live dashboard statistics.', 'error')
    // Safe fallbacks to preserve UI operational integrity
    metrics.value = { totalBeneficiaries: 0, pendingFlags: 0, activeInstitutions: 0, institutionsAddedThisMonth: 0 }
  } finally {
    isLoading.value = false
  }
}

onMounted(() => {
  loadDashboardData()
})
</script>

<style scoped>
/* Prevent any container-level overflow */
.admin-dashboard {
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  text-align: left;
  overflow-x: hidden;
}

.dashboard-header-text {
  margin-bottom: 25px;
}

.dashboard-header-text h2 {
  font-size: 1.8rem;
  font-weight: 700;
  color: #111827;
  margin: 0 0 5px 0;
}

.dashboard-header-text p {
  color: #6b7280;
  margin: 0;
  font-size: 0.95rem;
}

/* Metrics Widgets: Responsive CSS Grid replaces rigid flex layout */
.metrics-section {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 20px;
  margin-bottom: 30px;
  width: 100%;
  box-sizing: border-box;
}

.metric-card {
  background: #ffffff;
  padding: 22px 25px;
  border-radius: 20px;
  border: 1px solid #f3f4f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  /* Critical for grid item text wrapping */
}

.primary-card {
  background: #166534;
  /* Forest Green */
  color: #ffffff;
  border: none;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.metric-card h4 {
  margin: 0;
  font-size: 0.9rem;
  font-weight: 500;
  color: #6b7280;
}

.primary-card h4 {
  color: #dcfce7;
}

.icon-arrow {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  font-size: 0.8rem;
  flex-shrink: 0;
}

.icon-arrow.dark {
  background: #f3f4f6;
  color: #111827;
}

.metric-value {
  font-size: 2.2rem;
  font-weight: 700;
  margin: 0 0 10px 0;
  line-height: 1;
}

.dark-text {
  color: #111827;
}

.alert-text {
  color: #dc2626;
}

.metric-trend {
  font-size: 0.75rem;
  color: #9ca3af;
  margin: 0;
}

.primary-card .metric-trend {
  color: #86efac;
}

.metric-trend span {
  background: rgba(255, 255, 255, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
  margin-right: 5px;
}

/* Dashboard Grid Layout for Bottom Sections */
.dashboard-grid {
  display: flex;
  flex-direction: column;
  gap: 20px;
  width: 100%;
  box-sizing: border-box;
}

.dashboard-panel {
  background: #ffffff;
  border-radius: 20px;
  padding: 25px;
  border: 1px solid #f3f4f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02);
  box-sizing: border-box;
  width: 100%;
}

.panel-header {
  margin-bottom: 20px;
}

.panel-header h3 {
  margin: 0;
  color: #111827;
  font-size: 1.1rem;
  font-weight: 600;
}

/* Quick Actions: Wrapped Flex Container */
.action-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 15px;
  width: 100%;
}

.btn {
  padding: 12px 24px;
  font-weight: 600;
  border: none;
  border-radius: 12px;
  cursor: pointer;
  font-size: 0.95rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  transition: all 0.2s ease;
  font-family: inherit;
  flex: 1 1 220px;
  /* Expands to fill available row space, wraps cleanly when tight */
  box-sizing: border-box;
}

.btn.primary {
  background-color: #166534;
  color: white;
}

.btn.primary:hover {
  background-color: #14532d;
}

.btn.secondary {
  background-color: #ffffff;
  border: 1px solid #e5e7eb;
  color: #111827;
}

.btn.secondary:hover {
  background-color: #f9fafb;
}

/* Audit Stream Table with Fluid Word Wrapping */
.table-responsive {
  width: 100%;
  overflow-x: auto;
  box-sizing: border-box;
}

.audit-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  margin-top: 5px;
}

.audit-table th {
  background-color: #f9fafb;
  color: #6b7280;
  font-weight: 500;
  font-size: 0.85rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 12px 15px;
  text-align: left;
  border-bottom: 1px solid #e5e7eb;
}

.audit-table th:first-child {
  border-top-left-radius: 8px;
  border-bottom-left-radius: 8px;
}

.audit-table th:last-child {
  border-top-right-radius: 8px;
  border-bottom-right-radius: 8px;
}

.audit-table td {
  padding: 15px;
  border-bottom: 1px solid #f3f4f6;
  font-size: 0.9rem;
  color: #4b5563;
  word-break: break-word;
  /* Allows long text strings to wrap seamlessly */
}

.text-nowrap {
  white-space: nowrap;
}

.text-muted {
  color: #9ca3af !important;
}

.font-medium {
  font-weight: 500;
  color: #111827 !important;
}

/* Mobile Padding Adjustments */
@media (max-width: 640px) {
  .dashboard-panel {
    padding: 18px;
  }

  .metric-card {
    padding: 18px;
  }

  .audit-table td,
  .audit-table th {
    padding: 10px;
    font-size: 0.82rem;
  }
}
</style>