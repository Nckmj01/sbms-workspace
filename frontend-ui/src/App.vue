<template>
  <div id="app-viewport" :class="{ 'dark-theme': isDarkMode }">
    <!-- Global Toast Notifications Container -->
    <ToastNotification />

    <!-- Public Unauthenticated Landing View -->
    <router-view v-if="isPublicRoute" />

    <!-- Full-Bleed Authenticated Application Frame -->
    <div v-else class="app-layout">
      <!-- Collapsible Sidebar -->
      <aside class="sidebar" :class="{ 'collapsed': isSidebarCollapsed }">
        <div class="sidebar-header">
          <div class="brand-left">
            <img src="./assets/logo.png" alt="TriageFlow logo" class="brand-icon" />
            <span v-if="!isSidebarCollapsed" class="brand-title">TriageFlow</span>
          </div>

          <!-- Boundary Toggle Button (Positioned Dead Center on Header Border) -->
          <button @click="toggleSidebar" class="sidebar-toggle-btn" title="Toggle Sidebar">
            <font-awesome-icon :icon="isSidebarCollapsed ? 'chevron-right' : 'chevron-left'" />
          </button>
        </div>

        <nav class="sidebar-nav">
          <router-link
            v-for="item in filteredNavMenu"
            :key="item.path"
            :to="item.path"
            class="nav-item"
            :title="isSidebarCollapsed ? item.label : ''"
          >
            <font-awesome-icon :icon="item.icon" class="nav-icon" />
            <span v-if="!isSidebarCollapsed">{{ item.label }}</span>
          </router-link>
        </nav>

        <div class="sidebar-footer">
          <div v-if="!isSidebarCollapsed" class="user-role-badge">
            <span class="role-label">Role</span>
            <span class="role-name">{{ activeRole }}</span>
          </div>
          <button @click="handleLogout" class="logout-btn" title="Sign Out">
            <font-awesome-icon icon="arrow-right-from-bracket" />
          </button>
        </div>
      </aside>

      <div class="viewport-main">
        <header class="top-header">
          <div class="header-left">
            <span class="page-title">{{ currentRouteName }}</span>
          </div>
          <div class="header-right">
            <button @click="toggleTheme" class="icon-btn" title="Toggle Theme">
              <font-awesome-icon :icon="isDarkMode ? 'sun' : 'moon'" />
            </button>
            <router-link v-if="!userRoles.includes('Beneficiary')" to="/profile" class="user-profile-pill">
              <span class="user-email">{{ userEmail }}</span>
            </router-link>
          </div>
        </header>

        <main class="page-content">
          <router-view />
        </main>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth0 } from '@auth0/auth0-vue'
import ToastNotification from './components/ToastNotification.vue'

const route = useRoute()
const auth0 = useAuth0()
const isDarkMode = ref(true)
const isSidebarCollapsed = ref(false)

const isPublicRoute = computed(() => route.meta?.public === true)
const userEmail = computed(() => auth0.user.value?.email || 'officer@triageflow.site')
const userRoles = computed(() => auth0.user.value?.['https://sbms.org/roles'] || [])
const activeRole = computed(() => userRoles.value[0] || 'Pending Approval')

const currentRouteName = computed(() => route.name ? String(route.name).toUpperCase() : 'PORTAL')

const allRoutes = [
  { path: '/my-welfare', label: 'My Welfare Status', icon: 'user-check', roles: ['Beneficiary'] },
  { path: '/register', label: 'Register', icon: 'user-plus', roles: ['System Admin', 'Registration Officer'] },
  { path: '/beneficiaries', label: 'Directory', icon: 'address-book', roles: ['System Admin', 'Registration Officer', 'Institution Admin'] },
  { path: '/institutions', label: 'Institutions', icon: 'building-columns', roles: ['System Admin', 'Registration Officer', 'Institution Admin'] },
  { path: '/geographical-overview', label: 'Geography & Risk', icon: 'map', roles: ['System Admin', 'Emergency Response Officer'] },
  { path: '/vulnerabilities', label: 'Vulnerabilities', icon: 'exclamation-triangle', roles: ['System Admin', 'Emergency Response Officer'] },
  { path: '/assistance-tracking', label: 'Assistance', icon: 'hand-holding-dollar', roles: ['System Admin', 'Institution Admin', 'Emergency Response Officer'] },
  { path: '/duplicates', label: 'Duplicates Queue', icon: 'copy', roles: ['System Admin', 'Registration Officer'] },
  { path: '/reports', label: 'Analytics', icon: 'chart-column', roles: ['System Admin', 'Institution Admin'] },
  { path: '/admin/users', label: 'User Management', icon: 'user-check', roles: ['System Admin'] }
]

const filteredNavMenu = computed(() => {
  return allRoutes.filter(item =>
    item.roles.some(role => userRoles.value.includes(role))
  )
})

const toggleTheme = () => {
  isDarkMode.value = !isDarkMode.value
}

const toggleSidebar = () => {
  isSidebarCollapsed.value = !isSidebarCollapsed.value
}

const handleLogout = () => {
  auth0.logout({ logoutParams: { returnTo: window.location.origin } })
}
</script>

<style>
/* Full Page Viewport Canvas */
html, body, #app, #app-viewport {
  margin: 0;
  padding: 0;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

.app-layout {
  display: flex;
  width: 100vw;
  height: 100vh;
}

/* Sidebar Styling */
.sidebar {
  width: 260px;
  background-color: #ffffff;
  color: #0f172a;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #e2e8f0;
  transition: width 0.25s ease;
  box-sizing: border-box;
  position: relative;
}

.sidebar.collapsed {
  width: 68px;
}

#app-viewport.dark-theme .sidebar {
  background-color: #0f172a;
  color: #f8fafc;
  border-right-color: rgba(255, 255, 255, 0.08);
}

/* Sidebar Header & Boundary Toggle Placement */
.sidebar-header {
  padding: 0 16px;
  display: flex;
  align-items: center;
  height: 64px;
  border-bottom: 1px solid #e2e8f0;
  box-sizing: border-box;
  position: relative;
}

#app-viewport.dark-theme .sidebar-header {
  border-bottom-color: rgba(255, 255, 255, 0.05);
}

.sidebar.collapsed .sidebar-header {
  padding: 0 9px;
  justify-content: center;
}

.brand-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-icon {
  width: 50px;
  height: 50px;
  object-fit: contain;
  flex-shrink: 0;
}

.brand-title {
  white-space: nowrap;
  font-size: 1.25rem;
  font-weight: 800;
  letter-spacing: 0.02em;
}

/* Toggle Button Positioned Centered On Boundary Line */
.sidebar-toggle-btn {
  position: absolute;
  right: -15px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 100;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  color: #166534;
  cursor: pointer;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
  transition: all 0.2s ease;
  flex-shrink: 0;
}

.sidebar-toggle-btn:hover {
  background: #166534;
  color: #ffffff;
  border-color: #166534;
  transform: translateY(-50%) scale(1.08);
}

#app-viewport.dark-theme .sidebar-toggle-btn {
  background: #0f172a;
  border-color: #334155;
  color: #22c55e;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
}

#app-viewport.dark-theme .sidebar-toggle-btn:hover {
  background: #166534;
  color: #ffffff;
  border-color: #22c55e;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 8px;
  flex: 1;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  color: #64748b;
  text-decoration: none;
  border-radius: 8px;
  font-size: 0.9rem;
  font-weight: 500;
  transition: all 0.2s ease;
  white-space: nowrap;
}

.sidebar.collapsed .nav-item {
  justify-content: center;
  padding: 10px 0;
}

#app-viewport.dark-theme .nav-item {
  color: #94a3b8;
}

.nav-item:hover, .nav-item.router-link-active {
  background-color: #166534 !important;
  color: #ffffff !important;
}

.sidebar-footer {
  padding: 14px 16px;
  border-top: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.sidebar.collapsed .sidebar-footer {
  justify-content: center;
  padding: 14px 0;
}

#app-viewport.dark-theme .sidebar-footer {
  border-top-color: rgba(255, 255, 255, 0.05);
}

.user-role-badge { display: flex; flex-direction: column; }
.role-label { font-size: 0.7rem; color: #64748b; text-transform: uppercase; }
.role-name { font-size: 0.85rem; font-weight: 700; color: #166534; }

#app-viewport.dark-theme .role-name {
  color: #22c55e;
}

.logout-btn {
  background: transparent;
  border: none;
  color: #ef4444;
  cursor: pointer;
  font-size: 1.1rem;
}

/* Main Viewport Content */
.viewport-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
}

.top-header {
  height: 64px;
  background-color: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 32px 0 24px;
  transition: all 0.25s ease;
  box-sizing: border-box;
}

#app-viewport.dark-theme .top-header {
  background-color: #0f172a;
  border-bottom-color: rgba(255, 255, 255, 0.08);
  color: #f8fafc;
}

.header-left {
  display: flex;
  align-items: center;
}

.page-title { 
  font-weight: 700; 
  font-size: 0.9rem; 
  letter-spacing: 0.05em; 
  color: #64748b; 
}

#app-viewport.dark-theme .page-title { 
  color: #94a3b8; 
}

.header-right { display: flex; align-items: center; gap: 16px; }
.icon-btn { background: transparent; border: none; font-size: 1.1rem; color: inherit; cursor: pointer; }
.user-profile-pill { color: inherit; text-decoration: none; font-weight: 600; font-size: 0.88rem; }

.page-content {
  flex: 1;
  padding: 24px 32px;
  background-color: #f8fafc;
  color: #0f172a;
  overflow-y: auto;
  transition: all 0.25s ease;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}

#app-viewport.dark-theme .page-content {
  background-color: #020617;
  color: #f8fafc;
}
</style>
