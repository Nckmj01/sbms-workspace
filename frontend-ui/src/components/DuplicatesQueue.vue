<template>
  <div class="duplicates-container">
    <!-- Top Action & Title Header -->
    <div class="page-header">
      <div class="header-titles">
        <h2>Duplicate Detection Engine</h2>
        <p class="text-muted">Review, compare, and resolve flagged beneficiary duplicate pairs.</p>
      </div>
    </div>

    <!-- Modern Toolbar -->
    <div class="control-bar">
      <button @click="isUploadModalOpen = true" class="btn primary-btn">
        <font-awesome-icon icon="copy" class="btn-icon" /> Run Manual Batch Scan
      </button>
      <button v-if="lastAuditRunId" @click="downloadLatestBatchAudit" :disabled="isDownloadingAudit" class="btn secondary-btn">
        {{ isDownloadingAudit ? 'Preparing audit export...' : 'Download latest batch audit CSV' }}
      </button>

      <div class="filter-group">
        <label for="score-filter-select" class="filter-label">Similarity Threshold</label>
        <select 
          id="score-filter-select"
          v-model="filterScore" 
          @change="fetchQueue" 
          class="custom-select"
        >
          <option value="all">All Similarity Scores</option>
          <option value="80">> 80% Similarity</option>
          <option value="90">> 90% Similarity</option>
        </select>
      </div>
      <button v-if="isSystemAdmin" @click="runReviewedRetraining" :disabled="isRetraining" class="btn secondary-btn">
        {{ isRetraining ? 'Evaluating reviewed feedback…' : 'Train from reviewed feedback' }}
      </button>
    </div>

    <!-- Data Table Frame -->
    <div class="table-responsive">
      <table class="queue-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Flag ID</th>
            <th>Existing Record</th>
            <th>New Record</th>
            <th>Score</th>
            <th>Status</th>
            <th class="text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="queue.length === 0">
            <td colspan="7" class="empty-state-cell">
              <div class="empty-state-content">
                <p>No pending duplicate pairs found matching the selected threshold.</p>
              </div>
            </td>
          </tr>
          <tr v-for="(item, index) in queue" :key="item.flagId" class="table-row">
            <td class="text-sub font-mono">{{ index + 1 }}</td>
            <td><span class="reg-badge font-mono">{{ item.flagId }}</span></td>
            <td class="font-medium text-main">{{ item.existingRecordName }}</td>
            <td class="font-medium text-main">{{ item.newRecordName }}</td>
            <td><span class="score-pill font-mono">{{ item.score }}%</span></td>
            <td>
              <span class="status-badge pending">
                <span class="status-dot"></span>
                {{ item.status }}
              </span>
            </td>
            <td class="text-right">
              <button @click="openReviewModal(item)" class="btn review-btn">Review</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- MODAL 1: Batch Upload Modal -->
    <div v-if="isUploadModalOpen" class="modal-overlay" @click.self="closeUploadModal">
      <div class="modal-content modal-content-compact">
        <div class="modal-header">
          <h2>Manual Batch Similarity Scan</h2>
            <p class="modal-subtext">Import complete student registration records. Potential matches are paused for review; accepted records receive an initial triage assessment.</p>
        </div>

        <!-- Format Guidelines Box -->
        <div class="guidelines-box">
          <h4>Format Constraints:</h4>
          <ul>
            <li><strong>Formats:</strong> CSV (.csv) or JSON (.json)</li>
            <li><strong>Max Size:</strong> 10 MB per file</li>
            <li><strong>Required per record:</strong> <code>full_name</code>, <code>email</code>, <code>phone</code>, <code>national_identification_number</code>, <code>date_of_birth</code>, <code>institution_id</code>, <code>location_id</code>, <code>income_index</code> (1-5), <code>bursary_dependence</code> (0-3), and <code>displacement_history</code> (0-3).</li>
            <li><strong>Optional:</strong> <code>registration_number</code> (generated if blank), <code>is_informal_settlement</code>, and <code>commute_distance_km</code>. Informal-settlement status is inferred from the selected location when omitted; commute distance defaults to 4 km when omitted.</li>
            <li><strong>Reference values:</strong> <code>institution_id</code> and <code>location_id</code> must match records already in SBMS. Dates must use <code>YYYY-MM-DD</code>. The whole file is rejected if any row is incomplete or invalid.</li>
            <li><strong>JSON format:</strong> use an object containing a <code>records</code> array, or a JSON array of records.</li>
            <li><strong>Audit export:</strong> for a complete evaluation, enable the audit option below, review the generated flag, then use <em>Download latest batch audit CSV</em>. Flag decisions are included; fill blank <code>human_label</code> cells for independently reviewed pairs (1 = same person, 0 = different people). The export contains beneficiary identifiers and should be handled as confidential data.</li>
          </ul>
          <label class="audit-mode-option">
            <input v-model="completeAudit" type="checkbox" />
            <span><strong>Complete evaluation audit:</strong> score and record all candidate pairs, even after the first match is flagged. The queue still creates one flag per uploaded record, but the scan can take longer.</span>
          </label>
        </div>

        <form @submit.prevent="handleBatchUpload" class="upload-form">
          <div class="file-drop-area" :class="{ 'has-file': selectedFile }">
            <input type="file" ref="fileInput" accept=".csv,.json" @change="onFileSelected" required id="batch-file-input" />
            <label for="batch-file-input" class="file-label">
              <font-awesome-icon icon="copy" class="file-icon" />
              <span v-if="!selectedFile">Click or drag file here to select batch dataset</span>
              <span v-else class="file-name">Selected: {{ selectedFile.name }} ({{ (selectedFile.size / 1024).toFixed(1) }} KB)</span>
            </label>
          </div>

          <div class="modal-actions-compact">
            <button type="button" @click="closeUploadModal" class="btn secondary-btn">Cancel</button>
            <button type="submit" :disabled="!selectedFile || isUploading" class="btn primary-btn">
              {{ isUploading ? 'Scanning Dataset...' : 'Start Similarity Scan' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- MODAL 2: Record Resolution View Modal -->
    <div v-if="selectedItem" class="modal-overlay" @click.self="selectedItem = null">
      <div class="modal-content modal-content-large">
        <div class="modal-header">
          <h2>Review Potential Duplicate</h2>
          <p class="modal-subtext">Compare the saved record with the pending registration, then record the review outcome.</p>
        </div>

        <div class="comparison-grid">
          <div class="record-box">
            <div class="box-header">Existing Record (Record A)</div>
            <div class="box-content">
              <p><strong>ID:</strong> {{ selectedItem.existingRecordId }}</p>
              <p><strong>Name:</strong> {{ selectedItem.existingRecordName }}</p>
              <p><strong>DOB:</strong> {{ selectedItem.existingDob }}</p>
              <p><strong>Reg No:</strong> {{ selectedItem.existingRegNo }}</p>
              <p><strong>National ID:</strong> {{ selectedItem.existingRecord?.national_identification_number || 'Not available' }}</p>
              <p><strong>Email:</strong> {{ selectedItem.existingRecord?.email || 'Not available' }}</p>
              <p><strong>Phone:</strong> {{ selectedItem.existingRecord?.phone || 'Not available' }}</p>
            </div>
          </div>

          <div class="record-box">
            <div class="box-header new-record-header">New Submission (Record B)</div>
            <div class="box-content">
              <p><strong>ID:</strong> {{ selectedItem.newRecordId }}</p>
              <p><strong>Name:</strong> {{ selectedItem.newRecordName }}</p>
              <p><strong>DOB:</strong> {{ selectedItem.newDob }}</p>
              <p><strong>Reg No:</strong> {{ selectedItem.newRegNo }}</p>
              <p><strong>National ID:</strong> {{ selectedItem.newRecordData?.national_identification_number || 'Not available' }}</p>
              <p><strong>Email:</strong> {{ selectedItem.newRecordData?.email || 'Not available' }}</p>
              <p><strong>Phone:</strong> {{ selectedItem.newRecordData?.phone || 'Not available' }}</p>
            </div>
          </div>
        </div>

        <div class="similarity-banner">
          <span class="banner-score font-mono">Model score: {{ selectedItem.score }}%</span>
          <span class="banner-note">(Field mismatch detected: {{ selectedItem.mismatchField || 'Spelling variant' }})</span>
        </div>

        <h4 class="resolution-title">Resolution Actions:</h4>
        <p class="resolution-note">Confirming a duplicate keeps the existing record and does not create the pending record. Keeping both creates the pending registration as a separate beneficiary. Rejecting the submission does not label the pair for model training.</p>
        <label class="review-note-label" for="duplicate-review-note">Review note (required when rejecting)</label>
        <textarea id="duplicate-review-note" v-model="resolutionNote" maxlength="500" rows="2" placeholder="Record the reason for rejecting this submission, or add context for the review."></textarea>
        <div class="resolution-actions">
          <button @click="executeResolution('Confirmed Duplicate')" :disabled="isResolving" class="btn action-primary">Confirm Duplicate</button>
          <button @click="executeResolution('Kept Both')" :disabled="isResolving" class="btn action-secondary">Keep Both (Not a Duplicate)</button>
          <button @click="executeResolution('Rejected')" :disabled="isResolving" class="btn action-danger">Reject New Submission</button>
        </div>

        <button @click="selectedItem = null" class="btn secondary-btn w-full font-center">Cancel / Back to Queue</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'
import { loadUserPreferences } from '../composables/useUserPreferences'

const { getDuplicates, resolveDuplicate, uploadBatchScan, downloadBatchScanAudit, retrainDuplicateModel } = useApi()
const { addToast } = useToast()
const auth0 = useAuth0()
const isSystemAdmin = computed(() => Boolean(auth0.user.value?.['https://sbms.org/roles']?.includes('System Admin')))

const filterScore = ref(loadUserPreferences().defaultDuplicateThreshold)
const queue = ref([])
const selectedItem = ref(null)
const resolutionNote = ref('')

const isUploadModalOpen = ref(false)
const selectedFile = ref(null)
const isUploading = ref(false)
const completeAudit = ref(false)
const isResolving = ref(false)
const isRetraining = ref(false)
const isDownloadingAudit = ref(false)
const lastAuditRunId = ref(localStorage.getItem('sbms.latestBatchAuditRunId') || '')

const downloadLatestBatchAudit = async () => {
  if (!lastAuditRunId.value) return
  isDownloadingAudit.value = true
  try {
    const response = await downloadBatchScanAudit(lastAuditRunId.value, 'csv')
    const url = URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `batch_scan_audit_${lastAuditRunId.value}.csv`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
    addToast('Batch audit CSV downloaded. Review blank human_label cells for audited non-flags.', 'success')
  } catch (error) {
    addToast(error.response?.data?.error || 'Could not download the batch audit CSV.', 'error')
  } finally {
    isDownloadingAudit.value = false
  }
}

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
  resolutionNote.value = ''
}

const closeUploadModal = () => {
  isUploadModalOpen.value = false
  selectedFile.value = null
  completeAudit.value = false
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
  formData.append('audit_all_pairs', completeAudit.value ? 'true' : 'false')

  try {
    const res = await uploadBatchScan(formData)

    if (res.data.auditRunId) {
      lastAuditRunId.value = res.data.auditRunId
      localStorage.setItem('sbms.latestBatchAuditRunId', res.data.auditRunId)
    }

    const added = res.data.beneficiariesAdded || 0
    const flagged = res.data.flagsGenerated || 0
    const rejected = res.data.duplicatesRejected || 0

    let summaryMsg = `Scan complete: ${added} unique record${added === 1 ? '' : 's'} added`
    if (flagged > 0) summaryMsg += `, ${flagged} potential duplicate${flagged === 1 ? '' : 's'} flagged`
    if (res.data.comparisonsLogged) summaryMsg += `, ${res.data.comparisonsLogged} comparisons logged for audit`
    if (res.data.completeAudit) summaryMsg += ', complete evaluation audit enabled'
    if (rejected > 0) summaryMsg += `, ${rejected} exact duplicate${rejected === 1 ? '' : 's'} rejected`
    summaryMsg += '.'

    addToast(summaryMsg, 'success')
    closeUploadModal()
    fetchQueue()
  } catch (error) {
    const responseData = error.response?.data
    const errorMessage = responseData?.error || responseData?.message || 'Server error during batch scan'
    const firstRowErrors = responseData?.rowErrors?.slice(0, 3).join(' ')
    const remainingErrors = responseData?.rowErrors?.length > 3 ? ` (${responseData.rowErrors.length - 3} more row errors)` : ''
    addToast(`Batch scan failed: ${errorMessage}${firstRowErrors ? ` ${firstRowErrors}${remainingErrors}` : ''}`, 'error')
  } finally {
    isUploading.value = false
  }
}

const executeResolution = async (actionType) => {
  if (!selectedItem.value) return
  if (actionType === 'Rejected' && !resolutionNote.value.trim()) {
    addToast('Enter a reason before rejecting the submission.', 'error')
    return
  }

  isResolving.value = true
  try {
    const resolved = await resolveDuplicate(selectedItem.value.flagId, actionType, resolutionNote.value.trim())
    const feedbackRecorded = Boolean(resolved.data.feedbackRecorded)
    const created = resolved.data.createdBeneficiary
    const message = actionType === 'Kept Both'
      ? `Pending registration added as ${created?.registration_number || 'a separate beneficiary'}; human label saved for model learning.`
      : actionType === 'Confirmed Duplicate'
        ? 'Duplicate confirmed; human label saved for model learning.'
        : 'Submission rejected; no model label was recorded.'
    addToast(feedbackRecorded ? message : `Flag resolved as '${actionType}'.`, 'success')
    queue.value = queue.value.filter(i => i.flagId !== selectedItem.value.flagId)
    selectedItem.value = null
    resolutionNote.value = ''
  } catch (error) {
    addToast(error.response?.data?.error || 'Could not resolve this duplicate flag.', 'error')
  } finally {
    isResolving.value = false
  }
}

const runReviewedRetraining = async () => {
  isRetraining.value = true
  try {
    const response = await retrainDuplicateModel()
    const metrics = response.data.metrics
    const result = metrics?.candidate_deployed
      ? `Reviewed-pair model deployed. Holdout F1: ${(metrics.candidate_holdout_metrics.f1 * 100).toFixed(1)}%.`
      : `Candidate evaluated but not deployed. Holdout F1: ${(metrics?.candidate_holdout_metrics?.f1 * 100).toFixed(1)}%.`
    addToast(result, 'success')
  } catch (error) {
    addToast(error.response?.data?.error || 'Reviewed-pair retraining could not be completed.', 'error')
  } finally {
    isRetraining.value = false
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
.duplicates-container {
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

#app-viewport.dark-theme .custom-select,
.dark .custom-select {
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
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.primary-btn { background: #166534; color: #ffffff; }
.primary-btn:hover { background: #15803d; }

.secondary-btn { background: #f1f5f9; color: #334155; border: 1px solid #cbd5e1; }

#app-viewport.dark-theme .secondary-btn,
.dark .secondary-btn {
  background: #1e293b;
  color: #cbd5e1;
  border-color: #334155;
}

.review-btn { background: #166534; color: #ffffff; }
.review-btn:hover { background: #15803d; }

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

.text-sub { color: #64748b; }
#app-viewport.dark-theme .text-sub, .dark .text-sub { color: #94a3b8; }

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

.score-pill {
  background: #fffbeb;
  color: #b45309;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 0.85rem;
  border: 1px solid #fef08a;
}

#app-viewport.dark-theme .score-pill,
.dark .score-pill {
  background: rgba(245, 158, 11, 0.15);
  color: #fbbf24;
  border-color: rgba(245, 158, 11, 0.3);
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

.status-badge.pending { background: #fef3c7; color: #b45309; }
.status-badge.pending .status-dot { background: #d97706; }

#app-viewport.dark-theme .status-badge.pending,
.dark .status-badge.pending { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }

.text-right { text-align: right; }

.empty-state-cell { text-align: center !important; padding: 48px 20px !important; }
.empty-state-content p { color: #64748b; margin: 0; }
#app-viewport.dark-theme .empty-state-content p, .dark .empty-state-content p { color: #94a3b8; }

/* Modal Styling with Embedded Dark Mode Support */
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
  max-width: 520px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
}

.modal-content-large {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  padding: 28px;
  border-radius: 16px;
  width: 100%;
  max-width: 680px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
}

#app-viewport.dark-theme .modal-content-compact,
#app-viewport.dark-theme .modal-content-large,
.dark .modal-content-compact,
.dark .modal-content-large {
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
#app-viewport.dark-theme .resolution-title,
.dark .modal-header h2,
.dark .resolution-title {
  color: #f8fafc !important;
}

.modal-subtext {
  font-size: 0.9rem;
  color: #64748b;
  margin: 0 0 20px 0;
}

#app-viewport.dark-theme .modal-subtext,
#app-viewport.dark-theme .box-content p,
.dark .modal-subtext,
.dark .box-content p {
  color: #cbd5e1 !important;
}

.guidelines-box {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  border-radius: 12px;
  padding: 14px 18px;
  margin-bottom: 20px;
  color: #14532d;
}

#app-viewport.dark-theme .guidelines-box,
.dark .guidelines-box {
  background: rgba(22, 101, 52, 0.2) !important;
  border-color: rgba(34, 197, 94, 0.3) !important;
  color: #4ade80 !important;
}

.guidelines-box h4 { margin: 0 0 6px 0; font-size: 0.9rem; }
.guidelines-box ul { margin: 0; padding-left: 18px; font-size: 0.85rem; }
.guidelines-box code { background: rgba(22, 101, 52, 0.1); padding: 2px 6px; border-radius: 4px; }
.audit-mode-option { display: flex; align-items: flex-start; gap: 9px; margin-top: 12px; font-size: 0.85rem; line-height: 1.45; cursor: pointer; }
.audit-mode-option input { margin-top: 3px; flex: 0 0 auto; }

.file-drop-area {
  border: 2px dashed #cbd5e1;
  border-radius: 14px;
  padding: 28px;
  text-align: center;
  background: #f8fafc;
  position: relative;
  margin-bottom: 20px;
  transition: all 0.2s ease;
}

#app-viewport.dark-theme .file-drop-area,
.dark .file-drop-area {
  background: #1e293b !important;
  border-color: #334155 !important;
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

.file-label { display: flex; flex-direction: column; align-items: center; gap: 8px; color: #475569; font-size: 0.9rem; }
#app-viewport.dark-theme .file-label, .dark .file-label { color: #cbd5e1 !important; }
.file-icon { font-size: 1.8rem; color: #166534; }

.modal-actions-compact { display: flex; justify-content: flex-end; gap: 12px; }

/* Side-by-side Comparison Grid */
.comparison-grid { display: flex; gap: 16px; margin-bottom: 18px; }

.record-box {
  flex: 1;
  background: #f8fafc;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  overflow: hidden;
}

#app-viewport.dark-theme .record-box,
.dark .record-box {
  background: #1e293b !important;
  border-color: #334155 !important;
}

.box-header {
  background: #f1f5f9;
  padding: 10px 16px;
  font-weight: 700;
  color: #334155;
  font-size: 0.88rem;
  border-bottom: 1px solid #e2e8f0;
}

#app-viewport.dark-theme .box-header,
.dark .box-header {
  background: #0f172a !important;
  color: #cbd5e1 !important;
  border-bottom-color: #334155 !important;
}

.new-record-header { background: #e0f2fe; color: #0369a1; }

#app-viewport.dark-theme .box-header.new-record-header,
.dark .box-header.new-record-header {
  background: rgba(3, 105, 161, 0.25) !important;
  color: #38bdf8 !important;
}

.box-content { padding: 14px 16px; }
.box-content p { margin: 0 0 6px 0; color: #475569; font-size: 0.88rem; }
.box-content strong { color: #0f172a; display: inline-block; width: 75px; }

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

.banner-score { font-weight: 800; font-size: 0.95rem; }
.banner-note { font-size: 0.82rem; }

.resolution-title { color: #0f172a; margin: 0 0 10px 0; font-size: 0.92rem; font-weight: 700; }
.resolution-actions { display: flex; gap: 10px; margin-bottom: 14px; }
.resolution-actions .btn { flex: 1; justify-content: center; padding: 12px; font-size: 0.85rem; }

.action-primary { background: #166534; color: white; }
.action-primary:hover { background: #15803d; }
.action-danger { background: #fee2e2; color: #b91c1c; }
.action-danger:hover { background: #fecaca; }

.w-full { width: 100%; }
.font-center { justify-content: center; }
</style>
