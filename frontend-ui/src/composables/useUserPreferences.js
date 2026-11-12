const STORAGE_KEY = 'sbms-user-preferences'
const DEFAULTS = Object.freeze({ defaultDuplicateThreshold: 'all' })

export function loadUserPreferences() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') }
  } catch {
    return { ...DEFAULTS }
  }
}

export function saveUserPreferences(preferences) {
  const normalized = {
    defaultDuplicateThreshold: ['all', '80', '90'].includes(String(preferences.defaultDuplicateThreshold))
      ? String(preferences.defaultDuplicateThreshold)
      : DEFAULTS.defaultDuplicateThreshold
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized))
  return normalized
}
