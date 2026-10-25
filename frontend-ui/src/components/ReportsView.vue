<template>
  <div class="reports-container dashboard-panel">
    <div class="page-header">
      <h2>Report Configuration</h2>
      <p class="text-muted">Generate, view, and export real-time system analytics and audit trails.</p>
    </div>

    <div class="config-card">
      <div class="form-row">
        <div class="form-group">
          <label>Report Type</label>
          <select v-model="reportType" class="custom-input">
            <option value="metrics">Duplicate Detection Model Metrics</option>
            <option value="audit">System Audit Trail</option>
          </select>
        </div>

        <div class="form-group">
          <label>Date Filter</label>
          <select v-model="dateFilter" class="custom-input">
            <option value="30">Last 30 Days</option>
            <option value="90">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>
        </div>
      </div>

      <div class="action-buttons">
        <button @click="generateReport" :disabled="isGenerating" class="btn primary-btn">
          {{ isGenerating ? 'Compiling Report...' : 'Generate Report' }}
        </button>
        <button @click="exportPDF" class="btn secondary-btn">Export PDF</button>
        <button @click="exportCSV" class="btn secondary-btn">Export CSV</button>
      </div>
    </div>

    <!-- Active Model Performance Metrics Section -->
    <div class="metrics-section" v-if="reportType === 'metrics'">
      <div class="metrics-header-row">
        <h3 class="section-title">Active Model Evaluation Performance Metrics</h3>
        <span class="timestamp-badge">Last Retrained: {{ lastTrained }}</span>
      </div>

      <!-- Training Volume Summary Banner -->
      <div class="metadata-banner">
        <div class="meta-item">
          <span class="meta-label">Dataset Volume:</span>
          <span class="meta-value">{{ totalSamples }} records</span>
        </div>
        <div class="meta-divider">|</div>
        <div class="meta-item">
          <span class="meta-label">Human Decisions Ingested:</span>
          <span class="meta-value highlight">{{ feedbackCount }} resolutions</span>
        </div>
      </div>

      <div class="metrics-grid">
        <div class="metric-row" v-for="metric in modelMetrics" :key="metric.name">
          <span class="metric-label">{{ metric.name }}</span>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" :style="{ width: metric.value + '%' }"></div>
          </div>
          <span class="metric-value">{{ metric.value }}%</span>
        </div>
      </div>
    </div>

    <!-- Audit Trail Section -->
    <div class="audit-section" v-else>
      <h3 class="section-title">System Audit Trail Records</h3>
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
              <td class="text-muted">{{ log.timestamp }}</td>
              <td class="font-medium">{{ log.user }}</td>
              <td>{{ log.action }}</td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr>
              <td colspan="3" class="empty-state-cell">No audit records found.</td>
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

const { getLatestModelMetrics, getAuditLogs } = useApi()
const { addToast } = useToast()

const reportType = ref('metrics')
const dateFilter = ref('30')
const isGenerating = ref(false)

const lastTrained = ref('N/A')
const totalSamples = ref(0)
const feedbackCount = ref(0)

const modelMetrics = ref([
  { name: 'Accuracy', value: 0 },
  { name: 'Precision', value: 0 },
  { name: 'Recall', value: 0 },
  { name: 'F1-Score', value: 0 }
])
const auditLogs = ref([])

// Helper function to scale fractional metrics (0.0 - 1.0) to percentages (0% - 100%)
const toPercentage = (val) => {
  if (val === undefined || val === null) return 0
  const num = parseFloat(val)
  const pct = num <= 1.0 ? num * 100 : num
  return parseFloat(pct.toFixed(1))
}

const loadData = async () => {
  try {
    const [metricsRes, logsRes] = await Promise.all([
      getLatestModelMetrics().catch(err => ({ data: null })),
      getAuditLogs().catch(err => ({ data: [] }))
    ])

    if (metricsRes && metricsRes.data) {
      const data = metricsRes.data
      modelMetrics.value = [
        { name: 'Accuracy', value: toPercentage(data.accuracy) },
        { name: 'Precision', value: toPercentage(data.precision) },
        { name: 'Recall', value: toPercentage(data.recall) },
        { name: 'F1-Score', value: toPercentage(data.f1_score ?? data.f1Score) }
      ]
      lastTrained.value = data.last_trained || 'Initial Baseline'
      totalSamples.value = data.total_samples || 0
      feedbackCount.value = data.feedback_count || 0
    }

    if (logsRes && logsRes.data) {
      auditLogs.value = logsRes.data
    }
  } catch (error) {
    addToast('Failed to load report analytics.', 'error')
  }
}

const generateReport = async () => {
  isGenerating.value = true
  await loadData()
  isGenerating.value = false
  addToast('Report updated successfully.', 'success')
}

// Client-Side Export CSV Implementation
const exportCSV = () => {
  let csvContent = 'data:text/csv;charset=utf-8,'

  if (reportType.value === 'metrics') {
    csvContent += `Report,Duplicate Detection Model Performance Metrics\n`
    csvContent += `Last Retrained,${lastTrained.value}\n`
    csvContent += `Total Dataset Records,${totalSamples.value}\n`
    csvContent += `Human Feedback Ingested,${feedbackCount.value}\n\n`
    csvContent += 'Metric,Score Percentage\n'
    modelMetrics.value.forEach(m => {
      csvContent += `"${m.name}","${m.value}%"\n`
    })
  } else {
    csvContent += 'Timestamp,User,Action Performed\n'
    auditLogs.value.forEach(l => {
      csvContent += `"${l.timestamp}","${l.user}","${l.action.replace(/"/g, '""')}"\n`
    })
  }

  const encodedUri = encodeURI(csvContent)
  const link = document.createElement('a')
  link.setAttribute('href', encodedUri)
  link.setAttribute('download', `SBMS_${reportType.value}_report.csv`)
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  addToast('CSV file downloaded successfully.', 'success')
}

// Print/PDF Export Implementation
const exportPDF = () => {
  window.print()
  addToast('PDF print dialog dispatched.', 'info')
}

onMounted(() => {
  loadData()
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
}

.page-header {
  margin-bottom: 25px;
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

.config-card {
  background: #f9fafb;
  padding: 25px;
  border-radius: 16px;
  border: 1px solid #e5e7eb;
  margin-bottom: 35px;
}

.form-row {
  display: flex;
  gap: 25px;
  margin-bottom: 20px;
}

.form-group {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.form-group label {
  margin-bottom: 8px;
  font-weight: 500;
  color: #4b5563;
  font-size: 0.9rem;
}

.custom-input {
  width: 100%;
  padding: 10px 16px;
  box-sizing: border-box;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background-color: #ffffff;
  color: #111827;
  font-family: inherit;
  font-size: 0.95rem;
  transition: all 0.2s ease;
  outline: none;
}

.custom-input:focus {
  border-color: #166534;
  box-shadow: 0 0 0 3px rgba(22, 101, 52, 0.1);
}

.action-buttons {
  display: flex;
  gap: 12px;
}

.btn {
  padding: 10px 20px;
  font-weight: 600;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  font-size: 0.95rem;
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

.secondary-btn {
  background-color: #ffffff;
  border: 1px solid #d1d5db;
  color: #374151;
}

.secondary-btn:hover {
  background-color: #f3f4f6;
}

.section-title {
  color: #111827;
  font-size: 1.1rem;
  font-weight: 600;
  margin: 0;
}

.metrics-section {
  margin-bottom: 40px;
}

.metrics-header-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 15px;
}

.timestamp-badge {
  font-size: 0.85rem;
  background: #f1f5f9;
  color: #475569;
  padding: 4px 12px;
  border-radius: 6px;
  font-weight: 500;
  border: 1px solid #e2e8f0;
}

.metadata-banner {
  display: flex;
  align-items: center;
  gap: 15px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  padding: 12px 20px;
  border-radius: 10px;
  margin-bottom: 25px;
  font-size: 0.9rem;
  color: #166534;
}

.meta-item {
  display: flex;
  gap: 6px;
}

.meta-label {
  font-weight: 500;
}

.meta-value {
  font-weight: 700;
}

.meta-value.highlight {
  color: #15803d;
}

.meta-divider {
  color: #86efac;
}

.metrics-grid {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.metric-row {
  display: flex;
  align-items: center;
  gap: 20px;
}

.progress-bar-bg {
  flex: 1;
  height: 12px;
  background-color: #e2e8f0;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid #cbd5e1;
}

.progress-bar-fill {
  height: 100%;
  background-color: #166534;
  border-radius: 10px;
  transition: width 0.4s ease;
}

.metric-label {
  width: 100px;
  font-weight: 600;
  color: #374151;
  font-size: 0.95rem;
}

.metric-value {
  width: 55px;
  text-align: right;
  font-weight: 700;
  color: #111827;
}

.audit-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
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
  font-size: 0.95rem;
  color: #374151;
}

.font-medium {
  font-weight: 500;
  color: #111827;
}

.empty-state-cell {
  text-align: center !important;
  padding: 40px 20px !important;
  background-color: #f9fafb;
}
</style>