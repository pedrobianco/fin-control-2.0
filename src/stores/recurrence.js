import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import * as rulesRepo from '../lib/repos/recurrence'
import * as txRepo from '../lib/repos/transactions'
import { useSessionStore } from './session'
import { useTransactionsStore } from './transactions'
import { useCardsStore } from './cards'
import { useAccountsStore } from './accounts'
import { addMonthsToDate, daysInMonth, monthOf, invoiceCompetence, todayISO } from '../lib/domain/cards'

export const useRecurrenceStore = defineStore('recurrence', () => {
  const rules = ref([])
  const loaded = ref(false)
  const loading = ref(false)
  const materializing = ref(false)

  const active = computed(() => rules.value.filter((r) => r.active))

  async function load(force = false) {
    if (loaded.value && !force) return
    loading.value = true
    try { rules.value = await rulesRepo.listRules(); loaded.value = true }
    finally { loading.value = false }
  }

  // Horizonte: até o fim do mês que vem, para os fixos aparecerem antes de vencer.
  function horizonDate() {
    const [y, m] = todayISO().split('-').map(Number)
    let hy = y, hm = m + 1
    if (hm > 12) { hm = 1; hy += 1 }
    return `${hy}-${String(hm).padStart(2, '0')}-${String(daysInMonth(hy, hm)).padStart(2, '0')}`
  }

  function instanceFor(rule, date) {
    const base = {
      description: rule.description, amount: rule.amount, category_id: rule.category_id || null,
      recurrence_rule_id: rule.id, event_date: date,
    }
    if (rule.kind === 'income') {
      return {
        ...base, type: 'income', card_id: null, account_id: rule.account_id || null,
        competence_month: monthOf(date), due_date: null,
        cash_date: rule.auto_confirm ? date : null, paid_amount: rule.auto_confirm ? rule.amount : null,
        status: rule.auto_confirm ? 'cleared' : 'pending',
      }
    }
    if (rule.card_id) {
      const card = useCardsStore().cards.find((c) => c.id === rule.card_id)
      return {
        ...base, type: 'expense', card_id: rule.card_id, account_id: null,
        competence_month: card ? invoiceCompetence(date, card.closing_day) : monthOf(date),
        due_date: null, cash_date: null, status: 'pending',
      }
    }
    // despesa em conta: conta a pagar (pendente) ou débito automático (auto_confirm)
    return {
      ...base, type: 'expense', card_id: null, account_id: rule.auto_confirm ? (rule.account_id || null) : null,
      competence_month: monthOf(date), due_date: date,
      cash_date: rule.auto_confirm ? date : null, paid_amount: rule.auto_confirm ? rule.amount : null,
      status: rule.auto_confirm ? 'cleared' : 'pending',
    }
  }

  async function materializeAll() {
    if (materializing.value) return 0
    materializing.value = true
    try {
      const tx = useTransactionsStore()
      const cards = useCardsStore()
      await Promise.all([load(), tx.load(), cards.load()])
      const horizon = horizonDate()
      const rows = []
      let touchesCash = false
      for (const rule of active.value) {
        const step = Math.max(1, Number(rule.interval_n) || 1)
        const existing = new Set(
          tx.transactions.filter((t) => t.recurrence_rule_id === rule.id).map((t) => t.event_date)
        )
        for (let k = 0; k < 600; k++) {
          const date = addMonthsToDate(rule.start_date, k * step)
          if (date > horizon) break
          if (rule.end_date && date > rule.end_date) break
          if (existing.has(date)) continue
          const inst = instanceFor(rule, date)
          if (inst.cash_date) touchesCash = true
          rows.push(inst)
        }
      }
      if (rows.length) {
        const uid = useSessionStore().user?.id
        await txRepo.createTransactions(uid, rows)
        await Promise.all([tx.load(true), cards.load(true)])
        if (touchesCash) await useAccountsStore().load(true)
      }
      return rows.length
    } finally {
      materializing.value = false
    }
  }

  async function addRule(payload) {
    const uid = useSessionStore().user?.id
    const created = await rulesRepo.createRule(uid, payload)
    rules.value.push(created)
    return created
  }
  async function editRule(id, patch) {
    const updated = await rulesRepo.updateRule(id, patch)
    const i = rules.value.findIndex((r) => r.id === id)
    if (i >= 0) rules.value[i] = updated
  }
  async function setActive(id, value) { return editRule(id, { active: value }) }
  async function removeRule(id) {
    await rulesRepo.deleteRule(id)
    rules.value = rules.value.filter((r) => r.id !== id)
  }

  return { rules, loaded, loading, active, load, materializeAll, addRule, editRule, setActive, removeRule }
})
