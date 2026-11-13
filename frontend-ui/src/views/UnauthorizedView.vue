<template>
  <div class="unauthorized-container dashboard-panel">
    <div class="unauthorized-content">
      <!-- Pending Approval State -->
      <template v-if="isPending">
        <div class="icon-wrapper warning-bg">
          <font-awesome-icon icon="clock" class="icon warning-icon" />
        </div>
        <h2>Account Pending Approval</h2>
        <p class="description">
          Your account has been registered with TriageFlow. However, an operational role has not yet been assigned to your profile by an administrator.
        </p>

        <div class="status-card">
          <div class="status-row">
            <span class="status-label">User Account:</span>
            <span class="status-value">{{ userEmail }}</span>
          </div>
          <div class="status-row">
            <span class="status-label">Current Status:</span>
            <span class="badge pending-badge">Pending Administrator Review</span>
          </div>
        </div>

        <p class="info-note">
          Please contact your System Administrator to assign your operational privileges (e.g., <em>Registration Officer</em>, <em>Institution Admin</em>, or <em>Emergency Response Officer</em>).
        </p>
      </template>

      <!-- Standard Access Denied State -->
      <template v-else>
        <div class="icon-wrapper danger-bg">
          <font-awesome-icon icon="shield-halved" class="icon danger-icon" />
        </div>
        <h2>Access Restricted</h2>
        <p class="description">
          You do not have the required role permissions to access this specific module.
        </p>
      </template>

      <div class="actions">
        <button v-if="isPending" @click="handleRefresh" :disabled="isChecking" class="btn secondary-btn">
          <span v-if="isChecking">Refreshing Permissions...</span>
          <span v-else>Check Status Again</span>
        </button>
        <button v-else @click="returnToHome" class="btn primary-btn">
          Return to Workspace
        </button>
        <button @click="handleLogout" class="btn outline-btn">
          Sign Out
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import { useRouter } from 'vue-router'

const auth0 = useAuth0()
const router = useRouter()
const isChecking = ref(false)

const userEmail = computed(() => auth0.user.value?.email || 'N/A')
const userRoles = computed(() => auth0.user.value?.['https://sbms.org/roles'] || [])

const isPending = computed(() => {
  return userRoles.value.includes('Pending Approval') || userRoles.value.length === 0
})

const returnToHome = () => {
  const roles = userRoles.value
  if (roles.includes('Registration Officer')) {
    router.push('/register')
  } else if (roles.includes('Emergency Response Officer')) {
    router.push('/geographical-overview')
  } else if (roles.includes('Institution Admin')) {
    router.push('/beneficiaries')
  } else {
    router.push('/dashboard')
  }
}

const handleRefresh = async () => {
  isChecking.value = true
  try {
    await auth0.getAccessTokenSilently({
      authorizationParams: { ignoreCache: true }
    })
    const freshUser = await auth0.user.value
    const updatedRoles = freshUser ? freshUser['https://sbms.org/roles'] || [] : []

    if (updatedRoles.length > 0 && !updatedRoles.includes('Pending Approval')) {
      returnToHome()
    } else {
      window.location.reload()
    }
  } catch (error) {
    console.warn("Silent token refresh fallback:", error)
    window.location.reload()
  } finally {
    isChecking.value = false
  }
}

const handleLogout = () => {
  auth0.logout({
    logoutParams: { returnTo: window.location.origin }
  })
}
</script>

<style scoped>
.dashboard-panel {
  background: #ffffff;
  border-radius: 20px;
  padding: 60px 40px;
  border: 1px solid #f3f4f6;
  box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02);
  text-align: center;
  box-sizing: border-box;
  width: 100%;
  min-height: 480px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.unauthorized-content {
  max-width: 520px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.icon-wrapper {
  width: 76px;
  height: 76px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 24px;
}

.warning-bg { background-color: #fef3c7; }
.warning-icon { font-size: 2.2rem; color: #d97706; }
.danger-bg { background-color: #fee2e2; }
.danger-icon { font-size: 2.2rem; color: #dc2626; }

h2 { font-size: 1.65rem; font-weight: 700; color: #111827; margin: 0 0 12px 0; }
.description { color: #4b5563; font-size: 0.95rem; line-height: 1.6; margin: 0 0 24px 0; }

.status-card {
  width: 100%;
  background-color: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
}

.status-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.88rem; }
.status-label { color: #6b7280; font-weight: 500; }
.status-value { color: #111827; font-weight: 600; }
.badge { padding: 4px 10px; border-radius: 20px; font-size: 0.78rem; font-weight: 600; }
.pending-badge { background-color: #fffbeb; color: #b45309; border: 1px solid #fde68a; }

.info-note { font-size: 0.85rem; color: #6b7280; line-height: 1.5; margin: 0 0 28px 0; }
.actions { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; }

.btn {
  padding: 10px 22px;
  font-weight: 600;
  border-radius: 8px;
  text-decoration: none;
  font-size: 0.9rem;
  cursor: pointer;
  border: none;
  transition: all 0.2s ease;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.primary-btn { background-color: #166534; color: #ffffff; }
.primary-btn:hover { background-color: #14532d; }
.secondary-btn { background-color: #2563eb; color: #ffffff; }
.secondary-btn:hover { background-color: #1d4ed8; }
.outline-btn { background-color: transparent; border: 1px solid #d1d5db; color: #374151; }
.outline-btn:hover { background-color: #f3f4f6; }

#app-viewport.dark-theme .dashboard-panel { background-color: #1e293b !important; border-color: #334155 !important; }
#app-viewport.dark-theme h2 { color: #f8fafc !important; }
#app-viewport.dark-theme .description, #app-viewport.dark-theme .info-note { color: #cbd5e1 !important; }
#app-viewport.dark-theme .status-card { background-color: #0f172a !important; border-color: #334155 !important; }
#app-viewport.dark-theme .status-label { color: #94a3b8 !important; }
#app-viewport.dark-theme .status-value { color: #f8fafc !important; }
#app-viewport.dark-theme .outline-btn { border-color: #475569 !important; color: #cbd5e1 !important; }
#app-viewport.dark-theme .outline-btn:hover { background-color: #334155 !important; }
</style>
