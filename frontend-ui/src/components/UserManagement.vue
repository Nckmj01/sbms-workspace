<template>
  <section class="user-management">
    <header class="page-heading">
      <div>
        <h2>User Management</h2>
        <p>Review TriageFlow accounts and assign their application role.</p>
      </div>
      <button class="button secondary" type="button" :disabled="isLoading" @click="loadUsers">
        {{ isLoading ? 'Refreshing…' : 'Refresh users' }}
      </button>
    </header>

    <div class="notice">
      New accounts remain pending until a System Admin assigns a role. Role changes are stored in Auth0; the user may need to sign in again before the new access appears.
    </div>

    <div class="toolbar">
      <label class="search-label" for="user-search">Find an account</label>
      <input id="user-search" v-model="search" class="search-input" type="search" placeholder="Search by name or email" />
      <span class="count-label">{{ filteredUsers.length }} shown · {{ totalUsers }} accounts</span>
    </div>

    <div v-if="errorMessage" class="error-message" role="alert">{{ errorMessage }}</div>
    <div v-else-if="isLoading && users.length === 0" class="empty-state">Loading accounts…</div>
    <div v-else-if="filteredUsers.length === 0" class="empty-state">
      {{ users.length ? 'No accounts match your search.' : 'No Auth0 accounts were found.' }}
    </div>
    <div v-else class="table-scroll">
      <table>
        <thead>
          <tr><th>Account</th><th>Status</th><th>Current role</th><th>Assign role</th><th></th></tr>
        </thead>
        <tbody>
          <tr v-for="user in filteredUsers" :key="user.user_id">
            <td>
              <strong>{{ user.name }}</strong>
              <span class="email">{{ user.email || 'No email reported by Auth0' }}</span>
            </td>
            <td>
              <span :class="['status-pill', user.blocked ? 'blocked' : user.roles.length ? 'active' : 'pending']">
                {{ user.blocked ? 'Blocked' : user.roles.length ? 'Assigned' : 'Pending approval' }}
              </span>
              <span v-if="!user.email_verified" class="sub-status">Email not verified</span>
            </td>
            <td>
              <span v-if="user.roles.length" class="role-pill">{{ user.roles.join(', ') }}</span>
              <span v-else class="muted">No application role</span>
            </td>
            <td>
              <select v-model="selectedRoles[user.user_id]" class="role-select" :aria-label="`Role for ${user.email || user.name}`">
                <option value="Pending Approval">Pending Approval</option>
                <option v-for="role in roles" :key="role" :value="role">{{ role }}</option>
              </select>
            </td>
            <td class="action-cell">
              <button class="button primary" type="button"
                :disabled="savingUserId === user.user_id || !hasRoleChanged(user)"
                @click="saveRole(user)">
                {{ savingUserId === user.user_id ? 'Saving…' : 'Save role' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <footer class="pagination">
      <button class="button secondary" type="button" :disabled="page === 0 || isLoading" @click="changePage(-1)">Previous</button>
      <span>Page {{ page + 1 }} of {{ pageCount }}</span>
      <button class="button secondary" type="button" :disabled="page + 1 >= pageCount || isLoading" @click="changePage(1)">Next</button>
    </footer>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useApi } from '../composables/useApi'
import { useToast } from '../composables/useToast'

const { getManagedUsers, setManagedUserRole } = useApi()
const { addToast } = useToast()
const users = ref([])
const roles = ref([])
const selectedRoles = reactive({})
const search = ref('')
const page = ref(0)
const perPage = 50
const totalUsers = ref(0)
const isLoading = ref(false)
const savingUserId = ref('')
const errorMessage = ref('')

const filteredUsers = computed(() => {
  const needle = search.value.trim().toLowerCase()
  if (!needle) return users.value
  return users.value.filter(user => `${user.name} ${user.email}`.toLowerCase().includes(needle))
})
const pageCount = computed(() => Math.max(1, Math.ceil(totalUsers.value / perPage)))

function roleFor(user) {
  return user.roles[0] || 'Pending Approval'
}

function hasRoleChanged(user) {
  return (selectedRoles[user.user_id] || roleFor(user)) !== roleFor(user)
}

async function loadUsers() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    const response = await getManagedUsers(page.value, perPage)
    const data = response.data?.data || {}
    users.value = data.users || []
    roles.value = data.roles || []
    totalUsers.value = data.total || 0
    for (const user of users.value) selectedRoles[user.user_id] = roleFor(user)
  } catch (error) {
    errorMessage.value = error.response?.data?.error || 'Could not load user accounts.'
  } finally {
    isLoading.value = false
  }
}

async function saveRole(user) {
  savingUserId.value = user.user_id
  try {
    const selected = selectedRoles[user.user_id]
    const role = selected === 'Pending Approval' ? null : selected
    const response = await setManagedUserRole(user.user_id, role)
    addToast(response.data?.message || 'User role updated.', 'success')
    await loadUsers()
  } catch (error) {
    addToast(error.response?.data?.error || 'Could not update this user role.', 'error')
  } finally {
    savingUserId.value = ''
  }
}

async function changePage(offset) {
  page.value += offset
  await loadUsers()
}

onMounted(loadUsers)
</script>

<style scoped>
.user-management { max-width: 1280px; margin: 0 auto; padding: 8px 0 28px; color: #0f172a; }
.page-heading { display: flex; align-items: center; justify-content: space-between; gap: 18px; margin-bottom: 20px; }
.page-heading h2 { margin: 0 0 6px; font-size: 1.8rem; }
.page-heading p { margin: 0; color: #64748b; }
.notice { margin-bottom: 18px; padding: 14px 16px; border: 1px solid #bfdbfe; border-radius: 10px; background: #eff6ff; color: #1e3a8a; line-height: 1.5; }
.toolbar { display: flex; align-items: center; gap: 12px; margin: 18px 0; }
.search-label { font-weight: 650; white-space: nowrap; }
.search-input, .role-select { min-height: 40px; padding: 8px 11px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; color: #0f172a; }
.search-input { width: min(420px, 100%); }
.count-label { margin-left: auto; color: #64748b; font-size: .9rem; white-space: nowrap; }
.table-scroll { overflow-x: auto; border: 1px solid #dbe2ea; border-radius: 12px; background: #fff; }
table { width: 100%; border-collapse: collapse; min-width: 800px; }
th, td { padding: 14px 16px; border-bottom: 1px solid #e2e8f0; text-align: left; vertical-align: middle; }
th { background: #f8fafc; color: #475569; font-size: .78rem; letter-spacing: .04em; text-transform: uppercase; }
tbody tr:last-child td { border-bottom: 0; }
td strong, .email, .sub-status { display: block; }
.email, .sub-status { margin-top: 4px; color: #64748b; font-size: .85rem; }
.status-pill, .role-pill { display: inline-block; border-radius: 999px; padding: 5px 9px; font-size: .8rem; font-weight: 650; }
.status-pill.active { background: #dcfce7; color: #166534; }
.status-pill.pending { background: #fef3c7; color: #92400e; }
.status-pill.blocked { background: #fee2e2; color: #991b1b; }
.role-pill { background: #e0e7ff; color: #3730a3; }
.muted { color: #64748b; font-size: .9rem; }
.role-select { width: 205px; }
.action-cell { text-align: right; }
.button { min-height: 38px; padding: 8px 13px; border: 1px solid transparent; border-radius: 8px; font-weight: 650; cursor: pointer; }
.button:disabled { cursor: not-allowed; opacity: .55; }
.button.primary { background: #166534; color: white; }
.button.secondary { border-color: #cbd5e1; background: #f8fafc; color: #334155; }
.empty-state, .error-message { padding: 28px; border-radius: 10px; text-align: center; color: #64748b; }
.error-message { background: #fef2f2; color: #991b1b; }
.pagination { display: flex; justify-content: center; align-items: center; gap: 18px; margin-top: 18px; color: #475569; }
#app-viewport.dark-theme .user-management { color: #e2e8f0; }
#app-viewport.dark-theme .page-heading p, #app-viewport.dark-theme .count-label, #app-viewport.dark-theme .muted, #app-viewport.dark-theme .email, #app-viewport.dark-theme .sub-status { color: #94a3b8; }
#app-viewport.dark-theme .notice { border-color: #1e40af; background: #172554; color: #dbeafe; }
#app-viewport.dark-theme .table-scroll { border-color: #26354b; background: #0f172a; }
#app-viewport.dark-theme th { background: #111c30; color: #cbd5e1; }
#app-viewport.dark-theme th, #app-viewport.dark-theme td { border-bottom-color: #26354b; }
#app-viewport.dark-theme .search-input, #app-viewport.dark-theme .role-select { border-color: #334155; background: #1e293b; color: #f8fafc; }
#app-viewport.dark-theme .button.secondary { border-color: #334155; background: #1e293b; color: #e2e8f0; }
@media (max-width: 700px) { .page-heading, .toolbar { align-items: stretch; flex-direction: column; } .count-label { margin-left: 0; } }
</style>
