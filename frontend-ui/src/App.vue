<template>
  <!-- Loading State -->
  <div v-if="isLoading" class="loading-state">
    <div class="spinner"></div>
    <p>Loading...</p>
  </div>

  <div id="app-viewport" :class="{ 'dark-theme': isDarkMode }" v-else>
    <div class="dashboard-window" v-if="isAuthenticated">
      <aside :class="['sidebar', { 'collapsed': isCollapsed }]">
        <div class="sidebar-header">
          <div class="nav-brand" v-if="!isCollapsed">
            <img :src="logoSrc" alt="SBMS Logo" class="brand-logo" />
            <h1>SBMS</h1>
          </div>
          <button @click="isCollapsed = !isCollapsed" class="collapse-toggle-btn"
            :title="isCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'">
            <font-awesome-icon :icon="isCollapsed ? 'chevron-right' : 'chevron-left'" />
          </button>
        </div>

        <!-- Primary Menu -->
        <p class="menu-label" v-if="!isCollapsed">MENU</p>
        <nav class="sidebar-nav">
          <router-link to="/" class="nav-item" title="Register Beneficiary">
            <font-awesome-icon icon="user-plus" class="nav-icon" />
            <span v-if="!isCollapsed">Register</span>
          </router-link>
          <router-link to="/beneficiaries" class="nav-item" title="Beneficiary Directory">
            <font-awesome-icon icon="address-book" class="nav-icon" />
            <span v-if="!isCollapsed">Directory</span>
          </router-link>
          <router-link to="/institutions" class="nav-item" title="Institution Management">
            <font-awesome-icon icon="building-columns" class="nav-icon" />
            <span v-if="!isCollapsed">Institutions</span>
          </router-link>
          <router-link to="/geographical-overview" class="nav-item" title="Geography & Risk">
            <font-awesome-icon icon="map" class="nav-icon" />
            <span v-if="!isCollapsed">Geography & Risk</span>
          </router-link>
          <router-link to="/vulnerabilities" class="nav-item" title="Vulnerability Management">
            <font-awesome-icon icon="exclamation-triangle" class="nav-icon" />
            <span v-if="!isCollapsed">Vulnerabilities</span>
          </router-link>
          <router-link to="/assistance-tracking" class="nav-item" title="Assistance Tracking">
            <font-awesome-icon icon="hand-holding-dollar" class="nav-icon" />
            <span v-if="!isCollapsed">Assistance</span>
          </router-link>
          <router-link to="/duplicates" class="nav-item" title="Duplicates Queue">
            <font-awesome-icon icon="copy" class="nav-icon" />
            <span v-if="!isCollapsed">Duplicates</span>
          </router-link>
          <router-link to="/reports" class="nav-item" title="Analytics & Reports">
            <font-awesome-icon icon="chart-column" class="nav-icon" />
            <span v-if="!isCollapsed">Analytics</span>
          </router-link>
        </nav>

        <!-- General Section -->
        <p class="menu-label" v-if="!isCollapsed">GENERAL</p>
        <nav class="sidebar-nav">
          <router-link to="/settings" class="nav-item" title="Settings">
            <font-awesome-icon icon="gear" class="nav-icon" />
            <span v-if="!isCollapsed">Settings</span>
          </router-link>
          <button @click="logout" class="nav-item logout-btn" title="Logout">
            <font-awesome-icon icon="arrow-right-from-bracket" class="nav-icon" />
            <span v-if="!isCollapsed">Logout</span>
          </button>
        </nav>

        <div class="sidebar-footer">
          <!-- Horizontal Segmented Theme Toggle (Expanded Sidebar) -->
          <div class="theme-switcher-horizontal" v-if="!isCollapsed">
            <button :class="['theme-opt-btn', { active: !isDarkMode }]" @click="isDarkMode = false" title="Light Mode">
              <font-awesome-icon icon="sun" class="toggle-btn-icon" /> Light
            </button>
            <button :class="['theme-opt-btn', { active: isDarkMode }]" @click="isDarkMode = true" title="Dark Mode">
              <font-awesome-icon icon="moon" class="toggle-btn-icon" /> Dark
            </button>
          </div>

          <!-- Compact Icon Toggle (Collapsed Sidebar) -->
          <button v-else class="compact-theme-btn" @click="isDarkMode = !isDarkMode"
            :title="isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'">
            <font-awesome-icon :icon="isDarkMode ? 'sun' : 'moon'" />
          </button>

          <!-- Clean User Profile Card -->
          <div class="user-profile" v-if="user" :title="user.name">
            <img :src="user.picture || fallbackAvatar" alt="Avatar" class="avatar" referrerpolicy="no-referrer"
              @error="handleImageError" />
            <div class="user-info" v-if="!isCollapsed">
              <span class="user-name">{{ user.name }}</span>
              <span class="user-email">{{ user.email }}</span>
            </div>
          </div>
        </div>
      </aside>

      <!-- Main Workspace -->
      <main class="main-content">
        <!-- Dynamic Page View -->
        <div class="router-view-container">
          <router-view />
        </div>
      </main>

    </div>

    <!-- Unauthenticated State -->
    <div class="locked-window" v-else>
      <div class="nav-brand-locked">
        <img :src="logoSrc" alt="SBMS Logo" class="brand-logo" />
        <h1>SBMS Administration</h1>
      </div>
      <p>Please log in with your administrative credentials.</p>
      <button @click="login" class="btn primary-btn">Administrator Login</button>
    </div>
    <ToastNotification />

  </div>
</template>

<script>
import ToastNotification from './components/ToastNotification.vue'
import { ref } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'
import logoSrc from './assets/logo.png'

export default {
  components: {
    ToastNotification
  },
  setup() {
    const { loginWithRedirect, logout, isAuthenticated, isLoading, user } = useAuth0()

    const isCollapsed = ref(false)
    const isDarkMode = ref(false)

    const getFallbackUrl = () => {
      const name = user.value?.name || user.value?.email || 'Admin'
      return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=166534&color=fff&bold=true`
    }

    const handleImageError = (event) => {
      event.target.src = getFallbackUrl()
    }

    return {
      login: () => loginWithRedirect(),
      logout: () => logout({ logoutParams: { returnTo: window.location.origin } }),
      isAuthenticated,
      isLoading,
      user,
      logoSrc,
      isCollapsed,
      isDarkMode,
      fallbackAvatar: getFallbackUrl(),
      handleImageError
    }
  }
}
</script>

<style src="./assets/Appstyle.css"></style>
<style scoped src="./assets/AppStyleScoped.css"></style>