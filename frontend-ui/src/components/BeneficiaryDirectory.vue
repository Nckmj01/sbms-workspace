<template>
  <div class="directory-container dashboard-panel">
    <div class="page-header">
      <h2>Beneficiary Directory</h2>
      <p class="text-muted">Search, filter, and manage registered beneficiaries across institutions.</p>
    </div>

    <!-- Search & Filter Bar -->
    <div class="control-bar">
      <div class="search-box">
        <font-awesome-icon icon="magnifying-glass" class="search-icon" />
        <input 
          v-model="filters.search" 
          placeholder="Search by name, reg no, or ID..." 
          @input="fetchDirectory" 
          class="custom-input search-input"
        />
      </div>
      <div class="filter-group">
        <label>Status:</label>
        <select v-model="filters.status" @change="fetchDirectory" class="custom-select">
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="Pending">Pending</option>
          <option value="Inactive">Inactive</option>
        </select>
      </div>
    </div>

    <!-- Data Table Card (Responsive Wrapper) -->
    <div class="table-responsive">
      <table class="queue-table">
        <thead>
          <tr>
            <th>Reg Number</th>
            <th>Full Name</th>
            <th>Institution</th>
            <th>Status</th>
            <th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="beneficiaries.length === 0">
            <td colspan="5" class="empty-state-cell">
              <div class="empty-state-content">
                <p>No beneficiaries found matching the current criteria.</p>
              </div>
            </td>
          </tr>
          <tr v-for="ben in beneficiaries" :key="ben.id">
            <td><span class="reg-badge">{{ ben.registration_number }}</span></td>
            <td class="font-medium">{{ ben.full_name }}</td>
            <td class="wrap-text">{{ ben.institution?.name || 'N/A' }}</td>
            <td>
              <span :class="['status-badge', ben.status?.toLowerCase() || 'active']">
                {{ ben.status || 'Active' }}
              </span>
            </td>
            <td class="text-right">
              <button @click="openProfileModal(ben)" class="btn review-btn">
                View Profile
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Profile Modal -->
    <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
      <div class="modal-content modal-content-compact">
        <div class="modal-header">
          <h2>Beneficiary Profile</h2>
          <p class="text-muted">Manage details for {{ selectedBeneficiary?.full_name }}</p>
        </div>

        <form @submit.prevent="updateProfile" class="modal-form" v-if="selectedBeneficiary">
          <div class="form-group">
            <label>Full Name</label>
            <input v-model="selectedBeneficiary.full_name" required class="custom-input" />
          </div>

          <div class="form-group">
            <label>Registration Number</label>
            <input v-model="selectedBeneficiary.registration_number" disabled class="custom-input disabled-input" />
          </div>

          <div class="form-group">
            <label>National ID Number</label>
            <input v-model="selectedBeneficiary.national_identification_number" class="custom-input" />
          </div>

          <div class="form-group">
            <label>Status</label>
            <select v-model="selectedBeneficiary.status" class="custom-select modal-select">
              <option value="Active">Active</option>
              <option value="Pending">Pending</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>

          <div class="modal-actions modal-actions-compact">
            <button type="button" @click="closeModal" class="btn secondary-btn">Cancel</button>
            <button type="submit" class="btn primary-btn">Save Changes</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { getBeneficiariesDirectory, updateBeneficiary } = useApi()
const { addToast } = useToast()

const beneficiaries = ref([])
const filters = ref({ search: '', status: '' })

const showModal = ref(false)
const selectedBeneficiary = ref(null)

const fetchDirectory = async () => {
  try {
    const res = await getBeneficiariesDirectory(filters.value)
    beneficiaries.value = res.data.data || []
  } catch (err) {
    console.error('Failed to load beneficiary directory:', err)
    addToast('Failed to load beneficiary directory records.', 'error')
  }
}

const openProfileModal = (beneficiary) => {
  selectedBeneficiary.value = { ...beneficiary }
  showModal.value = true
}

const closeModal = () => {
  showModal.value = false
  selectedBeneficiary.value = null
}

const updateProfile = async () => {
  try {
    await updateBeneficiary(selectedBeneficiary.value.id, selectedBeneficiary.value)
    addToast('Beneficiary profile updated successfully.', 'success')
    closeModal()
    fetchDirectory()
  } catch (err) {
    console.error('Failed to update profile:', err)
    addToast('Failed to update beneficiary profile.', 'error')
  }
}

const handleKeydown = (event) => {
  if (event.key === 'Escape' && showModal.value) {
    closeModal()
  }
}

onMounted(() => {
  fetchDirectory()
  window.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown)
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

.search-box {
  position: relative;
  flex: 1;
  min-width: 250px;
}

.search-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: #9ca3af;
}

.custom-input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  font-size: 0.9rem;
  outline: none;
  background: #fff;
  box-sizing: border-box;
  font-family: inherit;
  color: #111827;
}

.search-input {
  padding-left: 38px;
}

.disabled-input {
  background: #f3f4f6;
  color: #6b7280;
  cursor: not-allowed;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 500;
  color: #4b5563;
}

.custom-select {
  padding: 8px 14px;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  background: #ffffff;
  color: #111827;
  font-family: inherit;
  font-size: 0.9rem;
  outline: none;
  cursor: pointer;
}

.table-responsive {
  width: 100%;
  overflow-x: auto;
  box-sizing: border-box;
}

.queue-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  margin-top: 5px;
  min-width: 650px;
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

.wrap-text {
  word-break: break-word;
  max-width: 250px;
}

.reg-badge {
  background: #f3f4f6;
  padding: 4px 8px;
  border-radius: 6px;
  font-family: monospace;
  font-weight: 600;
  color: #1f2937;
  white-space: nowrap;
}

.status-badge {
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.8rem;
  font-weight: 600;
  text-transform: uppercase;
  display: inline-block;
}

.status-badge.active {
  background: #dcfce7;
  color: #166534;
}

.status-badge.pending {
  background: #fef9c3;
  color: #854d0e;
}

.status-badge.inactive {
  background: #fee2e2;
  color: #991b1b;
}

.text-right {
  text-align: right;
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
  display: inline-flex;
  align-items: center;
  gap: 8px;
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

.review-btn {
  background-color: #f3f4f6;
  color: #111827;
  padding: 6px 14px;
  font-size: 0.85rem;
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

/* Modal Overlay & Compact Styling */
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
  z-index: 10000;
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

/* --- Dark Mode Overrides Matching Global Standards --- */
#app-viewport.dark-theme .directory-container.dashboard-panel,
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
#app-viewport.dark-theme .custom-input {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
}

#app-viewport.dark-theme .disabled-input {
  background-color: #334155 !important;
  color: #94a3b8 !important;
}

#app-viewport.dark-theme .queue-table td {
  border-bottom-color: #334155 !important;
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .font-medium {
  color: #f8fafc !important;
}

#app-viewport.dark-theme .reg-badge,
#app-viewport.dark-theme .review-btn {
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