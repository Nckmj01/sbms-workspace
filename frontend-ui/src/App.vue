<template>
  <!-- Loading Spinner -->
  <div v-if="isLoading" class="loading-state">
    <div class="spinner"></div>
    <p>Restoring session...</p>
  </div>

  <div id="app-viewport" v-else>

    <!-- The Floating Dashboard Window -->
    <div class="dashboard-window" v-if="isAuthenticated">

      <!-- Left Sidebar -->
      <aside class="sidebar">
        <div class="nav-brand">
          <img :src="logoSrc" alt="SBMS Logo" class="brand-logo" />
          <h1>SBMS</h1>
        </div>

        <p class="menu-label">MENU</p>
        <nav class="sidebar-nav">
          <router-link to="/" class="nav-item">
            <font-awesome-icon icon="house" class="nav-icon" /> Dashboard
          </router-link>
          <router-link to="/register" class="nav-item">
            <font-awesome-icon icon="user-plus" class="nav-icon" /> Register Beneficiary
          </router-link>
          <router-link to="/duplicates" class="nav-item">
            <font-awesome-icon icon="copy" class="nav-icon" /> Duplicates
          </router-link>
          <router-link to="/reports" class="nav-item">
            <font-awesome-icon icon="chart-column" class="nav-icon" /> Analytics
          </router-link>
        </nav>

        <p class="menu-label">GENERAL</p>
        <nav class="sidebar-nav">
          <button @click="logout" class="nav-item logout-btn">
            <font-awesome-icon icon="arrow-right-from-bracket" class="nav-icon" /> Logout
          </button>
        </nav>
        <div class="user-profile">
          <img :src="user.picture" alt="Avatar" class="avatar" />
          <div class="user-info">
            <span class="user-name">{{ user.name }}</span>
            <span class="user-email">{{ user.email }}</span>
          </div>
        </div>
      </aside>


      <main class="main-content">

        <header class="content-header">
          <div class="search-bar">
            <font-awesome-icon icon="magnifying-glass" class="search-icon" />
            <input type="text" placeholder="Search record..." />
          </div>

          <div class="header-actions" v-if="user">
            <button class="icon-btn"><font-awesome-icon icon="bell" /></button>
          </div>
        </header>

        <!-- Dynamic View Content -->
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

  </div>
</template>

<script>
import { useAuth0 } from '@auth0/auth0-vue'
import logoSrc from './assets/logo.png'

export default {
  setup() {
    const { loginWithRedirect, logout, isAuthenticated, isLoading, user } = useAuth0()

    return {
      login: () => loginWithRedirect(),
      logout: () => logout({ logoutParams: { returnTo: window.location.origin } }),
      isAuthenticated,
      isLoading,
      user,
      logoSrc
    }
  }
}
</script>

<style>
/* Import a clean geometric font similar to the design */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

body {
  background-color: #e5e7eb;
  /* Light gray background surrounding the app */
  margin: 0;
  padding: 0;
  font-family: 'Inter', sans-serif;
  color: #1f2937;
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
  /* Forest Green */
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

/* Viewport & Dashboard Window */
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
  /* Floating window height */
  background: #ffffff;
  border-radius: 30px;
  /* Highly rounded corners */
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.08);
  overflow: hidden;
}

/* Sidebar Styles */
.sidebar {
  width: 260px;
  background-color: #f8fafc;
  padding: 30px 20px;
  display: flex;
  flex-direction: column;
  border-right: 1px solid #e5e7eb;
}

.nav-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 40px;
}

.brand-logo {
  height: 100px;
}

.nav-brand h1 {
  font-size: 1.4rem;
  font-weight: 700;
  color: #111827;
  margin: 0;
}

.menu-label {
  font-size: 0.75rem;
  font-weight: 600;
  color: #9ca3af;
  margin: 20px 0 10px 10px;
  letter-spacing: 0.05em;
}

.sidebar-nav {
  display: flex;
  flex-direction: column;
  gap: 5px;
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
  /* Pill-like hover */
  transition: all 0.2s ease;
  cursor: pointer;
  background: transparent;
  border: none;
  font-family: 'Inter', sans-serif;
}

.nav-icon {
  font-size: 1.1rem;
  width: 20px;
}

.nav-item:hover {
  background-color: #f3f4f6;
  color: #111827;
}

.nav-item.router-link-exact-active {
  background-color: #dcfce7;
  /* Light green background */
  color: #166534;
  /* Dark green text */
  font-weight: 600;
}

.logout-btn {
  text-align: left;
  width: 100%;
}

/* Main Content Area */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  overflow-y: auto;
}

/* Top Header */
.content-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 25px 40px;
}

.search-bar {
  display: flex;
  align-items: center;
  background: #f3f4f6;
  padding: 10px 20px;
  border-radius: 20px;
  width: 300px;
}

.search-icon {
  color: #9ca3af;
  margin-right: 10px;
}

.search-bar input {
  border: none;
  background: transparent;
  outline: none;
  width: 100%;
  font-size: 0.9rem;
  font-family: 'Inter', sans-serif;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 20px;
}

.icon-btn {
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 50%;
  width: 40px;
  height: 40px;
  cursor: pointer;
  color: #4b5563;
  transition: 0.2s;
}

.icon-btn:hover {
  border-color: #166534;
  color: #166534;
}

.user-profile {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-info {
  display: flex;
  flex-direction: column;
  text-align: right;
}

.user-name {
  font-weight: 600;
  font-size: 0.9rem;
  color: #111827;
}

.user-email {
  font-size: 0.75rem;
  color: #6b7280;
}

.avatar {
  width: 45px;
  height: 45px;
  border-radius: 50%;
  object-fit: cover;
}

/* Router View Container */
.router-view-container {
  padding: 0 40px 40px 40px;
}

/* Locked Window */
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