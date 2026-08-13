import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as repo from '../lib/repos/budgets'
import { useSessionStore } from './session'

export const useBudgetsStore = defineStore('budgets', () => {
  const budgets = ref([])
  const loaded = ref(false)

  async function load(force = false) {
    if (loaded.value && !force) return
    budgets.value = await repo.listBudgets()
    loaded.value = true
  }

  function limitFor(categoryId, monthRef) {
    return budgets.value.find((b) => b.category_id === categoryId && b.month_ref === monthRef)?.limit_amount ?? null
  }

  async function setLimit(categoryId, monthRef, amount) {
    const uid = useSessionStore().user?.id
    const saved = await repo.upsertBudget(uid, { category_id: categoryId, month_ref: monthRef, limit_amount: amount })
    const i = budgets.value.findIndex((b) => b.category_id === categoryId && b.month_ref === monthRef)
    if (i >= 0) budgets.value[i] = saved
    else budgets.value.push(saved)
    return saved
  }

  return { budgets, loaded, load, limitFor, setLimit }
})
