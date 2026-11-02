import axios from 'axios'
import { useAuth0 } from '@auth0/auth0-vue'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'

export function useApi() {
  const { getAccessTokenSilently } = useAuth0()

  const createClient = async () => {
    let token = ''
    try {
      token = await getAccessTokenSilently({
        authorizationParams: {
          audience: 'http://localhost:3000'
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

  // Priority Management & ML Triage Scoring
  const getBeneficiaryPriorities = async (params = {}) => {
    const client = await createClient()
    const query = new URLSearchParams(params).toString()
    return client.get(`/api/ml/priority${query ? `?${query}` : ''}`)
  }

  const updatePriorityOverride = async (beneficiaryId, payload) => {
    const client = await createClient()
    return client.post(`/api/ml/priority/${beneficiaryId}/override`, payload)
  }

  // Duplicate Queue & Batch Processing (Mounted under /api/ml)
  const getDuplicates = async (threshold = 'all') => {
    const client = await createClient()
    return client.get(`/api/ml/duplicates?threshold=${threshold}`)
  }

  const resolveDuplicate = async (flagId, action, targetRecordId) => {
    const client = await createClient()
    return client.post(`/api/ml/duplicates/${flagId}/resolve`, { action, targetRecordId })
  }

  const uploadBatchScan = async (formData) => {
    const client = await createClient()
    return client.post('/api/ml/batch-scan', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
  }

  // Model Evaluation & Audit Stream
  const getLatestModelMetrics = async () => {
    const client = await createClient()
    return client.get('/api/reports/model-metrics')
  }

  const getAuditLogs = async () => {
    const client = await createClient()
    return client.get('/api/reports/audit-stream')
  }

  const getInstitutions = async () => {
    const client = await createClient()
    return client.get('/api/institutions')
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

  const updateBeneficiary = async (id, payload) => {
    const client = await createClient()
    return client.put(`/api/beneficiaries/${id}`, payload)
  }

  const getAffectedBeneficiaries = async (params = {}) => {
    const query = new URLSearchParams(params).toString()
    const client = await createClient()
    return client.get(`/api/beneficiaries/affected?${query}`)
  }

  return {
    getDashboardMetrics,
    registerBeneficiary,
    getBeneficiaries,
    deleteBeneficiary,
    getBeneficiaryPriorities,
    updatePriorityOverride,
    getDuplicates,
    resolveDuplicate,
    uploadBatchScan,
    getLatestModelMetrics,
    getAuditLogs,
    getInstitutions,
    getLocations,
    getBeneficiariesDirectory,
    getBeneficiaryById,
    updateBeneficiary,
    getAffectedBeneficiaries
  }
}