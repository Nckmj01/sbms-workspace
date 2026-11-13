<template>
  <div class="geo-view-container">
    <!-- Header Aligned to Viewport Top-Left -->
    <div class="page-header">
      <div class="header-main">
        <div>
          <h2>Geographical Classification & Risk Overview</h2>
          <p class="text-muted">Monitor disaster response zones, ward risk levels, and beneficiary distributions across Kenya.</p>
        </div>
      </div>

      <!-- Quick Metrics Analytics Bar -->
      <div class="metrics-summary-bar">
        <div class="metric-pill">
          <font-awesome-icon icon="map" class="metric-icon green" />
          <div class="metric-info">
            <span class="metric-label">Tracked Locations</span>
            <strong class="metric-val">{{ totalBeneficiaries }} Records</strong>
          </div>
        </div>
        <div class="metric-pill">
          <font-awesome-icon icon="exclamation-triangle" class="metric-icon red" />
          <div class="metric-info">
            <span class="metric-label">High Risk Wards</span>
            <strong class="metric-val text-red">{{ highRiskCount }} Priority Zones</strong>
          </div>
        </div>
        <div class="metric-pill">
          <font-awesome-icon icon="location-dot" class="metric-icon blue" />
          <div class="metric-info">
            <span class="metric-label">Medium Risk Zones</span>
            <strong class="metric-val">{{ mediumRiskCount }} Zones</strong>
          </div>
        </div>
      </div>

      <!-- Filter & Search Control Bar -->
      <div class="control-bar">
        <div class="search-box">
          <font-awesome-icon icon="magnifying-glass" class="search-icon" />
          <input 
            v-model="searchQuery" 
            type="text"
            placeholder="Search location by beneficiary name, registration, or ward..." 
            class="custom-input search-input"
          />
        </div>

        <div class="filter-actions">
          <select v-model="selectedRisk" @change="fetchGeoData" class="custom-select filter-select">
            <option value="">All Risk Zones</option>
            <option value="High">High Risk Only</option>
            <option value="Medium">Medium Risk Only</option>
            <option value="Low">Low Risk Only</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Modern Split Workspace: Collapsible Cards Feed & Clean Map Canvas -->
    <div class="geo-workspace">
      <!-- Left Sidebar: Beneficiary Feed -->
      <div class="beneficiary-feed">
        <div class="feed-header">
          <div class="feed-title-block">
            <font-awesome-icon icon="location-dot" class="feed-icon" />
            <h3>Location Index</h3>
          </div>
          <span class="feed-count-badge">{{ filteredBeneficiaries.length }} Places</span>
        </div>
        
        <div class="cards-list">
          <div 
            v-for="ben in filteredBeneficiaries" 
            :key="ben.id" 
            class="beneficiary-mini-card"
            :class="{ active: selectedBenId === ben.id }"
            @click="focusBeneficiary(ben)"
          >
            <div class="card-top-row">
              <strong>{{ ben.full_name }}</strong>
              <span :class="['risk-tag', getRiskTagClass(ben.location?.risk_level)]">
                {{ ben.location?.risk_level || 'Low' }}
              </span>
            </div>
            <span class="reg-number font-mono">{{ ben.registration_number }}</span>
            
            <div class="card-body-info">
              <span class="location-text">
                <font-awesome-icon icon="location-dot" class="meta-icon" />
                {{ ben.location?.ward || 'Unknown Ward' }}, {{ ben.location?.sub_county || '' }}
              </span>
              <span v-if="ben.institution" class="institution-text">
                <font-awesome-icon icon="building-columns" class="meta-icon" />
                {{ ben.institution.name }}
              </span>
            </div>
          </div>
          
          <div v-if="filteredBeneficiaries.length === 0" class="empty-feed-state">
            <font-awesome-icon icon="map" class="empty-icon" />
            <p>No spatial records found matching your filters.</p>
          </div>
        </div>
      </div>

      <!-- Right Panel: Coherent Light Map Canvas -->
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
const searchQuery = ref('')
const selectedBenId = ref(null)
let mapInstance = null
let markersLayer = null
const markerMap = {}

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

const mediumRiskCount = computed(() => {
  return beneficiaries.value.filter(b => b.location?.risk_level === 'Medium').length
})

const totalBeneficiaries = computed(() => beneficiaries.value.length)

const filteredBeneficiaries = computed(() => {
  let list = beneficiaries.value

  if (selectedRisk.value) {
    list = list.filter(ben => ben.location?.risk_level === selectedRisk.value)
  }

  if (!searchQuery.value.trim()) return list
  const q = searchQuery.value.toLowerCase()
  return list.filter(ben => {
    const nameMatch = ben.full_name?.toLowerCase().includes(q)
    const regMatch = ben.registration_number?.toLowerCase().includes(q)
    const wardMatch = ben.location?.ward?.toLowerCase().includes(q)
    const subMatch = ben.location?.sub_county?.toLowerCase().includes(q)
    return nameMatch || regMatch || wardMatch || subMatch
  })
})

const getRiskTagClass = (level) => {
  if (level === 'High') return 'tag-red'
  if (level === 'Medium') return 'tag-amber'
  return 'tag-green'
}

const initMap = () => {
  if (mapInstance) return

  // Initialize map centered over Nairobi, Kenya
  mapInstance = L.map('leaflet-map', {
    zoomControl: false
  }).setView([-1.286389, 36.817223], 11)

  // Re-position zoom controls to bottom-right
  L.control.zoom({ position: 'bottomright' }).addTo(mapInstance)

  // 100% Free OpenStreetMap Standard Vector Tile Layer (No API Key Required)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(mapInstance)

  markersLayer = L.layerGroup().addTo(mapInstance)
  updateMapMarkers()
}

const updateMapMarkers = () => {
  if (!markersLayer) return
  markersLayer.clearLayers()
  Object.keys(markerMap).forEach(key => delete markerMap[key])

  filteredBeneficiaries.value.forEach(ben => {
    let lat = null
    let lng = null

    // Extract coordinates from Location object or Institution fallback
    if (ben.location && ben.location.coordinates) {
      const parts = ben.location.coordinates.split(',')
      lat = parseFloat(parts[0])
      lng = parseFloat(parts[1])
    } else if (ben.institution && ben.institution.latitude && ben.institution.longitude) {
      lat = parseFloat(ben.institution.latitude)
      lng = parseFloat(ben.institution.longitude)
    }

    if (lat !== null && lng !== null && !isNaN(lat) && !isNaN(lng)) {
      const riskLevel = ben.location?.risk_level || 'Low'
      const riskColor = riskLevel === 'High' ? '#ef4444' : riskLevel === 'Medium' ? '#f59e0b' : '#10b981'

      // Clean, elevated div marker matching modern dashboard UI
      const customIcon = L.divIcon({
        className: 'custom-map-pin',
        html: `
          <div class="pin-inner" style="background-color: ${riskColor};">
            <div class="pin-core"></div>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      })

      const marker = L.marker([lat, lng], { icon: customIcon })
      
      // Card popup matching app theme
      const popupContent = `
        <div class="leaflet-custom-card">
          <div class="popup-head">
            <strong>${ben.full_name}</strong>
            <span class="popup-badge ${riskLevel.toLowerCase()}">${riskLevel} Risk</span>
          </div>
          <p class="popup-reg font-mono">Reg: ${ben.registration_number}</p>
          <p class="popup-meta"><strong>Ward:</strong> ${ben.location?.ward || 'N/A'}</p>
          <p class="popup-meta"><strong>Institution:</strong> ${ben.institution?.name || 'Unassigned'}</p>
        </div>
      `
      
      marker.bindPopup(popupContent, { className: 'app-leaflet-popup' })
      markersLayer.addLayer(marker)
      markerMap[ben.id] = { marker, lat, lng }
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
/* Page Layout Aligned Top-Left */
.geo-view-container {
  width: 100%;
  max-width: 1280px;
  margin: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

.page-header {
  margin-bottom: 20px;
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
}

.metric-icon.green { color: #166534; }
#app-viewport.dark-theme .metric-icon.green { color: #22c55e; }

.metric-icon.red { color: #dc2626; }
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
  font-size: 1.1rem;
  font-weight: 800;
  color: #0f172a;
}

.text-red { color: #dc2626 !important; }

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
  min-width: 170px;
  cursor: pointer;
  font-weight: 600;
}

/* Split Screen Layout */
.geo-workspace {
  display: grid;
  grid-template-columns: 360px 1fr;
  gap: 20px;
  height: 600px;
  margin-top: 10px;
}

/* Left Feed Panel */
.beneficiary-feed {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.03);
}

#app-viewport.dark-theme .beneficiary-feed {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.feed-header {
  padding: 16px 18px;
  border-bottom: 1px solid #f1f5f9;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

#app-viewport.dark-theme .feed-header {
  border-bottom-color: rgba(255, 255, 255, 0.05);
}

.feed-title-block {
  display: flex;
  align-items: center;
  gap: 10px;
}

.feed-icon {
  color: #166534;
  font-size: 0.95rem;
}

#app-viewport.dark-theme .feed-icon { color: #22c55e; }

.feed-header h3 {
  font-size: 1rem;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
}

#app-viewport.dark-theme .feed-header h3 { color: #f8fafc; }

.feed-count-badge {
  font-size: 0.75rem;
  background: #f1f5f9;
  color: #475569;
  padding: 4px 10px;
  border-radius: 8px;
  font-weight: 700;
}

#app-viewport.dark-theme .feed-count-badge {
  background: #1e293b;
  color: #cbd5e1;
}

.cards-list {
  padding: 14px;
  overflow-y: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* Beneficiary Feed Card */
.beneficiary-mini-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px 14px;
  cursor: pointer;
  transition: all 0.2s ease;
}

#app-viewport.dark-theme .beneficiary-mini-card {
  background: #1e293b;
  border-color: rgba(255, 255, 255, 0.05);
}

.beneficiary-mini-card:hover {
  border-color: #166534;
  transform: translateX(2px);
}

#app-viewport.dark-theme .beneficiary-mini-card:hover {
  border-color: #22c55e;
}

.beneficiary-mini-card.active {
  border-color: #166534;
  background: #f0fdf4;
}

#app-viewport.dark-theme .beneficiary-mini-card.active {
  border-color: #22c55e;
  background: rgba(34, 197, 94, 0.1);
}

.card-top-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 2px;
}

.card-top-row strong {
  font-size: 0.92rem;
  color: #0f172a;
}

#app-viewport.dark-theme .card-top-row strong { color: #f8fafc; }

.reg-number {
  font-size: 0.75rem;
  color: #64748b;
  display: block;
  margin-bottom: 8px;
}

#app-viewport.dark-theme .reg-number { color: #94a3b8; }

.card-body-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 0.82rem;
  color: #334155;
}

#app-viewport.dark-theme .card-body-info { color: #cbd5e1; }

.meta-icon {
  width: 14px;
  color: #94a3b8;
  margin-right: 4px;
}

.institution-text {
  color: #64748b;
  font-style: italic;
}

#app-viewport.dark-theme .institution-text { color: #94a3b8; }

/* Risk Tags */
.risk-tag {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 6px;
}

.tag-red { background: #fee2e2; color: #dc2626; }
.tag-amber { background: #fef3c7; color: #b45309; }
.tag-green { background: #dcfce7; color: #15803d; }

.empty-feed-state {
  text-align: center;
  padding: 40px 14px;
  color: #64748b;
}

.empty-icon {
  font-size: 2rem;
  color: #cbd5e1;
  margin-bottom: 8px;
}

/* Clean Map Wrapper Canvas */
.map-wrapper {
  width: 100%;
  height: 100%;
  border-radius: 16px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

#app-viewport.dark-theme .map-wrapper {
  border-color: rgba(255, 255, 255, 0.08);
}

.map-view {
  width: 100%;
  height: 100%;
  background: #e5e7eb;
}
</style>

<!-- Leaflet Custom Pin & Popup Styles (Global Scoped for Leaflet Overrides) -->
<style>
.custom-map-pin {
  display: flex;
  align-items: center;
  justify-content: center;
}

.pin-inner {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 3px solid #ffffff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.2s ease;
}

.pin-inner:hover {
  transform: scale(1.2);
}

.pin-core {
  width: 6px;
  height: 6px;
  background-color: #ffffff;
  border-radius: 50%;
}

/* Custom Popup Styling */
.app-leaflet-popup .leaflet-popup-content-wrapper {
  background: #ffffff;
  border-radius: 12px;
  padding: 6px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.15);
  border: 1px solid #e2e8f0;
}

.app-leaflet-popup .leaflet-popup-tip {
  background: #ffffff;
}

.leaflet-custom-card {
  font-family: inherit;
  color: #0f172a;
  min-width: 180px;
}

.popup-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-bottom: 4px;
}

.popup-head strong {
  font-size: 0.92rem;
  color: #0f172a;
}

.popup-badge {
  font-size: 0.68rem;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 4px;
}

.popup-badge.high { background: #fee2e2; color: #dc2626; }
.popup-badge.medium { background: #fef3c7; color: #b45309; }
.popup-badge.low { background: #dcfce7; color: #15803d; }

.popup-reg {
  font-size: 0.75rem;
  color: #64748b;
  margin: 0 0 6px 0;
}

.popup-meta {
  font-size: 0.8rem;
  color: #334155;
  margin: 2px 0;
}
</style>