<template>
  <div class="landing-page-container">
    <!-- Top Header Bar -->
    <header class="landing-header">
      <div class="brand-container">
        <div class="logo-badge">
          <img src="../assets/logo.png" alt="SBMS Logo" class="brand-icon" />
        </div>
        <span class="brand-name">SBMS Governance</span>
      </div>
      <div class="header-actions">
        <button @click="toggleTheme" class="theme-toggle-btn" title="Toggle Theme">
          <font-awesome-icon :icon="isDark ? 'sun' : 'moon'" />
        </button>
        <button @click="handleLogin" class="btn primary-login-btn">
          Sign In
        </button>
      </div>
    </header>

    <!-- Main Hero Section -->
    <main class="hero-section">
      <div class="hero-left">
        <div class="pill-tag">
          <span class="pill-pulse"></span>
          Supervised ML & Active Learning Platform
        </div>
        <h1 class="hero-title">
          Welfare Intelligence.<br />
          Precision Governance.
        </h1>
        <p class="hero-description">
          Automated identity resolution, Active Learning duplicate prevention, and Gradient Boosting priority triage for student welfare administration across higher learning institutions.
        </p>
        <div class="hero-cta-group">
          <button @click="handleLogin" class="btn cta-primary">
            Access System Portal →
          </button>
        </div>
      </div>

      <!-- Live Preview Mockup Frame -->
      <div class="hero-right">
        <div class="app-preview-frame">
          <div class="preview-header">
            <span class="dot red"></span>
            <span class="dot yellow"></span>
            <span class="dot green"></span>
            <span class="preview-title">SBMS Triage Engine Preview</span>
          </div>
          <div class="preview-body">
            <div class="preview-metric-row">
              <div class="metric-card">
                <span class="metric-label">ML Precision</span>
                <span class="metric-value green-text">94.8%</span>
              </div>
              <div class="metric-card">
                <span class="metric-label">Duplicate Flags</span>
                <span class="metric-value orange-text">14 Pending</span>
              </div>
            </div>
            <div class="preview-table-stub">
              <div class="stub-row header">
                <span>Beneficiary</span>
                <span>Risk Level</span>
                <span>Priority</span>
              </div>
              <div class="stub-row">
                <span class="beneficiary-name">Amina Mohamed</span>
                <span class="tag risk-high">High Risk</span>
                <span class="tag prio-high">High</span>
              </div>
              <div class="stub-row">
                <span class="beneficiary-name">Kevin Kiprono</span>
                <span class="tag risk-med">Medium Risk</span>
                <span class="tag prio-med">Medium</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'

const auth0 = useAuth0()
const isDark = ref(true)

// Removed onMounted router.push to prevent infinite navigation loops

const handleLogin = () => {
  auth0.loginWithRedirect()
}

const toggleTheme = () => {
  isDark.value = !isDark.value
  const viewport = document.getElementById('app-viewport')
  if (viewport) {
    viewport.classList.toggle('dark-theme', isDark.value)
  }
}
</script>

<style scoped>
/* Container & Base Palette */
.landing-page-container {
  min-height: 100vh;
  width: 100vw;
  box-sizing: border-box;
  padding: 0 48px;
  background: #f8fafc;
  color: #0f172a;
  transition: all 0.25s ease;
}

#app-viewport.dark-theme .landing-page-container {
  background: radial-gradient(ellipse at top left, #1e293b 0%, #0f172a 50%, #020617 100%);
  color: #f8fafc;
}

/* Header & Logo */
.landing-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 84px;
  border-bottom: 1px solid #e2e8f0;
}

#app-viewport.dark-theme .landing-header {
  border-bottom-color: rgba(226, 232, 240, 0.15);
}

.brand-container {
  display: flex;
  align-items: center;
  gap: 12px;
}

.logo-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  background: rgba(22, 101, 52, 0.15);
  border: 1px solid rgba(34, 197, 94, 0.3);
  border-radius: 10px;
  padding: 6px;
  box-sizing: border-box;
}

.brand-icon {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.brand-name {
  font-weight: 700;
  font-size: 1.25rem;
  color: #0f172a;
}

#app-viewport.dark-theme .brand-name {
  color: #f8fafc;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 16px;
}

.theme-toggle-btn {
  background: transparent;
  border: 1px solid #cbd5e1;
  color: #334155;
  padding: 10px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

#app-viewport.dark-theme .theme-toggle-btn {
  border-color: rgba(255, 255, 255, 0.2);
  color: #f8fafc;
}

/* Hero Content */
.hero-section {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 60px;
  align-items: center;
  padding: 80px 0;
}

.pill-tag {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 16px;
  background: rgba(22, 101, 52, 0.1);
  border: 1px solid rgba(22, 101, 52, 0.25);
  color: #15803d;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 600;
  margin-bottom: 24px;
}

#app-viewport.dark-theme .pill-tag {
  background: rgba(22, 101, 52, 0.15);
  border-color: rgba(22, 101, 52, 0.3);
  color: #22c55e;
}

.hero-title {
  font-size: 3.6rem;
  line-height: 1.1;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #0f172a;
  margin-bottom: 20px;
}

#app-viewport.dark-theme .hero-title {
  color: #f8fafc;
}

.hero-description {
  font-size: 1.15rem;
  color: #475569;
  line-height: 1.6;
  margin-bottom: 32px;
}

#app-viewport.dark-theme .hero-description {
  color: #94a3b8;
}

/* Preview Card Light & Dark Theme */
.app-preview-frame {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.01);
  overflow: hidden;
  transition: all 0.25s ease;
}

#app-viewport.dark-theme .app-preview-frame {
  background: rgba(15, 23, 42, 0.8);
  border-color: rgba(255, 255, 255, 0.1);
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(12px);
}

.preview-header {
  background: #f1f5f9;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid #e2e8f0;
}

#app-viewport.dark-theme .preview-header {
  background: rgba(2, 6, 23, 0.6);
  border-bottom-color: rgba(255, 255, 255, 0.05);
}

.preview-title {
  font-weight: 600;
  font-size: 0.85rem;
  color: #334155;
}

#app-viewport.dark-theme .preview-title {
  color: #cbd5e1;
}

.dot { width: 10px; height: 10px; border-radius: 50%; }
.dot.red { background: #ef4444; }
.dot.yellow { background: #f59e0b; }
.dot.green { background: #22c55e; }

.preview-body { padding: 20px; }
.preview-metric-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }

.metric-card {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  padding: 14px;
  border-radius: 10px;
}

#app-viewport.dark-theme .metric-card {
  background: rgba(255, 255, 255, 0.03);
  border-color: rgba(255, 255, 255, 0.05);
}

.metric-label { font-size: 0.8rem; color: #64748b; display: block; margin-bottom: 4px; }
#app-viewport.dark-theme .metric-label { color: #94a3b8; }

.metric-value { font-size: 1.4rem; font-weight: 700; }
.green-text { color: #166534; }
#app-viewport.dark-theme .green-text { color: #22c55e; }

.orange-text { color: #ea580c; }
#app-viewport.dark-theme .orange-text { color: #f97316; }

.preview-table-stub { display: flex; flex-direction: column; gap: 8px; }

.stub-row {
  display: grid;
  grid-template-columns: 1.2fr 1fr 0.8fr;
  padding: 10px;
  font-size: 0.85rem;
  border-bottom: 1px solid #f1f5f9;
  color: #0f172a;
}

#app-viewport.dark-theme .stub-row {
  border-bottom-color: rgba(255, 255, 255, 0.03);
  color: #f8fafc;
}

.stub-row.header { color: #64748b; font-weight: 600; }
.beneficiary-name { color: inherit; font-weight: 500; }

.tag { padding: 2px 8px; border-radius: 4px; font-size: 0.75rem; width: fit-content; font-weight: 600; }
.risk-high { background: #fee2e2; color: #991b1b; }
#app-viewport.dark-theme .risk-high { background: rgba(239, 68, 68, 0.2); color: #f87171; }

.prio-high { background: #fee2e2; color: #991b1b; }
#app-viewport.dark-theme .prio-high { background: rgba(239, 68, 68, 0.2); color: #f87171; }

.risk-med { background: #fef3c7; color: #92400e; }
#app-viewport.dark-theme .risk-med { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }

.prio-med { background: #fef3c7; color: #92400e; }
#app-viewport.dark-theme .prio-med { background: rgba(245, 158, 11, 0.2); color: #fbbf24; }

/* Buttons */
.btn { padding: 12px 24px; border-radius: 10px; font-weight: 600; cursor: pointer; border: none; transition: all 0.2s ease; }
.cta-primary, .primary-login-btn { background: #166534; color: white; }
.cta-primary:hover, .primary-login-btn:hover { background: #14532d; }
</style>