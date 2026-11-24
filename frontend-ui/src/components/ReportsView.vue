<template>
  <div class="reports-container">
    <!-- Page Header & Action Bar -->
    <div class="page-header">
      <div class="header-content">
        <h2>Platform Reports & Analytics</h2>
        <p class="text-muted">Aggregate system metrics, beneficiary distributions, support history, and ML performance
          logs.</p>
      </div>
      <button @click="exportReportCSV" class="btn primary-btn">
        <font-awesome-icon icon="download" class="btn-icon" /> Export Summary CSV
      </button>
    </div>

    <!-- Summary Metric KPI Cards -->
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-title">Total Registrations</span>
          <span class="kpi-badge positive">+12%</span>
        </div>
        <div class="kpi-value">{{ summary.totalBeneficiaries || 0 }}</div>
        <div class="kpi-subtext">{{ summary.activeBeneficiaries || 0 }} Active Status</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-title">Assistance Interventions</span>
          <span class="kpi-badge neutral">Tracked</span>
        </div>
        <div class="kpi-value">{{ summary.totalAssistanceRecords || 0 }}</div>
        <div class="kpi-subtext">Disbursed & Verified</div>
      </div>

      <div class="kpi-card">
        <div class="kpi-top">
          <span class="kpi-title">Duplicate Flags</span>
          <span class="kpi-badge warning" v-if="summary.pendingDuplicateFlags > 0">Action Needed</span>
        </div>
        <div class="kpi-value">{{ summary.totalDuplicateFlags || 0 }}</div>
        <div class="kpi-subtext warning-text">{{ summary.pendingDuplicateFlags || 0 }} Pending Review</div>
      </div>

      <div class="kpi-card highlight-card">
        <div class="kpi-top">
          <span class="kpi-title">Duplicate Benchmark Accuracy</span>
          <span class="kpi-badge neutral">Febrl2</span>
        </div>
        <div class="kpi-value">{{ formatMetric(mlMetrics?.duplicate?.accuracy) }}</div>
        <div class="kpi-subtext">Precision {{ formatMetric(mlMetrics?.duplicate?.precision) }} · Recall {{ formatMetric(mlMetrics?.duplicate?.recall) }} · F1 {{ formatMetric(mlMetrics?.duplicate?.f1) }}</div>
        <div class="kpi-subtext">Held-out test samples: {{ mlMetrics?.duplicate?.testSamples ?? 'Unavailable' }}</div>
        <div class="kpi-subtext">Benchmark pair evaluation; it does not measure registration-flow performance.</div>
      </div>

      <div v-if="mlMetrics?.duplicateReviewedRegistration" class="kpi-card highlight-card">
        <div class="kpi-top">
          <span class="kpi-title">Reviewed Registration-Pair Holdout F1</span>
          <span class="kpi-badge success">{{ mlMetrics.duplicateReviewedRegistration.candidate_deployed ? 'Deployed' : 'Evaluation' }}</span>
        </div>
        <div class="kpi-value">{{ formatMetric(mlMetrics.duplicateReviewedRegistration.candidate_holdout_metrics?.f1) }}</div>
        <div class="kpi-subtext">Precision {{ formatMetric(mlMetrics.duplicateReviewedRegistration.candidate_holdout_metrics?.precision) }} · Recall {{ formatMetric(mlMetrics.duplicateReviewedRegistration.candidate_holdout_metrics?.recall) }}</div>
        <div class="kpi-subtext">{{ mlMetrics.duplicateReviewedRegistration.holdout_count }} holdout pairs from {{ mlMetrics.duplicateReviewedRegistration.sample_count }} officer-reviewed registration candidates.</div>
      </div>

      <div class="kpi-card highlight-card">
        <div class="kpi-top">
          <span class="kpi-title">Triage Model Accuracy</span>
          <span class="kpi-badge success">XGBoost</span>
        </div>
        <div class="kpi-value">{{ formatMetric(mlMetrics?.triage?.accuracy) }}</div>
        <div class="kpi-subtext">Macro F1 {{ formatMetric(mlMetrics?.triage?.macroF1) }} · Weighted F1 {{ formatMetric(mlMetrics?.triage?.weightedF1) }}</div>
        <div class="kpi-subtext">Held-out test samples: {{ mlMetrics?.triage?.testSamples ?? 'Unavailable' }}</div>
      </div>
    </div>

    <!-- Analytics Charts Workspace -->
    <div class="analytics-grid">
      <!-- Institutional Distribution Card -->
      <div class="chart-card">
        <div class="card-header">
          <div>
            <h3>Institutional Beneficiary Distribution</h3>
            <p class="card-subtitle">Active student enrollment by institutional affiliation</p>
          </div>
        </div>

        <div class="distribution-list">
          <div v-for="item in institutionDistribution" :key="item.name" class="dist-row">
            <div class="dist-info">
              <span class="dist-name">{{ item.name }}</span>
              <span class="dist-count font-mono">{{ item.count }} Beneficiaries ({{ getPercentage(item.count,
                summary.totalBeneficiaries) }}%)</span>
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill"
                :style="{ width: getPercentage(item.count, summary.totalBeneficiaries) + '%' }"></div>
            </div>
          </div>
          <div v-if="institutionDistribution.length === 0" class="no-records">
            No institutional distribution data available.
          </div>
        </div>
      </div>

      <!-- Donut / Pie Chart: Support Interventions by Category -->
      <div class="chart-card">
        <div class="card-header">
          <div>
            <h3>Support Interventions by Category</h3>
            <p class="card-subtitle">Breakdown of support types disbursed</p>
          </div>
        </div>

        <div class="pie-chart-wrapper" v-if="assistanceStats.length > 0">
          <!-- Scaled & Centered SVG Donut Chart -->
          <div class="donut-container">
            <svg viewBox="0 0 42 42" class="donut-svg">
              <circle cx="21" cy="21" r="15.91549430918954" fill="transparent" stroke="rgba(255, 255, 255, 0.05)"
                stroke-width="5" />
              <circle v-for="(slice, index) in chartSlices" :key="index" cx="21" cy="21" r="15.91549430918954"
                fill="transparent" :stroke="slice.color" stroke-width="5"
                :stroke-dasharray="`${slice.percentage} ${100 - slice.percentage}`" :stroke-dashoffset="slice.offset"
                stroke-linecap="round" />
            </svg>
            <div class="donut-center-text">
              <span class="center-value font-mono">{{ summary.totalAssistanceRecords || 0 }}</span>
              <span class="center-label">Total Logs</span>
            </div>
          </div>

          <!-- Legend List -->
          <div class="pie-legend">
            <div v-for="(slice, index) in chartSlices" :key="index" class="legend-item">
              <span class="legend-dot" :style="{ backgroundColor: slice.color }"></span>
              <div class="legend-details">
                <span class="legend-name">{{ slice.type }}</span>
                <span class="legend-value font-mono">{{ slice.count }} ({{ slice.percentage }}%)</span>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="no-records">
          No assistance statistics data available.
        </div>
      </div>
    </div>

    <!-- Audit Log Stream Frame -->
    <div class="audit-section">
      <div class="card-header">
        <div>
          <h3>System Audit Stream</h3>
          <p class="card-subtitle">Real-time security and administrative transaction log</p>
        </div>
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
            <tr v-for="log in auditLogs" :key="log.id" class="table-row">
              <td class="text-sub font-mono">{{ formatDate(log.timestamp) }}</td>
              <td class="font-medium text-main">{{ log.user_id }}</td>
              <td><span class="action-badge">{{ log.action }}</span></td>
              <td><span class="reg-badge font-mono">{{ log.record_reference }}</span></td>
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
import { ref, computed, onMounted } from 'vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { getAnalyticsSummary, getAuditStream } = useApi()
const { addToast } = useToast()

const summary = ref({})
const institutionDistribution = ref([])
const assistanceStats = ref([])
const mlMetrics = ref(null)
const auditLogs = ref([])

// Vibrant color palette for the Pie/Donut Chart
const sliceColors = ['#166534', '#2563eb', '#d97706', '#9333ea', '#dc2626', '#0d9488']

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
    mlMetrics.value = data.mlMetrics || null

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

const formatMetric = (value) => Number.isFinite(value) ? `${(value * 100).toFixed(2)}%` : 'Unavailable'

// Compute SVG SVG dashoffset & dasharray for VueStrata Donut Chart style
const chartSlices = computed(() => {
  const total = summary.value.totalAssistanceRecords || 0
  if (!total || assistanceStats.value.length === 0) return []

  let accumulatedPercent = 0

  return assistanceStats.value.map((item, index) => {
    const pct = getPercentage(item.count, total)
    // Offset calculation based on accumulated percentage
    const strokeDashoffset = 100 - accumulatedPercent
    accumulatedPercent += pct

    return {
      type: item.type,
      count: item.count,
      percentage: pct,
      color: sliceColors[index % sliceColors.length],
      offset: strokeDashoffset
    }
  })
})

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
    `Duplicate Febrl2 benchmark accuracy,${formatMetric(mlMetrics.value?.duplicate?.accuracy)}`,
    `Duplicate Febrl2 benchmark precision,${formatMetric(mlMetrics.value?.duplicate?.precision)}`,
    `Duplicate Febrl2 benchmark recall,${formatMetric(mlMetrics.value?.duplicate?.recall)}`,
    `Duplicate Febrl2 benchmark F1,${formatMetric(mlMetrics.value?.duplicate?.f1)}`,
    `Duplicate Febrl2 benchmark test samples,${mlMetrics.value?.duplicate?.testSamples ?? 'Unavailable'}`,
    `Reviewed registration candidate holdout F1,${formatMetric(mlMetrics.value?.duplicateReviewedRegistration?.candidate_holdout_metrics?.f1)}`,
    `Triage model accuracy,${formatMetric(mlMetrics.value?.triage?.accuracy)}`,
    `Triage model macro F1,${formatMetric(mlMetrics.value?.triage?.macroF1)}`,
    `Triage model weighted F1,${formatMetric(mlMetrics.value?.triage?.weightedF1)}`,
    `Triage test samples,${mlMetrics.value?.triage?.testSamples ?? 'Unavailable'}`
  ].join('\n')

  const blob = new Blob([headers + rows], { type: 'text/csv' })
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'triageflow_platform_analytics_summary.csv'
  a.click()
  addToast('Analytics report summary exported.', 'success')
}

onMounted(() => {
  fetchAnalyticsData()
})
</script>

<style scoped>
/* Main Container - Wrappers Removed */
.reports-container {
  width: 100%;
  box-sizing: border-box;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  flex-wrap: wrap;
  gap: 16px;
}

.page-header h2 {
  font-size: 1.65rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0 0 4px 0;
  letter-spacing: -0.02em;
}

#app-viewport.dark-theme .page-header h2,
.dark .page-header h2 {
  color: #f8fafc;
}

.text-muted {
  color: #64748b;
  margin: 0;
  font-size: 0.95rem;
}

#app-viewport.dark-theme .text-muted,
.dark .text-muted {
  color: #94a3b8;
}

.btn {
  padding: 10px 18px;
  font-weight: 700;
  border-radius: 10px;
  cursor: pointer;
  border: none;
  transition: all 0.2s ease;
  font-size: 0.88rem;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.primary-btn {
  background: #166534;
  color: #ffffff;
}

.primary-btn:hover {
  background: #15803d;
}

/* Executive KPI Grid */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 18px;
  margin-bottom: 24px;
}

.kpi-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

#app-viewport.dark-theme .kpi-card,
.dark .kpi-card {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.kpi-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.kpi-title {
  font-size: 0.85rem;
  font-weight: 700;
  color: #64748b;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

#app-viewport.dark-theme .kpi-title,
.dark .kpi-title {
  color: #94a3b8;
}

.kpi-badge {
  font-size: 0.72rem;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 12px;
}

.kpi-badge.positive {
  background: #dcfce7;
  color: #15803d;
}

.kpi-badge.neutral {
  background: #f1f5f9;
  color: #475569;
}

.kpi-badge.warning {
  background: #fef3c7;
  color: #b45309;
}

.kpi-badge.success {
  background: #dcfce7;
  color: #15803d;
}

#app-viewport.dark-theme .kpi-badge.positive,
#app-viewport.dark-theme .kpi-badge.success,
.dark .kpi-badge.positive,
.dark .kpi-badge.success {
  background: rgba(34, 197, 94, 0.15);
  color: #22c55e;
}

#app-viewport.dark-theme .kpi-badge.neutral,
.dark .kpi-badge.neutral {
  background: rgba(255, 255, 255, 0.08);
  color: #cbd5e1;
}

#app-viewport.dark-theme .kpi-badge.warning,
.dark .kpi-badge.warning {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
}

.kpi-value {
  font-size: 2rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.1;
  margin-bottom: 6px;
  letter-spacing: -0.02em;
}

#app-viewport.dark-theme .kpi-value,
.dark .kpi-value {
  color: #f8fafc;
}

.kpi-subtext {
  font-size: 0.83rem;
  color: #64748b;
  font-weight: 500;
}

#app-viewport.dark-theme .kpi-subtext,
.dark .kpi-subtext {
  color: #94a3b8;
}

.warning-text {
  color: #b45309;
}

#app-viewport.dark-theme .warning-text,
.dark .warning-text {
  color: #fbbf24;
}

.highlight-card {
  border-color: #bbf7d0;
  background: #f0fdf4;
}

#app-viewport.dark-theme .highlight-card,
.dark .highlight-card {
  background: rgba(22, 101, 52, 0.15);
  border-color: rgba(34, 197, 94, 0.3);
}

.highlight-card .kpi-value {
  color: #166534;
}

#app-viewport.dark-theme .highlight-card .kpi-value,
.dark .highlight-card .kpi-value {
  color: #4ade80;
}

/* Analytics Charts Workspace Grid */
.analytics-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 24px;
}

@media (max-width: 960px) {
  .analytics-grid {
    grid-template-columns: 1fr;
  }
}

.chart-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 24px;
  display: flex;
  flex-direction: column;
}

#app-viewport.dark-theme .chart-card,
.dark .chart-card {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.card-header {
  margin-bottom: 20px;
}

.card-header h3 {
  font-size: 1.1rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0 0 2px 0;
}

#app-viewport.dark-theme .card-header h3,
.dark .card-header h3 {
  color: #f8fafc;
}

.card-subtitle {
  font-size: 0.85rem;
  color: #64748b;
  margin: 0;
}

#app-viewport.dark-theme .card-subtitle,
.dark .card-subtitle {
  color: #94a3b8;
}

/* Institutional Progress Bars */
.distribution-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dist-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.dist-info {
  display: flex;
  justify-content: space-between;
  font-size: 0.88rem;
}

.dist-name {
  font-weight: 600;
  color: #0f172a;
}

#app-viewport.dark-theme .dist-name,
.dark .dist-name {
  color: #f8fafc;
}

.dist-count {
  color: #64748b;
  font-size: 0.82rem;
}

#app-viewport.dark-theme .dist-count,
.dark .dist-count {
  color: #cbd5e1;
}

.progress-bar-bg {
  width: 100%;
  height: 8px;
  background: #f1f5f9;
  border-radius: 4px;
  overflow: hidden;
}

#app-viewport.dark-theme .progress-bar-bg,
.dark .progress-bar-bg {
  background: #1e293b;
}

.progress-bar-fill {
  height: 100%;
  background: #166534;
  border-radius: 4px;
  transition: width 0.4s ease;
}

#app-viewport.dark-theme .progress-bar-fill,
.dark .progress-bar-fill {
  background: #22c55e;
}

/* Donut / Pie Chart Layout (VueStrata Style) */
.pie-chart-wrapper {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 32px;
  padding: 12px 0;
  width: 100%;
}

.donut-container {
  position: relative;
  width: 140px;
  height: 140px;
  flex-shrink: 0;
}

.donut-svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.donut-center-text {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.center-value {
  font-size: 1.4rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1;
}

#app-viewport.dark-theme .center-value,
.dark .center-value {
  color: #f8fafc !important;
}

.center-label {
  font-size: 0.72rem;
  color: #64748b;
  margin-top: 3px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

#app-viewport.dark-theme .center-label,
.dark .center-label {
  color: #94a3b8 !important;
}

.pie-legend {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.legend-details {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.legend-name {
  font-size: 0.95rem;
  font-weight: 700;
  color: #0f172a;
}

#app-viewport.dark-theme .legend-name,
.dark .legend-name {
  color: #f8fafc !important;
}

.legend-value {
  font-size: 0.83rem;
  color: #64748b;
}

#app-viewport.dark-theme .legend-value,
.dark .legend-value {
  color: #cbd5e1 !important;
}

.no-records {
  text-align: center;
  color: #64748b;
  font-size: 0.88rem;
  padding: 40px 20px;
}

/* Audit Section Frame */
.audit-section {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 24px;
}

#app-viewport.dark-theme .audit-section,
.dark .audit-section {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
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
  background: #f8fafc;
  color: #64748b;
  font-weight: 700;
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 14px 20px;
  text-align: left;
  border-bottom: 1px solid #e2e8f0;
}

#app-viewport.dark-theme .queue-table th,
.dark .queue-table th {
  background: #020617;
  color: #94a3b8;
  border-bottom-color: rgba(255, 255, 255, 0.08);
}

.queue-table td {
  padding: 16px 20px;
  border-bottom: 1px solid #f1f5f9;
  font-size: 0.9rem;
  vertical-align: middle;
}

#app-viewport.dark-theme .queue-table td,
.dark .queue-table td {
  border-bottom-color: rgba(255, 255, 255, 0.05);
}

.text-main {
  color: #0f172a;
  font-weight: 600;
}

#app-viewport.dark-theme .text-main,
.dark .text-main {
  color: #f8fafc;
}

.text-sub {
  color: #64748b;
}

#app-viewport.dark-theme .text-sub,
.dark .text-sub {
  color: #94a3b8;
}

.action-badge {
  background: #eff6ff;
  color: #1d4ed8;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 700;
}

#app-viewport.dark-theme .action-badge,
.dark .action-badge {
  background: rgba(29, 78, 216, 0.15);
  color: #60a5fa;
}

.reg-badge {
  background: #f1f5f9;
  padding: 5px 10px;
  border-radius: 8px;
  font-weight: 700;
  color: #1e293b;
  font-size: 0.85rem;
  border: 1px solid #e2e8f0;
}

#app-viewport.dark-theme .reg-badge,
.dark .reg-badge {
  background: rgba(255, 255, 255, 0.05);
  color: #22c55e;
  border-color: rgba(255, 255, 255, 0.08);
}

.empty-state-cell {
  text-align: center !important;
  padding: 40px !important;
  color: #64748b;
}

#app-viewport.dark-theme .empty-state-cell,
.dark .empty-state-cell {
  color: #94a3b8;
}
</style>
