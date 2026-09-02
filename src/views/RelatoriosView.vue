<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePeriodStore } from '../stores/period'
import { useTransactionsStore } from '../stores/transactions'
import { useCategoriesStore } from '../stores/categories'
import { useAccountsStore } from '../stores/accounts'
import { useToastStore } from '../stores/toast'
import { formatBRL, parseMoney } from '../lib/domain/money'
import { monthLabel, shortDate, addMonths, monthOf, todayISO } from '../lib/domain/cards'
import { sumExpensesByCategory, totalsFor, monthlyTotals } from '../lib/domain/reports'
import { toCSV, parseCSV, downloadFile } from '../lib/domain/csv'
import { buildBackup, restoreBackup, backupSummary } from '../lib/backup'
import { supabaseReady } from '../lib/supabase'
import FcCard from '../components/ui/FcCard.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'

const router = useRouter()
const period = usePeriodStore()
const tx = useTransactionsStore()
const cats = useCategoriesStore()
const accounts = useAccountsStore()
const toast = useToastStore()

onMounted(() => {
  if (!supabaseReady) return
  tx.load().catch(() => {})
  cats.load().catch(() => {})
  accounts.load().catch(() => {})
})

const month = computed(() => period.month)
const catName = (id) => cats.categories.find((c) => c.id === id)?.name || 'Sem categoria'
const catColor = (id) => cats.categories.find((c) => c.id === id)?.color || 'var(--cat-7)'

const catRows = computed(() => Object.entries(sumExpensesByCategory(tx.active, month.value))
  .map(([id, total]) => ({ id, total, name: id === '__none__' ? 'Sem categoria' : catName(id), color: id === '__none__' ? 'var(--cat-7)' : catColor(id) }))
  .sort((a, b) => b.total - a.total))
const totals = computed(() => totalsFor(tx.active, month.value))
const last6 = computed(() => Array.from({ length: 6 }, (_, i) => addMonths(month.value, i - 5)))
const series = computed(() => monthlyTotals(tx.active, last6.value))
const maxSeries = computed(() => Math.max(1, ...series.value.flatMap((s) => [s.income, s.expense])))

/* export CSV */
function exportCSV() {
  const cols = [
    { label: 'Data', get: (t) => t.event_date || '' },
    { label: 'Descrição', key: 'description' },
    { label: 'Tipo', get: (t) => (t.type === 'income' ? 'Receita' : 'Despesa') },
    { label: 'Categoria', get: (t) => (t.category_id ? catName(t.category_id) : '') },
    { label: 'Valor', get: (t) => String(t.amount).replace('.', ',') },
    { label: 'Pago', get: (t) => (t.cash_date ? 'sim' : 'não') },
  ]
  // BOM UTF-8 para o Excel (Windows) reconhecer os acentos.
  downloadFile(`fincontrol-${todayISO()}.csv`, '﻿' + toCSV(tx.active, cols), 'text/csv;charset=utf-8')
  toast.show('CSV exportado.')
}

/* backup */
const busy = ref(false)
async function exportBackup() {
  busy.value = true
  try { const b = await buildBackup(); downloadFile(`fincontrol-${todayISO()}.finbackup`, JSON.stringify(b, null, 2), 'application/json'); toast.show('Backup exportado.') }
  catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
async function onBackupFile(ev) {
  const file = ev.target.files?.[0]; ev.target.value = ''
  if (!file) return
  if (!confirm('Restaurar backup? Os dados atuais serão sobrescritos pelos do arquivo (mesma conta).')) return
  busy.value = true
  try {
    const obj = JSON.parse(await file.text())
    const n = await restoreBackup(obj)
    await Promise.all([tx.load(true), cats.load(true), accounts.load(true)])
    toast.show(`Backup restaurado (${n} registros).`)
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}

/* import CSV */
const importAccount = ref('')
const preview = ref(null)
function onCSVFile(ev) {
  const file = ev.target.files?.[0]; ev.target.value = ''
  if (!file) return
  file.text().then((text) => {
    const { rows } = parseCSV(text)
    const norm = (o, keys) => { const k = Object.keys(o).find((x) => keys.some((y) => x.toLowerCase().includes(y))); return k ? o[k] : '' }
    preview.value = rows.map((r) => ({
      date: norm(r, ['data']) || todayISO(),
      description: norm(r, ['descri', 'histór', 'lançamento']) || 'Importado',
      amount: parseMoney(norm(r, ['valor', 'value'])),
      type: /receita|entrada|crédito|credito/i.test(norm(r, ['tipo'])) ? 'income' : 'expense',
    })).filter((r) => r.amount > 0)
    if (!preview.value.length) toast.show('Nenhuma linha válida encontrada no CSV.', 'error')
  })
}
async function confirmImport() {
  if (!importAccount.value) return toast.show('Escolha a conta de destino.', 'error')
  if (!preview.value?.length) return
  busy.value = true
  try {
    for (const r of preview.value) {
      const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : todayISO()
      await tx.add({
        type: r.type, description: r.description, amount: r.amount, paid_amount: r.amount,
        category_id: null, account_id: importAccount.value, card_id: null,
        competence_month: monthOf(dateStr), event_date: dateStr, cash_date: dateStr, status: 'cleared',
      })
    }
    await accounts.load(true)
    toast.show(`${preview.value.length} lançamento(s) importado(s).`)
    preview.value = null
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para ver relatórios.</p>
    <h2>Relatórios</h2>

    <FcCard>
      <div class="sec-h"><b>Resultado de {{ period.label }}</b></div>
      <div class="res">
        <div><span class="k">Receitas</span><span class="v num" style="color:var(--income)">{{ formatBRL(totals.income) }}</span></div>
        <div><span class="k">Despesas</span><span class="v num" style="color:var(--expense)">{{ formatBRL(totals.expense) }}</span></div>
        <div><span class="k">Resultado</span><span class="v num">{{ formatBRL(totals.income - totals.expense) }}</span></div>
      </div>
    </FcCard>

    <FcCard>
      <div class="sec-h"><b>Despesas por categoria</b></div>
      <p v-if="catRows.length === 0" class="muted mini">Sem despesas em {{ period.label }}.</p>
      <div v-for="r in catRows" :key="r.id" class="cat">
        <div class="cat-h"><span><i class="sw" :style="{ background: r.color }" />{{ r.name }}</span><b class="num">{{ formatBRL(r.total) }}</b></div>
        <div class="pbar"><i :style="{ width: (r.total / (catRows[0]?.total || 1)) * 100 + '%', background: r.color }" /></div>
      </div>
    </FcCard>

    <FcCard>
      <div class="sec-h"><b>Fluxo de caixa</b><span class="tiny">6 meses</span></div>
      <svg viewBox="0 0 320 170" style="width:100%;height:auto">
        <g v-for="(s, i) in series" :key="i">
          <rect :x="18 + i * 50" :y="140 - (s.income / maxSeries) * 110" width="18" :height="(s.income / maxSeries) * 110" rx="3" fill="var(--income)" />
          <rect :x="38 + i * 50" :y="140 - (s.expense / maxSeries) * 110" width="18" :height="(s.expense / maxSeries) * 110" rx="3" fill="var(--expense)" />
          <text :x="37 + i * 50" y="158" text-anchor="middle" fill="var(--text-3)" font-size="9">{{ monthLabel(s.comp).slice(0, 3) }}</text>
        </g>
      </svg>
    </FcCard>

    <FcCard>
      <div class="sec-h"><b>Exportar e backup</b></div>
      <div class="tools">
        <FcButton variant="line" @click="exportCSV">Exportar CSV</FcButton>
        <FcButton variant="line" :disabled="busy" @click="exportBackup">Exportar backup</FcButton>
        <label class="file-btn">Restaurar backup<input type="file" accept=".finbackup,application/json" @change="onBackupFile" hidden></label>
      </div>
    </FcCard>

    <FcCard>
      <div class="sec-h"><b>Importar CSV</b></div>
      <p class="muted mini">Colunas reconhecidas: Data, Descrição, Valor, Tipo (receita/despesa). Importa como lançamentos na conta escolhida.</p>
      <div class="tools" style="margin-top:10px">
        <FcField label="Conta de destino" style="min-width:200px">
          <select v-model="importAccount"><option value="" disabled>Escolha…</option><option v-for="a in accounts.activeAccounts" :key="a.id" :value="a.id">{{ a.name }}</option></select>
        </FcField>
        <label class="file-btn">Escolher arquivo CSV<input type="file" accept=".csv,text/csv" @change="onCSVFile" hidden></label>
      </div>
      <div v-if="preview" class="prev">
        <p class="mini"><b>{{ preview.length }}</b> linha(s) prontas para importar:</p>
        <div v-for="(r, i) in preview.slice(0, 5)" :key="i" class="prow">
          <span>{{ shortDate(r.date) }} · {{ r.description }}</span>
          <b :style="{ color: r.type === 'income' ? 'var(--income)' : 'var(--expense)' }">{{ formatBRL(r.amount) }}</b>
        </div>
        <p v-if="preview.length > 5" class="muted mini">…e mais {{ preview.length - 5 }}.</p>
        <FcButton :disabled="busy" @click="confirmImport">Importar {{ preview.length }} lançamento(s)</FcButton>
      </div>
    </FcCard>

    <FcCard>
      <div class="sec-h"><b>Importar planilha do Google</b></div>
      <p class="muted mini">Traga o histórico direto de uma planilha privada do Google Sheets — com mapeamento
        de colunas e prévia antes de gravar.</p>
      <FcButton variant="line" @click="router.push('/importar-planilha')">Importar planilha do Google</FcButton>
    </FcCard>
  </div>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
h2 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -.02em; }
.sec-h { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.sec-h b { font-size: 15px; font-weight: 720; }
.tiny { font-size: 11px; letter-spacing: .05em; text-transform: uppercase; color: var(--text-3); font-weight: 700; }
.mini { font-size: 13px; margin: 0; line-height: 1.5; }
.res { display: flex; gap: 24px; flex-wrap: wrap; }
.res .k { font-size: 12px; color: var(--text-2); display: block; }
.res .v { font-size: 20px; font-weight: 780; margin-top: 3px; display: block; }
.cat { padding: 7px 0; }
.cat-h { display: flex; justify-content: space-between; font-size: 13.5px; margin-bottom: 6px; }
.cat-h .sw { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 8px; }
.cat-h b { font-weight: 700; }
.pbar { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
.pbar > i { display: block; height: 100%; border-radius: 999px; }
.tools { display: flex; gap: 10px; flex-wrap: wrap; align-items: flex-end; }
.file-btn { display: inline-flex; align-items: center; height: 44px; padding: 0 16px; border-radius: var(--r-md); border: 1px solid var(--hairline); background: transparent; color: var(--brand); font-size: 14px; font-weight: 700; cursor: pointer; }
.file-btn:hover { border-color: var(--brand); }
.prev { margin-top: 14px; display: flex; flex-direction: column; gap: 8px; }
.prow { display: flex; justify-content: space-between; font-size: 13px; padding: 6px 0; border-top: 1px solid var(--hairline); }
.prev :deep(.btn) { margin-top: 6px; }
</style>
