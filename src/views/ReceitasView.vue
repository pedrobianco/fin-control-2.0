<script setup>
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useTransactionsStore } from '../stores/transactions'
import { useCategoriesStore } from '../stores/categories'
import { useAccountsStore } from '../stores/accounts'
import { useRecurrenceStore } from '../stores/recurrence'
import { usePeriodStore } from '../stores/period'
import { useToastStore } from '../stores/toast'
import { formatBRL } from '../lib/domain/money'
import { shortDate, todayISO } from '../lib/domain/cards'
import { supabaseReady } from '../lib/supabase'
import FcButton from '../components/ui/FcButton.vue'
import FcBadge from '../components/ui/FcBadge.vue'
import FcEmpty from '../components/ui/FcEmpty.vue'

const router = useRouter()
const tx = useTransactionsStore()
const cats = useCategoriesStore()
const accounts = useAccountsStore()
const recurrence = useRecurrenceStore()
const period = usePeriodStore()
const toast = useToastStore()

onMounted(() => {
  if (!supabaseReady) return
  cats.load().catch(() => {})
  accounts.load().catch(() => {})
  recurrence.materializeAll().catch((e) => toast.show(e.message, 'error'))
})

const monthIncomes = computed(() => tx.incomes.filter((i) => i.competence_month === period.month))
const list = computed(() => [...monthIncomes.value].sort((a, b) => (a.event_date < b.event_date ? 1 : -1)))
const previsto = computed(() => monthIncomes.value.reduce((s, i) => s + Number(i.amount), 0))
const realizado = computed(() => monthIncomes.value.filter((i) => i.status === 'cleared').reduce((s, i) => s + Number(i.paid_amount ?? i.amount), 0))
const aReceber = computed(() => monthIncomes.value.filter((i) => i.status !== 'cleared').reduce((s, i) => s + Number(i.amount), 0))

async function receber(i) {
  try {
    await tx.update(i.id, { cash_date: todayISO(), paid_amount: i.amount, status: 'cleared' })
    await accounts.load(true)
    toast.show('Receita recebida.')
  } catch (e) { toast.show(e.message, 'error') }
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para usar receitas.</p>

    <div class="head">
      <div>
        <p class="eyebrow">{{ period.label }}</p>
        <div class="strip">
          <div><span class="k">Previsto</span><span class="v num">{{ formatBRL(previsto) }}</span></div>
          <div><span class="k">Realizado</span><span class="v num" style="color:var(--income)">{{ formatBRL(realizado) }}</span></div>
          <div><span class="k">A receber</span><span class="v num" style="color:var(--warning)">{{ formatBRL(aReceber) }}</span></div>
        </div>
      </div>
      <FcButton @click="router.push('/lancamentos?tipo=receita')">Nova receita</FcButton>
    </div>

    <FcEmpty v-if="tx.loaded && monthIncomes.length === 0" title="Nenhuma receita ainda"
             :hint="`Nenhum lançamento em ${period.label}. Troque o mês na barra de topo ou registre uma nova receita.`">
      <FcButton @click="router.push('/lancamentos?tipo=receita')">Nova receita</FcButton>
    </FcEmpty>

    <div v-else class="list">
      <div v-for="i in list" :key="i.id" class="row">
        <div class="info">
          <div class="t">{{ i.description }}</div>
          <div class="s muted">{{ cats.categories.find(c => c.id === i.category_id)?.name || 'Sem categoria' }} · {{ shortDate(i.event_date) }}</div>
        </div>
        <div class="right">
          <FcBadge :tone="i.status === 'cleared' ? 'income' : 'warning'">{{ i.status === 'cleared' ? 'recebido' : 'a receber' }}</FcBadge>
          <div class="amt num" style="color:var(--income)">{{ formatBRL(i.paid_amount ?? i.amount) }}</div>
        </div>
        <FcButton v-if="i.status !== 'cleared'" variant="line" @click="receber(i)">Receber</FcButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.strip { display: flex; gap: 22px; flex-wrap: wrap; }
.strip .k { font-size: 11.5px; color: var(--text-2); font-weight: 600; display: block; }
.strip .v { font-size: 18px; font-weight: 770; margin-top: 3px; display: block; }
.list { display: flex; flex-direction: column; gap: 8px; }
.row { display: flex; align-items: center; gap: 12px; background: var(--surface); border: 1px solid var(--hairline); border-radius: var(--r-md); box-shadow: var(--shadow-sm); padding: 12px 14px; }
.info { flex: 1; min-width: 0; }
.info .t { font-size: 14px; font-weight: 650; }
.info .s { font-size: 12px; margin-top: 2px; }
.right { text-align: right; }
.right .amt { font-size: 14.5px; font-weight: 750; margin-top: 3px; }
</style>
