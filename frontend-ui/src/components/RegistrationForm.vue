<template>
  <div class="form-card">
    <div class="form-header">
      <h2 class="form-title">Register New Beneficiary</h2>
      <p class="form-subtitle">Enter the beneficiary details to add them to the system database.</p>
    </div>
    
    <form @submit.prevent="submitRegistration" class="registration-form">
      <div class="form-grid">
        <div class="form-group">
          <label>Registration Number <span class="required">*</span></label>
          <input 
            v-model="formData.registration_number" 
            type="text" 
            placeholder="e.g., STR-2026-001" 
            required 
          />
        </div>

        <div class="form-group">
          <label>Full Name <span class="required">*</span></label>
          <input 
            v-model="formData.full_name" 
            type="text" 
            placeholder="First and Last Name" 
            required 
          />
        </div>

        <div class="form-group">
          <label>National ID Number <span class="required">*</span></label>
          <input 
            v-model="formData.national_identification_number" 
            type="text" 
            placeholder="e.g., ID-12345678" 
            required 
          />
        </div>

        <div class="form-group">
          <label>Date of Birth <span class="required">*</span></label>
          <input 
            v-model="formData.date_of_birth" 
            type="date" 
            required 
          />
        </div>

        <div class="form-group">
          <label>Institution ID <span class="required">*</span></label>
          <input 
            v-model.number="formData.institution_id" 
            type="number" 
            placeholder="e.g., 101" 
            required 
          />
        </div>
      </div>

      <div class="form-actions">
        <button type="submit" :disabled="isLoading" class="submit-btn primary-btn">
          {{ isLoading ? 'Processing Inference...' : 'Register Beneficiary' }}
        </button>
      </div>
    </form>

    <div v-if="responseMessage" :class="['alert', responseType]">
      {{ responseMessage }}
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { registerBeneficiary } = useApi()
const { addToast } = useToast()

const formData = reactive({
  registration_number: '',
  full_name: '',
  national_identification_number: '',
  date_of_birth: '',
  institution_id: 101
})

const responseMessage = ref('')
const responseType = ref('')
const isLoading = ref(false)

const resetForm = () => {
  formData.registration_number = ''
  formData.full_name = ''
  formData.national_identification_number = ''
  formData.date_of_birth = ''
  formData.institution_id = 101
}

const submitRegistration = async () => {
  isLoading.value = true
  responseMessage.value = ''
  responseType.value = ''
  
  try {
    const response = await registerBeneficiary({
      registration_number: formData.registration_number.trim(),
      full_name: formData.full_name.trim(),
      national_identification_number: formData.national_identification_number.trim(),
      date_of_birth: formData.date_of_birth,
      institution_id: parseInt(formData.institution_id, 10)
    })

    // HTTP 201: Clean Registration
    if (response.status === 201) {
      responseType.value = 'success'
      responseMessage.value = response.data.message || 'Beneficiary registered successfully.'
      addToast('Beneficiary registered successfully.', 'success')
      resetForm()
    } 
    // HTTP 202: Flagged for Officer Review
    else if (response.status === 202) {
      responseType.value = 'warning'
      const confidencePct = response.data.confidence ? (response.data.confidence * 100).toFixed(0) : '0'
      responseMessage.value = `Flagged (${confidencePct}% Match): ${response.data.message}`
      addToast('Record flagged for officer review in Duplicates Queue.', 'warning')
      resetForm()
    }
  } catch (error) {
    const status = error.response?.status
    const errorData = error.response?.data

    // HTTP 409: Duplicate Rejected by ML Model
    if (status === 409) {
      responseType.value = 'error'
      const confidencePct = errorData?.confidence ? (errorData.confidence * 100).toFixed(0) : '0'
      responseMessage.value = `Duplicate Rejected (${confidencePct}% Confidence): Matches ${errorData?.matched_student}`
      addToast('Exact duplicate detected. Registration denied.', 'error')
    } 
    // HTTP 400 or 500
    else {
      responseType.value = 'error'
      responseMessage.value = errorData?.error || errorData?.message || 'Unauthorized or server error.'
      addToast('Registration failed due to a server error.', 'error')
    }
  } finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.form-card {
  background: #ffffff;
  padding: 30px 40px;
  border-radius: 20px;
  border: 1px solid #f3f4f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02);
  max-width: 800px;
}

.form-header {
  margin-bottom: 30px;
}

.form-title {
  font-size: 1.5rem;
  font-weight: 700;
  color: #111827;
  margin: 0 0 5px 0;
}

.form-subtitle {
  color: #6b7280;
  margin: 0;
  font-size: 0.95rem;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-bottom: 25px;
}

/* Make Full Name span both columns for visual balance */
.form-grid .form-group:nth-child(2) {
  grid-column: span 2;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.form-group label {
  margin-bottom: 8px;
  font-weight: 500;
  color: #4b5563;
  font-size: 0.9rem;
}

.required {
  color: #dc2626;
  margin-left: 4px;
}

.form-group input {
  width: 100%;
  padding: 12px 16px;
  box-sizing: border-box;
  border: 3px solid #d1d7d2;
  border-radius: 12px;
  background-color: #f9fafb;
  color: #111827;
  font-family: inherit;
  font-size: 0.95rem;
  transition: all 0.2s ease;
}

.form-group input:focus {
  outline: none;
  border-color: #166534;
  background-color: #ffffff;
  box-shadow: 0 0 0 4px rgba(22, 101, 52, 0.1);
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
}

.submit-btn {
  padding: 12px 24px;
  background-color: #166534;
  color: white;
  border: none;
  border-radius: 12px;
  font-size: 0.95rem;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s;
  min-width: 200px;
}

.submit-btn:hover {
  background-color: #14532d;
}

.submit-btn:disabled {
  background-color: #9ca3af;
  cursor: not-allowed;
}

.alert {
  margin-top: 20px;
  padding: 15px;
  border-radius: 12px;
  font-weight: 500;
  font-size: 0.95rem;
}

.success { 
  background-color: #dcfce7; 
  color: #166534; 
  border: 1px solid #bbf7d0; 
}

.error { 
  background-color: #fee2e2; 
  color: #991b1b; 
  border: 1px solid #fecaca; 
}
</style>