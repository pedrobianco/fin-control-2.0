import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as repo from '../lib/repos/goals'
import { useSessionStore } from './session'

export const useGoalsStore = defineStore('goals', () => {
  const goals = ref([])
  const contributions = ref([])
  const loaded = ref(false)
  const loading = ref(false)

  const active = computed(() => goals.value.filter((g) => !g.archived))

  function savedOf(goalId) {
    return contributions.value.filter((c) => c.goal_id === goalId).reduce((s, c) => s + Number(c.amount), 0)
  }
  function progressOf(goalId) {
    const g = goals.value.find((x) => x.id === goalId)
    if (!g || !Number(g.target_amount)) return 0
    return Math.min(1, savedOf(goalId) / Number(g.target_amount))
  }

  async function load(force = false) {
    if (loaded.value && !force) return
    loading.value = true
    try {
      const [g, c] = await Promise.all([repo.listGoals(), repo.listContributions()])
      goals.value = g
      contributions.value = c
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function addGoal(payload) {
    const uid = useSessionStore().user?.id
    const created = await repo.createGoal(uid, payload)
    goals.value.push(created)
    return created
  }
  async function editGoal(id, patch) {
    const updated = await repo.updateGoal(id, patch)
    const i = goals.value.findIndex((g) => g.id === id)
    if (i >= 0) goals.value[i] = updated
  }
  async function archiveGoal(id) {
    await repo.updateGoal(id, { archived: true })
    const g = goals.value.find((x) => x.id === id)
    if (g) g.archived = true
  }

  async function removeGoal(id) {
    await repo.deleteGoal(id)
    goals.value = goals.value.filter((g) => g.id !== id)
  }
  async function addContribution(payload) {
    const uid = useSessionStore().user?.id
    const created = await repo.createContribution(uid, payload)
    contributions.value.push(created)
    return created
  }

  return { goals, contributions, loaded, loading, active, savedOf, progressOf, load, addGoal, editGoal, archiveGoal, removeGoal, addContribution }
})
