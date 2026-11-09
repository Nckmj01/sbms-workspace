<template>
  <div class="beneficiary-portal">
    <div class="page-header">
      <h2>Student Welfare Portal</h2>
      <p class="text-muted">Welcome, {{ userEmail }}. View your registered status and assistance application history.</p>
    </div>

    <div class="status-card">
      <div class="card-row">
        <span>Registration Status:</span>
        <span class="badge active">Active Beneficiary</span>
      </div>
      <div class="card-row">
        <span>Enrolled Institution:</span>
        <strong>Strathmore University</strong>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useAuth0 } from '@auth0/auth0-vue'

const auth0 = useAuth0()
const userEmail = computed(() => auth0.user.value?.email || 'Student')
</script>

<style scoped>
.beneficiary-portal { max-width: 800px; }
.status-card { background: #ffffff; padding: 24px; border-radius: 16px; border: 1px solid #e2e8f0; display: flex; flex-direction: column; gap: 12px; }
#app-viewport.dark-theme .status-card { background: #0f172a; border-color: rgba(255,255,255,0.08); }
.card-row { display: flex; justify-content: space-between; align-items: center; font-size: 0.95rem; }
.badge.active { background: #dcfce7; color: #15803d; padding: 4px 12px; border-radius: 20px; font-weight: 700; }
</style>