<template>
  <main class="settings-page">
    <header class="page-header">
      <h2>Profile &amp; Settings</h2>
      <p>Manage your account details, sign-in security, and duplicate queue defaults.</p>
    </header>

    <section class="settings-panel">
      <nav class="settings-tabs" aria-label="Profile settings">
        <button v-for="tab in tabs" :key="tab.id" type="button" class="tab-btn"
          :class="{ active: activeTab === tab.id }" :aria-selected="activeTab === tab.id" role="tab"
          @click="activeTab = tab.id">{{ tab.label }}</button>
      </nav>

      <section v-if="activeTab === 'profile'" class="tab-content" role="tabpanel">
        <div class="profile-heading">
          <div class="avatar-fallback" aria-hidden="true">{{ initials }}</div>
          <div>
            <h3>{{ user?.name || 'Account profile' }}</h3>
            <div class="role-list">
              <span v-for="role in roles" :key="role" class="role-badge">{{ role }}</span>
              <span v-if="!roles.length" class="role-badge muted-badge">No role assigned</span>
            </div>
          </div>
        </div>
        <div class="form-grid">
          <div class="form-group"><label for="profile-name">Full name</label><input id="profile-name" :value="user?.name || 'Not provided'" disabled class="custom-input" /></div>
          <div class="form-group"><label for="profile-email">Email address</label><input id="profile-email" :value="user?.email || 'Not provided'" disabled class="custom-input" /></div>
          <div v-if="institution && !roles.includes('System Admin')" class="form-group"><label for="profile-institution">Assigned institution</label><input id="profile-institution" :value="institution" disabled class="custom-input" /></div>
          <div class="form-group"><label for="profile-status">Email verification</label><input id="profile-status" :value="user?.email_verified === true ? 'Verified' : user?.email_verified === false ? 'Not verified' : 'Not reported by identity provider'" disabled class="custom-input" /></div>
        </div>
      </section>

      <section v-else-if="activeTab === 'security'" class="tab-content" role="tabpanel">
        <div class="config-card">
          <h3>Sign-in security</h3>
          <div class="security-item">
            <div><strong>Password reset</strong><p>Send a reset link if this account uses the configured Auth0 database connection.</p></div>
            <button type="button" class="btn secondary-btn" :disabled="isResetting || !user?.email" @click="triggerPasswordReset">{{ isResetting ? 'Sending…' : 'Send reset link' }}</button>
          </div>
          <div class="security-item"><div><strong>Multi-factor authentication</strong><p>MFA status is managed by Auth0 and is not included in this profile.</p></div><span class="status-badge">Managed by Auth0</span></div>
          <div class="security-item"><div><strong>Current session</strong><p>Sign out of this device using Auth0.</p></div><button type="button" class="btn danger-btn" @click="signOut">Sign out</button></div>
        </div>
      </section>

      <section v-else class="tab-content" role="tabpanel">
        <form class="config-card" @submit.prevent="savePreferences">
          <h3>Duplicate queue defaults</h3>
          <p class="help-text">Choose the initial similarity filter shown when you open the duplicate queue.</p>
          <div class="form-group"><label for="threshold">Default similarity threshold</label>
            <select id="threshold" v-model="preferences.defaultDuplicateThreshold" class="custom-input">
              <option value="all">All similarity scores</option><option value="80">Above 80%</option><option value="90">Above 90%</option>
            </select>
          </div>
          <div class="form-actions"><button type="submit" class="btn primary-btn" :disabled="isSaving">{{ isSaving ? 'Saving…' : 'Save preferences' }}</button></div>
        </form>
      </section>
    </section>
  </main>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { useToast } from '../composables/useToast'
import { loadUserPreferences, saveUserPreferences as persistPreferences } from '../composables/useUserPreferences'

const { user, logout } = useAuth0()
const { addToast } = useToast()
const activeTab = ref('profile')
const isSaving = ref(false)
const isResetting = ref(false)
const tabs = [
  { id: 'profile', label: 'Profile' },
  { id: 'security', label: 'Security' },
  { id: 'preferences', label: 'Preferences' }
]
const preferences = reactive(loadUserPreferences())
const roles = computed(() => {
  const claims = user.value?.['https://sbms.org/roles'] ?? user.value?.roles ?? []
  return (Array.isArray(claims) ? claims : [claims]).filter(Boolean).map(String)
})
const institution = computed(() => user.value?.['https://sbms.org/institution'] || user.value?.['https://sbms.org/institution_name'] || user.value?.institution || '')
const initials = computed(() => (user.value?.name || user.value?.email || 'U').split(/[\s@]+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join(''))

const triggerPasswordReset = async () => {
  const domain = import.meta.env.VITE_AUTH0_DOMAIN || 'dev-pontlaifk12m6bqz.us.auth0.com'
  const clientId = import.meta.env.VITE_AUTH0_CLIENT_ID || 'koMqrpNIKDOjCeFIg7bdUNM3fYRVidIV'
  const connection = import.meta.env.VITE_AUTH0_DB_CONNECTION || 'Username-Password-Authentication'
  if (!domain || !clientId || !user.value?.email) {
    addToast('Password reset is not configured for this account.', 'error')
    return
  }
  isResetting.value = true
  try {
    const response = await fetch(`https://${domain}/dbconnections/change_password`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: clientId, email: user.value.email, connection })
    })
    const responseText = await response.text()
    if (!response.ok) {
      let detail = responseText
      try {
        const body = JSON.parse(responseText)
        detail = body.error_description || body.message || body.error || responseText
      } catch { /* Auth0 may return plain text. */ }
      throw new Error(detail || `Auth0 returned ${response.status}`)
    }
    addToast('If this account uses the configured database connection, a password reset email is on its way.', 'success')
  } catch (error) {
    console.error('Password reset request failed:', error)
    const detail = error.message || ''
    const reason = detail.toLowerCase().includes('failed to fetch')
      ? 'Auth0 could not be reached from this site. Check the browser console and Auth0 tenant settings.'
      : detail.toLowerCase().includes('connection is not supported')
        ? 'This account is not using an Auth0 database connection. Reset the password with its identity provider.'
        : detail
          ? `Auth0 says: ${detail}`
          : 'Check the configured database connection and Auth0 password reset settings.'
    addToast(`Could not request a password reset. ${reason}`, 'error')
  } finally {
    isResetting.value = false
  }
}

const signOut = () => logout({ logoutParams: { returnTo: window.location.origin } })
const savePreferences = () => {
  isSaving.value = true
  try {
    Object.assign(preferences, persistPreferences(preferences))
    addToast('Preferences saved.', 'success')
  } catch (error) {
    addToast('Could not save preferences in this browser.', 'error')
  } finally {
    isSaving.value = false
  }
}
</script>

<style scoped>
.settings-page { width: 100%; color: #0f172a; }
.page-header { margin: 0 0 20px; }
.page-header h2 { margin: 0 0 5px; font-size: 1.55rem; color: #0f172a; }
.page-header p, .help-text { margin: 0; color: #64748b; }
.settings-panel { background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 22px; box-shadow: 0 4px 14px rgba(15,23,42,.05); }
.settings-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 22px; border-bottom: 1px solid #e2e8f0; }
.tab-btn { padding: 11px 16px; color: #64748b; background: transparent; border: 0; border-bottom: 2px solid transparent; font: inherit; font-weight: 650; cursor: pointer; }
.tab-btn.active { color: #166534; border-bottom-color: #166534; }
.profile-heading { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; }
.profile-heading h3 { margin: 0 0 8px; }
.avatar-fallback { display: grid; place-items: center; width: 62px; height: 62px; border-radius: 50%; background: #dcfce7; color: #166534; font-weight: 800; font-size: 1.2rem; }
.role-list { display: flex; flex-wrap: wrap; gap: 6px; }
.role-badge, .status-badge { display: inline-flex; padding: 4px 10px; border-radius: 999px; background: #dcfce7; color: #166534; font-size: .8rem; font-weight: 650; }
.muted-badge, .status-badge { background: #f1f5f9; color: #475569; }
.form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.form-group { display: flex; flex-direction: column; gap: 7px; }
.form-group label { color: #475569; font-size: .9rem; font-weight: 600; }
.custom-input { width: 100%; padding: 10px 12px; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 9px; background: #fff; color: #0f172a; font: inherit; }
.custom-input:disabled { background: #f8fafc; color: #64748b; }
.config-card { padding: 20px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; }
.config-card h3 { margin: 0 0 8px; }
.security-item { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 17px 0; border-bottom: 1px solid #e2e8f0; }
.security-item:last-child { border-bottom: 0; }
.security-item p { margin: 5px 0 0; color: #64748b; font-size: .9rem; }
.btn { padding: 9px 14px; border: 0; border-radius: 8px; font: inherit; font-weight: 650; cursor: pointer; white-space: nowrap; }
.btn:disabled { opacity: .6; cursor: wait; }
.primary-btn { background: #166534; color: #fff; }
.secondary-btn { background: #fff; border: 1px solid #cbd5e1; color: #334155; }
.danger-btn { background: #fee2e2; color: #991b1b; }
.form-actions { display: flex; justify-content: flex-end; margin-top: 18px; }
#app-viewport.dark-theme .settings-panel, .dark .settings-panel { background: #0f172a; border-color: rgba(255,255,255,.1); }
#app-viewport.dark-theme .settings-page, .dark .settings-page { color: #e2e8f0; }
#app-viewport.dark-theme .page-header h2, .dark .page-header h2, #app-viewport.dark-theme .profile-heading h3, .dark .profile-heading h3 { color: #f8fafc; }
#app-viewport.dark-theme .config-card, .dark .config-card { background: #111c30; border-color: rgba(255,255,255,.1); color: #e2e8f0; }
#app-viewport.dark-theme .config-card h3, .dark .config-card h3, #app-viewport.dark-theme .security-item strong, .dark .security-item strong { color: #f8fafc; }
#app-viewport.dark-theme .settings-tabs, .dark .settings-tabs, #app-viewport.dark-theme .security-item, .dark .security-item { border-color: #334155; }
#app-viewport.dark-theme .tab-btn, .dark .tab-btn { color: #94a3b8; }
#app-viewport.dark-theme .tab-btn:hover, .dark .tab-btn:hover { color: #f8fafc; }
#app-viewport.dark-theme .form-group label, .dark .form-group label { color: #cbd5e1; }
#app-viewport.dark-theme .page-header p, .dark .page-header p, #app-viewport.dark-theme .help-text, .dark .help-text, #app-viewport.dark-theme .security-item p, .dark .security-item p { color: #94a3b8; }
#app-viewport.dark-theme .custom-input, .dark .custom-input { background: #0f172a; color: #e2e8f0; border-color: #334155; }
#app-viewport.dark-theme .tab-btn.active, .dark .tab-btn.active { color: #4ade80; border-color: #4ade80; }
@media (max-width: 640px) { .settings-panel { padding: 14px; } .form-grid { grid-template-columns: 1fr; } .security-item { align-items: flex-start; flex-direction: column; } }
</style>
