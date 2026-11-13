<template>
  <div class="toast-container" aria-live="polite">
    <transition-group name="toast">
      <div 
        v-for="toast in toasts" 
        :key="toast.id" 
        :class="['toast-card', toast.type || 'info']"
      >
        <!-- Status Icon -->
        <div class="toast-icon-wrapper">
          <!-- Success Icon -->
          <svg v-if="toast.type === 'success'" class="toast-icon icon-success" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
          </svg>
          
          <!-- Error Icon -->
          <svg v-else-if="toast.type === 'error'" class="toast-icon icon-error" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
          </svg>
          
          <!-- Warning Icon -->
          <svg v-else-if="toast.type === 'warning'" class="toast-icon icon-warning" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
          </svg>

          <!-- Info Icon (Default) -->
          <svg v-else class="toast-icon icon-info" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" />
          </svg>
        </div>

        <!-- Text Content -->
        <div class="toast-content">
          <h4 class="toast-title">
            {{ toast.title || getDefaultTitle(toast.type) }}
          </h4>
          <p v-if="toast.message" class="toast-message">
            {{ toast.message }}
          </p>
        </div>

        <!-- Close Button -->
        <button @click="removeToast(toast.id)" class="toast-close-btn" aria-label="Close notification">
          <svg class="close-icon" viewBox="0 0 20 20" fill="currentColor">
            <path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" />
          </svg>
        </button>
      </div>
    </transition-group>
  </div>
</template>

<script setup>
import { useToast } from '../composables/useToast'

const { toasts, removeToast } = useToast()

const getDefaultTitle = (type) => {
  switch (type) {
    case 'success':
      return 'Operation successful'
    case 'error':
      return 'Something went wrong!'
    case 'warning':
      return 'Action required'
    case 'info':
    default:
      return 'Information'
  }
}
</script>

<style scoped>
.toast-container {
  position: fixed;
  top: 24px;
  right: 24px;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 400px;
  width: 100%;
  pointer-events: none;
}

/* Base Card Styling (Light Mode) */
.toast-card {
  pointer-events: auto;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px;
  border-radius: 8px;
  background-color: #ffffff;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.08), 0 4px 6px -2px rgba(0, 0, 0, 0.04);
  transition: all 0.2s ease-in-out;
}

/* Dark Mode Card Styling */
#app-viewport.dark-theme .toast-card,
:global(.dark) .toast-card {
  background-color: #0f172a;
  color: #f8fafc;
  border-color: #334155;
  box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.3);
}

/* Icon Container & SVGs */
.toast-icon-wrapper {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.toast-icon {
  width: 20px;
  height: 20px;
}

.icon-success {
  color: #10b981;
}

:global(.dark) .icon-success {
  color: #059669;
}

.icon-error {
  color: #ef4444;
}

:global(.dark) .icon-error {
  color: #dc2626;
}

.icon-warning {
  color: #f59e0b;
}

:global(.dark) .icon-warning {
  color: #d97706;
}

.icon-info {
  color: #2563eb;
}

:global(.dark) .icon-info {
  color: #3b82f6;
}

/* Text Formatting */
.toast-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.toast-title {
  margin: 0;
  font-size: 0.925rem;
  font-weight: 600;
  line-height: 1.25;
  color: #0f172a;
}

#app-viewport.dark-theme .toast-title,
:global(.dark) .toast-title {
  color: #f8fafc;
}

.toast-message {
  margin: 0;
  font-size: 0.85rem;
  font-weight: 400;
  line-height: 1.4;
  color: #64748b;
}

#app-viewport.dark-theme .toast-message,
:global(.dark) .toast-message {
  color: #94a3b8;
}

/* Close Button */
.toast-close-btn {
  background: transparent;
  border: none;
  padding: 2px;
  margin: -2px -2px 0 0;
  cursor: pointer;
  color: #94a3b8;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color 0.15s ease, background-color 0.15s ease;
}

.toast-close-btn:hover {
  color: #334155;
  background-color: #f1f5f9;
}

:global(.dark) .toast-close-btn {
  color: #64748b;
}

:global(.dark) .toast-close-btn:hover {
  color: #f1f5f9;
  background-color: #1e293b;
}

.close-icon {
  width: 16px;
  height: 16px;
}

/* Entrance / Exit Animations */
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

.toast-enter-from {
  opacity: 0;
  transform: translateY(-16px) scale(0.96);
}

.toast-leave-to {
  opacity: 0;
  transform: translateX(100%);
}
</style>