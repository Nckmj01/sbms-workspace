<template>
  <div class="reports-container dashboard-panel">
    <div class="page-header">
      <div class="header-content">
        <h2>Platform Reports & Analytics</h2>
        <p class="text-muted">Aggregate system metrics, beneficiary distributions, support history, and ML performance logs.</p>
      </div>
      <button @click="exportReportCSV" class="btn primary-btn">
        Export Summary CSV
      </button>
    </div>

    <!-- Summary KPI Cards -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <span class="kpi-title">Total Registrations</span>
        <span class="kpi-value">{{ summary.totalBeneficiaries || 0 }}</span>
        <span class="kpi-subtext">{{ summary.activeBeneficiaries || 0 }} Active Status</span>
      </div>

      <div class="kpi-card">
        <span class="kpi-title">Assistance Interventions</span>
        <span class="kpi-value">{{ summary.totalAssistanceRecords || 0 }}</span>
        <span class="kpi-subtext">Disbursed & Tracked</span>
      </div>

      <div class="kpi-card">
        <span class="kpi-title">Duplicate Flags</span>
        <span class="kpi-value">{{ summary.totalDuplicateFlags || 0 }}</span>
        <span class="kpi-subtext warning-text">{{ summary.pendingDuplicateFlags || 0 }} Pending Review</span>
      </div>

      <div class="kpi-card highlight-card">
        <span class="kpi-title">ML Model Accuracy</span>
        <span class="kpi-value">{{ mlMetrics.accuracy }}</span>
        <span class="kpi-subtext">F1-Score: {{ mlMetrics.f1Score}}</span>
      </div>
    </div>

    <!-- Analytics Workspace Grid -->
    <div class="analytics-grid">
      <!-- Institutional Distribution Card -->
      <div class="chart-card">
        <div class="card-title-bar">
          <h3>Institutional Beneficiary Distribution</h3>
        </div>
        <div class="distribution-list">
          <div v-for="item in institutionDistribution" :key="item.name" class="dist-row">
            <div class="dist-info">
              <span class="dist-name">{{ item.name }}</span>
              <span class="dist-count">{{ item.count }} Beneficiaries</span>
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill" :style="{ width: getPercentage(item.count, summary.totalBeneficiaries) + '%' }"></div>
            </div>
          </div>
          <div v-if="institutionDistribution.length === 0" class="no-records">
            No institutional distribution data available.
          </div>
        </div>
      </div>

      <!-- Assistance Type Distribution Card -->
      <div class="chart-card">
        <div class="card-title-bar">
          <h3>Support Interventions by Category</h3>
        </div>
        <div class="distribution-list">
          <div v-for="item in assistanceStats" :key="item.type" class="dist-row">
            <div class="dist-info">
              <span class="dist-name">{{ item.type }}</span>
              <span class="dist-count">{{ item.count }} Records</span>
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill assistance-fill" :style="{ width: getPercentage(item.count, summary.totalAssistanceRecords) + '%' }"></div>
            </div>
          </div>
          <div v-if="assistanceStats.length === 0" class="no-records">
            No assistance statistics data available.
          </div>
        </div>
      </div>
    </div>

    <!-- Audit Log Stream -->
    <div class="audit-section">
      <div class="card-title-bar">
        <h3>System Audit Stream</h3>
      </div>
      <div class="table-responsive">
        <table class="queue-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Responsible User</th>
              <th>Action / Event</th>
              <th>Record Reference</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in auditLogs" :key="log.id">
              <td>{{ formatDate(log.timestamp) }}</td>
              <td class="font-medium">{{ log.user_id }}</td>
              <td><span class="action-badge">{{ log.action }}</span></td>
              <td class="reg-badge">{{ log.record_reference }}</td>
            </tr>
            <tr v-if="auditLogs.length === 0">
              <td colspan="4" class="empty-state-cell">No recent audit activity recorded.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { getAnalyticsSummary, getAuditStream } = useApi()
const { addToast } = useToast()

const summary = ref({})
const institutionDistribution = ref([])
const assistanceStats = ref([])
const mlMetrics = ref({})
const auditLogs = ref([])

const fetchAnalyticsData = async () => {
  try {
    const [analyticsRes, auditRes] = await Promise.all([
      getAnalyticsSummary(),
      getAuditStream()
    ])

    const data = analyticsRes.data
    summary.value = data.summary || {}
    institutionDistribution.value = data.institutionDistribution || []
    assistanceStats.value = data.assistanceStats || []
    mlMetrics.value = data.mlMetrics || {}

    auditLogs.value = auditRes.data.data || auditRes.data || []
  } catch (error) {
    console.error('Failed to load analytics:', error)
    addToast('Failed to fetch platform analytics.', 'error')
  }
}

const getPercentage = (count, total) => {
  if (!total || total === 0) return 0
  return Math.min(100, Math.round((count / total) * 100))
}

const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })
}

const exportReportCSV = () => {
  const headers = 'Metric,Value\n'
  const rows = [
    `Total Beneficiaries,${summary.value.totalBeneficiaries || 0}`,
    `Active Beneficiaries,${summary.value.activeBeneficiaries || 0}`,
    `Assistance Interventions,${summary.value.totalAssistanceRecords || 0}`,
    `Duplicate Flags,${summary.value.totalDuplicateFlags || 0}`,
    `ML Accuracy,${mlMetrics.value.accuracy}`
  ].join('\n')

  const blob = new Blob([headers + rows], { type: 'text/csv' })
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'sbms_platform_analytics_summary.csv'
  a.click()
  addToast('Analytics report summary exported.', 'success')
}

onMounted(() => {
  fetchAnalyticsData()
})
</script>

<style scoped>
.dashboard-panel {
  background: #ffffff;
  border-radius: 20px;
  padding: 30px 40px;
  border: 1px solid #f3f4f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02);
  text-align: left;
  box-sizing: border-box;
  width: 100%;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 25px;
  flex-wrap: wrap;
  gap: 15px;
}

.page-header h2 {
  font-size: 1.5rem;
  font-weight: 700;
  color: #111827;
  margin: 0 0 5px 0;
}

.text-muted {
  color: #6b7280;
  margin: 0;
  font-size: 0.95rem;
}

.btn {
  padding: 10px 20px;
  font-weight: 600;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  font-size: 0.9rem;
  transition: all 0.2s ease;
  font-family: inherit;
}

.primary-btn {
  background-color: #166534;
  color: white;
}

.primary-btn:hover {
  background-color: #14532d;
}

/* KPI Cards Grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 20px;
  margin-bottom: 30px;
}

.kpi-card {
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  padding: 20px;
  display: flex;
  flex-direction: column;
}

.kpi-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: #6b7280;
  margin-bottom: 6px;
}

.kpi-value {
  font-size: 1.8rem;
  font-weight: 800;
  color: #111827;
  margin-bottom: 4px;
}

.kpi-subtext {
  font-size: 0.8rem;
  color: #4b5563;
  font-weight: 500;
}

.warning-text {
  color: #b45309;
}

.highlight-card {
  background: #f0fdf4;
  border-color: #bbf7d0;
}

.highlight-card .kpi-value {
  color: #166534;
}

/* Analytics Distribution Grid */
.analytics-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 30px;
}

@media (max-width: 900px) {
  .analytics-grid {
    grid-template-columns: 1fr;
  }
}

.chart-card {
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  padding: 20px;
}

.card-title-bar h3 {
  font-size: 1.05rem;
  font-weight: 700;
  color: #111827;
  margin: 0 0 16px 0;
}

.distribution-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dist-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dist-info {
  display: flex;
  justify-content: space-between;
  font-size: 0.85rem;
}

.dist-name {
  font-weight: 600;
  color: #1f2937;
}

.dist-count {
  color: #6b7280;
}

.progress-bar-bg {
  width: 100%;
  height: 8px;
  background: #e5e7eb;
  border-radius: 4px;
  overflow: hidden;
}

.progress-bar-fill {
  height: 100%;
  background: #166534;
  border-radius: 4px;
  transition: width 0.4s ease;
}

.assistance-fill {
  background: #2563eb;
}

.no-records {
  text-align: center;
  color: #6b7280;
  font-size: 0.9rem;
  padding: 20px;
}

/* Audit Section */
.audit-section {
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  padding: 20px;
}

.table-responsive {
  width: 100%;
  overflow-x: auto;
}

.queue-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  margin-top: 10px;
}

.queue-table th {
  background-color: #ffffff;
  color: #6b7280;
  font-weight: 600;
  font-size: 0.85rem;
  text-transform: uppercase;
  padding: 12px 15px;
  text-align: left;
  border-bottom: 1px solid #e5e7eb;
}

.queue-table td {
  padding: 14px 15px;
  border-bottom: 1px solid #f3f4f6;
  font-size: 0.9rem;
  color: #374151;
}

.font-medium {
  font-weight: 600;
  color: #111827;
}

.action-badge {
  background: #eff6ff;
  color: #1d4ed8;
  padding: 4px 8px;
  border-radius: 6px;
  font-size: 0.8rem;
  font-weight: 600;
}

.reg-badge {
  background: #ffffff;
  padding: 4px 8px;
  border-radius: 6px;
  font-family: monospace;
  font-weight: 600;
  color: #1f2937;
  border: 1px solid #e5e7eb;
}

.empty-state-cell {
  text-align: center !important;
  padding: 30px !important;
  color: #6b7280;
}

/* Dark Mode Overrides */
#app-viewport.dark-theme .reports-container.dashboard-panel {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
}

#app-viewport.dark-theme .page-header h2,
#app-viewport.dark-theme .card-title-bar h3,
#app-viewport.dark-theme .kpi-value,
#app-viewport.dark-theme .font-medium,
#app-viewport.dark-theme .dist-name {
  color: #f8fafc !important;
}

#app-viewport.dark-theme .page-header .text-muted,
#app-viewport.dark-theme .kpi-title,
#app-viewport.dark-theme .kpi-subtext,
#app-viewport.dark-theme .dist-count {
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .kpi-card,
#app-viewport.dark-theme .chart-card,
#app-viewport.dark-theme .audit-section {
  background-color: #0f172a !important;
  border-color: #334155 !important;
}

#app-viewport.dark-theme .highlight-card {
  background-color: #064e3b !important;
  border-color: #047857 !important;
}

#app-viewport.dark-theme .highlight-card .kpi-value {
  color: #34d399 !important;
}

#app-viewport.dark-theme .queue-table th {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .queue-table td {
  border-bottom-color: #334155 !important;
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .reg-badge {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
}

#app-viewport.dark-theme .progress-bar-bg {
  background-color: #334155 !important;
}
</style>