<template>
  <div class="directory-container">
    <!-- Top Action & Title Header -->
    <div class="page-header">
      <div class="header-titles">
        <h2>Beneficiary Directory</h2>
        <p class="text-muted">Manage registered student profiles, institutional affiliations, and status verification.</p>
      </div>
    </div>

    <!-- Modern Floating Toolbar -->
    <div class="control-bar">
      <div class="search-box">
        <font-awesome-icon icon="magnifying-glass" class="search-icon" />
        <input 
          v-model="filters.search" 
          placeholder="Search by name, reg number, or ID..." 
          @input="fetchDirectory" 
          class="custom-input search-input"
        />
      </div>
      
      <div class="filter-group">
        <label for="status-filter-select" class="filter-label">Status</label>
        <div class="select-wrapper">
          <select 
            id="status-filter-select"
            v-model="filters.status" 
            @change="fetchDirectory" 
            class="custom-select"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Pending">Pending</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Dribbble-Style Data Table Card -->
    <div class="table-responsive">
      <table class="queue-table">
        <thead>
          <tr>
            <th>Registration #</th>
            <th>Beneficiary Name</th>
            <th>Institution</th>
            <th>Status</th>
            <th class="text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="beneficiaries.length === 0">
            <td colspan="5" class="empty-state-cell">
              <div class="empty-state-content">
                <p>No beneficiary records match the selected criteria.</p>
              </div>
            </td>
          </tr>
          <tr v-for="ben in beneficiaries" :key="ben.id" class="table-row">
            <td>
              <span class="reg-badge">{{ ben.registration_number }}</span>
            </td>
            <td class="font-medium text-main">{{ ben.full_name }}</td>
            <td class="wrap-text text-sub">{{ ben.institution?.name || 'N/A' }}</td>
            <td>
              <span :class="['status-badge', ben.status?.toLowerCase() || 'active']">
                <span class="status-dot"></span>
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

    <!-- Modal Teleport with Both Theme Supports -->
    <Teleport to="body">
      <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
        <div class="modal-content modal-content-compact">
          <div class="modal-header">
            <h2>Beneficiary Profile</h2>
            <p class="modal-subtext">Updating profile record for <strong>{{ selectedBeneficiary?.full_name }}</strong></p>
          </div>

          <form @submit.prevent="updateProfile" class="modal-form" v-if="selectedBeneficiary">
            <div class="form-group">
              <label class="form-label">Full Name</label>
              <input v-model="selectedBeneficiary.full_name" required class="custom-input modal-input" />
            </div>

            <div class="form-group">
              <label class="form-label">Registration Number</label>
              <input v-model="selectedBeneficiary.registration_number" disabled class="custom-input disabled-input modal-input" />
            </div>

            <div class="form-group">
              <label class="form-label">Email Address</label>
              <input v-model="selectedBeneficiary.email" type="email" class="custom-input modal-input" />
            </div>

            <div class="form-group">
              <label class="form-label">Phone Number</label>
              <input v-model="selectedBeneficiary.phone" type="tel" class="custom-input modal-input" />
            </div>

            <div class="form-group">
              <label class="form-label">National ID Number</label>
              <input v-model="selectedBeneficiary.national_identification_number" class="custom-input modal-input" />
            </div>

            <div class="form-group">
              <label class="form-label">Account Status</label>
              <select v-model="selectedBeneficiary.status" class="custom-select modal-select">
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div class="modal-actions-compact">
              <button type="button" @click="closeModal" class="btn secondary-btn">Cancel</button>
              <button type="submit" class="btn primary-btn">Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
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
/* Page Layout (Card Wrapper Removed) */
.directory-container {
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

#app-viewport.dark-theme .page-header h2 {
  color: #f8fafc;
}

.text-muted {
  color: #64748b;
  margin: 0;
  font-size: 0.95rem;
}

#app-viewport.dark-theme .text-muted {
  color: #94a3b8;
}

/* Toolbar & Control Bar */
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

#app-viewport.dark-theme .control-bar {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.search-box {
  position: relative;
  flex: 1;
  min-width: 280px;
}

.search-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: #94a3b8;
  font-size: 0.95rem;
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* Explicit Filter Label styling for contrast */
.filter-label {
  font-weight: 600;
  font-size: 0.88rem;
  color: #334155;
  white-space: nowrap;
}

#app-viewport.dark-theme .filter-label {
  color: #cbd5e1 !important;
}

.custom-input, 
.custom-select {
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
#app-viewport.dark-theme .custom-select {
  background: #1e293b;
  border-color: #334155;
  color: #f8fafc;
}

.custom-input:focus, 
.custom-select:focus {
  border-color: #166534;
  box-shadow: 0 0 0 3px rgba(22, 101, 52, 0.15);
}

#app-viewport.dark-theme .custom-input:focus,
#app-viewport.dark-theme .custom-select:focus {
  border-color: #22c55e;
  box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.2);
}

.search-input {
  padding-left: 40px;
  width: 100%;
}

.disabled-input {
  background: #f1f5f9;
  color: #64748b;
  cursor: not-allowed;
}

#app-viewport.dark-theme .disabled-input {
  background: #334155;
  color: #94a3b8;
}

/* Modern Dribbble Table Frame */
.table-responsive {
  width: 100%;
  overflow-x: auto;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
}

#app-viewport.dark-theme .table-responsive {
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

#app-viewport.dark-theme .queue-table th {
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

#app-viewport.dark-theme .queue-table td {
  border-bottom-color: rgba(255, 255, 255, 0.05);
}

.table-row:hover {
  background-color: #f8fafc;
}

#app-viewport.dark-theme .table-row:hover {
  background-color: rgba(255, 255, 255, 0.02);
}

.text-main {
  color: #0f172a;
  font-weight: 600;
}

#app-viewport.dark-theme .text-main {
  color: #f8fafc;
}

.text-sub {
  color: #475569;
}

#app-viewport.dark-theme .text-sub {
  color: #cbd5e1;
}

.reg-badge {
  background: #f1f5f9;
  padding: 5px 10px;
  border-radius: 8px;
  font-family: monospace;
  font-weight: 700;
  color: #1e293b;
  font-size: 0.85rem;
  border: 1px solid #e2e8f0;
}

#app-viewport.dark-theme .reg-badge {
  background: rgba(255, 255, 255, 0.05);
  color: #22c55e;
  border-color: rgba(255, 255, 255, 0.08);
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

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}

.status-badge.active { background: #dcfce7; color: #15803d; }
.status-badge.active .status-dot { background: #16a34a; }

#app-viewport.dark-theme .status-badge.active { background: rgba(34, 197, 94, 0.15); color: #22c55e; }
#app-viewport.dark-theme .status-badge.active .status-dot { background: #22c55e; }

.status-badge.pending { background: #fef3c7; color: #b45309; }
.status-badge.pending .status-dot { background: #d97706; }

#app-viewport.dark-theme .status-badge.pending { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
#app-viewport.dark-theme .status-badge.pending .status-dot { background: #fbbf24; }

.status-badge.inactive { background: #fee2e2; color: #991b1b; }
.status-badge.inactive .status-dot { background: #dc2626; }

#app-viewport.dark-theme .status-badge.inactive { background: rgba(239, 68, 68, 0.2); color: #f87171; }
#app-viewport.dark-theme .status-badge.inactive .status-dot { background: #f87171; }

.text-right {
  text-align: right;
}

.btn {
  padding: 8px 16px;
  font-weight: 600;
  border-radius: 8px;
  cursor: pointer;
  border: none;
  transition: all 0.2s ease;
  font-size: 0.88rem;
}

.review-btn {
  background: #166534;
  color: #ffffff;
}

.review-btn:hover {
  background: #15803d;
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

.empty-state-cell {
  text-align: center !important;
  padding: 48px 20px !important;
}

.empty-state-content p {
  color: #64748b;
  margin: 0;
}

#app-viewport.dark-theme .empty-state-content p {
  color: #94a3b8;
}

/* Teleported Modal Styling (Light & Dark Compatible) */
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

.modal-header h2 {
  font-size: 1.35rem;
  font-weight: 700;
  margin: 0 0 4px 0;
  color: #0f172a;
}

.modal-subtext {
  font-size: 0.9rem;
  color: #64748b;
  margin: 0 0 20px 0;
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

.modal-input, .modal-select {
  width: 100%;
}

.modal-actions-compact {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}

/* Dark Mode Overrides for Teleported Modal elements */
:global(#app-viewport.dark-theme) .modal-content-compact {
  background: #0f172a !important;
  border-color: rgba(255, 255, 255, 0.1) !important;
  color: #f8fafc !important;
}

:global(#app-viewport.dark-theme) .modal-header h2 {
  color: #f8fafc !important;
}

:global(#app-viewport.dark-theme) .modal-subtext {
  color: #cbd5e1 !important;
}

:global(#app-viewport.dark-theme) .form-label {
  color: #cbd5e1 !important;
}

:global(#app-viewport.dark-theme) .secondary-btn {
  background: #1e293b !important;
  color: #cbd5e1 !important;
  border-color: #334155 !important;
}
</style>
