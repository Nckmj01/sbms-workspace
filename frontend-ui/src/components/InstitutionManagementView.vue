<template>
  <div class="institution-management dashboard-panel">
    <div class="page-header">
      <h2>Institution Management</h2>
      <p class="text-muted">Overview of registered academic institutions and associated beneficiary distributions.</p>
      
      <!-- Search Bar Control Bar -->
      <div class="control-bar">
        <div class="search-box">
          <font-awesome-icon icon="magnifying-glass" class="search-icon" />
          <input 
            v-model="searchQuery" 
            placeholder="Search by name, code, county, or sub-county..." 
            class="custom-input search-input"
          />
        </div>
      </div>
    </div>

    <div class="institution-grid">
      <div v-for="inst in filteredInstitutions" :key="inst.id" class="institution-card">
        <div class="card-top">
          <h3>{{ inst.name }}</h3>
          <span class="badge">{{ inst.type }}</span>
        </div>
        <p class="code">Code: {{ inst.code }}</p>
        <p class="location" v-if="inst.location">
          Location: {{ inst.location.county }} - {{ inst.location.sub_county }}
        </p>
        <p class="contact">Email: {{ inst.contact_email || 'N/A' }}</p>
        
        <div class="stat-box">
          <span>Registered Beneficiaries</span>
          <strong>{{ inst._count?.beneficiaries || 0 }}</strong>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { getInstitutions } = useApi()
const { addToast } = useToast()
const institutions = ref([])
const searchQuery = ref('')

onMounted(async () => {
  try {
    const res = await getInstitutions()
    institutions.value = res.data.data || []
  } catch (error) {
    console.error('Failed to load institutions:', error)
    addToast('Could not retrieve institution records.', 'error')
  }
})

// Filtered institutions based on name, code, county, or sub-county
const filteredInstitutions = computed(() => {
  if (!searchQuery.value) return institutions.value
  const query = searchQuery.value.toLowerCase()
  return institutions.value.filter(inst => {
    const nameMatch = inst.name?.toLowerCase().includes(query)
    const codeMatch = inst.code?.toLowerCase().includes(query)
    const countyMatch = inst.location?.county?.toLowerCase().includes(query)
    const subCountyMatch = inst.location?.sub_county?.toLowerCase().includes(query)
    return nameMatch || codeMatch || countyMatch || subCountyMatch
  })
})
</script>

<style scoped>
.dashboard-panel {
  background: #ffffff;
  border-radius: 20px;
  padding: 0 40px 30px 40px;
  border: 1px solid #f3f4f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02);
  text-align: left;
  box-sizing: border-box;
  width: 100%;
}

/* Locked Sticky Header including Title & Control Bar */
.page-header {
  position: sticky;
  top: 0;
  background-color: #ffffff;
  padding: 30px 0 15px 0;
  z-index: 10;
  border-bottom: 1px solid #f3f4f6;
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

/* Control Bar & Search Input Styles */
.control-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #f9fafb;
  padding: 15px 25px;
  border-radius: 16px;
  margin-top: 20px;
  border: 1px solid #e5e7eb;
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

.institution-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
  margin-top: 25px;
}

.institution-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}

.card-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.card-top h3 {
  font-size: 1.1rem;
  font-weight: 600;
  color: #111827;
  margin: 0;
}

.badge {
  background: #eff6ff;
  color: #1d4ed8;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 600;
}

.code, .location, .contact {
  font-size: 0.9rem;
  color: #4b5563;
  margin-bottom: 6px;
}

.stat-box {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid #f3f4f6;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.9rem;
  color: #374151;
}

.stat-box strong {
  color: #059669;
  font-size: 1.1rem;
}

/* --- Dark Mode Overrides Matching Directory Consistency --- */
#app-viewport.dark-theme .institution-management.dashboard-panel {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
}

#app-viewport.dark-theme .page-header {
  background-color: #1e293b !important;
  border-bottom-color: #334155 !important;
}

#app-viewport.dark-theme .page-header h2 {
  color: #f8fafc !important;
}

#app-viewport.dark-theme .page-header .text-muted {
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .control-bar {
  background-color: #0f172a !important;
  border-color: #334155 !important;
}

#app-viewport.dark-theme .custom-input {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
}

#app-viewport.dark-theme .institution-card {
  background-color: #0f172a !important;
  border-color: #334155 !important;
}

#app-viewport.dark-theme .card-top h3 {
  color: #f8fafc !important;
}

#app-viewport.dark-theme .institution-card .badge {
  background-color: #1e3a8a !important;
  color: #93c5fd !important;
}

#app-viewport.dark-theme .code,
#app-viewport.dark-theme .location,
#app-viewport.dark-theme .contact {
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .stat-box {
  border-top-color: #334155 !important;
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .stat-box strong {
  color: #4ade80 !important;
}
</style>