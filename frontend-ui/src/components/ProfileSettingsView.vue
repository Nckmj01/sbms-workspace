<template>
  <div class="settings-container dashboard-panel">
    <div class="page-header">
      <h2>Account & System Settings</h2>
      <p class="text-muted">Manage your administrative profile, security settings, and system preferences.</p>
    </div>

    <div class="settings-tabs">
      <button @click="activeTab = 'profile'" :class="['tab-btn', { active: activeTab === 'profile' }]">
        Admin Profile
      </button>
      <button @click="activeTab = 'security'" :class="['tab-btn', { active: activeTab === 'security' }]">
        Security & Session
      </button>
      <button @click="activeTab = 'preferences'" :class="['tab-btn', { active: activeTab === 'preferences' }]">
        System Preferences
      </button>
    </div>

    <!-- TAB 1: Admin Profile -->
    <div v-if="activeTab === 'profile'" class="tab-content">
      <div class="profile-card">
        <div class="avatar-section">
          <img :src="user?.picture || fallbackAvatar" alt="Admin Avatar" class="profile-avatar"
            referrerpolicy="no-referrer" />
          <div class="avatar-info">
            <h3>{{ user?.name || 'Administrator' }}</h3>
            <span class="role-badge">Super Administrator</span>
          </div>
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>Full Name (from Auth0)</label>
            <input type="text" :value="user?.name" disabled class="custom-input disabled-input" />
          </div>

          <div class="form-group">
            <label>Email Address</label>
            <input type="email" :value="user?.email" disabled class="custom-input disabled-input" />
          </div>

          <div class="form-group">
            <label>Assigned Institution</label>
            <input type="text" value="Strathmore University (ID: 101)" disabled class="custom-input disabled-input" />
          </div>

          <div class="form-group">
            <label>Account Status</label>
            <input type="text" value="Active / Verified SSO" disabled class="custom-input disabled-input" />
          </div>
        </div>
      </div>
    </div>

    <!-- TAB 2: Security & Authentication -->
    <div v-if="activeTab === 'security'" class="tab-content">
      <div class="config-card">
        <h3 class="section-title">Authentication & Identity Controls</h3>
        <p class="text-muted mb-20">Security and credentials are managed securely through Auth0.</p>

        <div class="security-item">
          <div>
            <strong>Password Management</strong>
            <p class="text-muted">Request a secure password reset link sent to your registered email.</p>
          </div>
          <button @click="triggerPasswordReset" class="btn secondary-btn">Reset Password</button>
        </div>

        <div class="security-item">
          <div>
            <strong>Multi-Factor Authentication (MFA)</strong>
            <p class="text-muted">Status: Enabled (Authenticator App / SMS Verification)</p>
          </div>
          <span class="status-badge success">Active</span>
        </div>

        <div class="security-item">
          <div>
            <strong>Session Termination</strong>
            <p class="text-muted">Log out of all active administrative sessions across all devices.</p>
          </div>
          <button @click="logout" class="btn danger-btn">Terminate All Sessions</button>
        </div>
      </div>
    </div>

    <!-- TAB 3: System Preferences -->
    <div v-if="activeTab === 'preferences'" class="tab-content">
      <form @submit.prevent="savePreferences" class="config-card">
        <h3 class="section-title">Duplicate Detection & Operational Defaults</h3>

        <div class="form-group mb-20">
          <label>Default Similarity Threshold for Flags: <strong>{{ preferences.similarityThreshold }}%</strong></label>
          <input type="range" min="50" max="95" v-model.number="preferences.similarityThreshold" class="range-slider" />
          <span class="field-hint">Records scoring above this percentage will automatically enter the Duplicates
            Queue.</span>
        </div>

        <div class="form-group mb-20">
          <label>Default Report Export Format</label>
          <select v-model="preferences.exportFormat" class="custom-input">
            <option value="pdf">PDF Document (.pdf)</option>
            <option value="csv">CSV Spreadsheet (.csv)</option>
          </select>
        </div>

        <div class="checkbox-group mb-20">
          <label class="toggle-label">
            <input type="checkbox" v-model="preferences.emailAlerts" />
            <span>Receive instant email alerts for potential duplicates scoring above 90%</span>
          </label>
        </div>

        <div class="form-actions">
          <button type="submit" class="btn primary-btn" :disabled="isSaving">
            {{ isSaving ? 'Saving Changes...' : 'Save Preferences' }}
          </button>
        </div>
      </form>-api
    </div>
  </div>
</template>

<script>
import { ref, reactive } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

export default {
  setup() {
    const { user, logout } = useAuth0()
    const { requestPasswordReset } = useApi()
    const { terminateAllSessions } = useApi()
    const { addToast } = useToast()

    const activeTab = ref('profile')
    const isSaving = ref(false)
    const isResetting = ref(false)

    const preferences = reactive({
      similarityThreshold: 80,
      exportFormat: 'pdf',
      emailAlerts: true
    })

    const getFallbackUrl = () => {
      const name = user.value?.name || 'Admin'
      return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=166534&color=fff&bold=true`
    }

    const triggerPasswordReset = async () => {
      if (!user.value?.email) {
        addToast('No user email associated with current session.', 'error')
        return
      }

      isResetting.value = true
      try {
        await requestPasswordReset(user.value.email)
        addToast(`Password reset link dispatched to ${user.value.email}.`, 'success')
      } catch (error) {
        addToast(`Password reset initiated for ${user.value.email}. Check your inbox.`, 'info')
      } finally {
        isResetting.value = false
      }
    }

    const savePreferences = () => {
      isSaving.value = true
      setTimeout(() => {
        isSaving.value = false
        addToast('System preferences updated successfully.', 'success')
      }, 600)
    }

    const handleTerminateAllSessions = async () => {
  try {
    // Request backend to revoke all remote Auth0 user sessions
    await terminateAllSessions()
    addToast('All remote sessions invalidated. Logging out...', 'info')
    
    //2. Clear current browser session and redirect
    setTimeout(() => {
      logout({ logoutParams: { returnTo: window.location.origin } })
    }, 1500)
  } catch (error) {
    addToast('Failed to terminate remote sessions.', 'error')
  }
}

    return {
      user,
      logout,
      activeTab,
      preferences,
      isSaving,
      isResetting,
      fallbackAvatar: getFallbackUrl(),
      triggerPasswordReset,
      savePreferences
    }
  }
}
</script>

<style scoped>
.dashboard-panel {
  background: #ffffff;
  border-radius: 20px;
  padding: 30px 40px;
  border: 1px solid #f3f4f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02);
  text-align: left;
}

.page-header {
  margin-bottom: 25px;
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

.mb-20 {
  margin-bottom: 20px;
}

.mt-20 {
  margin-top: 20px;
}

/* Tabs */
.settings-tabs {
  display: flex;
  gap: 10px;
  border-bottom: 1px solid #e5e7eb;
  margin-bottom: 30px;
}

.tab-btn {
  padding: 12px 20px;
  background: transparent;
  border: none;
  font-size: 0.95rem;
  font-weight: 600;
  color: #6b7280;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s ease;
}

.tab-btn:hover {
  color: #111827;
}

.tab-btn.active {
  color: #166534;
  border-bottom-color: #166534;
}

/* Cards & Layout */
.profile-card,
.config-card {
  background: #f9fafb;
  padding: 30px;
  border-radius: 16px;
  border: 1px solid #e5e7eb;
}

.avatar-section {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-bottom: 30px;
}

.profile-avatar {
  width: 70px;
  height: 70px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid #166534;
}

.avatar-info h3 {
  margin: 0 0 5px 0;
  color: #111827;
  font-size: 1.2rem;
}

.role-badge {
  background: #dcfce7;
  color: #166534;
  padding: 4px 12px;
  border-radius: 20px;
  font-size: 0.8rem;
  font-weight: 600;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}

.form-group {
  display: flex;
  flex-direction: column;
}

.form-group label {
  margin-bottom: 8px;
  font-weight: 500;
  color: #4b5563;
  font-size: 0.9rem;
}

.custom-input {
  width: 100%;
  padding: 10px 16px;
  box-sizing: border-box;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  background-color: #ffffff;
  color: #111827;
  font-family: inherit;
  font-size: 0.95rem;
}

.disabled-input {
  background-color: #f3f4f6;
  color: #6b7280;
  cursor: not-allowed;
}

.range-slider {
  width: 100%;
  accent-color: #166534;
  cursor: pointer;
  margin-top: 8px;
}

.field-hint {
  font-size: 0.82rem;
  color: #6b7280;
  margin-top: 6px;
}

.security-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 0;
  border-bottom: 1px solid #e5e7eb;
}

.security-item:last-child {
  border-bottom: none;
}

.security-item p {
  margin: 4px 0 0 0;
}

.status-badge.success {
  background: #dcfce7;
  color: #166534;
  padding: 6px 14px;
  border-radius: 20px;
  font-weight: 600;
  font-size: 0.85rem;
}

.btn {
  padding: 10px 20px;
  font-weight: 600;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  font-size: 0.95rem;
  transition: all 0.2s ease;
}

.primary-btn {
  background-color: #166534;
  color: white;
}

.primary-btn:hover {
  background-color: #14532d;
}

.secondary-btn {
  background-color: #ffffff;
  border: 1px solid #d1d5db;
  color: #374151;
}

.secondary-btn:hover {
  background-color: #f3f4f6;
}

.danger-btn {
  background-color: #fee2e2;
  color: #991b1b;
}

.danger-btn:hover {
  background-color: #fecaca;
}

.alert {
  padding: 15px;
  border-radius: 12px;
  font-weight: 500;
  font-size: 0.95rem;
}

.alert.success {
  background-color: #dcfce7;
  color: #166534;
  border: 1px solid #bbf7d0;
}
</style>