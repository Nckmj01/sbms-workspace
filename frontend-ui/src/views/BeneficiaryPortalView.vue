<template>
  <section class="beneficiary-portal">
    <header class="portal-heading">
      <div>
        <p class="eyebrow">TRIAGEFLOW BENEFICIARY PORTAL</p>
        <h1>{{ activeView === 'history' ? 'Assistance history' : `Welcome, ${displayName}` }}</h1>
        <p class="heading-copy">
          {{ activeView === 'history'
            ? 'Review the assistance recorded for your beneficiary profile.'
            : 'View your beneficiary profile and the support recorded for you.' }}
        </p>
      </div>
      <button v-if="activeView === 'history'" class="back-button" type="button" @click="activeView = 'home'">
        <font-awesome-icon icon="arrow-left" />
        <span>Back to overview</span>
      </button>
    </header>

    <template v-if="activeView === 'home'">
      <div class="portal-grid">
        <article class="portal-card profile-card">
          <div class="card-heading">
            <div class="heading-icon profile-icon">
              <font-awesome-icon icon="user" />
            </div>
            <div>
              <h2>My profile</h2>
              <p>Your registered beneficiary details</p>
            </div>
          </div>

          <div class="profile-identity">
            <div class="avatar" aria-hidden="true">{{ initials }}</div>
            <div class="identity-copy">
              <h3>{{ displayName }}</h3>
              <span class="status-pill" :class="{ linked: hasLinkedProfile }">
                <span class="status-dot"></span>
                {{ profileStatus }}
              </span>
            </div>
          </div>

          <div v-if="isLoading" class="link-notice" role="status">Loading your beneficiary profile…</div>
          <div v-else-if="loadError" class="link-notice" role="alert">{{ loadError }}</div>

          <div v-if="!isLoading && !loadError && !hasLinkedProfile" class="link-notice" role="status">
            <font-awesome-icon icon="circle-info" />
            <p>Your TriageFlow account is not linked to a beneficiary record yet. Contact your registration office to link your profile.</p>
          </div>

          <dl class="profile-details">
            <div class="detail-item">
              <dt>Registration number</dt>
              <dd>{{ profile.registrationNumber || 'Not linked' }}</dd>
            </div>
            <div class="detail-item">
              <dt>Institution</dt>
              <dd>{{ profile.institution || 'Not available' }}</dd>
            </div>
            <div class="detail-item">
              <dt>Email address</dt>
              <dd>{{ profile.email || 'Not provided' }}</dd>
            </div>
            <div class="detail-item">
              <dt>Phone number</dt>
              <dd>{{ profile.phone || 'Not provided' }}</dd>
            </div>
            <div class="detail-item">
              <dt>Location</dt>
              <dd>{{ profile.location || 'Not available' }}</dd>
            </div>
            <div class="detail-item">
              <dt>Account status</dt>
              <dd>{{ profile.status || 'Not available' }}</dd>
            </div>
          </dl>
        </article>

        <button class="portal-card history-card" type="button" @click="openHistory">
          <div class="history-topline">
            <div class="heading-icon assistance-icon">
              <font-awesome-icon icon="hand-holding-dollar" />
            </div>
            <font-awesome-icon icon="arrow-up-right-from-square" class="open-icon" />
          </div>
          <div class="history-content">
            <h2>Assistance history</h2>
            <p>See the support recorded for your beneficiary profile, including dates, type, and status.</p>
          </div>
          <div class="history-footer">
            <span class="history-count">{{ assistanceRecords.length }}</span>
            <span>{{ assistanceRecords.length === 1 ? 'record' : 'records' }} available</span>
            <span class="view-link">View history <font-awesome-icon icon="arrow-right" /></span>
          </div>
        </button>
      </div>
    </template>

    <section v-else class="portal-card history-panel" aria-labelledby="history-title">
      <div class="table-heading">
        <div>
          <h2 id="history-title">Your assistance records</h2>
          <p>Only records associated with your beneficiary profile are shown.</p>
        </div>
        <span class="record-count">{{ assistanceRecords.length }} {{ assistanceRecords.length === 1 ? 'record' : 'records' }}</span>
      </div>

      <div v-if="isLoading" class="empty-state">
        <h3>Loading your assistance history…</h3>
      </div>

      <div v-else-if="loadError" class="empty-state">
        <h3>Could not load assistance history</h3>
        <p>{{ loadError }}</p>
        <button type="button" class="back-button" @click="loadPortalData">Try again</button>
      </div>

      <div v-else-if="!hasLinkedProfile" class="empty-state">
        <div class="empty-icon"><font-awesome-icon icon="link" /></div>
        <h3>Profile not linked</h3>
        <p>Once your TriageFlow account is linked to your beneficiary record, your assistance history will appear here.</p>
        <button type="button" class="back-button" @click="activeView = 'home'">Return to overview</button>
      </div>

      <div v-else-if="assistanceRecords.length === 0" class="empty-state">
        <div class="empty-icon"><font-awesome-icon icon="hand-holding-heart" /></div>
        <h3>No assistance records yet</h3>
        <p>There are no assistance records associated with your profile at this time.</p>
      </div>

      <div v-else class="table-wrap">
        <table class="history-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Assistance</th>
              <th>Description</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="record in assistanceRecords" :key="record.id">
              <td>{{ formatDate(record.date_provided) }}</td>
              <td class="type-cell">{{ record.assistance_type || 'Support' }}</td>
              <td>{{ record.description || 'No description provided' }}</td>
              <td><span class="record-status" :class="statusClass(record.status)">{{ record.status || 'Recorded' }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { useApi } from '../composables/useApi'

const auth0 = useAuth0()
const { getMyBeneficiaryProfile, getMyAssistanceHistory } = useApi()
const activeView = ref('home')
const isLoading = ref(true)
const loadError = ref('')
const profileData = ref(null)
const assistanceRecords = ref([])
const user = computed(() => auth0.user.value || {})
const displayName = computed(() => profileData.value?.full_name || user.value.name || [user.value.given_name, user.value.family_name].filter(Boolean).join(' ') || user.value.nickname || 'Beneficiary')
const initials = computed(() => displayName.value.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'TF')
const profile = computed(() => ({
  registrationNumber: profileData.value?.registration_number || '',
  institution: profileData.value?.institution || '',
  email: profileData.value?.email || user.value.email || '',
  phone: profileData.value?.phone || '',
  location: profileData.value?.location || '',
  status: profileData.value?.status || ''
}))
const hasLinkedProfile = computed(() => Boolean(profileData.value?.registration_number))
const profileStatus = computed(() => hasLinkedProfile.value ? (profile.value.status || 'Profile linked') : 'Profile link needed')

const loadPortalData = async () => {
  isLoading.value = true
  loadError.value = ''
  try {
    const [profileResponse, historyResponse] = await Promise.all([
      getMyBeneficiaryProfile(),
      getMyAssistanceHistory()
    ])
    profileData.value = profileResponse.data?.data || null
    assistanceRecords.value = historyResponse.data?.data || []
  } catch (error) {
    if (error.response?.status === 404) {
      profileData.value = null
      assistanceRecords.value = []
    } else {
      loadError.value = error.response?.data?.error || 'Could not load your profile. Please try again.'
    }
  } finally {
    isLoading.value = false
  }
}

onMounted(loadPortalData)

const openHistory = () => {
  activeView.value = 'history'
}

const formatDate = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date)
}

const statusClass = (status) => String(status || '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
</script>

<style scoped>
.beneficiary-portal {
  width: min(1180px, 100%);
  margin: 0 auto;
  color: #0f172a;
}

.portal-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 28px;
}

.eyebrow {
  margin: 0 0 8px;
  color: #15803d;
  font-size: 0.72rem;
  font-weight: 800;
  letter-spacing: 0.12em;
}

.portal-heading h1 {
  margin: 0;
  font-size: clamp(1.65rem, 3vw, 2.25rem);
  line-height: 1.15;
  font-weight: 800;
}

.heading-copy {
  margin: 9px 0 0;
  color: #64748b;
  line-height: 1.55;
}

.portal-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(280px, 0.85fr);
  gap: 20px;
  align-items: stretch;
}

.portal-card {
  min-width: 0;
  border: 1px solid #e2e8f0;
  border-radius: 18px;
  background: #ffffff;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.045);
}

.profile-card {
  padding: 24px;
}

.card-heading,
.history-topline {
  display: flex;
  align-items: center;
  gap: 13px;
}

.heading-icon {
  display: grid;
  width: 46px;
  height: 46px;
  flex: 0 0 46px;
  place-items: center;
  border-radius: 14px;
  font-size: 1.15rem;
}

.profile-icon { background: #dcfce7; color: #15803d; }
.assistance-icon { background: #dbeafe; color: #2563eb; }

.card-heading h2,
.history-content h2,
.table-heading h2 {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 750;
}

.card-heading p,
.table-heading p {
  margin: 4px 0 0;
  color: #64748b;
  font-size: 0.88rem;
}

.profile-identity {
  display: flex;
  align-items: center;
  gap: 15px;
  margin: 24px 0 20px;
}

.avatar {
  display: grid;
  width: 58px;
  height: 58px;
  flex: 0 0 58px;
  place-items: center;
  border-radius: 50%;
  background: linear-gradient(145deg, #16a34a, #166534);
  color: white;
  font-size: 1.05rem;
  font-weight: 800;
}

.identity-copy h3 {
  margin: 0 0 7px;
  font-size: 1.12rem;
  font-weight: 750;
}

.status-pill,
.record-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  width: fit-content;
  padding: 5px 10px;
  border-radius: 999px;
  background: #f1f5f9;
  color: #475569;
  font-size: 0.75rem;
  font-weight: 700;
}

.status-pill.linked { background: #dcfce7; color: #166534; }
.status-dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }

.link-notice {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 18px;
  padding: 12px 14px;
  border: 1px solid #fde68a;
  border-radius: 12px;
  background: #fffbeb;
  color: #92400e;
  font-size: 0.84rem;
  line-height: 1.5;
}

.link-notice svg { margin-top: 2px; flex: 0 0 auto; }
.link-notice p { margin: 0; }

.profile-details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 20px;
  margin: 0;
  border-top: 1px solid #e2e8f0;
}

.detail-item {
  min-width: 0;
  padding: 15px 0 2px;
}

.detail-item dt {
  margin-bottom: 6px;
  color: #64748b;
  font-size: 0.78rem;
  font-weight: 600;
}

.detail-item dd {
  overflow-wrap: anywhere;
  margin: 0;
  color: #0f172a;
  font-size: 0.92rem;
  font-weight: 700;
}

.history-card {
  display: flex;
  flex-direction: column;
  padding: 24px;
  text-align: left;
  color: inherit;
  cursor: pointer;
  transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
}

.history-card:hover {
  transform: translateY(-2px);
  border-color: #86efac;
  box-shadow: 0 14px 30px rgba(15, 23, 42, 0.09);
}

.history-card:focus-visible,
.back-button:focus-visible {
  outline: 3px solid #86efac;
  outline-offset: 3px;
}

.history-topline { justify-content: space-between; }
.open-icon { color: #94a3b8; }
.history-content { margin: 25px 0 30px; }
.history-content h2 { font-size: 1.25rem; }
.history-content p { margin: 9px 0 0; color: #64748b; font-size: 0.9rem; line-height: 1.6; }

.history-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: auto;
  padding-top: 17px;
  border-top: 1px solid #e2e8f0;
  color: #64748b;
  font-size: 0.82rem;
}

.history-count { color: #0f172a; font-size: 1.2rem; font-weight: 800; }
.view-link { display: inline-flex; align-items: center; gap: 7px; margin-left: auto; color: #15803d; font-weight: 750; }

.back-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-height: 42px;
  padding: 0 15px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  color: #334155;
  font: inherit;
  font-size: 0.86rem;
  font-weight: 700;
  cursor: pointer;
}

.history-panel { padding: 24px; }
.table-heading { display: flex; align-items: center; justify-content: space-between; gap: 20px; margin-bottom: 20px; }
.record-count { flex: 0 0 auto; padding: 7px 11px; border-radius: 999px; background: #f1f5f9; color: #475569; font-size: 0.8rem; font-weight: 700; }

.table-wrap { overflow-x: auto; }
.history-table { width: 100%; border-collapse: collapse; text-align: left; }
.history-table th { padding: 12px 14px; border-bottom: 1px solid #e2e8f0; color: #64748b; font-size: 0.76rem; font-weight: 750; text-transform: uppercase; letter-spacing: 0.04em; }
.history-table td { padding: 15px 14px; border-bottom: 1px solid #f1f5f9; color: #475569; font-size: 0.88rem; vertical-align: top; }
.history-table tbody tr:last-child td { border-bottom: 0; }
.type-cell { color: #0f172a !important; font-weight: 700; }
.record-status { background: #dcfce7; color: #166534; text-transform: capitalize; }
.record-status.pending { background: #fef3c7; color: #92400e; }
.record-status.cancelled, .record-status.rejected { background: #fee2e2; color: #991b1b; }

.empty-state { display: flex; flex-direction: column; align-items: center; padding: 54px 20px; text-align: center; }
.empty-icon { display: grid; width: 54px; height: 54px; place-items: center; margin-bottom: 14px; border-radius: 50%; background: #f1f5f9; color: #64748b; font-size: 1.2rem; }
.empty-state h3 { margin: 0; font-size: 1rem; }
.empty-state p { max-width: 440px; margin: 8px 0 0; color: #64748b; font-size: 0.88rem; line-height: 1.55; }
.empty-state .back-button { margin-top: 18px; }

#app-viewport.dark-theme .beneficiary-portal { color: #f8fafc; }
#app-viewport.dark-theme .eyebrow { color: #4ade80; }
#app-viewport.dark-theme .heading-copy,
#app-viewport.dark-theme .card-heading p,
#app-viewport.dark-theme .table-heading p,
#app-viewport.dark-theme .history-content p { color: #94a3b8; }
#app-viewport.dark-theme .portal-card { border-color: #334155; background: #0f172a; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.16); }
#app-viewport.dark-theme .profile-icon { background: #123b2a; color: #4ade80; }
#app-viewport.dark-theme .assistance-icon { background: #172554; color: #93c5fd; }
#app-viewport.dark-theme .link-notice { border-color: #854d0e; background: #422006; color: #fde68a; }
#app-viewport.dark-theme .profile-details,
#app-viewport.dark-theme .history-footer,
#app-viewport.dark-theme .history-table th { border-color: #334155; }
#app-viewport.dark-theme .detail-item dt,
#app-viewport.dark-theme .history-footer,
#app-viewport.dark-theme .history-table th,
#app-viewport.dark-theme .history-table td { color: #94a3b8; }
#app-viewport.dark-theme .detail-item dd,
#app-viewport.dark-theme .history-count,
#app-viewport.dark-theme .type-cell { color: #f8fafc !important; }
#app-viewport.dark-theme .history-table td { border-bottom-color: #1e293b; }
#app-viewport.dark-theme .back-button { border-color: #475569; background: #1e293b; color: #e2e8f0; }
#app-viewport.dark-theme .record-count { background: #1e293b; color: #cbd5e1; }
#app-viewport.dark-theme .empty-icon { background: #1e293b; color: #94a3b8; }
#app-viewport.dark-theme .empty-state p { color: #94a3b8; }
#app-viewport.dark-theme .view-link { color: #4ade80; }
#app-viewport.dark-theme .history-card:hover { border-color: #22c55e; }

@media (max-width: 850px) {
  .portal-grid { grid-template-columns: 1fr; }
}

@media (max-width: 600px) {
  .portal-heading { align-items: flex-start; flex-direction: column; }
  .profile-card, .history-card, .history-panel { padding: 18px; }
  .profile-details { grid-template-columns: 1fr; }
  .table-heading { align-items: flex-start; flex-direction: column; }
  .history-table { min-width: 620px; }
}
</style>
