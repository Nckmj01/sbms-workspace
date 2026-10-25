import { reactive } from 'vue'

const state = reactive({
    toasts: []
})

export function useToast() {
    const addToast = (message, type = 'info', duration = 4000) => {
        const id = Date.now() + Math.random()
        state.toasts.push({ id, message, type })

        setTimeout(() => {
            removeToast(id)
        }, duration)
    }

    const removeToast = (id) => {
        const index = state.toasts.findIndex(t => t.id === id)
        if (index !== -1) {
            state.toasts.splice(index, 1)
        }
    }

    return {
        toasts: state.toasts,
        addToast,
        removeToast
    }
}