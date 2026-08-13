import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useToastStore = defineStore('toast', () => {
  const items = ref([])
  let seq = 0

  function show(message, type = 'success') {
    const id = ++seq
    items.value.push({ id, message, type })
    setTimeout(() => dismiss(id), 4000)
  }
  function dismiss(id) {
    items.value = items.value.filter((t) => t.id !== id)
  }

  return { items, show, dismiss }
})
