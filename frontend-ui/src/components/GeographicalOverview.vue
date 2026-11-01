<template>
  <div class="geo-container dashboard-panel">
    <div class="page-header">
      <h2>Geographical Classification & Risk Overview</h2>
      <p class="text-muted">Monitor disaster response zones, ward risk levels, and beneficiary distributions.</p>
    </div>

    <!-- Filter & Summary Bar -->
    <div class="control-bar">
      <div class="filter-group">
        <label>Filter Risk Level:</label>
        <select v-model="selectedRisk" @change="fetchGeoData" class="custom-select">
          <option value="">All Risk Zones</option>
          <option value="High">High Risk</option>
          <option value="Medium">Medium Risk</option>
          <option value="Low">Low Risk</option>
        </select>
      </div>
      <div class="summary-stats">
        <span class="stat-pill high">High Risk Wards: {{ highRiskCount }}</span>
        <span class="stat-pill total">Total Tracked Beneficiaries: {{ totalBeneficiaries }}</span>
      </div>
    </div>

    <!-- Split-Screen Layout: Sidebar Card Feed & Map -->
    <div class="geo-workspace">
      <!-- Collapsible / Scrollable Beneficiary Card Feed -->
      <div class="beneficiary-feed">
        <div class="feed-header">
          <h3>Registered Locations & Beneficiaries</h3>
          <span class="feed-count">{{ beneficiaries.length }} Records</span>
        </div>
        
        <div class="cards-list">
          <div 
            v-for="ben in beneficiaries" 
            :key="ben.id" 
            class="beneficiary-mini-card"
            :class="{ active: selectedBenId === ben.id }"
            @click="focusBeneficiary(ben)"
          >
            <div class="card-top-row">
              <strong>{{ ben.full_name }}</strong>
              <span class="risk-badge" :class="ben.location?.risk_level?.toLowerCase() || 'low'">
                {{ ben.location?.risk_level || 'Low' }} Risk
              </span>
            </div>
            <p class="card-meta">Reg: {{ ben.registration_number }}</p>
            <p class="card-meta location-text">
              <font-awesome-icon icon="location-dot" /> {{ ben.location?.ward || 'Unknown Ward' }}, {{ ben.location?.sub_county || '' }}
            </p>
            <p class="card-meta institution-text" v-if="ben.institution">
              {{ ben.institution.name }}
            </p>
          </div>
          
          <div v-if="beneficiaries.length === 0" class="no-records">
            <p>No beneficiary location records found for this filter.</p>
          </div>
        </div>
      </div>

      <!-- Map Container -->
      <div class="map-wrapper">
        <div id="leaflet-map" class="map-view"></div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { getAffectedBeneficiaries } = useApi()
const { addToast } = useToast()

const beneficiaries = ref([])
const selectedRisk = ref('')
const selectedBenId = ref(null)
let mapInstance = null
let markersLayer = null
const markerMap = {} // map beneficiary id to leaflet marker for clicking

const fetchGeoData = async () => {
  try {
    const params = selectedRisk.value ? { risk_level: selectedRisk.value } : {}
    const res = await getAffectedBeneficiaries(params)
    beneficiaries.value = res.data.data || []
    updateMapMarkers()
  } catch (error) {
    console.error('Failed to load geographical data:', error)
    addToast('Could not retrieve geographical overview records.', 'error')
  }
}

const highRiskCount = computed(() => {
  return beneficiaries.value.filter(b => b.location?.risk_level === 'High').length
})

const totalBeneficiaries = computed(() => beneficiaries.value.length)

const initMap = () => {
  if (mapInstance) return

  mapInstance = L.map('leaflet-map').setView([-1.286389, 36.817223], 11)

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(mapInstance)

  markersLayer = L.layerGroup().addTo(mapInstance)
  updateMapMarkers()
}

const updateMapMarkers = () => {
  if (!markersLayer) return
  markersLayer.clearLayers()
  Object.keys(markerMap).forEach(key => delete markerMap[key])

  beneficiaries.value.forEach(ben => {
    if (ben.location && ben.location.coordinates) {
      const parts = ben.location.coordinates.split(',')
      const lat = parseFloat(parts[0])
      const lng = parseFloat(parts[1])

      if (!isNaN(lat) && !isNaN(lng)) {
        const riskLevel = ben.location.risk_level || 'Low'
        const riskColor = riskLevel === 'High' ? '#dc2626' : riskLevel === 'Medium' ? '#d97706' : '#16a34a'

        const customIcon = L.divIcon({
          className: 'custom-map-marker',
          html: `<div style="background-color: ${riskColor}; width: 16px; height: 16px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 4px rgba(0,0,0,0.5);"></div>`,
          iconSize: [16, 16]
        })

        const marker = L.marker([lat, lng], { icon: customIcon })
        marker.bindPopup(`
          <div style="font-family: inherit; color: #111827; padding: 4px;">
            <strong>${ben.full_name}</strong><br/>
            Reg: ${ben.registration_number}<br/>
            Ward: ${ben.location.ward} (${riskLevel} Risk)<br/>
            Institution: ${ben.institution?.name || 'N/A'}
          </div>
        `)
        
        markersLayer.addLayer(marker)
        markerMap[ben.id] = { marker, lat, lng }
      }
    }
  })
}

const focusBeneficiary = (ben) => {
  selectedBenId.value = ben.id
  const target = markerMap[ben.id]
  if (target && mapInstance) {
    mapInstance.setView([target.lat, target.lng], 14, { animate: true })
    target.marker.openPopup()
  }
}

onMounted(() => {
  fetchGeoData()
  setTimeout(initMap, 100)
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
  margin-bottom: 20px;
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
  margin-bottom: 20px;
  border: 1px solid #e5e7eb;
  flex-wrap: wrap;
  gap: 15px;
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

.summary-stats {
  display: flex;
  gap: 12px;
}

.stat-pill {
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 600;
}

.stat-pill.high {
  background: #fee2e2;
  color: #991b1b;
}

.stat-pill.total {
  background: #f3f4f6;
  color: #1f2937;
}

/* Split screen layout */
.geo-workspace {
  display: grid;
  grid-template-columns: 360px 1fr;
  gap: 20px;
  height: 550px;
}

.beneficiary-feed {
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.feed-header {
  padding: 16px 20px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #ffffff;
}

.feed-header h3 {
  font-size: 0.95rem;
  font-weight: 600;
  color: #111827;
  margin: 0;
}

.feed-count {
  font-size: 0.75rem;
  background: #eff6ff;
  color: #1d4ed8;
  padding: 3px 8px;
  border-radius: 10px;
  font-weight: 600;
}

.cards-list {
  padding: 15px;
  overflow-y: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.beneficiary-mini-card {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 14px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.beneficiary-mini-card:hover {
  border-color: #3b82f6;
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}

.beneficiary-mini-card.active {
  border-color: #2563eb;
  background: #eff6ff;
}

.card-top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.card-top-row strong {
  font-size: 0.95rem;
  color: #111827;
}

.risk-badge {
  font-size: 0.7rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
}

.risk-badge.high {
  background: #fee2e2;
  color: #991b1b;
}

.risk-badge.medium {
  background: #fef3c7;
  color: #b45309;
}

.risk-badge.low {
  background: #dcfce7;
  color: #15803d;
}

.card-meta {
  font-size: 0.82rem;
  color: #4b5563;
  margin: 2px 0;
}

.institution-text {
  color: #6b7280;
  font-style: italic;
}

.no-records {
  text-align: center;
  color: #6b7280;
  padding: 30px;
  font-size: 0.9rem;
}

.map-wrapper {
  width: 100%;
  height: 100%;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid #e5e7eb;
}

.map-view {
  width: 100%;
  height: 100%;
}

/* --- Dark Mode Overrides Matching Global Standards --- */
#app-viewport.dark-theme .geo-container.dashboard-panel {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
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

#app-viewport.dark-theme .custom-select {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
}

#app-viewport.dark-theme .stat-pill.total {
  background-color: #334155 !important;
  color: #f8fafc !important;
}

#app-viewport.dark-theme .beneficiary-feed {
  background-color: #0f172a !important;
  border-color: #334155 !important;
}

#app-viewport.dark-theme .feed-header {
  background-color: #1e293b !important;
  border-bottom-color: #334155 !important;
}

#app-viewport.dark-theme .feed-header h3 {
  color: #f8fafc !important;
}

#app-viewport.dark-theme .beneficiary-mini-card {
  background-color: #1e293b !important;
  border-color: #334155 !important;
}

#app-viewport.dark-theme .beneficiary-mini-card.active {
  background-color: #1e3a8a !important;
  border-color: #3b82f6 !important;
}

#app-viewport.dark-theme .card-top-row strong {
  color: #f8fafc !important;
}

#app-viewport.dark-theme .card-meta {
  color: #cbd5e1 !important;
}
</style>