import axios from 'axios'
import { useAuth0 } from '@auth0/auth0-vue'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'
const AUTH0_AUDIENCE = import.meta.env.VITE_AUTH0_AUDIENCE || 'http://localhost:3000'

export function useApi() {
  const { getAccessTokenSilently } = useAuth0()

  const createClient = async () => {
    let token = ''
    try {
      token = await getAccessTokenSilently({
        authorizationParams: {
          audience: AUTH0_AUDIENCE
        }
      })
    } catch (e) {
      console.warn('Auth0 token retrieval failed:', e)
    }

    return axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Authorization': token ? `Bearer ${token}` : '',
        'Content-Type': 'application/json'
      }
    })
  }

  // Dashboard Metrics
  const getDashboardMetrics = async () => {
    const client = await createClient()
    return client.get('/api/dashboard/metrics')
  }

  const getManagedUsers = async (page = 0, perPage = 50) => {
    const client = await createClient()
    return client.get(`/api/admin/users?page=${page}&per_page=${perPage}`)
  }

  const setManagedUserRole = async (userId, role) => {
    const client = await createClient()
    return client.put(`/api/admin/users/${encodeURIComponent(userId)}/role`, { role })
  }

  // Beneficiaries (Registration & Listing)
  const registerBeneficiary = async (payload) => {
    const client = await createClient()
    return client.post('/api/beneficiaries', payload)
  }

  const getBeneficiaries = async () => {
    const client = await createClient()
    return client.get('/api/beneficiaries')
  }

  const deleteBeneficiary = async (id) => {
    const client = await createClient()
    return client.delete(`/api/beneficiaries/${id}`)
  }

  // Automated Triage Intelligence Endpoints
  const getTriageQueue = async (params = {}) => {
    const client = await createClient()
    const query = new URLSearchParams(params).toString()
    return client.get(`/api/triage/queue${query ? `?${query}` : ''}`)
  }

  const triggerTriageAssessment = async (id) => {
    const client = await createClient()
    return client.post(`/api/triage/assess/${id}`)
  }

  const getTriageExplanation = async (id) => {
    const client = await createClient()
    return client.get(`/api/triage/explain/${id}`)
  }

  const submitTriageOverride = async (id, payload) => {
    const client = await createClient()
    return client.post(`/api/triage/${id}/override`, payload)
  }

  // Duplicate Queue & Batch Processing (Mounted under /api/ml)
  const getDuplicates = async (threshold = 'all') => {
    const client = await createClient()
    return client.get(`/api/ml/duplicates?threshold=${threshold}`)
  }

  const resolveDuplicate = async (flagId, action, resolutionNote = '') => {
    const client = await createClient()
    return client.post(`/api/ml/duplicates/${flagId}/resolve`, { action, resolution_note: resolutionNote })
  }

  const retrainDuplicateModel = async () => {
    const client = await createClient()
    return client.post('/api/ml/duplicates/retrain')
  }

  const uploadBatchScan = async (formData) => {
    const client = await createClient()
    return client.post('/api/ml/batch-scan', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  }

  const downloadBatchScanAudit = async (runId, format = 'csv') => {
    const client = await createClient()
    return client.get(`/api/ml/batch-scan/${encodeURIComponent(runId)}/audit?format=${encodeURIComponent(format)}`, {
      responseType: 'blob'
    })
  }

  // Reports & Analytics Methods
  const getAnalyticsSummary = async () => {
    const client = await createClient()
    return client.get('/api/reports/analytics')
  }

  const getModelMetrics = async () => {
    const client = await createClient()
    return client.get('/api/reports/model-metrics')
  }

  const getAuditStream = async () => {
    const client = await createClient()
    return client.get('/api/reports/audit-stream')
  }

  const getInstitutions = async () => {
    const client = await createClient()
    return client.get('/api/institutions')
  }

  const registerInstitution = async (payload) => {
    const client = await createClient()
    return client.post('/api/beneficiaries/institution', payload)
  }

  const getLocations = async () => {
    const client = await createClient()
    return client.get('/api/locations')
  }

  const getBeneficiariesDirectory = async (filters = {}) => {
    const client = await createClient()
    const queryParams = new URLSearchParams()
    if (filters.search) queryParams.append('search', filters.search)
    if (filters.status) queryParams.append('status', filters.status)
    if (filters.institution_id) queryParams.append('institution_id', filters.institution_id)
    return client.get(`/api/beneficiaries/directory?${queryParams.toString()}`)
  }

  const getBeneficiaryById = async (id) => {
    const client = await createClient()
    return client.get(`/api/beneficiaries/${id}`)
  }

  const getMyBeneficiaryProfile = async () => {
    const client = await createClient()
    return client.get('/api/beneficiaries/me')
  }

  const getMyAssistanceHistory = async () => {
    const client = await createClient()
    return client.get('/api/beneficiaries/me/assistance')
  }

  const updateBeneficiary = async (id, payload) => {
    const client = await createClient()
    return client.put(`/api/beneficiaries/${id}`, payload)
  }

  const getAffectedBeneficiaries = async (params = {}) => {
    const query = new URLSearchParams(params).toString()
    const client = await createClient()
    return client.get(`/api/beneficiaries/affected?${query}`)
  }

  const getAssistanceRecords = async (params = {}) => {
    const client = await createClient()
    const query = new URLSearchParams(params).toString()
    return client.get(`/api/assistance${query ? `?${query}` : ''}`)
  }

  const recordAssistanceIntervention = async (payload) => {
    const client = await createClient()
    return client.post('/api/assistance', payload)
  }

  const updateAssistanceStatus = async (id, status) => {
    const client = await createClient()
    return client.put(`/api/assistance/${id}/status`, { status })
  }
  return {
    getDashboardMetrics,
    getManagedUsers,
    setManagedUserRole,
    registerBeneficiary,
    getBeneficiaries,
    deleteBeneficiary,
    getDuplicates,
    resolveDuplicate,
    retrainDuplicateModel,
    uploadBatchScan,
    downloadBatchScanAudit,
    getAnalyticsSummary,
    getModelMetrics,
    getAuditStream,
    getInstitutions,
    registerInstitution,
    getLocations,
    getBeneficiariesDirectory,
    getBeneficiaryById,
    getMyBeneficiaryProfile,
    getMyAssistanceHistory,
    updateBeneficiary,
    getAffectedBeneficiaries,
    getAssistanceRecords,
    recordAssistanceIntervention,
    updateAssistanceStatus,
    getTriageQueue,
    triggerTriageAssessment,
    getTriageExplanation,
    submitTriageOverride,
  }
}
