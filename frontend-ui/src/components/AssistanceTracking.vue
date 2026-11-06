<template>
    <div class="assistance-container dashboard-panel">
        <div class="page-header">
            <h2>Assistance Intervention Tracking</h2>
            <p class="text-muted">Record, manage, and verify support intervention disbursements across beneficiaries.
            </p>
        </div>

        <!-- Filter Bar & New Log Button -->
        <div class="control-bar">
            <div class="filter-group">
                <label>Filter Status:</label>
                <select v-model="filterStatus" @change="fetchRecords" class="custom-select">
                    <option value="ALL">All Statuses</option>
                    <option value="Pending">Pending</option>
                    <option value="Disbursed">Disbursed</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                </select>

                <label>Type:</label>
                <select v-model="filterType" @change="fetchRecords" class="custom-select">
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
                    <tr v-for="record in records" :key="record.id">
                        <td class="font-medium">{{ record.beneficiary_name }}</td>
                        <td><span class="reg-badge">{{ record.beneficiary_reg_no }}</span></td>
                        <td>{{ record.institution_name }}</td>
                        <td>
                            <span class="type-pill">{{ record.assistance_type }}</span>
                        </td>
                        <td>{{ record.responsible_officer }}</td>
                        <td>{{ formatDate(record.date_provided) }}</td>
                        <td>
                            <span class="status-badge" :class="record.status.toLowerCase()">
                                {{ record.status }}
                            </span>
                        </td>
                        <td class="text-right">
                            <select :value="record.status" @change="changeStatus(record.id, $event.target.value)"
                                class="action-select">
                                <option value="Pending">Pending</option>
                                <option value="Disbursed">Disbursed</option>
                                <option value="Completed">Completed</option>
                                <option value="Cancelled">Cancelled</option>
                            </select>
                        </td>
                    </tr>
                    <tr v-if="records.length === 0">
                        <td colspan="8" class="empty-state-cell">
                            <div class="empty-state-content">
                                <p>No assistance intervention records found.</p>
                            </div>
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
                    <p class="text-muted">Enter intervention details for disbursement tracking.</p>
                </div>

                <form @submit.prevent="handleCreateIntervention" class="modal-form">
                    <div class="form-group">
                        <label>Beneficiary Reg Number *</label>
                        <input v-model="form.registration_number" placeholder="e.g. STR-2026-001" required
                            class="custom-input" />
                    </div>

                    <div class="form-group">
                        <label>Assistance Type *</label>
                        <select v-model="form.assistance_type" required class="custom-select modal-select">
                            <option value="Financial">Financial Aid</option>
                            <option value="Bursary">Bursary / Tuition</option>
                            <option value="Food">Food Relief</option>
                            <option value="Medical">Medical Support</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label>Responsible Officer *</label>
                        <input v-model="form.responsible_officer" placeholder="Officer Name" required
                            class="custom-input" />
                    </div>

                    <div class="form-group">
                        <label>Description / Details</label>
                        <textarea v-model="form.description" rows="2" placeholder="Grant notes, transaction ref, etc."
                            class="custom-textarea"></textarea>
                    </div>

                    <div class="modal-actions modal-actions-compact">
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

.control-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: #f9fafb;
    padding: 15px 25px;
    border-radius: 16px;
    margin-bottom: 30px;
    border: 1px solid #e5e7eb;
    gap: 15px;
    flex-wrap: wrap;
}

.filter-group {
    display: flex;
    align-items: center;
    gap: 12px;
    font-weight: 500;
    color: #4b5563;
}

.custom-select,
.custom-input,
.custom-textarea {
    padding: 8px 12px;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    background: #ffffff;
    color: #111827;
    font-family: inherit;
    font-size: 0.9rem;
    outline: none;
    box-sizing: border-box;
}

.btn {
    padding: 8px 16px;
    font-weight: 600;
    border: none;
    border-radius: 8px;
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

.secondary-btn {
    background-color: #ffffff;
    border: 1px solid #d1d5db;
    color: #374151;
}

.secondary-btn:hover {
    background-color: #f3f4f6;
}

.table-responsive {
    width: 100%;
    overflow-x: auto;
}

.queue-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    margin-top: 5px;
    min-width: 750px;
}

.queue-table th {
    background-color: #f9fafb;
    color: #6b7280;
    font-weight: 500;
    font-size: 0.85rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 12px 15px;
    text-align: left;
    border-bottom: 1px solid #e5e7eb;
    white-space: nowrap;
}

.queue-table td {
    padding: 15px;
    border-bottom: 1px solid #f3f4f6;
    font-size: 0.95rem;
    color: #374151;
}

.font-medium {
    font-weight: 500;
    color: #111827;
}

.reg-badge {
    background: #f3f4f6;
    padding: 4px 8px;
    border-radius: 6px;
    font-family: monospace;
    font-weight: 600;
    color: #1f2937;
}

.type-pill {
    background: #eff6ff;
    color: #1d4ed8;
    padding: 4px 10px;
    border-radius: 6px;
    font-size: 0.8rem;
    font-weight: 600;
}

.status-badge {
    padding: 6px 12px;
    border-radius: 20px;
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    display: inline-block;
}

.status-badge.disbursed,
.status-badge.completed {
    background: #dcfce7;
    color: #166534;
}

.status-badge.pending {
    background: #fef9c3;
    color: #854d0e;
}

.status-badge.cancelled {
    background: #fee2e2;
    color: #991b1b;
}

.text-right {
  text-align: right;
}

td.text-right {
  vertical-align: middle;
}

.action-select {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #d1d5db;
  background-color: #ffffff;
  color: #111827;
  font-family: inherit;
  font-size: 0.85rem;
  font-weight: 500;
  outline: none;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-block;
}

.action-select:hover {
  border-color: #166534;
  background-color: #f0fdf4;
}

.action-select:focus {
  border-color: #166534;
  box-shadow: 0 0 0 2px rgba(22, 101, 52, 0.15);
}



.empty-state-cell {
    text-align: center !important;
    padding: 40px 20px !important;
    background-color: #f9fafb;
}

.empty-state-content p {
    color: #6b7280;
    margin: 0;
}

/* Modal Overlay & Styling */
.modal-overlay {
    position: fixed;
    inset: 0;
    background-color: rgba(15, 23, 42, 0.6);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
    padding: 15px;
    box-sizing: border-box;
}

.modal-content-compact {
    background-color: #ffffff;
    padding: 1.5rem;
    border-radius: 1rem;
    width: 100%;
    max-width: 480px;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
    box-sizing: border-box;
}

.modal-header {
    margin-bottom: 14px;
}

.modal-header h2 {
    font-size: 1.2rem;
    color: #111827;
    margin: 0 0 2px 0;
}

.modal-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.form-group label {
    font-size: 0.8rem;
    font-weight: 600;
    color: #374151;
}

.modal-select {
    width: 100%;
}

.modal-actions-compact {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 15px;
}

/* Dark Mode Overrides */
#app-viewport.dark-theme .assistance-container.dashboard-panel,
#app-viewport.dark-theme .modal-content-compact {
    background-color: #1e293b !important;
    border-color: #334155 !important;
    color: #f8fafc !important;
}

#app-viewport.dark-theme .page-header h2,
#app-viewport.dark-theme .modal-header h2 {
    color: #f8fafc !important;
}

#app-viewport.dark-theme .page-header .text-muted,
#app-viewport.dark-theme .modal-header .text-muted {
    color: #cbd5e1 !important;
}

#app-viewport.dark-theme .control-bar,
#app-viewport.dark-theme .queue-table th,
#app-viewport.dark-theme .empty-state-cell {
    background-color: #0f172a !important;
    border-color: #334155 !important;
}

#app-viewport.dark-theme .custom-select,
#app-viewport.dark-theme .custom-input,
#app-viewport.dark-theme .custom-textarea,
#app-viewport.dark-theme .action-select {
    background-color: #1e293b !important;
    border-color: #334155 !important;
    color: #f8fafc !important;
}


#app-viewport.dark-theme .action-select:hover {
  background-color: #0f172a !important;
  border-color: #166534 !important;
}
#app-viewport.dark-theme .queue-table td {
    border-bottom-color: #334155 !important;
    color: #cbd5e1 !important;
}

#app-viewport.dark-theme .font-medium {
    color: #f8fafc !important;
}

#app-viewport.dark-theme .reg-badge {
    background-color: #334155 !important;
    color: #f8fafc !important;
}

#app-viewport.dark-theme .secondary-btn {
    background-color: #1e293b !important;
    border-color: #334155 !important;
    color: #cbd5e1 !important;
}

#app-viewport.dark-theme .secondary-btn:hover {
    background-color: #334155 !important;
}
</style>