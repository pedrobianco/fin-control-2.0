<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAccountsStore } from '../stores/accounts'
import { useCategoriesStore } from '../stores/categories'
import { useCardsStore } from '../stores/cards'
import { useTransactionsStore } from '../stores/transactions'
import { useToastStore } from '../stores/toast'
import { formatBRL, parseMoney } from '../lib/domain/money'
import { monthOf, monthLabel, shortDate, parseFlexibleDate } from '../lib/domain/cards'
import { computeImportHash } from '../lib/domain/importHash'
import {
  parseMonthTabName, detectCardBlocks, extractPurchases, describePurchase,
  detectExpenseBlocks, extractExpenseItems,
} from '../lib/domain/cardLedgerImport'
import { requestSheetsToken, googleSheetsReady } from '../lib/googleAuth'
import { parseSpreadsheetId, listSheetTabs, getSheetRows } from '../lib/googleSheets'
import { supabaseReady } from '../lib/supabase'
import FcCard from '../components/ui/FcCard.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcChip from '../components/ui/FcChip.vue'

const router = useRouter()
const accounts = useAccountsStore()
const cats = useCategoriesStore()
const cards = useCardsStore()
const tx = useTransactionsStore()
const toast = useToastStore()

onMounted(() => {
  if (!supabaseReady) return
  accounts.load().catch(() => {})
  cats.load().catch(() => {})
  cards.load().catch(() => {})
})

const AUTO_COLORS = ['#6E56F0', '#2D9CF0', '#12B886', '#F59F00', '#E64980', '#20C4C4', '#94A3B8']
const CAT_COLORS = ['var(--cat-1)', 'var(--cat-2)', 'var(--cat-3)', 'var(--cat-4)', 'var(--cat-5)', 'var(--cat-6)', 'var(--cat-7)']

// connect | format | tabs | mapping | preview | wide-tabs | wide-preview | done
const step = ref('connect')
const busy = ref(false)
const errorMsg = ref('')

const link = ref('')
const spreadsheetId = ref('')
const spreadsheetTitle = ref('')
let sheetsToken = ''

const tabs = ref([])
const selectedTab = ref(null)

/* ---------- Passo 1 — conectar ---------- */
async function connect() {
  errorMsg.value = ''
  const id = parseSpreadsheetId(link.value)
  if (!id) { errorMsg.value = 'Link ou ID da planilha inválido.'; return }
  busy.value = true
  try {
    sheetsToken = await requestSheetsToken()
    const info = await listSheetTabs(sheetsToken, id)
    if (!info.tabs.length) { errorMsg.value = 'Essa planilha não tem nenhuma aba.'; return }
    spreadsheetId.value = id
    spreadsheetTitle.value = info.title
    tabs.value = info.tabs
    selectedTab.value = info.tabs[0]
    wideSelected.value = info.tabs.map((t) => t.id)
    step.value = 'format'
  } catch (e) {
    errorMsg.value = e.message
  } finally {
    busy.value = false
  }
}

/* ================= Formato "Lista simples" (genérico, uma aba) ================= */
const header = ref([])
const dataRows = ref([])
const mapping = reactive({ dateCol: -1, descCol: -1, amountCol: -1, typeMode: 'signal', typeCol: -1, catCol: -1, accountId: '' })
const built = ref(null)   // { valid, ignored, categoriesToCreate }
const result = ref(null)  // { insertedCount, skippedCount, categoriesCreated, cardsCreated }

async function continueToMapping() {
  if (!selectedTab.value) return
  errorMsg.value = ''
  busy.value = true
  try {
    const rows = await getSheetRows(sheetsToken, spreadsheetId.value, selectedTab.value.title)
    if (rows.length < 2) { errorMsg.value = 'Essa aba está vazia ou só tem cabeçalho.'; return }
    header.value = rows[0]
    dataRows.value = rows.slice(1)
    autoDetectMapping(header.value)
    step.value = 'mapping'
  } catch (e) {
    errorMsg.value = e.message
  } finally {
    busy.value = false
  }
}

function autoDetectMapping(hdr) {
  const find = (re) => hdr.findIndex((h) => re.test((h || '').toLowerCase()))
  mapping.dateCol = find(/data|date/)
  mapping.descCol = find(/descri|hist[oó]r|lan[cç]amento|memo/)
  mapping.amountCol = find(/valor|value|montante/)
  const typeIdx = find(/^tipo$|type/)
  if (typeIdx >= 0) { mapping.typeMode = 'column'; mapping.typeCol = typeIdx }
  else { mapping.typeMode = 'signal'; mapping.typeCol = -1 }
  mapping.catCol = find(/categ/)
  mapping.accountId = accounts.activeAccounts[0]?.id || ''
}

function goPreview() {
  errorMsg.value = ''
  if (mapping.dateCol < 0 || mapping.descCol < 0 || mapping.amountCol < 0) {
    errorMsg.value = 'Selecione as colunas de Data, Descrição e Valor.'; return
  }
  if (mapping.typeMode === 'column' && mapping.typeCol < 0) {
    errorMsg.value = 'Selecione a coluna de Tipo, ou troque para "detectar pelo sinal".'; return
  }
  if (!mapping.accountId) { errorMsg.value = 'Escolha a conta de destino.'; return }

  const valid = []
  const ignored = []
  dataRows.value.forEach((cols, i) => {
    const rowNum = i + 2
    const dateRaw = cols[mapping.dateCol] || ''
    const descRaw = (cols[mapping.descCol] || '').trim()
    const amountRaw = cols[mapping.amountCol] || ''
    const date = parseFlexibleDate(dateRaw)
    const amount = parseMoney(amountRaw)
    if (!date) { ignored.push({ rowNum, reason: `Data inválida ("${dateRaw}")` }); return }
    if (!descRaw) { ignored.push({ rowNum, reason: 'Sem descrição' }); return }
    if (!amount) { ignored.push({ rowNum, reason: 'Valor inválido ou zero' }); return }
    const type = mapping.typeMode === 'signal'
      ? (amount < 0 ? 'expense' : 'income')
      : (/receita|entrada|income|cr[eé]dito/.test((cols[mapping.typeCol] || '').toLowerCase()) ? 'income' : 'expense')
    const categoryName = mapping.catCol >= 0 ? (cols[mapping.catCol] || '').trim() : ''
    valid.push({ rowNum, date, description: descRaw, amount: Math.abs(amount), type, categoryName: categoryName || null })
  })

  const toCreate = new Map()
  for (const r of valid) {
    if (!r.categoryName) continue
    const key = `${r.type}::${r.categoryName.toLowerCase()}`
    const exists = cats.active.some((c) => c.kind === r.type && c.name.toLowerCase() === r.categoryName.toLowerCase())
    if (!exists && !toCreate.has(key)) toCreate.set(key, { name: r.categoryName, kind: r.type })
  }

  built.value = { valid, ignored, categoriesToCreate: [...toCreate.values()] }
  step.value = 'preview'
}

async function confirmImport() {
  if (!built.value?.valid.length) return
  busy.value = true
  errorMsg.value = ''
  try {
    const catMap = new Map()
    for (const c of cats.active) catMap.set(`${c.kind}::${c.name.toLowerCase()}`, c.id)
    let categoriesCreated = 0
    let colorIdx = 0
    for (const c of built.value.categoriesToCreate) {
      const key = `${c.kind}::${c.name.toLowerCase()}`
      if (catMap.has(key)) continue
      const created = await cats.addCategory({ name: c.name, kind: c.kind, color: AUTO_COLORS[colorIdx++ % AUTO_COLORS.length], parent_id: null })
      catMap.set(key, created.id)
      categoriesCreated++
    }

    const rows = await Promise.all(built.value.valid.map(async (r) => ({
      type: r.type, description: r.description, amount: r.amount, paid_amount: r.amount,
      category_id: r.categoryName ? (catMap.get(`${r.type}::${r.categoryName.toLowerCase()}`) || null) : null,
      account_id: mapping.accountId, card_id: null,
      competence_month: monthOf(r.date), event_date: r.date, cash_date: r.date, status: 'cleared',
      import_hash: await computeImportHash([spreadsheetId.value, r.date, r.description, r.amount, r.type]),
    })))

    const inserted = await tx.importBatch(rows)
    await accounts.load(true)

    result.value = { insertedCount: inserted.length, skippedCount: rows.length - inserted.length, categoriesCreated, cardsCreated: 0 }
    step.value = 'done'
    toast.show(`${inserted.length} lançamento(s) importado(s).`)
  } catch (e) {
    errorMsg.value = e.message
  } finally {
    busy.value = false
  }
}

/* ================= Formato "Cartões lado a lado" (várias abas/camadas) ================= */
const wideSelected = ref([])
const wideBuilt = ref(null) // { purchases, expenseItems, byCard, standalone, byMonth, skippedTabs, totalAmount, totalCount }

function toggleWideTab(id) {
  wideSelected.value = wideSelected.value.includes(id)
    ? wideSelected.value.filter((x) => x !== id)
    : [...wideSelected.value, id]
}
function selectAllWideTabs() { wideSelected.value = tabs.value.map((t) => t.id) }
function selectNoneWideTabs() { wideSelected.value = [] }

async function readWideTabs() {
  errorMsg.value = ''
  if (!wideSelected.value.length) { errorMsg.value = 'Selecione ao menos uma aba.'; return }
  busy.value = true
  try {
    const selected = tabs.value.filter((t) => wideSelected.value.includes(t.id))
    const allPurchases = []
    const allExpenseItems = []
    const skippedTabs = []
    for (const t of selected) {
      const competence = parseMonthTabName(t.title)
      if (!competence) { skippedTabs.push({ tabName: t.title, reason: 'Nome da aba não reconhecido como mês' }); continue }
      const rows = await getSheetRows(sheetsToken, spreadsheetId.value, t.title)
      if (rows.length < 3) { skippedTabs.push({ tabName: t.title, reason: 'Aba sem dados suficientes' }); continue }

      // eslint-disable-next-line no-console
      console.log('[FinControl DEBUG] aba', t.title, '— linhas 3 a 8 cruas:', JSON.stringify(rows.slice(3, 8)))

      const cardBlocks = detectCardBlocks(rows)
      extractPurchases(rows, cardBlocks).forEach((p) => allPurchases.push({ ...p, competence, tabName: t.title }))

      const expBlocks = detectExpenseBlocks(rows)
      extractExpenseItems(rows, expBlocks).forEach((it) => allExpenseItems.push({ ...it, competence, tabName: t.title }))
    }
    if (!allPurchases.length && !allExpenseItems.length) {
      errorMsg.value = 'Nenhum lançamento encontrado nas abas selecionadas.'; return
    }
    buildWidePreview(allPurchases, allExpenseItems, skippedTabs)
    step.value = 'wide-preview'
  } catch (e) {
    errorMsg.value = e.message
  } finally {
    busy.value = false
  }
}

function buildWidePreview(purchases, expenseItems, skippedTabs) {
  const byCardMap = new Map()
  const byMonthMap = new Map()
  for (const p of purchases) {
    const c = byCardMap.get(p.cardName) || { name: p.cardName, count: 0, total: 0 }
    c.count++; c.total += p.amount
    byCardMap.set(p.cardName, c)
    const m = byMonthMap.get(p.competence) || { competence: p.competence, total: 0 }
    m.total += p.amount
    byMonthMap.set(p.competence, m)
  }
  let standaloneTotal = 0
  for (const it of expenseItems) {
    standaloneTotal += it.amount
    const m = byMonthMap.get(it.competence) || { competence: it.competence, total: 0 }
    m.total += it.amount
    byMonthMap.set(it.competence, m)
  }
  const existingNames = new Set(cards.activeCards().map((c) => c.name.trim().toLowerCase()))
  const byCard = [...byCardMap.values()]
    .map((c) => ({ ...c, isNew: !existingNames.has(c.name.trim().toLowerCase()) }))
    .sort((a, b) => b.total - a.total)
  const byMonth = [...byMonthMap.values()].sort((a, b) => (a.competence < b.competence ? -1 : 1))
  const totalAmount = purchases.reduce((s, p) => s + p.amount, 0) + standaloneTotal

  wideBuilt.value = {
    purchases, expenseItems, byCard,
    standalone: { count: expenseItems.length, total: standaloneTotal },
    byMonth, skippedTabs, totalAmount,
    totalCount: purchases.length + expenseItems.length,
  }
}

const maxMonthTotal = computed(() => Math.max(1, ...(wideBuilt.value?.byMonth.map((m) => m.total) || [1])))
const newCardsCount = computed(() => wideBuilt.value?.byCard.filter((c) => c.isNew).length || 0)

async function confirmWideImport() {
  if (!wideBuilt.value?.totalCount) return
  busy.value = true
  errorMsg.value = ''
  try {
    const cardMap = new Map()
    for (const c of cards.activeCards()) cardMap.set(c.name.trim().toLowerCase(), c.id)
    let cardsCreated = 0
    let colorIdx = 0
    for (const c of wideBuilt.value.byCard) {
      const key = c.name.trim().toLowerCase()
      if (cardMap.has(key)) continue
      const created = await cards.addCard({
        name: c.name, brand: null, bank: null, limit_amount: 0,
        closing_day: 1, due_day: 10, color: AUTO_COLORS[colorIdx++ % AUTO_COLORS.length], last4: null,
      })
      cardMap.set(key, created.id)
      cardsCreated++
    }

    const purchaseRows = await Promise.all(wideBuilt.value.purchases.map(async (p) => ({
      type: 'expense', description: describePurchase(p), amount: p.amount,
      category_id: null, card_id: cardMap.get(p.cardName.trim().toLowerCase()), account_id: null,
      competence_month: p.competence, event_date: `${p.competence}-01`, cash_date: null, status: 'pending',
      installment_current: p.installmentCurrent, installment_total: p.installmentTotal,
      import_hash: await computeImportHash([spreadsheetId.value, p.tabName, p.cardName, p.occurrence, p.amount]),
    })))

    const expenseRows = await Promise.all(wideBuilt.value.expenseItems.map(async (it) => ({
      type: 'expense', description: it.description, amount: it.amount,
      category_id: null, card_id: null, account_id: null,
      competence_month: it.competence, event_date: `${it.competence}-01`, due_date: `${it.competence}-01`,
      cash_date: null, status: 'pending',
      installment_current: it.installmentCurrent, installment_total: it.installmentTotal,
      import_hash: await computeImportHash([spreadsheetId.value, it.tabName, it.description, it.occurrence, it.amount]),
    })))

    const rows = [...purchaseRows, ...expenseRows]
    const inserted = await tx.importBatch(rows)
    await cards.load(true)

    result.value = { insertedCount: inserted.length, skippedCount: rows.length - inserted.length, categoriesCreated: 0, cardsCreated }
    step.value = 'done'
    toast.show(`${inserted.length} lançamento(s) importado(s).`)
  } catch (e) {
    errorMsg.value = e.message
  } finally {
    busy.value = false
  }
}

function reset() {
  step.value = 'connect'; link.value = ''; spreadsheetId.value = ''; spreadsheetTitle.value = ''
  tabs.value = []; selectedTab.value = null; header.value = []; dataRows.value = []
  built.value = null; result.value = null; errorMsg.value = ''; sheetsToken = ''
  wideSelected.value = []; wideBuilt.value = null
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para importar planilhas.</p>
    <div>
      <p class="eyebrow">Relatórios</p>
      <h2>Importar planilha do Google</h2>
      <p class="sub muted">Traga o histórico de uma planilha privada — você autoriza o acesso e confere tudo
        numa prévia antes de gravar.</p>
    </div>

    <FcCard v-if="step === 'connect'">
      <div class="sec-h"><b>1. Conectar à planilha</b></div>
      <p class="mini muted">Cole o link da sua planilha do Google Sheets. Ela pode continuar privada — você vai
        autorizar o acesso numa janela do Google.</p>
      <FcField label="Link ou ID da planilha">
        <input v-model="link" type="text" placeholder="https://docs.google.com/spreadsheets/d/..." />
      </FcField>
      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
      <p v-if="!googleSheetsReady" class="notice">Configure <code>VITE_GOOGLE_CLIENT_ID</code> no <code>.env</code> para ativar esta importação.</p>
      <FcButton :disabled="busy || !googleSheetsReady || !link.trim()" @click="connect">
        {{ busy ? 'Conectando…' : 'Conectar e ler planilha' }}
      </FcButton>
    </FcCard>

    <FcCard v-else-if="step === 'format'">
      <div class="sec-h"><b>2. Formato da planilha</b></div>
      <p class="mini muted">{{ spreadsheetTitle }} · {{ tabs.length }} aba(s)</p>
      <div class="format-choices">
        <button type="button" class="format-opt" @click="step = 'wide-tabs'">
          <b>Cartões lado a lado</b>
          <span>Uma aba por mês, blocos de cartão (Valor/Parcelas) + despesas soltas — como a sua planilha.</span>
        </button>
        <button type="button" class="format-opt" @click="step = 'tabs'">
          <b>Lista simples</b>
          <span>Uma aba com uma linha por lançamento (Data, Descrição, Valor…).</span>
        </button>
      </div>
      <div class="tools"><button type="button" class="back-link" @click="step = 'connect'">‹ Voltar</button><span /></div>
    </FcCard>

    <!-- ===== Lista simples ===== -->
    <FcCard v-else-if="step === 'tabs'">
      <div class="sec-h"><b>Escolher aba</b></div>
      <p class="mini muted">{{ spreadsheetTitle }}</p>
      <div class="chips">
        <FcChip v-for="t in tabs" :key="t.id" :active="selectedTab?.id === t.id" @click="selectedTab = t">{{ t.title }}</FcChip>
      </div>
      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
      <div class="tools">
        <button type="button" class="back-link" @click="step = 'format'">‹ Voltar</button>
        <FcButton :disabled="busy || !selectedTab" @click="continueToMapping">{{ busy ? 'Lendo…' : 'Continuar' }}</FcButton>
      </div>
    </FcCard>

    <FcCard v-else-if="step === 'mapping'">
      <div class="sec-h"><b>Mapear colunas</b></div>
      <p class="mini muted">Confirme qual coluna é cada campo — já tentamos adivinhar pelo cabeçalho.</p>
      <div class="grid2">
        <FcField label="Coluna de Data">
          <select v-model.number="mapping.dateCol">
            <option :value="-1" disabled>Escolha…</option>
            <option v-for="(h, i) in header" :key="i" :value="i">{{ h || `Coluna ${i + 1}` }}</option>
          </select>
        </FcField>
        <FcField label="Coluna de Descrição">
          <select v-model.number="mapping.descCol">
            <option :value="-1" disabled>Escolha…</option>
            <option v-for="(h, i) in header" :key="i" :value="i">{{ h || `Coluna ${i + 1}` }}</option>
          </select>
        </FcField>
        <FcField label="Coluna de Valor">
          <select v-model.number="mapping.amountCol">
            <option :value="-1" disabled>Escolha…</option>
            <option v-for="(h, i) in header" :key="i" :value="i">{{ h || `Coluna ${i + 1}` }}</option>
          </select>
        </FcField>
        <FcField label="Categoria (opcional)">
          <select v-model.number="mapping.catCol">
            <option :value="-1">Nenhuma</option>
            <option v-for="(h, i) in header" :key="i" :value="i">{{ h || `Coluna ${i + 1}` }}</option>
          </select>
        </FcField>
      </div>
      <FcField label="Tipo (despesa/receita)">
        <select v-model="mapping.typeMode">
          <option value="signal">Detectar pelo sinal do valor (negativo = despesa)</option>
          <option value="column">Usar uma coluna</option>
        </select>
      </FcField>
      <FcField v-if="mapping.typeMode === 'column'" label="Coluna de Tipo">
        <select v-model.number="mapping.typeCol">
          <option :value="-1" disabled>Escolha…</option>
          <option v-for="(h, i) in header" :key="i" :value="i">{{ h || `Coluna ${i + 1}` }}</option>
        </select>
      </FcField>
      <FcField label="Conta de destino">
        <select v-model="mapping.accountId">
          <option value="" disabled>Escolha…</option>
          <option v-for="a in accounts.activeAccounts" :key="a.id" :value="a.id">{{ a.name }}</option>
        </select>
      </FcField>
      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
      <div class="tools">
        <button type="button" class="back-link" @click="step = 'tabs'">‹ Voltar</button>
        <FcButton @click="goPreview">Ver prévia</FcButton>
      </div>
    </FcCard>

    <FcCard v-else-if="step === 'preview'">
      <div class="sec-h"><b>Prévia</b></div>
      <div class="prev-summary">
        <span><b class="num">{{ built.valid.length }}</b> válida(s)</span>
        <span v-if="built.ignored.length"><b class="num">{{ built.ignored.length }}</b> ignorada(s)</span>
        <span v-if="built.categoriesToCreate.length"><b class="num">{{ built.categoriesToCreate.length }}</b> categoria(s) nova(s)</span>
      </div>
      <div v-for="(r, i) in built.valid.slice(0, 20)" :key="i" class="prow">
        <span>{{ shortDate(r.date) }} · {{ r.description }}<small v-if="r.categoryName" class="muted"> · {{ r.categoryName }}</small></span>
        <b :style="{ color: r.type === 'income' ? 'var(--income)' : 'var(--expense)' }">{{ formatBRL(r.amount) }}</b>
      </div>
      <p v-if="built.valid.length > 20" class="muted mini">…e mais {{ built.valid.length - 20 }}.</p>

      <details v-if="built.ignored.length" class="ignored">
        <summary>{{ built.ignored.length }} linha(s) ignorada(s)</summary>
        <div v-for="(r, i) in built.ignored" :key="i" class="prow">
          <span>Linha {{ r.rowNum }}</span><span class="muted">{{ r.reason }}</span>
        </div>
      </details>

      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
      <div class="tools">
        <button type="button" class="back-link" @click="step = 'mapping'">‹ Voltar</button>
        <FcButton :disabled="busy || !built.valid.length" @click="confirmImport">
          {{ busy ? 'Importando…' : `Confirmar importação (${built.valid.length})` }}
        </FcButton>
      </div>
    </FcCard>

    <!-- ===== Cartões lado a lado ===== -->
    <FcCard v-else-if="step === 'wide-tabs'">
      <div class="sec-h"><b>Escolher meses</b></div>
      <p class="mini muted">{{ spreadsheetTitle }} — selecione as abas (meses) que quer importar.</p>
      <div class="tab-actions">
        <button type="button" class="back-link" @click="selectAllWideTabs">Selecionar todos</button>
        <button type="button" class="back-link" @click="selectNoneWideTabs">Nenhum</button>
      </div>
      <div class="tab-list">
        <label v-for="t in tabs" :key="t.id" class="tab-check">
          <input type="checkbox" :checked="wideSelected.includes(t.id)" @change="toggleWideTab(t.id)" />
          <span>{{ t.title }}</span>
        </label>
      </div>
      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
      <div class="tools">
        <button type="button" class="back-link" @click="step = 'format'">‹ Voltar</button>
        <FcButton :disabled="busy || !wideSelected.length" @click="readWideTabs">
          {{ busy ? 'Lendo…' : 'Ler e continuar' }}
        </FcButton>
      </div>
    </FcCard>

    <FcCard v-else-if="step === 'wide-preview'">
      <div class="sec-h"><b>Prévia</b></div>
      <div class="prev-summary">
        <span><b class="num">{{ wideBuilt.purchases.length }}</b> compra(s) de cartão</span>
        <span v-if="wideBuilt.standalone.count"><b class="num">{{ wideBuilt.standalone.count }}</b> despesa(s) solta(s)</span>
        <span><b class="num">{{ formatBRL(wideBuilt.totalAmount) }}</b> no total</span>
        <span v-if="newCardsCount"><b class="num">{{ newCardsCount }}</b> cartão(ões) novo(s)</span>
      </div>

      <p class="chart-title">Por cartão</p>
      <div class="mini-chart">
        <div v-for="(c, i) in wideBuilt.byCard" :key="c.name" class="bar-row">
          <span class="bar-label">{{ c.name }}<small v-if="c.isNew" class="new-tag">novo</small></span>
          <div class="bar-track"><div class="bar-fill" :style="{ width: (c.total / wideBuilt.byCard[0].total * 100) + '%', background: CAT_COLORS[i % CAT_COLORS.length] }" /></div>
          <span class="bar-value"><b class="num">{{ formatBRL(c.total) }}</b><small class="muted"> · {{ c.count }}x</small></span>
        </div>
      </div>

      <p class="chart-title">Por mês</p>
      <div class="mini-chart">
        <div v-for="m in wideBuilt.byMonth" :key="m.competence" class="bar-row">
          <span class="bar-label">{{ monthLabel(m.competence) }}</span>
          <div class="bar-track"><div class="bar-fill brand" :style="{ width: (m.total / maxMonthTotal * 100) + '%' }" /></div>
          <span class="bar-value"><b class="num">{{ formatBRL(m.total) }}</b></span>
        </div>
      </div>

      <template v-if="wideBuilt.expenseItems.length">
        <p class="chart-title">Despesas soltas (sem cartão)</p>
        <div v-for="(it, i) in wideBuilt.expenseItems.slice(0, 20)" :key="i" class="prow">
          <span>{{ monthLabel(it.competence) }} · {{ it.description }}</span>
          <b class="num">{{ formatBRL(it.amount) }}</b>
        </div>
        <p v-if="wideBuilt.expenseItems.length > 20" class="muted mini">…e mais {{ wideBuilt.expenseItems.length - 20 }}.</p>
      </template>

      <details v-if="wideBuilt.skippedTabs.length" class="ignored">
        <summary>{{ wideBuilt.skippedTabs.length }} aba(s) ignorada(s)</summary>
        <div v-for="(s, i) in wideBuilt.skippedTabs" :key="i" class="prow">
          <span>{{ s.tabName }}</span><span class="muted">{{ s.reason }}</span>
        </div>
      </details>

      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
      <div class="tools">
        <button type="button" class="back-link" @click="step = 'wide-tabs'">‹ Voltar</button>
        <FcButton :disabled="busy || !wideBuilt.totalCount" @click="confirmWideImport">
          {{ busy ? 'Importando…' : `Confirmar importação (${wideBuilt.totalCount})` }}
        </FcButton>
      </div>
    </FcCard>

    <FcCard v-else-if="step === 'done'">
      <div class="sec-h"><b>Importação concluída</b></div>
      <p class="mini">
        <b>{{ result.insertedCount }}</b> lançamento(s) importado(s)
        <span v-if="result.skippedCount"> · <b>{{ result.skippedCount }}</b> já existia(m) (pulado(s))</span>
        <span v-if="result.categoriesCreated"> · <b>{{ result.categoriesCreated }}</b> categoria(s) criada(s)</span>
        <span v-if="result.cardsCreated"> · <b>{{ result.cardsCreated }}</b> cartão(ões) criado(s)</span>.
      </p>
      <p v-if="result.cardsCreated" class="notice">
        Os cartões novos entraram com fechamento/vencimento provisórios (dia 1/10) —
        ajuste em <RouterLink to="/cartoes">Cartões</RouterLink>.
      </p>
      <p class="notice">
        Tudo entrou como pendente (compras de cartão pesam na fatura; as despesas soltas viram
        contas a pagar). Marque como pago o que já foi quitado em <RouterLink to="/contas-a-pagar">Contas a pagar</RouterLink> / <RouterLink to="/cartoes">Cartões</RouterLink>.
      </p>
      <div class="tools">
        <FcButton variant="line" @click="reset">Importar outra planilha</FcButton>
        <FcButton @click="router.push('/relatorios')">Ver relatórios</FcButton>
      </div>
    </FcCard>
  </div>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); max-width: 640px; }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
.notice code { font-family: ui-monospace, monospace; }
h2 { margin: 4px 0 0; font-size: 22px; font-weight: 800; letter-spacing: -.02em; }
.sub { font-size: 12.5px; margin: 6px 0 0; line-height: 1.5; }
.sec-h { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.sec-h b { font-size: 15px; font-weight: 720; }
.mini { font-size: 13px; margin: 0 0 14px; line-height: 1.5; }
.error { color: var(--expense); font-size: 13px; margin: 10px 0 0; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
.chips { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 4px; }
.tools { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-top: 18px; }
.back-link { background: none; border: none; color: var(--text-2); font: inherit; font-size: 13px; font-weight: 650; cursor: pointer; padding: 0; }
.back-link:hover { color: var(--text); }
.prev-summary { display: flex; gap: 18px; flex-wrap: wrap; font-size: 13px; color: var(--text-2); margin-bottom: 12px; }
.prow { display: flex; justify-content: space-between; gap: 12px; font-size: 13px; padding: 7px 0; border-top: 1px solid var(--hairline); }
.ignored { margin-top: 12px; font-size: 12.5px; }
.ignored summary { cursor: pointer; font-weight: 650; color: var(--text-2); }

.format-choices { display: flex; flex-direction: column; gap: 10px; }
.format-opt {
  display: flex; flex-direction: column; gap: 4px; text-align: left; padding: 14px 16px;
  border-radius: var(--r-md); border: 1px solid var(--hairline); background: var(--surface-2);
  color: var(--text); cursor: pointer; font: inherit;
}
.format-opt:hover { border-color: var(--brand); }
.format-opt b { font-size: 14px; font-weight: 700; }
.format-opt span { font-size: 12.5px; color: var(--text-2); }

.tab-actions { display: flex; gap: 14px; margin-bottom: 10px; }
.tab-list { display: flex; flex-direction: column; gap: 2px; max-height: 260px; overflow-y: auto; }
.tab-check { display: flex; align-items: center; gap: 10px; padding: 8px 4px; font-size: 13.5px; cursor: pointer; border-top: 1px solid var(--hairline); }
.tab-check:first-child { border-top: none; }
.tab-check input { width: 18px; height: 18px; accent-color: var(--brand); }

.chart-title { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: var(--text-3); margin: 16px 0 8px; }
.mini-chart { display: flex; flex-direction: column; gap: 8px; }
.bar-row { display: grid; grid-template-columns: 108px 1fr auto; align-items: center; gap: 10px; }
.bar-label { font-size: 12.5px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.new-tag { display: inline-block; margin-left: 5px; font-size: 9.5px; font-weight: 700; color: var(--brand); background: var(--brand-soft); padding: 1px 5px; border-radius: 999px; }
.bar-track { height: 10px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
.bar-fill { height: 100%; border-radius: 999px; background: var(--brand); transition: width .3s var(--tick); }
.bar-fill.brand { background: var(--brand); }
.bar-value { font-size: 12.5px; text-align: right; white-space: nowrap; }
</style>
