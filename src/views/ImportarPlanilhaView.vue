<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAccountsStore } from '../stores/accounts'
import { useCategoriesStore } from '../stores/categories'
import { useTransactionsStore } from '../stores/transactions'
import { useToastStore } from '../stores/toast'
import { formatBRL, parseMoney } from '../lib/domain/money'
import { monthOf, shortDate, parseFlexibleDate } from '../lib/domain/cards'
import { computeImportHash } from '../lib/domain/importHash'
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
const tx = useTransactionsStore()
const toast = useToastStore()

onMounted(() => {
  if (!supabaseReady) return
  accounts.load().catch(() => {})
  cats.load().catch(() => {})
})

const AUTO_COLORS = ['#6E56F0', '#2D9CF0', '#12B886', '#F59F00', '#E64980', '#20C4C4', '#94A3B8']

const step = ref('connect') // connect | tabs | mapping | preview | done
const busy = ref(false)
const errorMsg = ref('')

const link = ref('')
const spreadsheetId = ref('')
const spreadsheetTitle = ref('')
let sheetsToken = ''

const tabs = ref([])
const selectedTab = ref(null)

const header = ref([])
const dataRows = ref([])
const mapping = reactive({ dateCol: -1, descCol: -1, amountCol: -1, typeMode: 'signal', typeCol: -1, catCol: -1, accountId: '' })

const built = ref(null)   // { valid, ignored, categoriesToCreate }
const result = ref(null)  // { insertedCount, skippedCount, categoriesCreated }

/* Passo 1 — conectar */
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
    step.value = 'tabs'
  } catch (e) {
    errorMsg.value = e.message
  } finally {
    busy.value = false
  }
}

/* Passo 2 — escolher aba e ler linhas */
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

/* Passo 3 — mapear e gerar prévia */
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

/* Passo 4 — confirmar e gravar */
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

    result.value = { insertedCount: inserted.length, skippedCount: rows.length - inserted.length, categoriesCreated }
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
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para importar planilhas.</p>
    <div>
      <p class="eyebrow">Relatórios</p>
      <h2>Importar planilha do Google</h2>
      <p class="sub muted">Traga o histórico de uma planilha privada — você autoriza o acesso, escolhe a aba,
        mapeia as colunas e confere tudo antes de gravar.</p>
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

    <FcCard v-else-if="step === 'tabs'">
      <div class="sec-h"><b>2. Escolher aba</b></div>
      <p class="mini muted">{{ spreadsheetTitle }}</p>
      <div class="chips">
        <FcChip v-for="t in tabs" :key="t.id" :active="selectedTab?.id === t.id" @click="selectedTab = t">{{ t.title }}</FcChip>
      </div>
      <p v-if="errorMsg" class="error">{{ errorMsg }}</p>
      <div class="tools">
        <button type="button" class="back-link" @click="step = 'connect'">‹ Voltar</button>
        <FcButton :disabled="busy || !selectedTab" @click="continueToMapping">{{ busy ? 'Lendo…' : 'Continuar' }}</FcButton>
      </div>
    </FcCard>

    <FcCard v-else-if="step === 'mapping'">
      <div class="sec-h"><b>3. Mapear colunas</b></div>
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
      <div class="sec-h"><b>4. Prévia</b></div>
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

    <FcCard v-else-if="step === 'done'">
      <div class="sec-h"><b>Importação concluída</b></div>
      <p class="mini">
        <b>{{ result.insertedCount }}</b> lançamento(s) importado(s)
        <span v-if="result.skippedCount"> · <b>{{ result.skippedCount }}</b> já existia(m) (pulado(s))</span>
        <span v-if="result.categoriesCreated"> · <b>{{ result.categoriesCreated }}</b> categoria(s) criada(s)</span>.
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
</style>
