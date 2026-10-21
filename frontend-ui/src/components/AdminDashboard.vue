<template>
  <div class="admin-dashboard">
    
    <div class="dashboard-header-text">
      <h2>Dashboard</h2>
      <p>Plan, prioritize, and manage beneficiary records with ease.</p>
    </div>

    <section class="metrics-section">
      <div class="metric-card primary-card">
        <div class="card-header">
          <h4>Total Registered Beneficiaries</h4>
          <span class="icon-arrow">↗</span>
        </div>
        <p class="metric-value">1,248</p>
      </div>
      
      <div class="metric-card alert-card">
        <div class="card-header">
          <h4>Pending Duplicate Flags</h4>
          <span class="icon-arrow dark">↗</span>
        </div>
        <p class="metric-value alert-text">14</p>
        <p class="metric-trend">Action required</p>
      </div>
      
      <div class="metric-card">
        <div class="card-header">
          <h4>Active Institutions</h4>
          <span class="icon-arrow dark">↗</span>
        </div>
        <p class="metric-value dark-text">6</p>
        <p class="metric-trend"><span>↑ 2</span> Added this month</p>
      </div>
    </section>

    <div class="dashboard-grid">
      <!-- 2. Quick-Action Shortcuts -->
      <section class="quick-actions-section dashboard-panel">
        <div class="panel-header">
          <h3>Quick-Action Shortcuts</h3>
        </div>
        <div class="action-buttons">
          <button @click="router.push('/duplicates')" class="btn primary">
            <font-awesome-icon icon="copy" /> Run Manual Batch Scan
          </button>
          <button @click="router.push('/register')" class="btn secondary">
            <font-awesome-icon icon="user-plus" /> Register New Beneficiary
          </button>
        </div>
      </section>

      <!-- 3. Recent Activity / Audit Stream -->
      <section class="audit-section dashboard-panel">
        <div class="panel-header">
          <h3>Recent Activity & Audit Stream</h3>
        </div>
        <table class="audit-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>User</th>
              <th>Action Performed</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in auditLogs" :key="log.id">
              <td class="text-muted">{{ log.timestamp }}</td>
              <td class="font-medium">{{ log.user }}</td>
              <td>{{ log.action }}</td>
            </tr>
          </tbody>
        </table>
      </section>
    </div>
  </div>
</template>

<script>
import { ref } from 'vue'
import { useRouter } from 'vue-router'

export default {
  setup() {
    const router = useRouter()

    const auditLogs = ref([
      { id: 1, timestamp: '2026-10-19 11:24:10', user: 'Admin_Eunice', action: 'Merged Record BEN-1092 with BEN-5081' },
      { id: 2, timestamp: '2026-10-19 10:15:00', user: 'Admin_Eunice', action: 'Completed automated batch similarity scan' },
      { id: 3, timestamp: '2026-10-18 16:40:22', user: 'Admin_Super', action: 'Administrator login session initialized' }
    ])

    return { router, auditLogs }
  }
}
</script>

<style scoped>
.admin-dashboard {
  width: 100%;
  text-align: left;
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

/* Metrics Widgets */
.metrics-section {
  display: flex;
  gap: 20px;
  margin-bottom: 30px;
}

.metric-card {
  flex: 1;
  background: #ffffff;
  padding: 25px;
  border-radius: 20px;
  border: 1px solid #f3f4f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02);
  display: flex;
  flex-direction: column;
}

.primary-card {
  background: #166534; /* Forest Green */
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
  font-size: 0.95rem;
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
  background: rgba(255,255,255,0.2);
  border-radius: 50%;
  font-size: 0.8rem;
}
.icon-arrow.dark {
  background: #f3f4f6;
  color: #111827;
}

.metric-value {
  font-size: 2.2rem;
  font-weight: 700;
  margin: 0 0 10px 0;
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
  background: rgba(255,255,255,0.1);
  padding: 2px 6px;
  border-radius: 4px;
  margin-right: 5px;
}

/* Dashboard Grid Layout for Bottom Sections */
.dashboard-grid {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.dashboard-panel {
  background: #ffffff;
  border-radius: 20px;
  padding: 25px;
  border: 1px solid #f3f4f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02);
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

/* Quick Actions */
.action-buttons {
  display: flex;
  gap: 15px;
}

.btn {
  padding: 12px 24px;
  font-weight: 600;
  border: none;
  border-radius: 12px; /* Pill shape */
  cursor: pointer;
  font-size: 0.95rem;
  display: flex;
  align-items: center;
  gap: 10px;
  transition: all 0.2s ease;
}

.btn.primary {
  background-color: #166534; /* Forest Green */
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

/* Audit Stream Table */
.audit-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  margin-top: 10px;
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

.audit-table th:first-child { border-top-left-radius: 8px; border-bottom-left-radius: 8px; }
.audit-table th:last-child { border-top-right-radius: 8px; border-bottom-right-radius: 8px; }

.audit-table td {
  padding: 15px;
  border-bottom: 1px solid #f3f4f6;
  font-size: 0.9rem;
  color: #4b5563;
}

.text-muted {
  color: #9ca3af !important;
}
.font-medium {
  font-weight: 500;
  color: #111827 !important;
}
</style>