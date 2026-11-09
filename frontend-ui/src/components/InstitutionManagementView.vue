<template>
  <div class="institution-view-container">
    <!-- Header Aligned to Viewport Top-Left -->
    <div class="page-header">
      <div class="header-main">
        <div>
          <h2>Institution Management</h2>
          <p class="text-muted">Overview of registered academic institutions and associated beneficiary distributions.</p>
        </div>
      </div>

      <!-- Quick Metrics Summary Bar -->
      <div class="metrics-summary-bar">
        <div class="metric-pill">
          <font-awesome-icon icon="building-columns" class="metric-icon" />
          <div class="metric-info">
            <span class="metric-label">Total Registered</span>
            <strong class="metric-val">{{ institutions.length }}</strong>
          </div>
        </div>
        <div class="metric-pill">
          <font-awesome-icon icon="map" class="metric-icon green" />
          <div class="metric-info">
            <span class="metric-label">Active Hubs</span>
            <strong class="metric-val">{{ uniqueCountiesCount }} Counties</strong>
          </div>
        </div>
        <div class="metric-pill">
          <font-awesome-icon icon="address-book" class="metric-icon blue" />
          <div class="metric-info">
            <span class="metric-label">Enrolled Students</span>
            <strong class="metric-val">{{ totalBeneficiariesCount }}</strong>
          </div>
        </div>
      </div>

      <!-- Filter & Action Control Bar -->
      <div class="control-bar">
        <div class="search-box">
          <font-awesome-icon icon="magnifying-glass" class="search-icon" />
          <input 
            v-model="searchQuery" 
            type="text"
            placeholder="Search by name, code, county, or sub-county..." 
            class="custom-input search-input"
          />
        </div>

        <div class="filter-actions">
          <select v-model="selectedTypeFilter" class="custom-select filter-select">
            <option value="ALL">All Types</option>
            <option value="University">Universities</option>
            <option value="TVET / College">TVET & Colleges</option>
            <option value="Secondary Academy">Secondary Academies</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-if="filteredInstitutions.length === 0" class="empty-state-card">
      <font-awesome-icon icon="building-columns" class="empty-icon" />
      <h3>No Institutions Found</h3>
      <p class="text-muted">No records match your search criteria. Try resetting your search filters.</p>
    </div>

    <!-- Modern Responsive Institution Card Grid -->
    <div v-else class="institution-grid">
      <div v-for="inst in filteredInstitutions" :key="inst.id" class="vuestrata-card">
        <div class="card-header">
          <div class="title-block">
            <h3>{{ inst.name }}</h3>
            <span class="code-badge font-mono">{{ inst.code }}</span>
          </div>
          <span :class="['type-tag', getTypeTagClass(inst.type)]">{{ inst.type || 'University' }}</span>
        </div>

        <div class="card-body">
          <div class="info-row">
            <font-awesome-icon icon="location-dot" class="info-icon" />
            <span v-if="inst.location" class="info-text">
              {{ inst.location.county }} County &bull; {{ inst.location.sub_county }}
            </span>
            <span v-else-if="inst.address" class="info-text truncate">{{ inst.address }}</span>
            <span v-else class="info-text text-muted">Location details pending</span>
          </div>

          <div class="info-row">
            <font-awesome-icon icon="shield-halved" class="info-icon" />
            <span class="info-text">{{ inst.contact_email || 'No email provided' }}</span>
          </div>

          <div v-if="inst.latitude && inst.longitude" class="info-row geo-row">
            <span class="geo-badge font-mono">
              GPS: {{ inst.latitude.toFixed(4) }}, {{ inst.longitude.toFixed(4) }}
            </span>
          </div>
        </div>

        <div class="card-footer">
          <div class="stat-meta">
            <span class="stat-label">Beneficiary Enrolment</span>
            <div class="stat-count">
              <font-awesome-icon icon="address-book" class="count-icon" />
              <strong>{{ inst._count?.beneficiaries || 0 }}</strong>
            </div>
          </div>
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
const selectedTypeFilter = ref('ALL')

onMounted(async () => {
  try {
    const res = await getInstitutions()
    institutions.value = res.data.data || []
  } catch (error) {
    console.error('Failed to load institutions:', error)
    addToast('Could not retrieve institution records.', 'error')
  }
})

// Metrics Computations
const totalBeneficiariesCount = computed(() => {
  return institutions.value.reduce((acc, inst) => acc + (inst._count?.beneficiaries || 0), 0)
})

const uniqueCountiesCount = computed(() => {
  const counties = new Set(
    institutions.value
      .map(i => i.location?.county)
      .filter(Boolean)
  )
  return counties.size
})

// Filtered institutions
const filteredInstitutions = computed(() => {
  return institutions.value.filter(inst => {
    // Type Filter
    if (selectedTypeFilter.value !== 'ALL') {
      if (inst.type !== selectedTypeFilter.value) return false
    }

    // Search Query Filter
    if (!searchQuery.value.trim()) return true
    const query = searchQuery.value.toLowerCase()

    const nameMatch = inst.name?.toLowerCase().includes(query)
    const codeMatch = inst.code?.toLowerCase().includes(query)
    const countyMatch = inst.location?.county?.toLowerCase().includes(query)
    const subCountyMatch = inst.location?.sub_county?.toLowerCase().includes(query)

    return nameMatch || codeMatch || countyMatch || subCountyMatch
  })
})

const getTypeTagClass = (type) => {
  if (type === 'University') return 'tag-purple'
  if (type === 'TVET / College') return 'tag-amber'
  return 'tag-emerald'
}
</script>

<style scoped>
/* Un-nested Full Bleed Container */
.institution-view-container {
  width: 100%;
  max-width: 1200px;
  margin: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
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
  font-size: 0.92rem;
}

#app-viewport.dark-theme .text-muted {
  color: #94a3b8;
}

/* Metrics Summary Bar */
.metrics-summary-bar {
  display: flex;
  gap: 16px;
  margin-top: 18px;
  margin-bottom: 20px;
}

.metric-pill {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  padding: 12px 18px;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

#app-viewport.dark-theme .metric-pill {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.metric-icon {
  font-size: 1.3rem;
  color: #166534;
}

#app-viewport.dark-theme .metric-icon { color: #22c55e; }
.metric-icon.green { color: #15803d; }
.metric-icon.blue { color: #2563eb; }

.metric-info {
  display: flex;
  flex-direction: column;
}

.metric-label {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  color: #64748b;
}

#app-viewport.dark-theme .metric-label { color: #94a3b8; }

.metric-val {
  font-size: 1.15rem;
  font-weight: 800;
  color: #0f172a;
}

#app-viewport.dark-theme .metric-val { color: #f8fafc; }

/* Control & Filter Bar */
.control-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.search-box {
  position: relative;
  flex: 1;
}

.search-icon {
  position: absolute;
  left: 14px;
  top: 50%;
  transform: translateY(-50%);
  color: #94a3b8;
  font-size: 0.9rem;
}

.custom-input, .custom-select {
  padding: 10px 14px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 0.9rem;
  outline: none;
  background: #ffffff;
  color: #0f172a;
  box-sizing: border-box;
  font-family: inherit;
  transition: all 0.2s ease;
}

.search-input {
  width: 100%;
  padding-left: 38px;
}

#app-viewport.dark-theme .custom-input,
#app-viewport.dark-theme .custom-select {
  background-color: #0f172a;
  border-color: rgba(255, 255, 255, 0.1);
  color: #f8fafc;
}

.custom-input:focus, .custom-select:focus {
  border-color: #166534;
  box-shadow: 0 0 0 3px rgba(22, 101, 52, 0.15);
}

#app-viewport.dark-theme .custom-input:focus,
#app-viewport.dark-theme .custom-select:focus {
  border-color: #22c55e;
  box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.2);
}

.filter-actions {
  display: flex;
  gap: 10px;
}

.filter-select {
  min-width: 180px;
  cursor: pointer;
  font-weight: 600;
}

/* Empty State Card */
.empty-state-card {
  text-align: center;
  padding: 60px 20px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  margin-top: 10px;
}

#app-viewport.dark-theme .empty-state-card {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.empty-icon {
  font-size: 2.5rem;
  color: #94a3b8;
  margin-bottom: 12px;
}

.empty-state-card h3 {
  margin: 0 0 6px 0;
  color: #0f172a;
}

#app-viewport.dark-theme .empty-state-card h3 { color: #f8fafc; }

/* Institution Cards Grid */
.institution-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 18px;
}

.vuestrata-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.03);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.vuestrata-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.08);
}

#app-viewport.dark-theme .vuestrata-card {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 16px;
}

.title-block h3 {
  font-size: 1.05rem;
  font-weight: 700;
  color: #0f172a;
  margin: 0 0 4px 0;
  line-height: 1.3;
}

#app-viewport.dark-theme .title-block h3 {
  color: #f8fafc;
}

.code-badge {
  font-size: 0.75rem;
  background: #f1f5f9;
  color: #475569;
  padding: 2px 8px;
  border-radius: 6px;
  font-weight: 700;
}

#app-viewport.dark-theme .code-badge {
  background: #1e293b;
  color: #cbd5e1;
}

/* Type Tags */
.type-tag {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 8px;
  white-space: nowrap;
}

.tag-purple { background: #f3e8ff; color: #7e22ce; }
#app-viewport.dark-theme .tag-purple { background: rgba(126, 34, 206, 0.2); color: #c084fc; }

.tag-amber { background: #fef3c7; color: #b45309; }
#app-viewport.dark-theme .tag-amber { background: rgba(180, 83, 9, 0.2); color: #fcd34d; }

.tag-emerald { background: #dcfce7; color: #15803d; }
#app-viewport.dark-theme .tag-emerald { background: rgba(21, 128, 61, 0.2); color: #4ade80; }

/* Card Body Rows */
.card-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 18px;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.88rem;
}

.info-icon {
  color: #94a3b8;
  font-size: 0.9rem;
  width: 16px;
  text-align: center;
}

.info-text {
  color: #334155;
  font-weight: 500;
}

#app-viewport.dark-theme .info-text {
  color: #cbd5e1;
}

.truncate {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.geo-row {
  margin-top: 2px;
}

.geo-badge {
  font-size: 0.75rem;
  color: #166534;
  background: rgba(22, 101, 52, 0.08);
  padding: 2px 8px;
  border-radius: 6px;
}

#app-viewport.dark-theme .geo-badge {
  color: #22c55e;
  background: rgba(34, 197, 94, 0.12);
}

/* Card Footer */
.card-footer {
  border-top: 1px solid #f1f5f9;
  padding-top: 14px;
}

#app-viewport.dark-theme .card-footer {
  border-top-color: rgba(255, 255, 255, 0.05);
}

.stat-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stat-label {
  font-size: 0.8rem;
  color: #64748b;
  font-weight: 600;
}

#app-viewport.dark-theme .stat-label {
  color: #94a3b8;
}

.stat-count {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #166534;
  font-size: 1rem;
}

#app-viewport.dark-theme .stat-count {
  color: #22c55e;
}

.count-icon {
  font-size: 0.85rem;
}
</style>