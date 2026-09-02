<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useTransactionsStore } from '../stores/transactions'
import { useCategoriesStore } from '../stores/categories'
import { useAccountsStore } from '../stores/accounts'
import { useRecurrenceStore } from '../stores/recurrence'
import { usePeriodStore } from '../stores/period'
import { useToastStore } from '../stores/toast'
import { formatBRL, parseMoney } from '../lib/domain/money'
import { monthOf, shortDate, todayISO } from '../lib/domain/cards'
import { supabaseReady } from '../lib/supabase'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcSheet from '../components/ui/FcSheet.vue'
import FcBadge from '../components/ui/FcBadge.vue'
import FcEmpty from '../components/ui/FcEmpty.vue'

const tx = useTransactionsStore()
const cats = useCategoriesStore()
const accounts = useAccountsStore()
const recurrence = useRecurrenceStore()
const period = usePeriodStore()
const toast = useToastStore()

const filter = ref('todos')
const busy = ref(false)
const today = todayISO()

onMounted(() => {
  if (!supabaseReady) return
  cats.load().catch(() => {})
  accounts.load().catch(() => {})
  recurrence.materializeAll().catch((e) => toast.show(e.message, 'error'))
})

const isOverdue = (b) => b.status !== 'cleared' && b.due_date && b.due_date < today
function statusOf(b) {
  if (b.status === 'cleared') return { key: 'pago', tone: 'income', label: 'pago' }
  if (isOverdue(b)) return { key: 'atrasado', tone: 'overdue', label: 'atrasado' }
  return { key: 'aberto', tone: 'info', label: 'em aberto' }
}

const monthBills = computed(() => tx.bills.filter((b) => b.competence_month === period.month))
const sorted = computed(() => [...monthBills.value].sort((a, b) => (a.due_date < b.due_date ? -1 : 1)))
const filtered = computed(() => {
  if (filter.value === 'todos') return sorted.value
  return sorted.value.filter((b) => statusOf(b).key === filter.value)
})
const sumOpen = computed(() => monthBills.value.filter((b) => b.status !== 'cleared').reduce((s, b) => s + Number(b.amount), 0))
const sumPaid = computed(() => monthBills.value.filter((b) => b.status === 'cleared').reduce((s, b) => s + Number(b.paid_amount ?? b.amount), 0))
const sumLate = computed(() => monthBills.value.filter(isOverdue).reduce((s, b) => s + Number(b.amount), 0))
const expenseCats = computed(() => cats.active.filter((c) => c.kind === 'expense'))

/* nova conta a pagar */
const newSheet = ref(false)
const form = reactive({ description: '', categoryId: '', amount: '', due_date: today })
function openNew() {
  Object.assign(form, { description: '', categoryId: '', amount: '', due_date: today })
  newSheet.value = true
}
async function save() {
  const amount = parseMoney(form.amount)
  if (!form.description.trim()) return toast.show('Descreva a conta.', 'error')
  if (amount <= 0) return toast.show('Informe o valor.', 'error')
  busy.value = true
  try {
    await tx.add({
      type: 'expense', description: form.description.trim(), amount, category_id: form.categoryId || null,
      account_id: null, card_id: null, competence_month: monthOf(form.due_date), event_date: form.due_date,
      due_date: form.due_date, cash_date: null, status: 'pending',
    })
    toast.show('Conta a pagar criada.')
    newSheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}

/* pagar */
const paySheet = ref(false)
const paying = ref(null)
const pay = reactive({ accountId: '', amount: '', date: today })
function openPay(b) {
  paying.value = b
  Object.assign(pay, { accountId: accounts.activeAccounts[0]?.id || '', amount: String(Number(b.amount).toFixed(2)).replace('.', ','), date: today })
  paySheet.value = true
}
async function savePay() {
  const amount = parseMoney(pay.amount)
  if (!pay.accountId) return toast.show('Escolha a conta pagadora.', 'error')
  if (amount <= 0) return toast.show('Informe o valor pago.', 'error')
  busy.value = true
  try {
    await tx.update(paying.value.id, { account_id: pay.accountId, cash_date: pay.date, paid_amount: amount, status: 'cleared' })
    await accounts.load(true)
    toast.show('Conta paga.')
    paySheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para usar contas a pagar.</p>

    <div class="head">
      <div>
        <p class="eyebrow">{{ period.label }}</p>
        <div class="strip">
          <div><span class="k">A pagar</span><span class="v num">{{ formatBRL(sumOpen) }}</span></div>
          <div><span class="k">Pago</span><span class="v num" style="color:var(--income)">{{ formatBRL(sumPaid) }}</span></div>
          <div><span class="k">Atrasado</span><span class="v num" style="color:var(--overdue)">{{ formatBRL(sumLate) }}</span></div>
        </div>
      </div>
      <FcButton @click="openNew">Nova conta a pagar</FcButton>
    </div>

    <div class="chips">
      <button v-for="f in ['todos', 'aberto', 'pago', 'atrasado']" :key="f" class="chip" :class="{ on: filter === f }" @click="filter = f">{{ f }}</button>
    </div>

    <FcEmpty v-if="tx.loaded && monthBills.length === 0" title="Nenhuma conta a pagar"
             :hint="`Nenhum lançamento em ${period.label}. Troque o mês na barra de topo ou cadastre um novo.`">
      <FcButton @click="openNew">Criar conta a pagar</FcButton>
    </FcEmpty>

    <div v-else class="list">
      <div v-for="b in filtered" :key="b.id" class="row">
        <div class="info">
          <div class="t">{{ b.description }}</div>
          <div class="s muted">{{ cats.categories.find(c => c.id === b.category_id)?.name || 'Sem categoria' }} · vence {{ shortDate(b.due_date) }}</div>
        </div>
        <div class="right">
          <FcBadge :tone="statusOf(b).tone">{{ statusOf(b).label }}</FcBadge>
          <div class="amt num">{{ formatBRL(b.paid_amount ?? b.amount) }}</div>
        </div>
        <FcButton v-if="b.status !== 'cleared'" variant="line" @click="openPay(b)">Pagar</FcButton>
      </div>
    </div>
  </div>

  <FcSheet :open="newSheet" title="Nova conta a pagar" @close="newSheet = false">
    <form class="form" @submit.prevent="save">
      <FcField label="Descrição"><input v-model="form.description" type="text" placeholder="Ex.: Aluguel" required /></FcField>
      <FcField label="Categoria">
        <select v-model="form.categoryId"><option value="">Sem categoria</option><option v-for="c in expenseCats" :key="c.id" :value="c.id">{{ c.name }}</option></select>
      </FcField>
      <div class="grid2">
        <FcField label="Valor previsto"><input v-model="form.amount" inputmode="decimal" placeholder="0,00" /></FcField>
        <FcField label="Vencimento"><input v-model="form.due_date" type="date" /></FcField>
      </div>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar' }}</FcButton>
    </form>
  </FcSheet>

  <FcSheet :open="paySheet" title="Pagar conta" @close="paySheet = false">
    <form class="form" @submit.prevent="savePay">
      <p class="pinfo muted">{{ paying?.description }} · previsto {{ formatBRL(paying?.amount || 0) }}</p>
      <FcField label="Pagar com a conta">
        <select v-model="pay.accountId"><option v-for="a in accounts.activeAccounts" :key="a.id" :value="a.id">{{ a.name }} — {{ formatBRL(accounts.balanceOf(a.id)) }}</option></select>
      </FcField>
      <div class="grid2">
        <FcField label="Valor pago"><input v-model="pay.amount" inputmode="decimal" placeholder="0,00" /></FcField>
        <FcField label="Data"><input v-model="pay.date" type="date" /></FcField>
      </div>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Confirmar pagamento' }}</FcButton>
    </form>
  </FcSheet>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.strip { display: flex; gap: 22px; flex-wrap: wrap; }
.strip .k { font-size: 11.5px; color: var(--text-2); font-weight: 600; display: block; }
.strip .v { font-size: 18px; font-weight: 770; margin-top: 3px; display: block; }
.chips { display: flex; gap: 8px; flex-wrap: wrap; }
.chip { font: inherit; font-size: 12.5px; font-weight: 650; padding: 7px 13px; border-radius: 999px; cursor: pointer; border: 1px solid var(--hairline); background: var(--surface); color: var(--text-2); text-transform: capitalize; }
.chip.on { background: var(--brand); color: #fff; border-color: transparent; }
.list { display: flex; flex-direction: column; gap: 8px; }
.row { display: flex; align-items: center; gap: 12px; background: var(--surface); border: 1px solid var(--hairline); border-radius: var(--r-md); box-shadow: var(--shadow-sm); padding: 12px 14px; }
.info { flex: 1; min-width: 0; }
.info .t { font-size: 14px; font-weight: 650; }
.info .s { font-size: 12px; margin-top: 2px; }
.right { text-align: right; }
.right .amt { font-size: 14.5px; font-weight: 750; margin-top: 3px; }
.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 4px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.pinfo { font-size: 13px; margin: 0; }
</style>
