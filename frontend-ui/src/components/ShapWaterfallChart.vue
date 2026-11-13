<template>
  <div class="shap-chart-container">
    <div class="shap-chart-header">
      <span class="chart-title">Feature Impact Breakdown (SHAP Values)</span>
      <span class="chart-subtitle">Red increases urgency; Green decreases urgency</span>
    </div>

    <div v-if="!shapEntries.length" class="empty-shap">
      <p>No SHAP contribution data available for this assessment.</p>
    </div>

    <div v-else class="bars-list">
      <div v-for="item in shapEntries" :key="item.feature" class="shap-bar-row">
        <div class="feature-label-col">
          <span class="feature-name" :title="item.feature">{{ item.label }}</span>
        </div>
        <div class="bar-visual-col">
          <div class="center-axis"></div>
          <div
            v-if="item.value > 0"
            class="bar positive-bar"
            :style="{ width: getBarWidth(item.value) + '%', left: '50%' }"
          ></div>
          <div
            v-else
            class="bar negative-bar"
            :style="{ width: getBarWidth(item.value) + '%', right: '50%' }"
          ></div>
        </div>
        <div class="value-col">
          <span :class="item.value > 0 ? 'text-red font-mono' : 'text-green font-mono'">
            {{ item.value > 0 ? '+' : '' }}{{ item.value.toFixed(3) }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  shapValues: {
    type: Object,
    default: () => ({})
  }
})

const friendlyLabels = {
  income_index: 'HEF Income Band',
  is_informal_settlement: 'Informal Settlement',
  bursary_dependence: 'Bursary Dependence',
  commute_distance_km: 'Commute Distance',
  displacement_history: 'Flood Displacement History',
  elevation_dem: 'Terrain Elevation (DEM)',
  distance_to_river_m: 'Proximity to River',
  is_flood_zone: 'UNOSAT Flood Zone',
  rainfall_mm: 'Precipitation Level',
  assistance_history_count: 'Past Assistance Records'
}

const shapEntries = computed(() => {
  if (!props.shapValues || typeof props.shapValues !== 'object') return []

  return Object.entries(props.shapValues)
    .map(([feature, value]) => ({
      feature,
      label: friendlyLabels[feature] || feature.replace(/_/g, ' '),
      value: typeof value === 'number' ? value : parseFloat(value) || 0
    }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
})

const maxAbsValue = computed(() => {
  const vals = shapEntries.value.map(e => Math.abs(e.value))
  const max = Math.max(...vals, 0.1)
  return max
})

const getBarWidth = (val) => {
  return Math.min(48, (Math.abs(val) / maxAbsValue.value) * 48)
}
</script>

<style scoped>
.shap-chart-container {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 14px 16px;
  margin-top: 10px;
}

#app-viewport.dark-theme .shap-chart-container {
  background: #1e293b;
  border-color: rgba(255, 255, 255, 0.08);
}

.shap-chart-header {
  display: flex;
  flex-direction: column;
  margin-bottom: 12px;
}

.chart-title {
  font-size: 0.8rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #334155;
  letter-spacing: 0.02em;
}

#app-viewport.dark-theme .chart-title {
  color: #f8fafc;
}

.chart-subtitle {
  font-size: 0.72rem;
  color: #64748b;
  margin-top: 2px;
}

#app-viewport.dark-theme .chart-subtitle {
  color: #94a3b8;
}

.bars-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.shap-bar-row {
  display: grid;
  grid-template-columns: 140px 1fr 60px;
  align-items: center;
  gap: 8px;
  font-size: 0.78rem;
}

.feature-label-col {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.feature-name {
  color: #475569;
  font-weight: 600;
}

#app-viewport.dark-theme .feature-name {
  color: #cbd5e1;
}

.bar-visual-col {
  position: relative;
  height: 16px;
  background: #e2e8f0;
  border-radius: 4px;
  overflow: hidden;
}

#app-viewport.dark-theme .bar-visual-col {
  background: #334155;
}

.center-axis {
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #94a3b8;
  z-index: 2;
}

.bar {
  position: absolute;
  top: 2px;
  bottom: 2px;
  border-radius: 2px;
  z-index: 1;
}

.positive-bar {
  background: #ef4444;
}

.negative-bar {
  background: #10b981;
}

.value-col {
  text-align: right;
  font-size: 0.75rem;
}

.text-red {
  color: #dc2626;
}

.text-green {
  color: #166534;
}

#app-viewport.dark-theme .text-green {
  color: #22c55e;
}

.empty-shap {
  padding: 12px;
  text-align: center;
  color: #64748b;
  font-size: 0.8rem;
}
</style>