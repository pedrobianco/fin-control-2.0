import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as cardsRepo from '../lib/repos/cards'
import * as txRepo from '../lib/repos/transactions'
import * as invoicesRepo from '../lib/repos/cardInvoices'
import { useSessionStore } from './session'
import { useAccountsStore } from './accounts'
import { invoiceCompetence, currentCompetence, invoiceDates, addMonths } from '../lib/domain/cards'

export const useCardsStore = defineStore('cards', () => {
  const cards = ref([])
  const purchases = ref([]) // transactions com card_id
  const payments = ref([])  // card_invoices pagas/registradas
  const loaded = ref(false)
  const loading = ref(false)

  function activeCards() {
    return cards.value.filter((c) => !c.archived)
  }

  // Faturas de um cartão, agrupando compras por competência.
  function invoicesOf(cardId) {
    const card = cards.value.find((c) => c.id === cardId)
    if (!card) return []
    const groups = {}
    for (const p of purchases.value) {
      if (p.card_id !== cardId) continue
      const comp = p.competence_month
      ;(groups[comp] ||= []).push(p)
    }
    return Object.keys(groups).sort().reverse().map((comp) => {
      const items = groups[comp]
      const total = items.reduce((s, p) => s + Number(p.amount), 0)
      const payment = payments.value.find((pay) => pay.card_id === cardId && pay.competence_month === comp)
      const { closingDate, dueDate } = invoiceDates(comp, card.closing_day, card.due_day)
      return {
        competence: comp, items, total,
        status: payment ? 'paid' : 'open',
        payment, closingDate, dueDate,
      }
    })
  }

  function currentInvoice(cardId) {
    const card = cards.value.find((c) => c.id === cardId)
    if (!card) return null
    const comp = currentCompetence(card.closing_day)
    return invoicesOf(cardId).find((inv) => inv.competence === comp)
      || { competence: comp, items: [], total: 0, status: 'open', ...invoiceDates(comp, card.closing_day, card.due_day) }
  }

  function usedLimit(cardId) {
    // soma das faturas não pagas (compras que ainda pesam no limite)
    return invoicesOf(cardId).filter((inv) => inv.status !== 'paid').reduce((s, inv) => s + inv.total, 0)
  }

  function availableLimit(cardId) {
    const card = cards.value.find((c) => c.id === cardId)
    if (!card) return 0
    return Number(card.limit_amount) - usedLimit(cardId)
  }

  async function load(force = false) {
    if (loaded.value && !force) return
    loading.value = true
    try {
      const [c, p, pay] = await Promise.all([
        cardsRepo.listCards(), txRepo.listCardPurchases(), invoicesRepo.listInvoices(),
      ])
      cards.value = c
      purchases.value = p
      payments.value = pay
      loaded.value = true
    } finally {
      loading.value = false
    }
  }

  async function addCard(payload) {
    const uid = useSessionStore().user?.id
    const created = await cardsRepo.createCard(uid, payload)
    cards.value.push(created)
    return created
  }

  async function editCard(id, patch) {
    const updated = await cardsRepo.updateCard(id, patch)
    const i = cards.value.findIndex((c) => c.id === id)
    if (i >= 0) cards.value[i] = updated
  }

  async function archiveCard(id) {
    await cardsRepo.archiveCard(id)
    const card = cards.value.find((c) => c.id === id)
    if (card) card.archived = true
  }

  async function removeCard(id) {
    await cardsRepo.deleteCard(id)
    cards.value = cards.value.filter((c) => c.id !== id)
  }

  // Compra no cartão: cria transação (card_id, sem cash_date), competência derivada da data.
  async function addPurchase({ cardId, description, amount, categoryId, date }) {
    const uid = useSessionStore().user?.id
    const card = cards.value.find((c) => c.id === cardId)
    const competence = invoiceCompetence(date, card.closing_day)
    const created = await txRepo.createTransaction(uid, {
      type: 'expense', description, amount, category_id: categoryId || null,
      card_id: cardId, account_id: null, competence_month: competence,
      event_date: date, cash_date: null, status: 'pending',
    })
    purchases.value.unshift(created)
    return created
  }

  // Compra parcelada: N lançamentos em competências consecutivas (Descrição (i/N)).
  async function addInstallments({ cardId, description, total, categoryId, date, installments }) {
    const uid = useSessionStore().user?.id
    const card = cards.value.find((c) => c.id === cardId)
    const base = invoiceCompetence(date, card.closing_day)
    const groupId = crypto.randomUUID()
    const per = Math.round((total / installments) * 100) / 100
    const rows = []
    let acc = 0
    for (let i = 1; i <= installments; i++) {
      const amount = i === installments ? Math.round((total - acc) * 100) / 100 : per
      acc += amount
      rows.push({
        type: 'expense', description: `${description} (${i}/${installments})`, amount,
        category_id: categoryId || null, card_id: cardId, account_id: null,
        competence_month: addMonths(base, i - 1), event_date: date, cash_date: null, status: 'pending',
        installment_group_id: groupId, installment_current: i, installment_total: installments,
      })
    }
    const created = await txRepo.createTransactions(uid, rows)
    purchases.value.unshift(...created)
    return created
  }

  // Pagar fatura: evento de caixa (debita a conta pagadora, libera limite, não é despesa de categoria).
  async function payInvoice({ cardId, competence, amount, date, accountId }) {
    const uid = useSessionStore().user?.id
    const card = cards.value.find((c) => c.id === cardId)
    const { closingDate, dueDate } = invoiceDates(competence, card.closing_day, card.due_day)
    const saved = await invoicesRepo.payInvoice(uid, {
      card_id: cardId, competence_month: competence, paid_amount: amount,
      paid_date: date, paid_from_account_id: accountId, closing_date: closingDate, due_date: dueDate,
    })
    const i = payments.value.findIndex((p) => p.card_id === cardId && p.competence_month === competence)
    if (i >= 0) payments.value[i] = saved
    else payments.value.push(saved)
    // reflete no saldo/extrato da conta pagadora
    await useAccountsStore().load(true)
    return saved
  }

  return {
    cards, purchases, payments, loaded, loading,
    activeCards, invoicesOf, currentInvoice, usedLimit, availableLimit,
    load, addCard, editCard, archiveCard, removeCard, addPurchase, addInstallments, payInvoice,
  }
})
