import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as accountsRepo from '../lib/repos/accounts'
import * as transfersRepo from '../lib/repos/transfers'
import * as invoicesRepo from '../lib/repos/cardInvoices'
import { useSessionStore } from './session'
import { useTransactionsStore } from './transactions'

export const useAccountsStore = defineStore('accounts', () => {
  const accounts = ref([])
  const transfers = ref([])
  const cardPayments = ref([]) // pagamentos de fatura (card_invoices) que debitam contas
  const loaded = ref(false)
  const loading = ref(false)

  const activeAccounts = computed(() => accounts.value.filter((a) => !a.archived))

  function balanceOf(accountId) {
    const acc = accounts.value.find((a) => a.id === accountId)
    if (!acc) return 0
    let bal = Number(acc.initial_balance) || 0
    for (const t of transfers.value) {
      if (t.from_account_id === accountId) bal -= Number(t.amount)
      if (t.to_account_id === accountId) bal += Number(t.amount)
    }
    for (const p of cardPayments.value) {
      if (p.paid_from_account_id === accountId) bal -= Number(p.paid_amount)
    }
    for (const t of useTransactionsStore().active) {
      if (t.card_id || t.account_id !== accountId || !t.cash_date) continue
      const v = Number(t.paid_amount ?? t.amount)
      bal += t.type === 'income' ? v : -v
    }
    return bal
  }

  const consolidated = computed(() =>
    activeAccounts.value
      .filter((a) => a.include_in_consolidated)
      .reduce((sum, a) => sum + balanceOf(a.id), 0)
  )

  // Extrato por conta: saldo inicial + transferências, com saldo corrente acumulado.
  // (M4/M5 acrescentam faturas pagas e lançamentos como novas fontes de evento.)
  function ledgerOf(accountId) {
    const acc = accounts.value.find((a) => a.id === accountId)
    if (!acc) return []
    const events = [{
      date: (acc.created_at || '').slice(0, 10),
      label: 'Saldo inicial', delta: Number(acc.initial_balance) || 0, kind: 'initial',
    }]
    for (const t of transfers.value) {
      if (t.from_account_id === accountId) {
        const to = accounts.value.find((a) => a.id === t.to_account_id)
        events.push({ date: t.date, label: `Transferência → ${to?.name || '—'}`, delta: -Number(t.amount), kind: 'out' })
      }
      if (t.to_account_id === accountId) {
        const from = accounts.value.find((a) => a.id === t.from_account_id)
        events.push({ date: t.date, label: `Transferência ← ${from?.name || '—'}`, delta: Number(t.amount), kind: 'in' })
      }
    }
    for (const p of cardPayments.value) {
      if (p.paid_from_account_id === accountId) {
        events.push({ date: p.paid_date, label: 'Pagamento de fatura', delta: -Number(p.paid_amount), kind: 'out' })
      }
    }
    for (const t of useTransactionsStore().active) {
      if (t.card_id || t.account_id !== accountId || !t.cash_date) continue
      const v = Number(t.paid_amount ?? t.amount)
      events.push({
        date: t.cash_date, label: t.description || (t.type === 'income' ? 'Receita' : 'Despesa'),
        delta: t.type === 'income' ? v : -v, kind: t.type === 'income' ? 'in' : 'out',
      })
    }
    events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    let running = 0
    return events.map((e, i) => { running += e.delta; return { ...e, id: i, balance: running } })
  }

  async function load(force = false) {
    if (loaded.value && !force) return
    loading.value = true
    try {
      const [a, t, inv] = await Promise.all([
        accountsRepo.listAccounts(), transfersRepo.listTransfers(), invoicesRepo.listInvoices(),
        useTransactionsStore().load(force),
      ])
      accounts.value = a
      transfers.value = t
      cardPayments.value = inv.filter((p) => p.paid_from_account_id && p.paid_amount != null)
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function addAccount(payload) {
    const uid = useSessionStore().user?.id
    const created = await accountsRepo.createAccount(uid, payload)
    accounts.value.push(created)
    return created
  }

  async function editAccount(id, patch) {
    const updated = await accountsRepo.updateAccount(id, patch)
    const i = accounts.value.findIndex((a) => a.id === id)
    if (i >= 0) accounts.value[i] = updated
  }

  async function archiveAccount(id) {
    await accountsRepo.archiveAccount(id)
    const acc = accounts.value.find((a) => a.id === id)
    if (acc) acc.archived = true
  }

  async function removeAccount(id) {
    await accountsRepo.deleteAccount(id)
    accounts.value = accounts.value.filter((a) => a.id !== id)
  }

  async function addTransfer(payload) {
    const uid = useSessionStore().user?.id
    const created = await transfersRepo.createTransfer(uid, payload)
    transfers.value.unshift(created)
    return created
  }

  return {
    accounts, transfers, loaded, loading, activeAccounts, consolidated,
    balanceOf, ledgerOf, load, addAccount, editAccount, archiveAccount, removeAccount, addTransfer,
  }
})
