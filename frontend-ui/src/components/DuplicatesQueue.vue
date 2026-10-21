<template>
  <div class="duplicates-container dashboard-panel">
    <div class="page-header">
      <h2>Duplicate Detection Engine</h2>
      <p class="text-muted">Review and resolve flagged beneficiary records.</p>
    </div>

    <div class="control-bar">
      <button @click="runScan" class="btn primary-btn">
        <font-awesome-icon icon="copy" class="btn-icon" /> Run Manual Batch Scan
      </button>

      <div class="filter-group">
        <label>Filter Score:</label>
        <select v-model="filterScore" class="custom-select">
          <option value="all">All Scores</option>
          <option value="80">> 80% Similarity</option>
          <option value="90">> 90% Similarity</option>
        </select>
      </div>
    </div>

    <div class="queue-section">
      <h3 class="section-title">Flagged Duplicate Pairs Queue</h3>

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
        <tbody v-if="filteredQueue.length > 0">
          <tr v-for="(item, index) in filteredQueue" :key="item.flagId">
            <td class="text-muted">{{ index + 1 }}</td>
            <td class="font-medium">{{ item.flagId }}</td>
            <td>{{ item.existingRecord }}</td>
            <td>{{ item.newRecord }}</td>
            <td class="font-medium score-text">{{ item.score }}</td>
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
                <p>No duplicate records match the selected filter.</p>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Resolution Modal Overlay -->
    <div v-if="selectedItem" class="modal-overlay" @click.self="selectedItem = null">
      <div class="modal-content">
        <div class="modal-header">
          <h2>Duplicate Comparison & Resolution View</h2>
          <p class="text-muted">Carefully compare the records below before taking action.</p>
        </div>

        <div class="comparison-grid">
          <div class="record-box">
            <div class="box-header">Existing Record (Record A)</div>
            <div class="box-content">
              <p><strong>ID:</strong> BEN-1092</p>
              <p><strong>Name:</strong> {{ selectedItem.existingRecord }}</p>
              <p><strong>DOB:</strong> 2002-05-14</p>
              <p><strong>Reg No:</strong> 169786</p>
              <p><strong>Institution:</strong> Strathmore Univ</p>
            </div>
          </div>

          <div class="record-box">
            <div class="box-header new-record-header">New Submission (Record B)</div>
            <div class="box-content">
              <p><strong>ID:</strong> BEN-5081</p>
              <p><strong>Name:</strong> {{ selectedItem.newRecord }}</p>
              <p><strong>DOB:</strong> 2002-05-14</p>
              <p><strong>Reg No:</strong> 169786</p>
              <p><strong>Institution:</strong> Strathmore Univ</p>
            </div>
          </div>
        </div>

        <div class="similarity-banner">
          <span class="banner-score">Calculated Similarity: {{ selectedItem.score }}</span>
          <span class="banner-note">(Field mismatch detected: Name spelling)</span>
        </div>

        <h4 class="resolution-title">Resolution Actions:</h4>
        <div class="resolution-actions">
          <button @click="resolveAction('Merged')" class="btn action-primary">Merge Records</button>
          <button @click="resolveAction('Kept Both')" class="btn action-secondary">Keep Both (Non-Duplicate)</button>
          <button @click="resolveAction('Rejected')" class="btn action-danger">Reject New</button>
        </div>

        <button @click="selectedItem = null" class="btn close-modal-btn">Cancel / Back to Queue</button>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, onUnmounted } from 'vue'

export default {
  setup() {
    const filterScore = ref('all')
    const selectedItem = ref(null)

    const queue = ref([
      { flagId: 'D-001', existingRecord: 'Nicole Agufana', newRecord: 'Nicol Agufana', score: '94%', status: 'Pending' },
      { flagId: 'D-002', existingRecord: 'Mark Odide', newRecord: 'Marc Odide', score: '87%', status: 'Pending' }
    ])

    const filteredQueue = computed(() => {
      if (filterScore.value === '80') {
        return queue.value.filter(item => parseInt(item.score) > 80)
      } else if (filterScore.value === '90') {
        return queue.value.filter(item => parseInt(item.score) > 90)
      }
      return queue.value
    })

    const runScan = () => {
      alert('Batch scan initiated across database records...')
    }

    const openReviewModal = (item) => {
      selectedItem.value = item
    }

    const resolveAction = (actionType) => {
      alert(`Action recorded: ${actionType} for flag ${selectedItem.value.flagId}`)
      queue.value = queue.value.filter(i => i.flagId !== selectedItem.value.flagId)
      selectedItem.value = null
    }

    // Keyboard Accessibility: Close modal on 'Escape'
    const handleKeydown = (event) => {
      if (event.key === 'Escape' && selectedItem.value) {
        selectedItem.value = null
      }
    }

    onMounted(() => {
      window.addEventListener('keydown', handleKeydown)
    })

    onUnmounted(() => {
      window.removeEventListener('keydown', handleKeydown)
    })

    return {
      filterScore, queue, filteredQueue, selectedItem,
      runScan, openReviewModal, resolveAction
    }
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

.control-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #f9fafb;
  padding: 15px 25px;
  border-radius: 16px;
  margin-bottom: 30px;
  border: 3px solid #d1d7d2;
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

.custom-select:focus {
  border-color: #166534;
  box-shadow: 0 0 0 3px rgba(22, 101, 52, 0.1);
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
  /* Forest Green */
  color: white;
}

.primary-btn:hover {
  background-color: #14532d;
}

.review-btn {
  background-color: #f3f4f6;
  color: #111827;
  padding: 8px 16px;
  font-size: 0.85rem;
}

.review-btn:hover {
  background-color: #e5e7eb;
}

.section-title {
  color: #111827;
  font-size: 1.1rem;
  font-weight: 600;
  margin-bottom: 15px;
}

.queue-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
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
  border-bottom: 2px solid #d2d4d8;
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

.empty-state-content p {
  color: #6b7280;
  font-size: 0.95rem;
  margin: 0;
}

.font-medium {
  font-weight: 500;
  color: #111827;
}

.score-text {
  color: #d97706;
}

.status-badge.pending {
  background: #fef9c3;
  color: #854d0e;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.8rem;
  font-weight: 600;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(17, 24, 39, 0.4);
  backdrop-filter: blur(4px);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.modal-content {
  background: #ffffff;
  padding: 40px;
  border-radius: 24px;
  width: 100%;
  max-width: 850px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
}

.modal-header {
  margin-bottom: 25px;
}

.modal-header h2 {
  font-size: 1.4rem;
  color: #111827;
  margin: 0 0 5px 0;
}

.comparison-grid {
  display: flex;
  gap: 25px;
  margin-bottom: 25px;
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
  padding: 20px;
}

.box-content p {
  margin: 0 0 10px 0;
  color: #4b5563;
  font-size: 0.95rem;
}

.box-content strong {
  color: #111827;
  display: inline-block;
  width: 90px;
}

.similarity-banner {
  background: #fffbeb;
  border: 1px solid #fef08a;
  color: #b45309;
  padding: 15px;
  text-align: center;
  border-radius: 12px;
  margin-bottom: 25px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.banner-score {
  font-weight: 700;
  font-size: 1.1rem;
}

.banner-note {
  font-size: 0.9rem;
}

.resolution-title {
  color: #111827;
  margin: 0 0 15px 0;
  font-size: 1rem;
}

.resolution-actions {
  display: flex;
  gap: 15px;
  margin-bottom: 20px;
}

.resolution-actions .btn {
  flex: 1;
  justify-content: center;
  padding: 14px;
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
  padding: 14px;
  font-weight: 600;
  margin-top: 10px;
}

.close-modal-btn:hover {
  background: #e5e7eb;
  color: #111827;
}
</style>