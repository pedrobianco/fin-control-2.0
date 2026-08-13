import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as categoriesRepo from '../lib/repos/categories'
import { useSessionStore } from './session'

export const useCategoriesStore = defineStore('categories', () => {
  const categories = ref([])
  const loaded = ref(false)
  const loading = ref(false)

  const active = computed(() => categories.value.filter((c) => !c.archived))
  const roots = computed(() => active.value.filter((c) => !c.parent_id))

  function childrenOf(id) {
    return active.value.filter((c) => c.parent_id === id)
  }
  function rootsByKind(kind) {
    return roots.value.filter((c) => c.kind === kind)
  }

  async function load(force = false) {
    if (loaded.value && !force) return
    loading.value = true
    try {
      categories.value = await categoriesRepo.listCategories()
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function addCategory(payload) {
    const uid = useSessionStore().user?.id
    const created = await categoriesRepo.createCategory(uid, payload)
    categories.value.push(created)
    return created
  }

  async function editCategory(id, patch) {
    const updated = await categoriesRepo.updateCategory(id, patch)
    const i = categories.value.findIndex((c) => c.id === id)
    if (i >= 0) categories.value[i] = updated
  }

  async function archiveCategory(id) {
    await categoriesRepo.archiveCategory(id)
    const cat = categories.value.find((c) => c.id === id)
    if (cat) cat.archived = true
  }

  async function removeCategory(id) {
    await categoriesRepo.deleteCategory(id)
    categories.value = categories.value.filter((c) => c.id !== id)
  }

  return {
    categories, loaded, loading, active, roots,
    childrenOf, rootsByKind, load, addCategory, editCategory, archiveCategory, removeCategory,
  }
})
