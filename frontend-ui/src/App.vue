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
          <router-link to="/" class="nav-item" title="Dashboard">
            <font-awesome-icon icon="house" class="nav-icon" />
            <span v-if="!isCollapsed">Dashboard</span>
          </router-link>
          <router-link to="/register" class="nav-item" title="Register Beneficiary">
            <font-awesome-icon icon="user-plus" class="nav-icon" />
            <span v-if="!isCollapsed">Register</span>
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
        <header class="content-header">
          <!-- Empty header space (Search bar removed for context-specific view search) -->
          <div class="header-spacer"></div>

          <div class="header-actions" v-if="user">
            <button class="icon-btn" title="Notifications">
              <font-awesome-icon icon="bell" />
            </button>
          </div>
        </header>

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

<style>
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

body {
  margin: 0;
  padding: 0;
  font-family: 'Inter', sans-serif;
  background-color: #e5e7eb;
  color: #1f2937;
  transition: background-color 0.3s ease, color 0.3s ease;
}

* {
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 #f1f5f9;
}

#app-viewport.dark-theme * {
  scrollbar-color: #334155 #0f172a;
}

::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-track {
  background: #f1f5f9;
  border-radius: 4px;
}

::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 4px;
  transition: background 0.2s ease;
}

::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

/* Dark Theme WebKit Scrollbar Overrides */
#app-viewport.dark-theme ::-webkit-scrollbar-track {
  background: #0f172a;
}

#app-viewport.dark-theme ::-webkit-scrollbar-thumb {
  background: #334155;
}

#app-viewport.dark-theme ::-webkit-scrollbar-thumb:hover {
  background: #475569;
}


/* 1. Deepest Layer: Outer Viewport Canvas */
#app-viewport.dark-theme {
  background-color: #090d16 !important;
  color: #f8fafc;
}

/* 2. Middle Layer: Floating Dashboard Container */
#app-viewport.dark-theme .dashboard-window {
  background-color: #1e293b !important;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
}

/* 3. Distinct Left Sidebar (Darker than main content, distinct from outer canvas) */
#app-viewport.dark-theme .sidebar {
  background-color: #0f172a !important;
  border-right: 1px solid #1e293b !important;
}

/* 4. Main Workspace Canvas */
#app-viewport.dark-theme .main-content {
  background-color: #1e293b !important;
}

/* 5. Inner Content Panels & Cards */
#app-viewport.dark-theme .dashboard-panel,
#app-viewport.dark-theme .form-card,
#app-viewport.dark-theme .config-card,
#app-viewport.dark-theme .profile-card,
#app-viewport.dark-theme .control-bar,
#app-viewport.dark-theme .record-box,
#app-viewport.dark-theme .metric-card:not(.primary-card) {
  background-color: #0f172a !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
}

/* Form Inputs & Select Controls */
#app-viewport.dark-theme input,
#app-viewport.dark-theme select,
#app-viewport.dark-theme .custom-input,
#app-viewport.dark-theme .custom-select {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #f8fafc !important;
}

#app-viewport.dark-theme input:focus,
#app-viewport.dark-theme select:focus,
#app-viewport.dark-theme .custom-input:focus,
#app-viewport.dark-theme .custom-select:focus {
  border-color: #4ade80 !important;
  box-shadow: 0 0 0 3px rgba(74, 222, 128, 0.15) !important;
}

#app-viewport.dark-theme .disabled-input {
  background-color: #0f172a !important;
  color: #64748b !important;
  border-color: #1e293b !important;
}

/* Toast Notifications */
#app-viewport.dark-theme .toast-card {
  background-color: #121316 !important;
  color: #f8fafc !important;
  border-color: #27272a !important;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.7), 0 8px 10px -6px rgba(0, 0, 0, 0.5) !important;
}

#app-viewport.dark-theme .toast-title {
  color: #f8fafc !important;
}

#app-viewport.dark-theme .toast-message {
  color: #a1a1aa !important;
}

#app-viewport.dark-theme .toast-close-btn {
  color: #71717a !important;
}

#app-viewport.dark-theme .toast-close-btn:hover {
  color: #f4f4f5 !important;
  background-color: #27272a !important;
}

/* Guidelines Box (batch upload modal) */
#app-viewport.dark-theme .guidelines-box {
  background-color: rgba(16, 185, 129, 0.12) !important;
  border-color: rgba(16, 185, 129, 0.3) !important;
}

#app-viewport.dark-theme .guidelines-box h4 {
  color: #34d399 !important;
}

#app-viewport.dark-theme .guidelines-box ul li {
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .guidelines-box code {
  background-color: rgba(16, 185, 129, 0.25) !important;
  color: #a7f3d0 !important;
  border: 1px solid rgba(16, 185, 129, 0.4) !important;
}

/* 3. Dark Mode File Dropzone */
#app-viewport.dark-theme .file-drop-area {
  background-color: #0f172a !important;
  border-color: #334155 !important;
}

#app-viewport.dark-theme .file-drop-area.has-file {
  background-color: rgba(16, 185, 129, 0.15) !important;
  border-color: #10b981 !important;
}

#app-viewport.dark-theme .file-label {
  color: #94a3b8 !important;
}

#app-viewport.dark-theme .file-icon,
#app-viewport.dark-theme .file-name {
  color: #34d399 !important;
}

/* Data Tables */
#app-viewport.dark-theme table th {
  background-color: #0f172a !important;
  color: #94a3b8 !important;
  border-bottom-color: #334155 !important;
}

#app-viewport.dark-theme table td {
  border-bottom-color: #1e293b !important;
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .empty-state-cell {
  background-color: #0f172a !important;
}

/* Modal Overlay & Comparison Views */
#app-viewport.dark-theme .modal-overlay {
  background: rgba(9, 13, 22, 0.75) !important;
}

#app-viewport.dark-theme .modal-content {
  background-color: #1e293b !important;
  color: #f8fafc !important;
  border: 1px solid #334155 !important;
}

#app-viewport.dark-theme .box-header {
  background-color: #0f172a !important;
  border-bottom-color: #334155 !important;
  color: #f8fafc !important;
}

#app-viewport.dark-theme .new-record-header {
  background-color: #075985 !important;
  color: #e0f2fe !important;
}

#app-viewport.dark-theme .similarity-banner {
  background-color: #451a03 !important;
  border-color: #78350f !important;
  color: #fde68a !important;
}

#app-viewport.dark-theme h1,
#app-viewport.dark-theme h2,
#app-viewport.dark-theme h3,
#app-viewport.dark-theme h4,
#app-viewport.dark-theme label,
#app-viewport.dark-theme .font-medium,
#app-viewport.dark-theme strong,
#app-viewport.dark-theme .dark-text,
#app-viewport.dark-theme .box-content strong,
#app-viewport.dark-theme .metric-value {
  color: #f8fafc !important;
}

#app-viewport.dark-theme .metric-label,
#app-viewport.dark-theme .text-muted,
#app-viewport.dark-theme .form-subtitle,
#app-viewport.dark-theme .field-hint,
#app-viewport.dark-theme .empty-state-content p,
#app-viewport.dark-theme .box-content p {
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .progress-bar-bg {
  background-color: #334155 !important;
}

#app-viewport.dark-theme .progress-bar-fill {
  background-color: #4ade80 !important;
}

/* Settings Tabs */
#app-viewport.dark-theme .settings-tabs {
  border-bottom-color: #334155 !important;
}

#app-viewport.dark-theme .tab-btn {
  color: #94a3b8 !important;
}

#app-viewport.dark-theme .tab-btn:hover {
  color: #f8fafc !important;
}

#app-viewport.dark-theme .tab-btn.active {
  color: #4ade80 !important;
  border-bottom-color: #4ade80 !important;
}

#app-viewport.dark-theme .btn.secondary,
#app-viewport.dark-theme .btn.secondary-btn,
#app-viewport.dark-theme .action-secondary,
#app-viewport.dark-theme .review-btn,
#app-viewport.dark-theme .close-modal-btn,
#app-viewport.dark-theme .icon-btn {
  background-color: #1e293b !important;
  border-color: #334155 !important;
  color: #cbd5e1 !important;
}

#app-viewport.dark-theme .btn.secondary:hover,
#app-viewport.dark-theme .btn.secondary-btn:hover,
#app-viewport.dark-theme .action-secondary:hover,
#app-viewport.dark-theme .review-btn:hover,
#app-viewport.dark-theme .close-modal-btn:hover,
#app-viewport.dark-theme .icon-btn:hover {
  background-color: #334155 !important;
  color: #f8fafc !important;
  border-color: #475569 !important;
}

/* ==========================================================================
   STABLE RESPONSIVE LAYOUT & AUTO-COLLAPSING SIDEBAR
   ========================================================================== */

/* Ensure the main window ALWAYS keeps side-by-side flex layout */
.dashboard-window {
  display: flex !important;
  flex-direction: row !important;
  /* Forces sidebar left, content right */
  width: 100%;
  max-width: 1400px;
  height: 90vh;
  background: #ffffff;
  border-radius: 30px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);
  overflow: hidden;
  transition: all 0.3s ease;
}

/* 1. Scrollable Containers for Tables & Tabs */
.queue-section,
.audit-section,
.table-responsive {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.settings-tabs {
  display: flex;
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;
}

.settings-tabs::-webkit-scrollbar {
  display: none;
}

/* 2. Responsive Modal Sizing */
.modal-content {
  width: 90% !important;
  max-width: 850px;
  max-height: 85vh;
  overflow-y: auto;
}

/* 3. Tablet & Medium Screens (<= 1024px): Auto-collapse sidebar to slim left rail */
@media (max-width: 1024px) {
  .dashboard-window {
    height: 94vh;
  }

  .sidebar {
    width: 75px !important;
    padding: 20px 8px !important;
    align-items: center !important;
    flex-shrink: 0;
  }

  /* Hide text labels & wide elements so only sleek icons show on the left rail */
  .menu-label,
  .user-info,
  .nav-brand h1,
  .nav-item span,
  .collapse-toggle-btn {
    display: none !important;
  }

  .nav-brand {
    justify-content: center;
    margin-bottom: 20px;
  }

  .brand-logo {
    height: 32px;
  }

  .user-profile {
    justify-content: center !important;
    padding: 6px !important;
    background: transparent !important;
    border: none !important;
  }

  /* Switch wide theme switcher to compact theme icon button */
  .theme-switcher-horizontal {
    display: none !important;
  }

  .compact-theme-btn {
    display: flex !important;
  }

  .nav-item {
    justify-content: center !important;
    padding: 12px 0 !important;
  }
}

/* 4. Small Tablet / Large Mobile Viewports (<= 900px) */
@media (max-width: 900px) {
  #app-viewport {
    padding: 12px;
  }

  .router-view-container {
    padding: 0 20px 20px 20px !important;
  }

  .content-header {
    padding: 15px 20px !important;
  }

  /* Convert 2-column form grids into single vertical columns */
  .form-grid {
    grid-template-columns: 1fr !important;
  }

  .form-grid .form-group:nth-child(2) {
    grid-column: span 1 !important;
  }

  /* Duplicate review modal grid stacks vertically */
  .comparison-grid {
    flex-direction: column !important;
    gap: 15px !important;
  }

  .action-buttons {
    flex-wrap: wrap;
  }

  .btn {
    width: 100%;
    justify-content: center;
  }
}

/* 5. Mobile Viewports (<= 640px) */
@media (max-width: 640px) {
  #app-viewport {
    padding: 6px;
  }

  .dashboard-window {
    height: 98vh;
    border-radius: 18px;
  }

  .sidebar {
    width: 65px !important;
    padding: 15px 4px !important;
  }

  .router-view-container {
    padding: 0 12px 15px 12px !important;
  }
}
</style>

<style scoped>
/* Loading State */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100vh;
  gap: 15px;
}

.spinner {
  width: 45px;
  height: 45px;
  border: 4px solid #d1d5db;
  border-top: 4px solid #166534;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  0% {
    transform: rotate(0deg);
  }

  100% {
    transform: rotate(360deg);
  }
}

/* Viewport & Floating Dashboard Window Frame */
#app-viewport {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
  padding: 20px;
  box-sizing: border-box;
}

.dashboard-window {
  display: flex;
  width: 100%;
  max-width: 1400px;
  height: 90vh;
  background: #ffffff;
  border-radius: 30px;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);
  overflow: hidden;
  transition: all 0.3s ease;
}

/* Collapsible Left Sidebar */
.sidebar {
  width: 260px;
  background-color: #f8fafc;
  padding: 25px 20px;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #e5e7eb;
  transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  box-sizing: border-box;
}

.sidebar.collapsed {
  width: 85px;
  padding: 25px 12px;
  align-items: center;
}

.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 30px;
  width: 100%;
}

.nav-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-logo {
  height: 40px;
  width: auto;
}

.nav-brand h1 {
  font-size: 1.3rem;
  font-weight: 700;
  color: #111827;
  margin: 0;
}

.collapse-toggle-btn {
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  width: 32px;
  height: 32px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6b7280;
  transition: all 0.2s ease;
  margin-left: auto;
}

.sidebar.collapsed .collapse-toggle-btn {
  margin: 0 auto;
}

.collapse-toggle-btn:hover {
  background: #e5e7eb;
  color: #111827;
}

.menu-label {
  font-size: 0.72rem;
  font-weight: 600;
  color: #9ca3af;
  margin: 20px 0 10px 10px;
  letter-spacing: 0.05em;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 12px 15px;
  text-decoration: none;
  color: #6b7280;
  font-weight: 500;
  font-size: 0.95rem;
  border-radius: 12px;
  transition: all 0.2s ease;
  cursor: pointer;
  background: transparent;
  border: none;
  font-family: inherit;
  box-sizing: border-box;
}

.sidebar.collapsed .nav-item {
  justify-content: center;
  padding: 12px 0;
}

.nav-icon {
  font-size: 1.1rem;
  width: 20px;
  text-align: center;
}

.nav-item:hover {
  background-color: #f3f4f6;
  color: #111827;
}

.nav-item.router-link-exact-active {
  background-color: #dcfce7;
  color: #166534;
  font-weight: 600;
}

.logout-btn {
  text-align: left;
  width: 100%;
}

/* Sidebar Footer Layout */
.sidebar-footer {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

/* Horizontal Segmented Theme Switcher */
.theme-switcher-horizontal {
  display: flex;
  background-color: #f1f5f9;
  border-radius: 12px;
  padding: 4px;
  width: 100%;
  box-sizing: border-box;
  gap: 4px;
  border: 1px solid #e2e8f0;
}

#app-viewport.dark-theme .theme-switcher-horizontal {
  background-color: #1e293b;
  border-color: #334155;
}

.theme-opt-btn {
  flex: 1;
  background: transparent;
  border: none;
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #64748b;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  transition: all 0.2s ease;
  font-family: inherit;
}

.theme-opt-btn:hover {
  color: #0f172a;
}

#app-viewport.dark-theme .theme-opt-btn:hover {
  color: #f8fafc;
}

.theme-opt-btn.active {
  background-color: #ffffff;
  color: #166534;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

#app-viewport.dark-theme .theme-opt-btn.active {
  background-color: #0f172a;
  color: #4ade80;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.toggle-btn-icon {
  font-size: 0.85rem;
}

/* Compact Icon Toggle for Collapsed Sidebar */
.compact-theme-btn {
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  cursor: pointer;
  margin: 0 auto;
  transition: all 0.2s ease;
}

#app-viewport.dark-theme .compact-theme-btn {
  background: #1e293b;
  border-color: #334155;
  color: #cbd5e1;
}

.compact-theme-btn:hover {
  color: #166534;
  border-color: #166534;
}

/* User Profile Badge */
.user-profile {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  box-sizing: border-box;
  border-radius: 14px;
  background-color: #f8fafc;
  border: 1px solid #e2e8f0;
}

#app-viewport.dark-theme .user-profile {
  background-color: #1e293b;
  border-color: #334155;
}

.sidebar.collapsed .user-profile {
  justify-content: center;
  padding: 6px;
  background: transparent;
  border: none;
}

.avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  border: 1.5px solid #166534;
}

.user-info {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  text-align: left;
}

.user-name {
  font-weight: 600;
  font-size: 0.85rem;
  color: #0f172a;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}

#app-viewport.dark-theme .user-name {
  color: #f8fafc;
}

.user-email {
  font-size: 0.72rem;
  color: #64748b;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
}

#app-viewport.dark-theme .user-email {
  color: #94a3b8;
}

/* Main Content Workspace */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  overflow-y: auto;
}

.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px 40px;
}

.header-spacer {
  flex: 1;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 15px;
}

.icon-btn {
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  cursor: pointer;
  color: #4b5563;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-btn:hover {
  border-color: #166534;
  color: #166534;
}

.router-view-container {
  padding: 0 40px 40px 40px;
}

/* Locked Window / Unauthenticated State */
.locked-window {
  background: #ffffff;
  padding: 50px;
  border-radius: 24px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.05);
  text-align: center;
  max-width: 400px;
}

.primary-btn {
  background-color: #166534;
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 12px;
  font-weight: 600;
  cursor: pointer;
  margin-top: 20px;
  transition: 0.2s;
}

.primary-btn:hover {
  background-color: #14532d;
}
</style>