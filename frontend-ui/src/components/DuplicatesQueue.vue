<template>
  <div class="duplicates-container dashboard-panel">
    <div class="page-header">
      <h2>Duplicate Detection Engine</h2>
      <p class="text-muted">Review, compare, and resolve flagged beneficiary records.</p>
    </div>

    <div class="control-bar">
      <button @click="isUploadModalOpen = true" class="btn primary-btn">
        <font-awesome-icon icon="copy" class="btn-icon" /> Run Manual Batch Scan
      </button>

      <div class="filter-group">
        <label>Filter Score:</label>
        <select v-model="filterScore" @change="fetchQueue" class="custom-select">
          <option value="all">All Scores</option>
          <option value="80">> 80% Similarity</option>
          <option value="90">> 90% Similarity</option>
        </select>
      </div>
    </div>

    <div class="queue-section">
      <h3 class="section-title">Flagged Duplicate Pairs Queue</h3>

      <div class="table-responsive">
        <table class="queue-table">
          <thead>
            <tr>
              <th>#</th>
              <th>FlagID</th>
              <th>Existing Record</th>
              <th>New Record</th>
              <th>Score</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody v-if="queue.length > 0">
            <tr v-for="(item, index) in queue" :key="item.flagId">
              <td class="text-muted">{{ index + 1 }}</td>
              <td class="font-medium">{{ item.flagId }}</td>
              <td>{{ item.existingRecordName }}</td>
              <td>{{ item.newRecordName }}</td>
              <td class="font-medium score-text">{{ item.score }}%</td>
              <td><span class="status-badge pending">{{ item.status }}</span></td>
              <td>
                <button @click="openReviewModal(item)" class="btn review-btn">Review</button>
              </td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr>
              <td colspan="7" class="empty-state-cell">
                <div class="empty-state-content">
                  <p>No pending duplicate pairs found matching the current criteria.</p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- MODAL 1: Batch Upload Modal -->
    <div v-if="isUploadModalOpen" class="modal-overlay" @click.self="closeUploadModal">
      <div class="modal-content upload-modal">
        <div class="modal-header">
          <h2>Upload Dataset for Manual Batch Similarity Scan</h2>
          <p class="text-muted">Import a beneficiary data file to run automated duplicate evaluation.</p>
        </div>

        <!-- Format Guidelines Banner -->
        <div class="guidelines-box">
          <h4>Required Data Constraints & Formats:</h4>
          <ul>
            <li><strong>Supported Formats:</strong> Structured CSV (.csv) or JSON (.json) files.</li>
            <li><strong>Maximum File Size:</strong> Up to 10 MB per upload batch.</li>
            <li><strong>Required Schema Headers:</strong> <code>registration_number</code>, <code>full_name</code>,
              <code>national_identification_number</code>, <code>date_of_birth</code>, <code>institution_id</code>.</li>
          </ul>
        </div>

        <form @submit.prevent="handleBatchUpload" class="upload-form">
          <div class="file-drop-area" :class="{ 'has-file': selectedFile }">
            <input type="file" ref="fileInput" accept=".csv,.json" @change="onFileSelected" required
              id="batch-file-input" />
            <label for="batch-file-input" class="file-label">
              <font-awesome-icon icon="copy" class="file-icon" />
              <span v-if="!selectedFile">Click or drag file here to select batch dataset</span>
              <span v-else class="file-name">Selected: {{ selectedFile.name }} ({{ (selectedFile.size / 1024).toFixed(1)
                }} KB)</span>
            </label>
          </div>

          <div class="modal-actions">
            <button type="button" @click="closeUploadModal" class="btn secondary-btn">Cancel</button>
            <button type="submit" :disabled="!selectedFile || isUploading" class="btn primary-btn">
              {{ isUploading ? 'Scanning Dataset...' : 'Start Similarity Scan' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL 2: Record Resolution View -->
    <div v-if="selectedItem" class="modal-overlay" @click.self="selectedItem = null">
      <div class="modal-content">
        <div class="modal-header">
          <h2>Duplicate Comparison & Resolution View</h2>
          <p class="text-muted">Compare the attributes below before recording a resolution decision.</p>
        </div>

        <div class="comparison-grid">
          <div class="record-box">
            <div class="box-header">Existing Record (Record A)</div>
            <div class="box-content">
              <p><strong>ID:</strong> {{ selectedItem.existingRecordId }}</p>
              <p><strong>Name:</strong> {{ selectedItem.existingRecordName }}</p>
              <p><strong>DOB:</strong> {{ selectedItem.existingDob }}</p>
              <p><strong>Reg No:</strong> {{ selectedItem.existingRegNo }}</p>
            </div>
          </div>

          <div class="record-box">
            <div class="box-header new-record-header">New Submission (Record B)</div>
            <div class="box-content">
              <p><strong>ID:</strong> {{ selectedItem.newRecordId }}</p>
              <p><strong>Name:</strong> {{ selectedItem.newRecordName }}</p>
              <p><strong>DOB:</strong> {{ selectedItem.newDob }}</p>
              <p><strong>Reg No:</strong> {{ selectedItem.newRegNo }}</p>
            </div>
          </div>
        </div>

        <div class="similarity-banner">
          <span class="banner-score">Calculated Model Similarity: {{ selectedItem.score }}%</span>
          <span class="banner-note">(Field mismatch detected: {{ selectedItem.mismatchField || 'Spelling variant'
            }})</span>
        </div>

        <h4 class="resolution-title">Resolution Actions:</h4>
        <div class="resolution-actions">
          <button @click="executeResolution('Merged')" :disabled="isResolving" class="btn action-primary">Merge
            Records</button>
          <button @click="executeResolution('Kept Both')" :disabled="isResolving" class="btn action-secondary">Keep Both
            (Non-Duplicate)</button>
          <button @click="executeResolution('Rejected')" :disabled="isResolving" class="btn action-danger">Reject New
            Submission</button>
        </div>

        <button @click="selectedItem = null" class="btn close-modal-btn">Cancel / Back to Queue</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { getDuplicates, resolveDuplicate, uploadBatchScan } = useApi()
const { addToast } = useToast()

const filterScore = ref('all')
const queue = ref([])
const selectedItem = ref(null)

const isUploadModalOpen = ref(false)
const selectedFile = ref(null)
const isUploading = ref(false)
const isResolving = ref(false)

const fetchQueue = async () => {
  try {
    const res = await getDuplicates(filterScore.value)
    queue.value = res.data
  } catch (error) {
    addToast('Failed to retrieve duplicate flags queue.', 'error')
  }
}

const openReviewModal = (item) => {
  selectedItem.value = item
}

const closeUploadModal = () => {
  isUploadModalOpen.value = false
  selectedFile.value = null
}

const onFileSelected = (event) => {
  const file = event.target.files[0]
  if (!file) return

  if (file.size > 10 * 1024 * 1024) {
    addToast('File size exceeds the 10 MB limit.', 'error')
    event.target.value = ''
    return
  }

  const ext = file.name.split('.').pop().toLowerCase()
  if (!['csv', 'json'].includes(ext)) {
    addToast('Invalid file format. Please upload a .csv or .json file.', 'error')
    event.target.value = ''
    return
  }

  selectedFile.value = file
}

const handleBatchUpload = async () => {
  if (!selectedFile.value) return

  isUploading.value = true
  const formData = new FormData()
  formData.append('dataset', selectedFile.value)

  try {
    const res = await uploadBatchScan(formData)
    
    const added = res.data.beneficiariesAdded || 0
    const flagged = res.data.flagsGenerated || 0
    const rejected = res.data.duplicatesRejected || 0

    // Construct detailed breakdown message
    let summaryMsg = `Scan complete: ${added} unique record${added === 1 ? '' : 's'} added`
    if (flagged > 0) {
      summaryMsg += `, ${flagged} potential duplicate${flagged === 1 ? '' : 's'} flagged`
    }
    if (rejected > 0) {
      summaryMsg += `, ${rejected} exact duplicate${rejected === 1 ? '' : 's'} rejected`
    }
    summaryMsg += '.'

    addToast(summaryMsg, 'success')
    closeUploadModal()
    fetchQueue()
  } catch (error) {
    const errorMessage = error.response?.data?.error || error.response?.data?.message || 'Server error during batch scan'
    addToast(`Batch scan failed: ${errorMessage}`, 'error')
  } finally {
    isUploading.value = false
  }
}

const executeResolution = async (actionType) => {
  if (!selectedItem.value) return

  isResolving.value = true
  try {
    await resolveDuplicate(selectedItem.value.flagId, actionType, selectedItem.value.newRecordId)
    addToast(`Flag ${selectedItem.value.flagId} resolved as '${actionType}'.`, 'success')
    queue.value = queue.value.filter(i => i.flagId !== selectedItem.value.flagId)
    selectedItem.value = null
  } catch (error) {
    addToast('Failed to record resolution action.', 'error')
  } finally {
    isResolving.value = false
  }
}

const handleKeydown = (event) => {
  if (event.key === 'Escape') {
    if (selectedItem.value) selectedItem.value = null
    if (isUploadModalOpen.value) closeUploadModal()
  }
}

onMounted(() => {
  fetchQueue()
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
}

.filter-group {
  display: flex;
  align-items: center;
  gap: 12px;
  font-weight: 500;
  color: #4b5563;
}

.custom-select {
  padding: 8px 16px;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background: #ffffff;
  color: #111827;
  font-family: inherit;
  font-size: 0.95rem;
  outline: none;
  cursor: pointer;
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
  padding: 8px 16px;
  font-size: 0.85rem;
}

.section-title {
  color: #111827;
  font-size: 1.1rem;
  font-weight: 600;
  margin-bottom: 15px;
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
}

.queue-table th:first-child {
  border-top-left-radius: 8px;
  border-bottom-left-radius: 8px;
}

.queue-table th:last-child {
  border-top-right-radius: 8px;
  border-bottom-right-radius: 8px;
}

.queue-table td {
  padding: 15px;
  border-bottom: 1px solid #f3f4f6;
  font-size: 0.95rem;
  color: #374151;
}

.empty-state-cell {
  text-align: center !important;
  padding: 40px 20px !important;
  background-color: #f9fafb;
}

.status-badge.pending {
  background: #fef9c3;
  color: #854d0e;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.8rem;
  font-weight: 600;
}

/* Modal Overlay & Card Styling */
.modal-overlay {
  position: fixed;
  inset: 0;
  background-color: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}

.modal-content {
  background-color: #ffffff;
  padding: 2rem;
  border-radius: 0.75rem;
  width: 90%;
  max-width: 600px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  z-index: 10000;
}

.dark .modal-content {
  background-color: #1e293b;
  color: #ffffff;
}

.modal-header {
  margin-bottom: 20px;
}

.modal-header h2 {
  font-size: 1.4rem;
  color: #111827;
  margin: 0 0 5px 0;
}

.guidelines-box {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 12px;
  padding: 15px 20px;
  margin-bottom: 20px;
  color: #14532d;
}

.guidelines-box h4 {
  margin: 0 0 8px 0;
  font-size: 0.95rem;
}

.guidelines-box ul {
  margin: 0;
  padding-left: 20px;
  font-size: 0.88rem;
}

.guidelines-box code {
  background: rgba(22, 101, 52, 0.1);
  padding: 2px 6px;
  border-radius: 4px;
}

.file-drop-area {
  border: 2px dashed #d1d5db;
  border-radius: 14px;
  padding: 30px;
  text-align: center;
  background: #f9fafb;
  position: relative;
  margin-bottom: 20px;
  transition: all 0.2s ease;
}

.file-drop-area.has-file {
  border-color: #166534;
  background: #f0fdf4;
}

.file-drop-area input[type="file"] {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.file-label {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  color: #4b5563;
  font-size: 0.95rem;
}

.file-icon {
  font-size: 2rem;
  color: #166534;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}

.comparison-grid {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
}

.record-box {
  flex: 1;
  background: #f9fafb;
  border-radius: 16px;
  border: 1px solid #e5e7eb;
  overflow: hidden;
}

.box-header {
  background: #f3f4f6;
  padding: 12px 20px;
  font-weight: 600;
  color: #374151;
  font-size: 0.95rem;
  border-bottom: 1px solid #e5e7eb;
}

.new-record-header {
  background: #e0f2fe;
  color: #0369a1;
}

.box-content {
  padding: 15px 20px;
}

.box-content p {
  margin: 0 0 8px 0;
  color: #4b5563;
  font-size: 0.9rem;
}

.box-content strong {
  color: #111827;
  display: inline-block;
  width: 80px;
}

.similarity-banner {
  background: #fffbeb;
  border: 1px solid #fef08a;
  color: #b45309;
  padding: 12px;
  text-align: center;
  border-radius: 12px;
  margin-bottom: 20px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.banner-score {
  font-weight: 700;
  font-size: 1rem;
}

.banner-note {
  font-size: 0.85rem;
}

.resolution-title {
  color: #111827;
  margin: 0 0 12px 0;
  font-size: 0.95rem;
}

.resolution-actions {
  display: flex;
  gap: 12px;
  margin-bottom: 15px;
}

.resolution-actions .btn {
  flex: 1;
  justify-content: center;
  padding: 12px;
  border-radius: 12px;
}

.action-primary {
  background: #166534;
  color: white;
}

.action-primary:hover {
  background: #14532d;
}

.action-secondary {
  background: #ffffff;
  border: 1px solid #d1d5db;
  color: #374151;
}

.action-secondary:hover {
  background: #f3f4f6;
}

.action-danger {
  background: #fee2e2;
  color: #b91c1c;
}

.action-danger:hover {
  background: #fecaca;
}

.close-modal-btn {
  width: 100%;
  background: #f3f4f6;
  border: 1px solid #d1d5db;
  color: #374151;
  border-radius: 12px;
  justify-content: center;
  padding: 12px;
  font-weight: 600;
}

.close-modal-btn:hover {
  background: #e5e7eb;
  color: #111827;
}
</style>