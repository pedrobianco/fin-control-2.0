<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAccountsStore } from '../stores/accounts'
import { useCardsStore } from '../stores/cards'
import { useCategoriesStore } from '../stores/categories'
import { useTransactionsStore } from '../stores/transactions'
import { useToastStore } from '../stores/toast'
import { parseMoney } from '../lib/domain/money'
import { monthOf, todayISO } from '../lib/domain/cards'
import { supabaseReady } from '../lib/supabase'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcCard from '../components/ui/FcCard.vue'

const route = useRoute()
const router = useRouter()
const accounts = useAccountsStore()
const cards = useCardsStore()
const cats = useCategoriesStore()
const tx = useTransactionsStore()
const toast = useToastStore()

const tab = ref(['despesa', 'receita', 'transferencia'].includes(route.query.tipo) ? route.query.tipo : 'despesa')
const busy = ref(false)

onMounted(() => {
  if (!supabaseReady) return
  accounts.load().catch(() => {})
  cards.load().catch(() => {})
  cats.load().catch(() => {})
})

const expenseCats = computed(() => cats.active.filter((c) => c.kind === 'expense'))
const incomeCats = computed(() => cats.active.filter((c) => c.kind === 'income'))

const d = reactive({ amount: '', description: '', categoryId: '', payWith: '', date: todayISO(), installments: 1 })
const r = reactive({ amount: '', description: '', categoryId: '', accountId: '', date: todayISO(), received: true })
const t = reactive({ from: '', to: '', amount: '', date: todayISO(), description: '' })

const isCard = computed(() => d.payWith.startsWith('card:'))

async function saveDespesa() {
  const amount = parseMoney(d.amount)
  if (!d.description.trim()) return toast.show('Descreva a despesa.', 'error')
  if (amount <= 0) return toast.show('Informe um valor maior que zero.', 'error')
  if (!d.payWith) return toast.show('Escolha como pagar.', 'error')
  busy.value = true
  try {
    if (isCard.value) {
      const cardId = d.payWith.slice(5)
      const n = Math.max(1, Number(d.installments) || 1)
      if (n > 1) await cards.addInstallments({ cardId, description: d.description.trim(), total: amount, categoryId: d.categoryId, date: d.date, installments: n })
      else await cards.addPurchase({ cardId, description: d.description.trim(), amount, categoryId: d.categoryId, date: d.date })
      toast.show('Compra lançada na fatura.')
      router.push('/cartoes')
    } else {
      const accountId = d.payWith.slice(4)
      await tx.add({
        type: 'expense', description: d.description.trim(), amount, paid_amount: amount,
        category_id: d.categoryId || null, account_id: accountId, card_id: null,
        competence_month: monthOf(d.date), event_date: d.date, cash_date: d.date, status: 'cleared',
      })
      toast.show('Despesa registrada.')
      router.push('/carteiras')
    }
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}

async function saveReceita() {
  const amount = parseMoney(r.amount)
  if (!r.description.trim()) return toast.show('Descreva a receita.', 'error')
  if (amount <= 0) return toast.show('Informe um valor maior que zero.', 'error')
  if (!r.accountId) return toast.show('Escolha a conta de destino.', 'error')
  busy.value = true
  try {
    await tx.add({
      type: 'income', description: r.description.trim(), amount,
      paid_amount: r.received ? amount : null, category_id: r.categoryId || null,
      account_id: r.accountId, card_id: null, competence_month: monthOf(r.date), event_date: r.date,
      cash_date: r.received ? r.date : null, status: r.received ? 'cleared' : 'pending',
    })
    toast.show(r.received ? 'Receita registrada.' : 'Receita agendada (a receber).')
    router.push('/receitas')
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}

async function saveTransfer() {
  const amount = parseMoney(t.amount)
  if (!t.from || !t.to) return toast.show('Escolha as contas.', 'error')
  if (t.from === t.to) return toast.show('Origem e destino devem ser diferentes.', 'error')
  if (amount <= 0) return toast.show('Informe um valor maior que zero.', 'error')
  busy.value = true
  try {
    await accounts.addTransfer({ from_account_id: t.from, to_account_id: t.to, amount, date: t.date, description: t.description.trim() || null })
    toast.show('Transferência registrada.')
    router.push('/carteiras')
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para registrar lançamentos.</p>
    <h2>Novo lançamento</h2>

    <div class="seg">
      <button :class="{ on: tab === 'despesa' }" @click="tab = 'despesa'">Despesa</button>
      <button :class="{ on: tab === 'receita' }" @click="tab = 'receita'">Receita</button>
      <button :class="{ on: tab === 'transferencia' }" @click="tab = 'transferencia'">Transferência</button>
    </div>

    <FcCard>
      <!-- Despesa -->
      <form v-if="tab === 'despesa'" class="form" @submit.prevent="saveDespesa">
        <FcField label="Valor"><input v-model="d.amount" inputmode="decimal" placeholder="0,00" /></FcField>
        <FcField label="Descrição"><input v-model="d.description" type="text" placeholder="Ex.: Supermercado" required /></FcField>
        <FcField label="Categoria">
          <select v-model="d.categoryId">
            <option value="">Sem categoria</option>
            <option v-for="c in expenseCats" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </FcField>
        <FcField label="Pagar com">
          <select v-model="d.payWith">
            <option value="" disabled>Escolha…</option>
            <optgroup label="Contas">
              <option v-for="a in accounts.activeAccounts" :key="a.id" :value="`acc:${a.id}`">{{ a.name }}</option>
            </optgroup>
            <optgroup label="Cartões">
              <option v-for="c in cards.activeCards()" :key="c.id" :value="`card:${c.id}`">{{ c.name }}</option>
            </optgroup>
          </select>
        </FcField>
        <div class="grid2">
          <FcField label="Data"><input v-model="d.date" type="date" /></FcField>
          <FcField v-if="isCard" label="Parcelas"><input v-model="d.installments" type="number" min="1" max="48" /></FcField>
        </div>
        <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar despesa' }}</FcButton>
      </form>

      <!-- Receita -->
      <form v-else-if="tab === 'receita'" class="form" @submit.prevent="saveReceita">
        <FcField label="Valor"><input v-model="r.amount" inputmode="decimal" placeholder="0,00" /></FcField>
        <FcField label="Descrição"><input v-model="r.description" type="text" placeholder="Ex.: Salário, Freelance" required /></FcField>
        <FcField label="Categoria (opcional)">
          <select v-model="r.categoryId">
            <option value="">Sem categoria</option>
            <option v-for="c in incomeCats" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </FcField>
        <FcField label="Conta de destino">
          <select v-model="r.accountId">
            <option value="" disabled>Escolha…</option>
            <option v-for="a in accounts.activeAccounts" :key="a.id" :value="a.id">{{ a.name }}</option>
          </select>
        </FcField>
        <FcField label="Data"><input v-model="r.date" type="date" /></FcField>
        <label class="check"><input type="checkbox" v-model="r.received" /><span>Já recebido (credita a conta agora)</span></label>
        <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar receita' }}</FcButton>
      </form>

      <!-- Transferência -->
      <form v-else class="form" @submit.prevent="saveTransfer">
        <div class="grid2">
          <FcField label="De">
            <select v-model="t.from"><option value="" disabled>Conta…</option><option v-for="a in accounts.activeAccounts" :key="a.id" :value="a.id">{{ a.name }}</option></select>
          </FcField>
          <FcField label="Para">
            <select v-model="t.to"><option value="" disabled>Conta…</option><option v-for="a in accounts.activeAccounts" :key="a.id" :value="a.id">{{ a.name }}</option></select>
          </FcField>
        </div>
        <FcField label="Valor"><input v-model="t.amount" inputmode="decimal" placeholder="0,00" /></FcField>
        <FcField label="Data"><input v-model="t.date" type="date" /></FcField>
        <FcField label="Descrição (opcional)"><input v-model="t.description" type="text" /></FcField>
        <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Transferir' }}</FcButton>
      </form>
    </FcCard>
  </div>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); max-width: 560px; }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
h2 { margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -.02em; }
.seg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; background: var(--surface-2); padding: 4px; border-radius: 12px; }
.seg button { border: none; background: transparent; color: var(--text-2); font: inherit; font-size: 13.5px; font-weight: 650; padding: 9px 4px; border-radius: 9px; cursor: pointer; }
.seg button.on { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm); }
.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 4px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.check { display: flex; align-items: center; gap: 9px; font-size: 13.5px; cursor: pointer; }
.check input { width: 18px; height: 18px; accent-color: var(--brand); }
</style>
