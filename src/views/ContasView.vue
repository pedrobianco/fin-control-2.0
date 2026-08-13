<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { useAccountsStore } from '../stores/accounts'
import { useToastStore } from '../stores/toast'
import { formatBRL, formatSigned, parseMoney } from '../lib/domain/money'
import { supabaseReady } from '../lib/supabase'
import FcCard from '../components/ui/FcCard.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcSheet from '../components/ui/FcSheet.vue'
import FcEmpty from '../components/ui/FcEmpty.vue'
import FcIcon from '../components/ui/FcIcon.vue'

const store = useAccountsStore()
const toast = useToastStore()

const TYPES = [
  { value: 'checking', label: 'Conta corrente' },
  { value: 'savings', label: 'Poupança' },
  { value: 'cash', label: 'Carteira' },
]
const COLORS = ['#6E56F0', '#2D9CF0', '#12B886', '#F59F00', '#E64980', '#20C4C4', '#94A3B8']
const typeLabel = (t) => TYPES.find((x) => x.value === t)?.label || t
const today = () => new Date().toISOString().slice(0, 10)

onMounted(() => { if (supabaseReady) store.load().catch((e) => toast.show(e.message, 'error')) })

/* ---- form: conta ---- */
const accountSheet = ref(false)
const editingId = ref(null)
const form = reactive({ name: '', bank: '', type: 'checking', initial_balance: '', color: COLORS[0], include_in_consolidated: true })
const busy = ref(false)

function openNewAccount() {
  editingId.value = null
  Object.assign(form, { name: '', bank: '', type: 'checking', initial_balance: '', color: COLORS[0], include_in_consolidated: true })
  accountSheet.value = true
}
function openEditAccount(a) {
  editingId.value = a.id
  Object.assign(form, {
    name: a.name, bank: a.bank || '', type: a.type,
    initial_balance: String(a.initial_balance).replace('.', ','),
    color: a.color || COLORS[0], include_in_consolidated: a.include_in_consolidated,
  })
  accountSheet.value = true
}
async function saveAccount() {
  if (!form.name.trim()) { toast.show('Dê um nome à conta.', 'error'); return }
  busy.value = true
  const payload = {
    name: form.name.trim(), bank: form.bank.trim() || null, type: form.type,
    initial_balance: parseMoney(form.initial_balance), color: form.color,
    include_in_consolidated: form.include_in_consolidated,
  }
  try {
    if (editingId.value) { await store.editAccount(editingId.value, payload); toast.show('Conta atualizada.') }
    else { await store.addAccount(payload); toast.show('Conta criada.') }
    accountSheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
async function archive(a) {
  try { await store.archiveAccount(a.id); toast.show('Conta arquivada.') }
  catch (e) { toast.show(e.message, 'error') }
}

/* ---- form: transferência ---- */
const transferSheet = ref(false)
const tform = reactive({ from: '', to: '', amount: '', date: today(), description: '' })
function openTransfer() {
  const a = store.activeAccounts
  Object.assign(tform, { from: a[0]?.id || '', to: a[1]?.id || '', amount: '', date: today(), description: '' })
  transferSheet.value = true
}
async function saveTransfer() {
  if (!tform.from || !tform.to) { toast.show('Escolha as contas.', 'error'); return }
  if (tform.from === tform.to) { toast.show('Origem e destino devem ser diferentes.', 'error'); return }
  const amount = parseMoney(tform.amount)
  if (amount <= 0) { toast.show('Informe um valor maior que zero.', 'error'); return }
  busy.value = true
  try {
    await store.addTransfer({ from_account_id: tform.from, to_account_id: tform.to, amount, date: tform.date, description: tform.description.trim() || null })
    toast.show('Transferência registrada.')
    transferSheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}

/* ---- extrato ---- */
const ledgerSheet = ref(false)
const ledgerAccount = ref(null)
const ledger = computed(() => (ledgerAccount.value ? store.ledgerOf(ledgerAccount.value.id) : []))
function openLedger(a) { ledgerAccount.value = a; ledgerSheet.value = true }
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para criar e salvar contas.</p>

    <div class="head">
      <div>
        <p class="eyebrow">Saldo consolidado</p>
        <p class="total num">{{ formatBRL(store.consolidated) }}</p>
        <p class="sub muted">{{ store.activeAccounts.length }} conta(s) ativa(s)</p>
      </div>
      <div class="head-actions">
        <FcButton @click="openNewAccount">Nova conta</FcButton>
        <FcButton variant="line" :disabled="store.activeAccounts.length < 2" @click="openTransfer">Transferir</FcButton>
      </div>
    </div>

    <FcEmpty v-if="store.loaded && store.activeAccounts.length === 0"
             title="Nenhuma conta ainda"
             hint="Cadastre suas contas (corrente, poupança) e carteiras para acompanhar os saldos e transferências.">
      <FcButton @click="openNewAccount">Criar primeira conta</FcButton>
    </FcEmpty>

    <div v-else class="list">
      <FcCard v-for="a in store.activeAccounts" :key="a.id" class="acc">
        <button class="acc-main" @click="openLedger(a)">
          <span class="dot" :style="{ background: a.color || 'var(--brand)' }" />
          <span class="acc-info">
            <span class="acc-name">{{ a.name }}</span>
            <span class="acc-meta muted">{{ [a.bank, typeLabel(a.type)].filter(Boolean).join(' · ') }}</span>
          </span>
          <span class="acc-bal num" :class="{ neg: store.balanceOf(a.id) < 0 }">{{ formatBRL(store.balanceOf(a.id)) }}</span>
        </button>
        <div class="acc-actions">
          <button class="mini" @click="openEditAccount(a)">Editar</button>
          <button class="mini" @click="archive(a)">Arquivar</button>
        </div>
      </FcCard>
    </div>
  </div>

  <!-- Sheet: conta -->
  <FcSheet :open="accountSheet" :title="editingId ? 'Editar conta' : 'Nova conta'" @close="accountSheet = false">
    <form @submit.prevent="saveAccount" class="form">
      <FcField label="Nome"><input v-model="form.name" type="text" placeholder="Ex.: Nubank" required /></FcField>
      <FcField label="Banco / instituição"><input v-model="form.bank" type="text" placeholder="Ex.: Nubank" /></FcField>
      <FcField label="Tipo">
        <select v-model="form.type">
          <option v-for="t in TYPES" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
      </FcField>
      <FcField label="Saldo inicial"><input v-model="form.initial_balance" inputmode="decimal" placeholder="0,00" /></FcField>
      <div class="field-lbl">Cor</div>
      <div class="swatches">
        <button v-for="c in COLORS" :key="c" type="button" class="sw" :class="{ on: form.color === c }"
                :style="{ background: c }" @click="form.color = c" :aria-label="'Cor ' + c" />
      </div>
      <label class="check">
        <input type="checkbox" v-model="form.include_in_consolidated" />
        <span>Incluir no saldo consolidado</span>
      </label>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar' }}</FcButton>
    </form>
  </FcSheet>

  <!-- Sheet: transferência -->
  <FcSheet :open="transferSheet" title="Transferir entre contas" @close="transferSheet = false">
    <form @submit.prevent="saveTransfer" class="form">
      <FcField label="De">
        <select v-model="tform.from">
          <option v-for="a in store.activeAccounts" :key="a.id" :value="a.id">{{ a.name }}</option>
        </select>
      </FcField>
      <FcField label="Para">
        <select v-model="tform.to">
          <option v-for="a in store.activeAccounts" :key="a.id" :value="a.id">{{ a.name }}</option>
        </select>
      </FcField>
      <FcField label="Valor"><input v-model="tform.amount" inputmode="decimal" placeholder="0,00" /></FcField>
      <FcField label="Data"><input v-model="tform.date" type="date" /></FcField>
      <FcField label="Descrição (opcional)"><input v-model="tform.description" type="text" /></FcField>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Transferir' }}</FcButton>
    </form>
  </FcSheet>

  <!-- Sheet: extrato -->
  <FcSheet :open="ledgerSheet" :title="ledgerAccount ? `Extrato · ${ledgerAccount.name}` : 'Extrato'" @close="ledgerSheet = false">
    <p class="ledger-bal">Saldo atual <b class="num">{{ ledgerAccount ? formatBRL(store.balanceOf(ledgerAccount.id)) : '' }}</b></p>
    <div class="ledger">
      <div v-for="e in ledger" :key="e.id" class="lrow">
        <span class="ic" :class="e.kind"><FcIcon :name="e.kind === 'initial' ? 'wallet' : 'trend'" :size="16" /></span>
        <span class="linfo">
          <span class="ll">{{ e.label }}</span>
          <span class="ld muted">{{ e.date }}</span>
        </span>
        <span class="lamt">
          <span class="num" :class="e.delta < 0 ? 'neg' : 'pos'">{{ formatSigned(e.delta) }}</span>
          <span class="lrun num muted">{{ formatBRL(e.balance) }}</span>
        </span>
      </div>
    </div>
  </FcSheet>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.total { font-size: 30px; font-weight: 800; letter-spacing: -.03em; margin: 4px 0 2px; }
.sub { font-size: 12.5px; margin: 0; }
.head-actions { display: flex; gap: 10px; flex-wrap: wrap; }

.list { display: flex; flex-direction: column; gap: 10px; }
.acc { padding: 0; overflow: hidden; }
.acc-main { width: 100%; display: flex; align-items: center; gap: 12px; padding: 14px 16px; background: none; border: none; cursor: pointer; text-align: left; color: var(--text); }
.acc-main:hover { background: var(--surface-2); }
.dot { width: 12px; height: 12px; border-radius: 4px; flex: none; }
.acc-info { flex: 1; min-width: 0; }
.acc-name { display: block; font-size: 14px; font-weight: 650; }
.acc-meta { display: block; font-size: 12px; margin-top: 2px; }
.acc-bal { font-size: 15px; font-weight: 750; }
.acc-bal.neg, .num.neg { color: var(--expense); }
.acc-actions { display: flex; gap: 8px; padding: 0 16px 12px; }
.mini { font: inherit; font-size: 12px; font-weight: 650; padding: 6px 11px; border-radius: 9px; border: 1px solid var(--hairline); background: var(--surface); color: var(--text-2); cursor: pointer; }
.mini:hover { color: var(--brand); border-color: var(--brand); }

.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 6px; }
.field-lbl { font-size: 12px; font-weight: 650; color: var(--text-2); margin-bottom: -4px; }
.swatches { display: flex; gap: 8px; }
.sw { width: 28px; height: 28px; border-radius: 8px; border: 2px solid transparent; cursor: pointer; }
.sw.on { border-color: var(--text); }
.check { display: flex; align-items: center; gap: 9px; font-size: 13.5px; cursor: pointer; }
.check input { width: 18px; height: 18px; accent-color: var(--brand); }

.ledger-bal { display: flex; justify-content: space-between; font-size: 13px; color: var(--text-2); margin: 0 0 12px; }
.ledger-bal b { color: var(--text); font-weight: 750; }
.ledger { display: flex; flex-direction: column; }
.lrow { display: flex; align-items: center; gap: 12px; padding: 11px 0; border-top: 1px solid var(--hairline); }
.lrow:first-child { border-top: none; }
.ic { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; flex: none; background: var(--surface-2); color: var(--text-3); }
.ic.in { color: var(--income); background: var(--income-soft); }
.ic.out { color: var(--expense); background: var(--expense-soft); }
.linfo { flex: 1; min-width: 0; }
.ll { display: block; font-size: 13.5px; font-weight: 600; }
.ld { display: block; font-size: 11.5px; margin-top: 2px; }
.lamt { text-align: right; }
.lamt .pos { color: var(--income); font-weight: 700; font-size: 13.5px; display: block; }
.lamt .neg { color: var(--expense); font-weight: 700; font-size: 13.5px; display: block; }
.lrun { font-size: 11.5px; display: block; margin-top: 2px; }
</style>
