<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePeriodStore } from '../stores/period'
import { useAccountsStore } from '../stores/accounts'
import { useCardsStore } from '../stores/cards'
import { useTransactionsStore } from '../stores/transactions'
import { useCategoriesStore } from '../stores/categories'
import { useBudgetsStore } from '../stores/budgets'
import { useGoalsStore } from '../stores/goals'
import { useRecurrenceStore } from '../stores/recurrence'
import { useToastStore } from '../stores/toast'
import { formatBRL, parseMoney } from '../lib/domain/money'
import { monthLabel, shortDate, addMonths, monthOf } from '../lib/domain/cards'
import { sumExpensesByCategory, totalsFor, monthlyTotals, donutSegments } from '../lib/domain/reports'
import { supabaseReady } from '../lib/supabase'
import FcCard from '../components/ui/FcCard.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcBadge from '../components/ui/FcBadge.vue'
import FcField from '../components/ui/FcField.vue'
import FcSheet from '../components/ui/FcSheet.vue'

const router = useRouter()
const period = usePeriodStore()
const accounts = useAccountsStore()
const cards = useCardsStore()
const tx = useTransactionsStore()
const cats = useCategoriesStore()
const budgets = useBudgetsStore()
const goals = useGoalsStore()
const recurrence = useRecurrenceStore()
const toast = useToastStore()

onMounted(() => {
  if (!supabaseReady) return
  accounts.load().catch(() => {})
  cards.load().catch(() => {})
  cats.load().catch(() => {})
  budgets.load().catch(() => {})
  goals.load().catch(() => {})
  recurrence.materializeAll().catch(() => {})
})

const month = computed(() => period.month)
const catName = (id) => cats.categories.find((c) => c.id === id)?.name || 'Sem categoria'
const catColor = (id) => cats.categories.find((c) => c.id === id)?.color || 'var(--cat-7)'

const totals = computed(() => totalsFor(tx.active, month.value))
const aPagar = computed(() => tx.bills.filter((b) => b.status !== 'cleared' && monthOf(b.due_date) === month.value).reduce((s, b) => s + Number(b.amount), 0))
const faturasAbertas = computed(() => cards.activeCards().reduce((s, c) => s + cards.usedLimit(c.id), 0))

// despesas por categoria
const catRows = computed(() => {
  const map = sumExpensesByCategory(tx.active, month.value)
  return Object.entries(map).map(([id, total]) => ({
    id, total, name: id === '__none__' ? 'Sem categoria' : catName(id), color: id === '__none__' ? 'var(--cat-7)' : catColor(id),
  })).sort((a, b) => b.total - a.total)
})
const catTotal = computed(() => catRows.value.reduce((s, r) => s + r.total, 0))
const segments = computed(() => donutSegments(catRows.value.map((r) => r.total)))

// receita x despesa 6 meses
const last6 = computed(() => Array.from({ length: 6 }, (_, i) => addMonths(month.value, i - 5)))
const series = computed(() => monthlyTotals(tx.active, last6.value))
const maxSeries = computed(() => Math.max(1, ...series.value.flatMap((s) => [s.income, s.expense])))

// próximos vencimentos
const upcoming = computed(() => {
  const items = tx.bills.filter((b) => b.status !== 'cleared').map((b) => ({ id: b.id, label: b.description, due: b.due_date, amount: Number(b.amount), tag: 'Conta' }))
  for (const c of cards.activeCards()) {
    const inv = cards.currentInvoice(c.id)
    if (inv && inv.total > 0 && inv.status !== 'paid') items.push({ id: c.id, label: `Fatura ${c.name}`, due: inv.dueDate, amount: inv.total, tag: 'Cartão' })
  }
  return items.sort((a, b) => (a.due < b.due ? -1 : 1)).slice(0, 5)
})

// orçamento
const budgetRows = computed(() => {
  const map = sumExpensesByCategory(tx.active, month.value)
  return budgets.budgets.filter((b) => b.month_ref === month.value).map((b) => {
    const spent = map[b.category_id] || 0
    const limit = Number(b.limit_amount) || 0
    return { id: b.category_id, name: catName(b.category_id), color: catColor(b.category_id), spent, limit, pct: limit ? spent / limit : 0 }
  }).sort((a, b) => b.pct - a.pct)
})

// metas
const goalRows = computed(() => goals.active.map((g) => ({ ...g, saved: goals.savedOf(g.id), pct: goals.progressOf(g.id) })))

/* definir orçamento */
const budgetSheet = ref(false)
const bform = reactive({ categoryId: '', amount: '' })
const busy = ref(false)
const expenseCats = computed(() => cats.active.filter((c) => c.kind === 'expense'))
function openBudget() { Object.assign(bform, { categoryId: expenseCats.value[0]?.id || '', amount: '' }); budgetSheet.value = true }
async function saveBudget() {
  if (!bform.categoryId) return toast.show('Escolha a categoria.', 'error')
  const amount = parseMoney(bform.amount)
  if (amount <= 0) return toast.show('Informe o limite.', 'error')
  busy.value = true
  try { await budgets.setLimit(bform.categoryId, month.value, amount); toast.show('Orçamento definido.'); budgetSheet.value = false }
  catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para ver seus dados.</p>

    <div class="grid kpis">
      <FcCard class="kpi hero">
        <div class="kl">Saldo consolidado</div>
        <div class="kv num">{{ formatBRL(accounts.consolidated) }}</div>
        <div class="km">{{ accounts.activeAccounts.length }} conta(s) · posição atual</div>
      </FcCard>
      <FcCard class="kpi">
        <div class="kl">A pagar em {{ period.label }}</div>
        <div class="kv num">{{ formatBRL(aPagar) }}</div>
        <RouterLink class="km link" to="/contas-a-pagar">ver contas a pagar ›</RouterLink>
      </FcCard>
      <FcCard class="kpi">
        <div class="kl">Faturas em aberto</div>
        <div class="kv num" style="color:var(--warning)">{{ formatBRL(faturasAbertas) }}</div>
        <RouterLink class="km link" to="/cartoes">ver cartões ›</RouterLink>
      </FcCard>
      <FcCard class="kpi">
        <div class="kl">Resultado do mês</div>
        <div class="kv num" :style="{ color: totals.income - totals.expense >= 0 ? 'var(--income)' : 'var(--expense)' }">{{ formatBRL(totals.income - totals.expense) }}</div>
        <div class="km">+{{ formatBRL(totals.income) }} · −{{ formatBRL(totals.expense) }}</div>
      </FcCard>
    </div>

    <div class="grid cols2">
      <FcCard class="chart">
        <div class="chart-hd"><b>Despesas por categoria</b><span class="tiny">{{ formatBRL(catTotal) }}</span></div>
        <div v-if="catRows.length === 0" class="muted mini">Nenhuma despesa em {{ period.label }}.</div>
        <div v-else class="donut-wrap">
          <svg class="donut" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="52" fill="none" stroke="var(--surface-2)" stroke-width="16" />
            <g fill="none" stroke-width="16">
              <circle v-for="(s, i) in segments" :key="i" cx="60" cy="60" r="52" :stroke="catRows[i].color"
                      :stroke-dasharray="`${s.dash} ${s.gap}`" :transform="`rotate(${s.rotate} 60 60)`" />
            </g>
            <text x="60" y="65" text-anchor="middle" fill="var(--text)" font-size="12" font-weight="800" font-family="system-ui">{{ catRows.length }} cat.</text>
          </svg>
          <div class="legend">
            <div v-for="r in catRows.slice(0, 7)" :key="r.id" class="lg">
              <span class="sw" :style="{ background: r.color }" /><span>{{ r.name }}</span><b class="num">{{ formatBRL(r.total) }}</b>
            </div>
          </div>
        </div>
      </FcCard>

      <FcCard class="chart">
        <div class="chart-hd"><b>Receita × Despesa</b><span class="tiny">6 meses</span></div>
        <svg viewBox="0 0 320 170" style="width:100%;height:auto" preserveAspectRatio="none">
          <g v-for="(s, i) in series" :key="i">
            <rect :x="18 + i * 50" :y="140 - (s.income / maxSeries) * 110" width="18" :height="(s.income / maxSeries) * 110" rx="3" fill="var(--income)" />
            <rect :x="38 + i * 50" :y="140 - (s.expense / maxSeries) * 110" width="18" :height="(s.expense / maxSeries) * 110" rx="3" fill="var(--expense)" />
            <text :x="37 + i * 50" y="158" text-anchor="middle" fill="var(--text-3)" font-size="9" font-family="system-ui">{{ monthLabel(s.comp).slice(0, 3) }}</text>
          </g>
        </svg>
        <div class="chart-legend"><span><i style="background:var(--income)" />Receita</span><span><i style="background:var(--expense)" />Despesa</span></div>
      </FcCard>
    </div>

    <FcCard>
      <div class="sec-h"><b>Próximos vencimentos</b><RouterLink class="tiny link" to="/contas-a-pagar">Ver tudo</RouterLink></div>
      <p v-if="upcoming.length === 0" class="muted mini">Nada a vencer.</p>
      <div v-for="u in upcoming" :key="u.tag + u.id" class="row">
        <div><div class="t">{{ u.label }}</div><div class="s muted">{{ u.tag }} · vence {{ shortDate(u.due) }}</div></div>
        <div class="amt num">{{ formatBRL(u.amount) }}</div>
      </div>
    </FcCard>

    <FcCard>
      <div class="sec-h"><b>Orçamento de {{ period.label }}</b><button class="tiny link btn-link" @click="openBudget">+ definir</button></div>
      <p v-if="budgetRows.length === 0" class="muted mini">Nenhum orçamento definido para este mês.</p>
      <div v-for="b in budgetRows" :key="b.id" class="bud">
        <div class="bud-h"><span>{{ b.name }}</span><b :class="{ over: b.pct > 1 }">{{ formatBRL(b.spent) }} / {{ formatBRL(b.limit) }}</b></div>
        <div class="pbar"><i :style="{ width: Math.min(100, b.pct * 100) + '%', background: b.pct > 1 ? 'var(--overdue)' : b.pct > 0.9 ? 'var(--warning)' : b.color }" /></div>
      </div>
    </FcCard>

    <FcCard v-if="goalRows.length">
      <div class="sec-h"><b>Metas de poupança</b><RouterLink class="tiny link" to="/metas">Ver tudo</RouterLink></div>
      <div v-for="g in goalRows" :key="g.id" class="bud">
        <div class="bud-h"><span>{{ g.name }}</span><b>{{ formatBRL(g.saved) }} / {{ formatBRL(g.target_amount) }}</b></div>
        <div class="pbar"><i :style="{ width: g.pct * 100 + '%', background: 'var(--brand)' }" /></div>
      </div>
    </FcCard>
  </div>

  <FcSheet :open="budgetSheet" title="Definir orçamento" @close="budgetSheet = false">
    <form class="form" @submit.prevent="saveBudget">
      <p class="muted mini">Limite de gasto para {{ period.label }}.</p>
      <FcField label="Categoria">
        <select v-model="bform.categoryId"><option v-for="c in expenseCats" :key="c.id" :value="c.id">{{ c.name }}</option></select>
      </FcField>
      <FcField label="Limite"><input v-model="bform.amount" inputmode="decimal" placeholder="0,00" /></FcField>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar' }}</FcButton>
    </form>
  </FcSheet>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
.grid { display: grid; gap: 16px; }
.kpis { grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); }
.cols2 { grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); }
.kpi { padding: 18px; }
.kpi .kl { font-size: 12.5px; color: var(--text-2); font-weight: 600; }
.kpi .kv { font-size: 26px; font-weight: 800; letter-spacing: -.02em; margin: 8px 0 4px; }
.kpi .km { font-size: 12px; color: var(--text-3); }
.kpi.hero { background: linear-gradient(140deg, color-mix(in srgb, var(--brand) 92%, #000), var(--brand-2)); color: #fff; border: none; }
.kpi.hero .kl, .kpi.hero .km { color: rgba(255, 255, 255, .85); }
.link { color: var(--brand); text-decoration: none; }
.btn-link { background: none; border: none; cursor: pointer; font: inherit; }
.chart { padding: 18px; }
.chart-hd { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.chart-hd b { font-size: 15px; font-weight: 720; }
.tiny { font-size: 11px; letter-spacing: .05em; text-transform: uppercase; color: var(--text-3); font-weight: 700; }
.mini { font-size: 13px; padding: 8px 0; }
.donut-wrap { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
.donut { width: 140px; height: 140px; flex: none; }
.legend { flex: 1; min-width: 170px; display: flex; flex-direction: column; gap: 9px; }
.legend .lg { display: flex; align-items: center; gap: 9px; font-size: 13px; }
.legend .sw { width: 11px; height: 11px; border-radius: 3px; flex: none; }
.legend .lg span { color: var(--text-2); }
.legend .lg b { margin-left: auto; color: var(--text); font-weight: 700; }
.chart-legend { display: flex; gap: 18px; justify-content: center; margin-top: 8px; font-size: 12.5px; }
.chart-legend span { display: flex; align-items: center; gap: 6px; }
.chart-legend i { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }
.sec-h { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.sec-h b { font-size: 15px; font-weight: 720; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--hairline); }
.row .t { font-size: 14px; font-weight: 650; }
.row .s { font-size: 12px; margin-top: 2px; }
.amt { font-size: 14px; font-weight: 750; }
.bud { padding: 8px 0; }
.bud-h { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px; }
.bud-h b { font-weight: 700; font-variant-numeric: tabular-nums; }
.bud-h b.over { color: var(--overdue); }
.pbar { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
.pbar > i { display: block; height: 100%; border-radius: 999px; }
.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 4px; }
</style>
