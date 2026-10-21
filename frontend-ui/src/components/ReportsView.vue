<template>
  <div class="reports-container dashboard-panel">
    <div class="page-header">
      <h2>Report Configuration</h2>
      <p class="text-muted">Generate, view, and export system analytics and audit logs.</p>
    </div>

    <div class="config-card">
      <div class="form-row">
        <div class="form-group">
          <label>Report Type</label>
          <select v-model="reportType" class="custom-input">
            <option value="metrics">Duplicate Detection Metrics</option>
            <option value="audit">System Audit Trail</option>
            <option value="registrations">Beneficiary Registration Summary</option>
          </select>
        </div>

        <div class="form-group">
          <label>Date Range</label>
          <input type="text" placeholder="Select Range (e.g., Last 30 Days)" v-model="dateRange" class="custom-input" />
        </div>
      </div>

      <div class="action-buttons">
        <button class="btn primary-btn">Generate Report</button>
        <button class="btn secondary-btn">Export PDF</button>
        <button class="btn secondary-btn">Export CSV</button>
      </div>
    </div>

    <div class="metrics-section">
      <h3 class="section-title">Model Evaluation Performance Metrics</h3>
      <div class="metrics-grid">
        <div class="metric-row" v-for="metric in metrics" :key="metric.name">
          <span class="metric-label">{{ metric.name }}</span>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" :style="{ width: metric.value + '%' }"></div>
          </div>
          <span class="metric-value">{{ metric.value }}%</span>
        </div>
      </div>
    </div>

    <div class="audit-section">
      <h3 class="section-title">Audit Trail Preview</h3>
      <table class="audit-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>User</th>
            <th>Action Performed</th>
          </tr>
        </thead>
        <tbody v-if="auditLogs && auditLogs.length > 0">
          <tr v-for="log in auditLogs" :key="log.id">
            <td class="text-muted">{{ log.timestamp }}</td>
            <td class="font-medium">{{ log.user }}</td>
            <td>{{ log.action }}</td>
          </tr>
        </tbody>

        <tbody v-else>
          <tr>
            <td colspan="3" class="empty-state-cell">
              <div class="empty-state-content">
                <p>No audit activity found for this period.</p>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script>
import { ref } from 'vue'

export default {
  setup() {
    const reportType = ref('metrics')
    const dateRange = ref('')

    const metrics = ref([
      { name: 'Accuracy', value: 89.2 },
      { name: 'Precision', value: 91.5 },
      { name: 'Recall', value: 86.4 },
      { name: 'F1-Score', value: 88.8 }
    ])

    return { reportType, dateRange, metrics }
  }
}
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
  /* Pill shape */
  cursor: pointer;
  font-size: 0.95rem;
  transition: all 0.2s ease;
  font-family: inherit;
}

.primary-btn {
  background-color: #166534;
  /* Forest Green */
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
  margin-bottom: 20px;
}

.metrics-section {
  margin-bottom: 40px;
}

.metrics-grid {
  display: flex;
  flex-direction: column;
  gap: 15px;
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

.empty-state-content p {
  color: #6b7280;
  font-size: 0.95rem;
  margin: 0;
}
</style>