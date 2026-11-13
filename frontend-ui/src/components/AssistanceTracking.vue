<template>
  <div class="assistance-container">
    <!-- Top Action & Title Header -->
    <div class="page-header">
      <div class="header-titles">
        <h2>Assistance Intervention Tracking</h2>
        <p class="text-muted">Record, manage, and verify support intervention disbursements across beneficiaries.</p>
      </div>
    </div>

    <!-- Modern Floating Toolbar -->
    <div class="control-bar">
      <div class="filter-group">
        <label for="status-filter-select" class="filter-label">Filter Status</label>
        <select 
          id="status-filter-select"
          v-model="filterStatus" 
          @change="fetchRecords" 
          class="custom-select"
        >
          <option value="ALL">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Disbursed">Disbursed</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>

        <label for="type-filter-select" class="filter-label">Support Type</label>
        <select 
          id="type-filter-select"
          v-model="filterType" 
          @change="fetchRecords" 
          class="custom-select"
        >
          <option value="ALL">All Support Types</option>
          <option value="Financial">Financial Aid</option>
          <option value="Bursary">Bursary</option>
          <option value="Food">Food Relief</option>
          <option value="Medical">Medical Support</option>
        </select>
      </div>

      <button @click="showModal = true" class="btn primary-btn">
        + Record New Intervention
      </button>
    </div>

    <!-- Intervention Table -->
    <div class="table-responsive">
      <table class="queue-table">
        <thead>
          <tr>
            <th>Beneficiary</th>
            <th>Reg Number</th>
            <th>Institution</th>
            <th>Support Type</th>
            <th>Responsible Officer</th>
            <th>Date Provided</th>
            <th>Status</th>
            <th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="records.length === 0">
            <td colspan="8" class="empty-state-cell">
              <div class="empty-state-content">
                <p>No assistance intervention records found.</p>
              </div>
            </td>
          </tr>
          <tr v-for="record in records" :key="record.id" class="table-row">
            <td class="font-medium text-main">{{ record.beneficiary_name }}</td>
            <td><span class="reg-badge font-mono">{{ record.beneficiary_reg_no }}</span></td>
            <td class="text-sub">{{ record.institution_name }}</td>
            <td>
              <span class="type-pill">{{ record.assistance_type }}</span>
            </td>
            <td class="text-sub">{{ record.responsible_officer }}</td>
            <td class="text-sub">{{ formatDate(record.date_provided) }}</td>
            <td>
              <span :class="['status-badge', record.status.toLowerCase()]">
                <span class="status-dot"></span>
                {{ record.status }}
              </span>
            </td>
            <td class="text-right">
              <select 
                :value="record.status" 
                @change="changeStatus(record.id, $event.target.value)"
                class="action-select"
              >
                <option value="Pending">Pending</option>
                <option value="Disbursed">Disbursed</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Record New Intervention Modal -->
    <div v-if="showModal" class="modal-overlay" @click.self="showModal = false">
      <div class="modal-content modal-content-compact">
        <div class="modal-header">
          <h2>Record New Support Intervention</h2>
          <p class="modal-subtext">Enter intervention details for disbursement tracking.</p>
        </div>

        <form @submit.prevent="handleCreateIntervention" class="modal-form">
          <div class="form-group">
            <label class="form-label">Beneficiary Reg Number *</label>
            <input v-model="form.registration_number" placeholder="e.g. STR-2026-001" required class="custom-input modal-input" />
          </div>

          <div class="form-group">
            <label class="form-label">Assistance Type *</label>
            <select v-model="form.assistance_type" required class="custom-select modal-select">
              <option value="Financial">Financial Aid</option>
              <option value="Bursary">Bursary / Tuition</option>
              <option value="Food">Food Relief</option>
              <option value="Medical">Medical Support</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Responsible Officer *</label>
            <input v-model="form.responsible_officer" placeholder="Officer Name" required class="custom-input modal-input" />
          </div>

          <div class="form-group">
            <label class="form-label">Description / Details</label>
            <textarea v-model="form.description" rows="3" placeholder="Grant notes, transaction ref, etc." class="custom-textarea modal-textarea"></textarea>
          </div>

          <div class="modal-actions-compact">
            <button type="button" @click="showModal = false" class="btn secondary-btn">Cancel</button>
            <button type="submit" class="btn primary-btn">Save Intervention</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { getAssistanceRecords, recordAssistanceIntervention, updateAssistanceStatus } = useApi()
const { addToast } = useToast()

const records = ref([])
const filterStatus = ref('ALL')
const filterType = ref('ALL')
const showModal = ref(false)

const form = ref({
  registration_number: '',
  assistance_type: 'Financial',
  responsible_officer: '',
  description: '',
  status: 'Disbursed'
})

const fetchRecords = async () => {
  try {
    const params = {}
    if (filterStatus.value !== 'ALL') params.status = filterStatus.value
    if (filterType.value !== 'ALL') params.type = filterType.value

    const res = await getAssistanceRecords(params)
    records.value = res.data.data || []
  } catch (error) {
    console.error('Failed to load assistance records:', error)
    addToast('Could not load assistance records.', 'error')
  }
}

const handleCreateIntervention = async () => {
  try {
    await recordAssistanceIntervention(form.value)
    addToast('Support intervention recorded successfully!', 'success')
    showModal.value = false
    form.value = { registration_number: '', assistance_type: 'Financial', responsible_officer: '', description: '', status: 'Disbursed' }
    fetchRecords()
  } catch (error) {
    console.error('Failed to log intervention:', error)
    addToast('Failed to record intervention. Check Registration Number.', 'error')
  }
}

const changeStatus = async (id, newStatus) => {
  try {
    await updateAssistanceStatus(id, newStatus)
    addToast(`Intervention status updated to ${newStatus}.`, 'success')
    fetchRecords()
  } catch (error) {
    console.error('Failed to update status:', error)
    addToast('Could not update status.', 'error')
  }
}

const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A'
  return new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

onMounted(() => {
  fetchRecords()
})
</script>

<style scoped>
.assistance-container {
  width: 100%;
  box-sizing: border-box;
}

.page-header {
  margin-bottom: 24px;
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

.control-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #ffffff;
  padding: 14px 18px;
  border-radius: 14px;
  margin-bottom: 24px;
  border: 1px solid #e2e8f0;
  gap: 16px;
  flex-wrap: wrap;
}

#app-viewport.dark-theme .control-bar,
.dark .control-bar {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.filter-label {
  font-weight: 600;
  font-size: 0.88rem;
  color: #334155;
  white-space: nowrap;
}

#app-viewport.dark-theme .filter-label,
.dark .filter-label {
  color: #cbd5e1 !important;
}

.custom-input, 
.custom-select,
.custom-textarea {
  padding: 10px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
  outline: none;
  background: #ffffff;
  color: #0f172a;
  font-family: inherit;
  transition: all 0.2s ease;
}

#app-viewport.dark-theme .custom-input,
#app-viewport.dark-theme .custom-select,
#app-viewport.dark-theme .custom-textarea,
.dark .custom-input,
.dark .custom-select,
.dark .custom-textarea {
  background: #1e293b;
  border-color: #334155;
  color: #f8fafc;
}

.btn {
  padding: 10px 18px;
  font-weight: 700;
  border-radius: 10px;
  cursor: pointer;
  border: none;
  transition: all 0.2s ease;
  font-size: 0.88rem;
}

.primary-btn {
  background: #166534;
  color: #ffffff;
}

.primary-btn:hover {
  background: #15803d;
}

.secondary-btn {
  background: #f1f5f9;
  color: #334155;
  border: 1px solid #cbd5e1;
}

#app-viewport.dark-theme .secondary-btn,
.dark .secondary-btn {
  background: #1e293b;
  color: #cbd5e1;
  border-color: #334155;
}

.table-responsive {
  width: 100%;
  overflow-x: auto;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
}

#app-viewport.dark-theme .table-responsive,
.dark .table-responsive {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.queue-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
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

.text-main { color: #0f172a; font-weight: 600; }
#app-viewport.dark-theme .text-main, .dark .text-main { color: #f8fafc; }

.text-sub { color: #475569; }
#app-viewport.dark-theme .text-sub, .dark .text-sub { color: #cbd5e1; }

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

.type-pill {
  background: #eff6ff;
  color: #1d4ed8;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 700;
}

#app-viewport.dark-theme .type-pill,
.dark .type-pill {
  background: rgba(29, 78, 216, 0.15);
  color: #60a5fa;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 0.78rem;
  font-weight: 700;
  text-transform: uppercase;
}

.status-dot { width: 6px; height: 6px; border-radius: 50%; }

.status-badge.disbursed,
.status-badge.completed { background: #dcfce7; color: #15803d; }
.status-badge.disbursed .status-dot,
.status-badge.completed .status-dot { background: #16a34a; }

#app-viewport.dark-theme .status-badge.disbursed,
#app-viewport.dark-theme .status-badge.completed,
.dark .status-badge.disbursed,
.dark .status-badge.completed { background: rgba(34, 197, 94, 0.15); color: #22c55e; }

.status-badge.pending { background: #fef3c7; color: #b45309; }
.status-badge.pending .status-dot { background: #d97706; }

#app-viewport.dark-theme .status-badge.pending,
.dark .status-badge.pending { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }

.status-badge.cancelled { background: #fee2e2; color: #991b1b; }
.status-badge.cancelled .status-dot { background: #dc2626; }

#app-viewport.dark-theme .status-badge.cancelled,
.dark .status-badge.cancelled { background: rgba(239, 68, 68, 0.2); color: #f87171; }

.text-right { text-align: right; }

.action-select {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background-color: #ffffff;
  color: #0f172a;
  font-family: inherit;
  font-size: 0.85rem;
  font-weight: 600;
  outline: none;
  cursor: pointer;
}

#app-viewport.dark-theme .action-select,
.dark .action-select {
  background-color: #1e293b;
  border-color: #334155;
  color: #f8fafc;
}

.empty-state-cell { text-align: center !important; padding: 48px 20px !important; }
.empty-state-content p { color: #64748b; margin: 0; }
#app-viewport.dark-theme .empty-state-content p, .dark .empty-state-content p { color: #94a3b8; }

/* Modal Overlay & Styling (Dark Theme Supported directly) */
.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(2, 6, 23, 0.75);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 99999;
  padding: 20px;
  box-sizing: border-box;
}

.modal-content-compact {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  padding: 28px;
  border-radius: 16px;
  width: 100%;
  max-width: 500px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
}

#app-viewport.dark-theme .modal-content-compact,
.dark .modal-content-compact {
  background: #0f172a !important;
  border-color: rgba(255, 255, 255, 0.1) !important;
  color: #f8fafc !important;
}

.modal-header h2 {
  font-size: 1.35rem;
  font-weight: 700;
  margin: 0 0 4px 0;
  color: #0f172a;
}

#app-viewport.dark-theme .modal-header h2,
.dark .modal-header h2 {
  color: #f8fafc !important;
}

.modal-subtext {
  font-size: 0.9rem;
  color: #64748b;
  margin: 0 0 20px 0;
}

#app-viewport.dark-theme .modal-subtext,
.dark .modal-subtext {
  color: #cbd5e1 !important;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #475569;
}

#app-viewport.dark-theme .form-label,
.dark .form-label {
  color: #cbd5e1 !important;
}

.modal-input, .modal-select, .modal-textarea { width: 100%; }

.modal-actions-compact {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}
</style>