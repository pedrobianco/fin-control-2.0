import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as txRepo from '../lib/repos/transactions'
import { useSessionStore } from './session'

// Fonte única de transações (despesas à vista, contas a pagar, receitas).
// Compras no cartão são geridas pelo store de cartões (mesma tabela, subconjunto card_id).
export const useTransactionsStore = defineStore('transactions', () => {
  const transactions = ref([])
  const loaded = ref(false)
  const loading = ref(false)

  const active = computed(() => transactions.value.filter((t) => !t.archived))
  // Contas a pagar: despesas com vencimento e sem cartão.
  const bills = computed(() => active.value.filter((t) => t.type === 'expense' && t.due_date && !t.card_id))
  const incomes = computed(() => active.value.filter((t) => t.type === 'income'))

  async function load(force = false) {
    if (loaded.value && !force) return
    loading.value = true
    try {
      transactions.value = await txRepo.listTransactions()
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function add(payload) {
    const uid = useSessionStore().user?.id
    const created = await txRepo.createTransaction(uid, payload)
    transactions.value.unshift(created)
    return created
  }

  async function update(id, patch) {
    const updated = await txRepo.updateTransaction(id, patch)
    const i = transactions.value.findIndex((t) => t.id === id)
    if (i >= 0) transactions.value[i] = updated
    return updated
  }

  // Retorna as linhas efetivamente inseridas (duplicadas por import_hash já vêm puladas).
  async function importBatch(rows) {
    const uid = useSessionStore().user?.id
    const inserted = await txRepo.importTransactions(uid, rows)
    await load(true)
    return inserted
  }

  return { transactions, loaded, loading, active, bills, incomes, load, add, update, importBatch }
})
