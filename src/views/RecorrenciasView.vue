<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRecurrenceStore } from '../stores/recurrence'
import { useCategoriesStore } from '../stores/categories'
import { useAccountsStore } from '../stores/accounts'
import { useCardsStore } from '../stores/cards'
import { useToastStore } from '../stores/toast'
import { formatBRL, parseMoney } from '../lib/domain/money'
import { shortDate, todayISO } from '../lib/domain/cards'
import { supabaseReady } from '../lib/supabase'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcSheet from '../components/ui/FcSheet.vue'
import FcBadge from '../components/ui/FcBadge.vue'
import FcEmpty from '../components/ui/FcEmpty.vue'

const store = useRecurrenceStore()
const cats = useCategoriesStore()
const accounts = useAccountsStore()
const cards = useCardsStore()
const toast = useToastStore()

const PRESETS = [
  { label: 'Mensal', months: 1 }, { label: 'Bimestral', months: 2 }, { label: 'Trimestral', months: 3 },
  { label: 'Semestral', months: 6 }, { label: 'Anual', months: 12 }, { label: 'Personalizado', months: 0 },
]
const intervalLabel = (n) => PRESETS.find((p) => p.months === n && p.months !== 0)?.label || `a cada ${n} meses`
function modeLabel(r) {
  if (r.kind === 'income') return r.auto_confirm ? 'recebe automático' : 'a receber'
  if (r.card_id) return 'no cartão'
  return r.auto_confirm ? 'débito em conta' : 'conta a pagar'
}

onMounted(async () => {
  if (!supabaseReady) return
  cats.load().catch(() => {})
  accounts.load().catch(() => {})
  cards.load().catch(() => {})
  try { const n = await store.materializeAll(); if (n) toast.show(`${n} lançamento(s) recorrente(s) gerado(s).`) }
  catch (e) { toast.show(e.message, 'error') }
})

const busy = ref(false)
const sheet = ref(false)
const editingId = ref(null)
const form = reactive({
  kind: 'expense', description: '', amount: '', categoryId: '',
  payMode: 'bill', accountId: '', cardId: '', autoReceived: false,
  preset: 1, customN: 3, start_date: todayISO(), end_date: '',
})
const catsByKind = computed(() => cats.active.filter((c) => c.kind === form.kind))

function openNew() {
  editingId.value = null
  Object.assign(form, { kind: 'expense', description: '', amount: '', categoryId: '', payMode: 'bill', accountId: '', cardId: '', autoReceived: false, preset: 1, customN: 3, start_date: todayISO(), end_date: '' })
  sheet.value = true
}
function openEdit(r) {
  editingId.value = r.id
  const preset = PRESETS.some((p) => p.months === r.interval_n && p.months !== 0) ? r.interval_n : 0
  Object.assign(form, {
    kind: r.kind, description: r.description, amount: String(r.amount).replace('.', ','), categoryId: r.category_id || '',
    payMode: r.card_id ? 'card' : (r.auto_confirm ? 'debit' : 'bill'), accountId: r.account_id || '', cardId: r.card_id || '',
    autoReceived: r.kind === 'income' ? r.auto_confirm : false,
    preset, customN: r.interval_n, start_date: r.start_date, end_date: r.end_date || '',
  })
  sheet.value = true
}
async function save() {
  const amount = parseMoney(form.amount)
  if (!form.description.trim()) return toast.show('Descreva a recorrência.', 'error')
  if (amount <= 0) return toast.show('Informe o valor.', 'error')
  const n = form.preset === 0 ? Math.max(1, Number(form.customN) || 1) : form.preset

  let account_id = null, card_id = null, auto_confirm = false
  if (form.kind === 'income') {
    if (!form.accountId) return toast.show('Escolha a conta de destino.', 'error')
    account_id = form.accountId; auto_confirm = form.autoReceived
  } else if (form.payMode === 'debit') {
    if (!form.accountId) return toast.show('Escolha a conta do débito.', 'error')
    account_id = form.accountId; auto_confirm = true
  } else if (form.payMode === 'card') {
    if (!form.cardId) return toast.show('Escolha o cartão.', 'error')
    card_id = form.cardId
  }

  busy.value = true
  const payload = {
    kind: form.kind, description: form.description.trim(), amount, category_id: form.categoryId || null,
    account_id, card_id, auto_confirm,
    frequency: n === 1 ? 'monthly' : n === 12 ? 'yearly' : 'custom', interval_n: n,
    start_date: form.start_date, end_date: form.end_date || null, active: true,
  }
  try {
    if (editingId.value) { await store.editRule(editingId.value, payload); toast.show('Recorrência atualizada.') }
    else { await store.addRule(payload); toast.show('Recorrência criada.') }
    sheet.value = false
    await store.materializeAll()
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
async function togglePause(r) {
  try { await store.setActive(r.id, !r.active); toast.show(r.active ? 'Recorrência pausada.' : 'Recorrência retomada.') }
  catch (e) { toast.show(e.message, 'error') }
}
async function remove(r) {
  try { await store.removeRule(r.id); toast.show('Recorrência excluída.') }
  catch (e) { toast.show(e.message, 'error') }
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para usar recorrências.</p>

    <div class="head">
      <div><p class="eyebrow">Recorrências</p><p class="sub muted">Regras que geram cada período automaticamente (aluguel, assinaturas, salário) — antes de vencer.</p></div>
      <FcButton @click="openNew">Nova recorrência</FcButton>
    </div>

    <FcEmpty v-if="store.loaded && store.rules.length === 0" title="Nenhuma recorrência"
             hint="Cadastre uma vez seus fixos e nunca mais digite todo mês. Viram pendentes (ou já pagos, se você marcar débito automático).">
      <FcButton @click="openNew">Criar recorrência</FcButton>
    </FcEmpty>

    <div v-else class="list">
      <div v-for="r in store.rules" :key="r.id" class="row" :class="{ off: !r.active }">
        <div class="info">
          <div class="t">{{ r.description }}</div>
          <div class="s muted">{{ r.kind === 'income' ? 'Receita' : 'Despesa' }} · {{ intervalLabel(r.interval_n) }} · {{ modeLabel(r) }}</div>
        </div>
        <div class="right">
          <FcBadge :tone="r.active ? 'info' : 'warning'">{{ r.active ? 'ativa' : 'pausada' }}</FcBadge>
          <div class="amt num" :style="{ color: r.kind === 'income' ? 'var(--income)' : 'var(--text)' }">{{ formatBRL(r.amount) }}</div>
        </div>
        <div class="acts">
          <button class="mini" @click="togglePause(r)">{{ r.active ? 'Pausar' : 'Retomar' }}</button>
          <button class="mini" @click="openEdit(r)">Editar</button>
          <button class="mini" @click="remove(r)">Excluir</button>
        </div>
      </div>
    </div>
  </div>

  <FcSheet :open="sheet" :title="editingId ? 'Editar recorrência' : 'Nova recorrência'" @close="sheet = false">
    <form class="form" @submit.prevent="save">
      <div class="seg">
        <button type="button" :class="{ on: form.kind === 'expense' }" @click="form.kind = 'expense'; form.categoryId = ''">Despesa</button>
        <button type="button" :class="{ on: form.kind === 'income' }" @click="form.kind = 'income'; form.categoryId = ''">Receita</button>
      </div>
      <FcField label="Descrição"><input v-model="form.description" type="text" placeholder="Ex.: Aluguel, Salário" required /></FcField>
      <FcField label="Valor"><input v-model="form.amount" inputmode="decimal" placeholder="0,00" /></FcField>
      <FcField label="Categoria (opcional)">
        <select v-model="form.categoryId"><option value="">Sem categoria</option><option v-for="c in catsByKind" :key="c.id" :value="c.id">{{ c.name }}</option></select>
      </FcField>

      <!-- despesa: forma de pagamento -->
      <template v-if="form.kind === 'expense'">
        <FcField label="Como gerar">
          <select v-model="form.payMode">
            <option value="bill">Conta a pagar (boleto)</option>
            <option value="debit">Débito automático em conta</option>
            <option value="card">Lançar no cartão</option>
          </select>
        </FcField>
        <FcField v-if="form.payMode === 'debit'" label="Conta do débito">
          <select v-model="form.accountId"><option value="" disabled>Escolha…</option><option v-for="a in accounts.activeAccounts" :key="a.id" :value="a.id">{{ a.name }}</option></select>
        </FcField>
        <FcField v-if="form.payMode === 'card'" label="Cartão">
          <select v-model="form.cardId"><option value="" disabled>Escolha…</option><option v-for="c in cards.activeCards()" :key="c.id" :value="c.id">{{ c.name }}</option></select>
        </FcField>
      </template>

      <!-- receita -->
      <template v-else>
        <FcField label="Conta de destino">
          <select v-model="form.accountId"><option value="" disabled>Escolha…</option><option v-for="a in accounts.activeAccounts" :key="a.id" :value="a.id">{{ a.name }}</option></select>
        </FcField>
        <label class="check"><input type="checkbox" v-model="form.autoReceived" /><span>Já entra como recebido (credita a conta automaticamente)</span></label>
      </template>

      <div class="grid2">
        <FcField label="Frequência">
          <select v-model.number="form.preset"><option v-for="p in PRESETS" :key="p.label" :value="p.months">{{ p.label }}</option></select>
        </FcField>
        <FcField v-if="form.preset === 0" label="A cada N meses"><input v-model="form.customN" type="number" min="1" max="60" /></FcField>
      </div>
      <div class="grid2">
        <FcField label="Início"><input v-model="form.start_date" type="date" /></FcField>
        <FcField label="Término (opcional)"><input v-model="form.end_date" type="date" /></FcField>
      </div>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar' }}</FcButton>
    </form>
  </FcSheet>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.sub { font-size: 12.5px; margin: 4px 0 0; max-width: 64ch; }
.list { display: flex; flex-direction: column; gap: 8px; }
.row { display: flex; align-items: center; gap: 12px; background: var(--surface); border: 1px solid var(--hairline); border-radius: var(--r-md); box-shadow: var(--shadow-sm); padding: 12px 14px; flex-wrap: wrap; }
.row.off { opacity: .6; }
.info { flex: 1; min-width: 160px; }
.info .t { font-size: 14px; font-weight: 650; }
.info .s { font-size: 12px; margin-top: 2px; }
.right { text-align: right; }
.right .amt { font-size: 14.5px; font-weight: 750; margin-top: 3px; }
.acts { display: flex; gap: 6px; }
.mini { font: inherit; font-size: 12px; font-weight: 650; padding: 5px 10px; border-radius: 8px; border: 1px solid var(--hairline); background: var(--surface); color: var(--text-2); cursor: pointer; }
.mini:hover { color: var(--brand); border-color: var(--brand); }
.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 4px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; background: var(--surface-2); padding: 4px; border-radius: 12px; }
.seg button { border: none; background: transparent; color: var(--text-2); font: inherit; font-size: 13px; font-weight: 650; padding: 8px 4px; border-radius: 9px; cursor: pointer; }
.seg button.on { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm); }
.check { display: flex; align-items: center; gap: 9px; font-size: 13px; cursor: pointer; }
.check input { width: 18px; height: 18px; accent-color: var(--brand); }
</style>
