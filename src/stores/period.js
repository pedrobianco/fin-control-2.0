import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { addMonths, monthLabel, todayISO } from '../lib/domain/cards'

// Mês (competência) selecionado, compartilhado pela appbar e pelo dashboard.
export const usePeriodStore = defineStore('period', () => {
  const month = ref(todayISO().slice(0, 7))
  const label = computed(() => monthLabel(month.value))
  function prev() { month.value = addMonths(month.value, -1) }
  function next() { month.value = addMonths(month.value, 1) }
  function set(m) { month.value = m }
  return { month, label, prev, next, set }
})
