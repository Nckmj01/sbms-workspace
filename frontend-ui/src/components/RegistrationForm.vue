<template>
  <div class="registration-view-container">
    <!-- Header Aligned to Page Top Left -->
    <div class="page-header">
      <div class="header-titles">
        <h2>Registration</h2>
        <p class="text-muted">Register new student beneficiaries or onboard educational institutions into TriageFlow
          platform.</p>
      </div>

      <!-- Vuestrata Segmented Tabs Track -->
      <div class="vuestrata-tabs-track">
        <button @click="activeForm = 'beneficiary'"
          :class="['vuestrata-tab-btn', { active: activeForm === 'beneficiary' }]" type="button">
          <font-awesome-icon icon="user-plus" class="tab-icon" />
          <span>Beneficiary Registration</span>
        </button>
        <button @click="activeForm = 'institution'"
          :class="['vuestrata-tab-btn', { active: activeForm === 'institution' }]" type="button">
          <font-awesome-icon icon="building-columns" class="tab-icon" />
          <span>Onboard Institution</span>
        </button>
      </div>
    </div>

    <!-- FORM 1: Beneficiary Registration -->
    <form v-if="activeForm === 'beneficiary'" @submit.prevent="submitBeneficiaryRegistration"
      class="vuestrata-form-card">
      <div class="form-section-header">
        <h3>Beneficiary Profile Details</h3>
        <span class="section-tag">Registration Number will be auto-generated</span>
      </div>

      <div class="form-grid">
        <!-- Registration Number (Auto Generated Preview) -->
        <div class="form-group full-width">
          <label class="form-label">Registration Number</label>
          <div class="input-wrapper">
            <font-awesome-icon icon="address-book" class="input-icon" />
            <input :value="benRegNoPreview" type="text" disabled class="custom-input with-icon disabled-input" />
          </div>
        </div>

        <div class="form-group full-width">
          <label class="form-label">Full Name <span class="required">*</span></label>
          <input v-model="benData.full_name" type="text" placeholder="First Name and Last Name" required
            class="custom-input" />
        </div>

        <div class="form-group">
          <label class="form-label">Email Address <span class="required">*</span></label>
          <input v-model="benData.email" type="email" placeholder="beneficiary@example.com" required class="custom-input" />
        </div>

        <div class="form-group">
          <label class="form-label">Phone Number <span class="required">*</span></label>
          <input v-model="benData.phone" type="tel" placeholder="+254 7XX XXX XXX" required class="custom-input" />
        </div>

        <!-- National ID Input with Integrated Prefix Badge -->
        <div class="form-group">
          <label class="form-label">National ID Number <span class="required">*</span></label>
          <div class="id-input-container">
            <span class="id-prefix-badge">ID-</span>
            <input v-model="benData.national_identification_number" type="text" placeholder="12345678" pattern="[0-9]*"
              @input="filterDigitsOnly" required class="custom-input id-input" />
          </div>
        </div>

        <!-- Date of Birth with Max Date Validation -->
        <div class="form-group">
          <label class="form-label">Date of Birth <span class="required">*</span></label>
          <div class="input-wrapper">
            <input v-model="benData.date_of_birth" type="date" :max="maxDate" required
              class="custom-input styled-date-input" />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Assigned Institution <span class="required">*</span></label>
          <select v-model.number="benData.institution_id" required class="custom-select">
            <option disabled value="">Select Institution</option>
            <option v-for="inst in institutions" :key="inst.id" :value="inst.id">
              {{ inst.name }} ({{ inst.code }})
            </option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Residential Ward / Sub-location <span class="required">*</span></label>
          <div class="input-wrapper search-autocomplete-wrapper">
            <input
              v-model="locationSearch"
              type="text"
              autocomplete="off"
              placeholder="Type a Nairobi ward, e.g. Kilimani"
              class="custom-input"
              @input="onLocationSearchInput"
              @focus="showLocationSuggestions = true"
              @blur="hideLocationSuggestions"
              @keydown.escape="showLocationSuggestions = false"
            />
            <ul v-if="showLocationSuggestions && filteredNairobiLocations.length" class="nominatim-dropdown">
              <li v-for="loc in filteredNairobiLocations" :key="loc.id" @mousedown.prevent="selectNairobiLocation(loc)">
                <strong>{{ loc.ward }}</strong>
                <small>{{ loc.sub_county }}, Nairobi</small>
              </li>
            </ul>
            <p v-else-if="showLocationSuggestions && locationSearch.trim() && !filteredNairobiLocations.length"
              class="location-search-empty">No matching Nairobi wards.</p>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">HEF Funding Band <span class="required">*</span></label>
          <select v-model.number="benData.income_index" required class="custom-select">
            <option :value="1">Band 1: Extreme Need (&lt; KSh 5,999/mo)</option>
            <option :value="2">Band 2: Low Income (KSh 5,999 - 23,670/mo)</option>
            <option :value="3">Band 3: Lower-Middle (KSh 23,671 - 70,000/mo)</option>
            <option :value="4">Band 4: Middle Income (KSh 70,001 - 119,999/mo)</option>
            <option :value="5">Band 5: Stable Income (&gt; KSh 120,000/mo)</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Bursary Dependence Level <span class="required">*</span></label>
          <select v-model.number="benData.bursary_dependence" required class="custom-select">
            <option :value="0">None (Self-Sponsored)</option>
            <option :value="1">Partial Bursary (Tuition top-up)</option>
            <option :value="2">Full Bursary (Complete academic grant)</option>
            <option :value="3">Emergency Need (Upkeep & relocation required)</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">Prior Flood Displacements</label>
          <select v-model.number="benData.displacement_history" class="custom-select">
            <option :value="0">0 events (Never displaced)</option>
            <option :value="1">1 event (Displaced previously)</option>
            <option :value="2">2 events (Recurrent exposure)</option>
            <option :value="3">3+ events (Chronic disaster zone)</option>
          </select>
        </div>
      </div>

      <div class="form-actions">
        <button type="submit" :disabled="isLoading" class="btn primary-btn">
          <span>{{ isLoading ? 'Processing...' : 'Register Beneficiary' }}</span>
        </button>
      </div>
    </form>

    <!-- FORM 2: Institution Registration (OpenStreetMap Nominatim Autocomplete & Auto-Code) -->
    <form v-else @submit.prevent="submitInstitutionRegistration" class="vuestrata-form-card">
      <div class="form-section-header">
        <h3>Institution Onboarding Details</h3>
        <span class="section-tag">Institution Code will be auto-generated</span>
      </div>

      <div class="form-grid">
        <!-- Combined Institution Search Field -->
        <div class="form-group full-width">
          <label class="form-label">Institution Name & Campus Search <span class="required">*</span></label>
          <div class="input-wrapper search-autocomplete-wrapper">
            <font-awesome-icon icon="building-columns" class="input-icon text-green" />
            <input v-model="instData.name" @input="searchNominatimPlaces" type="text"
              placeholder="Search institution name or campus (e.g., Strathmore University)..." required
              class="custom-input with-icon" />

            <!-- Autocomplete Dropdown List -->
            <ul v-if="placeSuggestions.length > 0" class="nominatim-dropdown">
              <li v-for="(place, index) in placeSuggestions" :key="index" @click="selectNominatimPlace(place)">
                <strong>{{ place.display_name.split(',')[0] }}</strong>
                <small>{{ place.display_name }}</small>
              </li>
            </ul>
          </div>

          <span v-if="instData.latitude && instData.longitude" class="geo-tag font-mono">
            GPS Locked: {{ instData.latitude.toFixed(5) }}, {{ instData.longitude.toFixed(5) }} | {{ instData.address }}
          </span>
        </div>

        <!-- Auto-Generated Code Preview -->
        <div class="form-group">
          <label class="form-label">Institution Code</label>
          <input :value="generatedInstCode" type="text" disabled class="custom-input disabled-input font-mono" />
        </div>

        <div class="form-group">
          <label class="form-label">Institution Type <span class="required">*</span></label>
          <select v-model="instData.type" required class="custom-select">
            <option value="University">University</option>
            <option value="TVET / College">TVET / Technical College</option>
            <option value="Secondary Academy">Secondary Academy</option>
          </select>
        </div>

        <div class="form-group full-width">
          <label class="form-label">Contact Email <span class="required">*</span></label>
          <input v-model="instData.contact_email" type="email" placeholder="administration@institution.ac.ke" required
            class="custom-input" />
        </div>

      </div>

      <div class="form-actions">
        <button type="submit" :disabled="isLoading" class="btn primary-btn">
          <span>{{ isLoading ? 'Registering...' : 'Save & Onboard Institution' }}</span>
        </button>
      </div>
    </form>

  </div>
</template>

<script setup>
import { reactive, ref, onMounted, computed } from 'vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { registerBeneficiary, registerInstitution, getInstitutions, getLocations } = useApi()
const { addToast } = useToast()

const activeForm = ref('beneficiary')
const institutions = ref([])
const locations = ref([])
const locationSearch = ref('')
const showLocationSuggestions = ref(false)
const placeSuggestions = ref([])
let searchDebounce = null

const filteredNairobiLocations = computed(() => {
  const query = locationSearch.value.trim().toLowerCase()
  if (!query) return []

  return locations.value
    .filter(location => location.county?.toLowerCase() === 'nairobi')
    .filter(location => `${location.ward} ${location.sub_county}`.toLowerCase().includes(query))
    .slice(0, 30)
})

// Registration Number Preview
const benRegNoPreview = computed(() => `STR-${new Date().getFullYear()}-AUTO`)

// Auto-generate Institution Code based on typed name
const generatedInstCode = computed(() => {
  if (!instData.name.trim()) return 'AUTO-CODE'
  const words = instData.name.trim().split(/\s+/)
  const initials = words.map(w => w[0].toUpperCase()).join('').slice(0, 3)
  return `${initials}-001`
})

// Max Date Restriction for Date of Birth (Prevents future date selection)
const maxDate = computed(() => {
  const today = new Date()
  return today.toISOString().split('T')[0]
})

const benData = reactive({
  full_name: '',
  email: '',
  phone: '',
  national_identification_number: '',
  date_of_birth: '',
  institution_id: '',
  location_id: '',
  income_index: 3,
  bursary_dependence: 1,
  displacement_history: 0
})

const instData = reactive({
  name: '',
  type: 'University',
  contact_email: '',
  address: '',
  latitude: null,
  longitude: null,
  location_id: ''
})

const isLoading = ref(false)

const onLocationSearchInput = () => {
  benData.location_id = ''
  showLocationSuggestions.value = true
}

const selectNairobiLocation = (location) => {
  benData.location_id = location.id
  locationSearch.value = `${location.ward} (${location.sub_county})`
  showLocationSuggestions.value = false
}

const hideLocationSuggestions = () => {
  setTimeout(() => {
    showLocationSuggestions.value = false
  }, 120)
}

const filterDigitsOnly = (e) => {
  benData.national_identification_number = e.target.value.replace(/\D/g, '')
}

// OpenStreetMap Nominatim Free Search Logic
const searchNominatimPlaces = () => {
  clearTimeout(searchDebounce)
  if (!instData.name || instData.name.length < 3) {
    placeSuggestions.value = []
    return
  }

  searchDebounce = setTimeout(async () => {
    try {
      const query = encodeURIComponent(instData.name)
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${query}&countrycodes=ke&limit=5&addressdetails=1`
      const res = await fetch(url, {
        headers: { 'User-Agent': 'SBMS-Governance-App' }
      })
      const data = await res.json()
      placeSuggestions.value = data || []
    } catch (err) {
      console.error('Nominatim search error:', err)
    }
  }, 300)
}

const selectNominatimPlace = (place) => {
  instData.name = place.display_name.split(',')[0]
  instData.address = place.display_name
  instData.latitude = parseFloat(place.lat)
  instData.longitude = parseFloat(place.lon)
  placeSuggestions.value = []

  // Auto-detect and lock matching Kenyan County location ID
  if (place.address && (place.address.county || place.address.state)) {
    const rawCounty = (place.address.county || place.address.state).replace('County', '').trim()
    const matchedLoc = locations.value.find(l =>
      l.county.toLowerCase().includes(rawCounty.toLowerCase())
    )
    if (matchedLoc) {
      instData.location_id = matchedLoc.id
    }
  }
}

onMounted(async () => {
  try {
    const [instRes, locRes] = await Promise.all([
      getInstitutions(),
      getLocations()
    ])
    institutions.value = instRes.data.data || []
    locations.value = locRes.data.data || []
  } catch (error) {
    console.error('Failed to load form options:', error)
    addToast('Could not load institutions or locations.', 'error')
  }
})

const submitBeneficiaryRegistration = async () => {
  if (!benData.location_id) {
    addToast('Choose a Nairobi ward from the suggestions.', 'error')
    return
  }

  isLoading.value = true

  try {
    const response = await registerBeneficiary({
      full_name: benData.full_name.trim(),
      email: benData.email.trim().toLowerCase(),
      phone: benData.phone.trim(),
      national_identification_number: benData.national_identification_number.trim(),
      date_of_birth: benData.date_of_birth,
      institution_id: parseInt(benData.institution_id, 10),
      location_id: parseInt(benData.location_id, 10),
      income_index: benData.income_index,
      bursary_dependence: benData.bursary_dependence,
      displacement_history: benData.displacement_history
    })

    if (response.status === 201) {
      addToast(response.data.message || 'Beneficiary registered successfully.', 'success')
      benData.full_name = ''
      benData.email = ''
      benData.phone = ''
      benData.national_identification_number = ''
      benData.date_of_birth = ''
      benData.institution_id = ''
      benData.location_id = ''
      locationSearch.value = ''
      benData.income_index = 3
      benData.bursary_dependence = 1
      benData.displacement_history = 0
    } else if (response.status === 202) {
      const confidencePct = response.data.confidence ? (response.data.confidence * 100).toFixed(0) : '0'
      addToast(`Flagged (${confidencePct}% match). Record sent to Duplicates Queue.`, 'warning')
    }
  } catch (error) {
    const errorData = error.response?.data
    addToast(errorData?.error || errorData?.message || 'Registration failed.', 'error')
  } finally {
    isLoading.value = false
  }
}

const submitInstitutionRegistration = async () => {
  isLoading.value = true
  try {
    await registerInstitution({
      name: instData.name.trim(),
      type: instData.type,
      contact_email: instData.contact_email.trim(),
      address: instData.address.trim(),
      latitude: instData.latitude,
      longitude: instData.longitude,
      location_id: parseInt(instData.location_id, 10)
    })
    addToast('Institution onboarded successfully.', 'success')
    instData.name = ''
    instData.type = 'University'
    instData.contact_email = ''
    instData.address = ''
    instData.latitude = null
    instData.longitude = null
    instData.location_id = ''
    const instRes = await getInstitutions()
    institutions.value = instRes.data.data || []
  } catch (error) {
    console.error('Institution onboarding failed:', error)
    addToast(error.response?.data?.error || error.response?.data?.message || 'Failed to onboard institution.', 'error')
  } finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.registration-view-container {
  width: 100%;
  max-width: 860px;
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
  margin: 0 0 6px 0;
  letter-spacing: -0.02em;
}

#app-viewport.dark-theme .page-header h2 {
  color: #f8fafc;
}

.text-muted {
  color: #64748b;
  margin: 0 0 18px 0;
  font-size: 0.95rem;
}

#app-viewport.dark-theme .text-muted {
  color: #94a3b8;
}

/* Vuestrata Segmented Tabs Track */
.vuestrata-tabs-track {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  background-color: #f1f5f9;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
}

#app-viewport.dark-theme .vuestrata-tabs-track {
  background-color: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.vuestrata-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 18px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #64748b;
  font-weight: 600;
  font-size: 0.88rem;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  white-space: nowrap;
}

#app-viewport.dark-theme .vuestrata-tab-btn {
  color: #94a3b8;
}

.vuestrata-tab-btn.active {
  background-color: #ffffff;
  color: #166534;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1), 0 1px 2px rgba(0, 0, 0, 0.06);
}

#app-viewport.dark-theme .vuestrata-tab-btn.active {
  background-color: #1e293b;
  color: #22c55e;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.4);
}

/* ID Prefix Input Styling */
.id-input-container {
  display: flex;
  align-items: center;
  width: 100%;
}

.id-prefix-badge {
  padding: 11px 10px;
  background-color: #f1f5f9;
  border: 1px solid #cbd5e1;
  border-right: none;
  border-radius: 8px 0 0 8px;
  font-weight: 700;
  font-size: 0.88rem;
  color: #64748b;
}

#app-viewport.dark-theme .id-prefix-badge {
  background-color: #334155;
  border-color: #334155;
  color: #cbd5e1;
}

.custom-input.id-input {
  border-radius: 0 8px 8px 0;
}

/* Vuestrata Form Card */
.vuestrata-form-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 24px 28px;
  box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

#app-viewport.dark-theme .vuestrata-form-card {
  background: #0f172a;
  border-color: rgba(255, 255, 255, 0.08);
}

.form-section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f1f5f9;
}

#app-viewport.dark-theme .form-section-header {
  border-bottom-color: rgba(255, 255, 255, 0.05);
}

.form-section-header h3 {
  font-size: 1.05rem;
  font-weight: 700;
  color: #0f172a;
  margin: 0;
}

#app-viewport.dark-theme .form-section-header h3 {
  color: #f8fafc;
}

.section-tag {
  font-size: 0.8rem;
  color: #64748b;
}

#app-viewport.dark-theme .section-tag {
  color: #94a3b8;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px 18px;
}

.form-group.full-width {
  grid-column: span 2;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-label {
  font-size: 0.85rem;
  font-weight: 600;
  color: #334155 !important;
}

#app-viewport.dark-theme .form-label {
  color: #f8fafc !important;
}

.required {
  color: #ef4444;
}

.input-wrapper {
  position: relative;
  width: 100%;
}

.input-icon {
  position: absolute;
  left: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #94a3b8;
  font-size: 0.85rem;
}

.text-green {
  color: #22c55e !important;
}

.custom-input,
.custom-select {
  width: 100%;
  padding: 10px 14px;
  box-sizing: border-box;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background-color: #ffffff;
  color: #0f172a;
  font-family: inherit;
  font-size: 0.9rem;
  outline: none;
  transition: all 0.2s ease;
}

.custom-input.with-icon {
  padding-left: 36px;
}

#app-viewport.dark-theme .custom-input,
#app-viewport.dark-theme .custom-select {
  background-color: #1e293b;
  border-color: #334155;
  color: #f8fafc;
}

.custom-input:focus,
.custom-select:focus {
  border-color: #166534;
  box-shadow: 0 0 0 3px rgba(22, 101, 52, 0.15);
}

#app-viewport.dark-theme .custom-input:focus,
#app-viewport.dark-theme .custom-select:focus {
  border-color: #22c55e;
  box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.2);
}

/* Autocomplete Dropdown Styling */
.search-autocomplete-wrapper {
  position: relative;
}

.nominatim-dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  max-height: 220px;
  overflow-y: auto;
  z-index: 1000;
  list-style: none;
  padding: 0;
  margin: 4px 0 0 0;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2);
}

#app-viewport.dark-theme .nominatim-dropdown {
  background: #1e293b;
  border-color: #334155;
  color: #f8fafc;
}

.nominatim-dropdown li {
  padding: 10px 14px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  border-bottom: 1px solid #f1f5f9;
}

.location-search-empty {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  z-index: 1000;
  margin: 4px 0 0;
  padding: 10px 14px;
  color: #64748b;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.2);
}

#app-viewport.dark-theme .location-search-empty {
  color: #94a3b8;
  background: #1e293b;
  border-color: #334155;
}

#app-viewport.dark-theme .nominatim-dropdown li {
  border-bottom-color: rgba(255, 255, 255, 0.05);
}

.nominatim-dropdown li:hover {
  background: #f8fafc;
}

#app-viewport.dark-theme .nominatim-dropdown li:hover {
  background: rgba(255, 255, 255, 0.05);
}

.nominatim-dropdown small {
  color: #64748b;
  font-size: 0.75rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

#app-viewport.dark-theme .nominatim-dropdown small {
  color: #94a3b8;
}

.styled-date-input::-webkit-calendar-picker-indicator {
  cursor: pointer;
  filter: opacity(0.6);
}

#app-viewport.dark-theme .styled-date-input::-webkit-calendar-picker-indicator {
  filter: invert(1) opacity(0.7);
}

.geo-tag {
  font-size: 0.75rem;
  color: #166534;
  margin-top: 4px;
}

#app-viewport.dark-theme .geo-tag {
  color: #22c55e;
}

.disabled-input {
  background-color: #f1f5f9;
  color: #64748b;
  cursor: not-allowed;
}

#app-viewport.dark-theme .disabled-input {
  background-color: #334155;
  color: #94a3b8;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 18px;
}

.btn {
  padding: 10px 24px;
  border-radius: 8px;
  font-weight: 700;
  cursor: pointer;
  border: none;
  font-size: 0.9rem;
}

.primary-btn {
  background: #166534;
  color: white;
}

.primary-btn:hover {
  background: #15803d;
}

.primary-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

</style>
