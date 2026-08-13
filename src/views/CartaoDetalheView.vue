<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useCardsStore } from '../stores/cards'
import { useAccountsStore } from '../stores/accounts'
import { useToastStore } from '../stores/toast'
import { formatBRL, parseMoney } from '../lib/domain/money'
import { monthLabel, shortDate, todayISO } from '../lib/domain/cards'
import { supabaseReady } from '../lib/supabase'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcSheet from '../components/ui/FcSheet.vue'
import FcBadge from '../components/ui/FcBadge.vue'

const route = useRoute()
const router = useRouter()
const store = useCardsStore()
const accounts = useAccountsStore()
const toast = useToastStore()

const cardId = computed(() => route.params.id)
const card = computed(() => store.cards.find((c) => c.id === cardId.value))
const invoices = computed(() => (card.value ? store.invoicesOf(cardId.value) : []))

onMounted(() => {
  if (!supabaseReady) return
  store.load().catch((e) => toast.show(e.message, 'error'))
  accounts.load().catch(() => {})
})

const busy = ref(false)
const paySheet = ref(false)
const pay = reactive({ competence: '', amount: '', accountId: '', date: todayISO() })

function openPay(inv) {
  Object.assign(pay, {
    competence: inv.competence, amount: String(inv.total.toFixed(2)).replace('.', ','),
    accountId: accounts.activeAccounts[0]?.id || '', date: todayISO(),
  })
  paySheet.value = true
}
async function savePay() {
  if (!pay.accountId) { toast.show('Escolha a conta pagadora.', 'error'); return }
  const amount = parseMoney(pay.amount)
  if (amount <= 0) { toast.show('Informe o valor pago.', 'error'); return }
  busy.value = true
  try {
    await store.payInvoice({ cardId: cardId.value, competence: pay.competence, amount, date: pay.date, accountId: pay.accountId })
    toast.show('Fatura paga.')
    paySheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
</script>

<template>
  <div v-if="card" class="stack">
    <button class="back" @click="router.push('/cartoes')">‹ Cartões</button>

    <div class="cc" :style="{ background: card.color || 'var(--brand)' }">
      <div class="cc-top">
        <div><div class="bank">{{ card.name }}</div><div class="meta">Fecha dia {{ card.closing_day }} · vence dia {{ card.due_day }}</div></div>
        <div class="brand">{{ card.brand }}</div>
      </div>
      <div class="cc-bottom">
        <div><div class="cl">Fatura atual</div><div class="cv num">{{ formatBRL(store.currentInvoice(cardId)?.total || 0) }}</div></div>
        <div class="right"><div class="cl">Limite disponível</div><div class="cv num">{{ formatBRL(store.availableLimit(cardId)) }}</div></div>
      </div>
      <div class="lim">{{ formatBRL(store.usedLimit(cardId)) }} usados de {{ formatBRL(card.limit_amount) }}</div>
    </div>

    <h3>Faturas</h3>
    <p v-if="invoices.length === 0" class="muted empty">Nenhuma compra ainda. Lance uma compra na tela de Cartões.</p>

    <section v-for="inv in invoices" :key="inv.competence" class="inv">
      <div class="inv-h">
        <div>
          <div class="inv-t">{{ monthLabel(inv.competence) }}</div>
          <div class="inv-m muted">fecha {{ shortDate(inv.closingDate) }} · vence {{ shortDate(inv.dueDate) }}</div>
        </div>
        <div class="inv-r">
          <FcBadge :tone="inv.status === 'paid' ? 'income' : 'info'">{{ inv.status === 'paid' ? 'paga' : 'em aberto' }}</FcBadge>
          <div class="inv-total num">{{ formatBRL(inv.total) }}</div>
        </div>
      </div>
      <div class="items">
        <div v-for="p in inv.items" :key="p.id" class="it">
          <span class="it-d">{{ p.description }}</span>
          <span class="it-date muted">{{ shortDate(p.event_date) }}</span>
          <span class="it-a num">{{ formatBRL(p.amount) }}</span>
        </div>
      </div>
      <div class="inv-act">
        <FcButton v-if="inv.status !== 'paid'" variant="line" @click="openPay(inv)">Pagar fatura · {{ formatBRL(inv.total) }}</FcButton>
        <span v-else class="paid muted">Paga em {{ shortDate(inv.payment?.paid_date) }}</span>
      </div>
    </section>
  </div>

  <div v-else class="stack"><p class="muted">Carregando cartão…</p></div>

  <!-- Sheet: pagar fatura -->
  <FcSheet :open="paySheet" title="Pagar fatura" @close="paySheet = false">
    <form @submit.prevent="savePay" class="form">
      <p class="pay-info muted">{{ monthLabel(pay.competence) }} · {{ card?.name }}</p>
      <FcField label="Pagar com a conta">
        <select v-model="pay.accountId">
          <option v-for="a in accounts.activeAccounts" :key="a.id" :value="a.id">{{ a.name }} — {{ formatBRL(accounts.balanceOf(a.id)) }}</option>
        </select>
      </FcField>
      <div class="grid2">
        <FcField label="Valor pago"><input v-model="pay.amount" inputmode="decimal" placeholder="0,00" /></FcField>
        <FcField label="Data"><input v-model="pay.date" type="date" /></FcField>
      </div>
      <p class="hint muted">O pagamento debita a conta escolhida e libera o limite. Não conta como despesa por categoria.</p>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Confirmar pagamento' }}</FcButton>
    </form>
  </FcSheet>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
.back { align-self: flex-start; background: none; border: none; color: var(--brand); font: inherit; font-size: 13.5px; font-weight: 650; cursor: pointer; padding: 0; }
.cc { border-radius: 18px; padding: 20px; color: #fff; box-shadow: var(--shadow-md); }
.cc-top { display: flex; justify-content: space-between; align-items: flex-start; }
.cc .bank { font-size: 17px; font-weight: 750; }
.cc .meta { font-size: 11.5px; opacity: .85; margin-top: 2px; }
.cc .brand { font-size: 12px; font-weight: 800; letter-spacing: .1em; opacity: .9; }
.cc-bottom { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 20px; }
.cc .right { text-align: right; }
.cc .cl { font-size: 10.5px; opacity: .8; font-weight: 600; }
.cc .cv { font-size: 20px; font-weight: 750; margin-top: 2px; }
.cc .lim { font-size: 11.5px; opacity: .85; margin-top: 12px; }
h3 { margin: 4px 0 0; font-size: 16px; font-weight: 730; }
.empty { font-size: 13px; }

.inv { background: var(--surface); border: 1px solid var(--hairline); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); padding: 14px 16px; }
.inv-h { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.inv-t { font-size: 14.5px; font-weight: 700; }
.inv-m { font-size: 11.5px; margin-top: 2px; }
.inv-r { text-align: right; display: flex; flex-direction: column; align-items: flex-end; gap: 4px; }
.inv-total { font-size: 15px; font-weight: 770; }
.items { margin: 12px 0; display: flex; flex-direction: column; }
.it { display: flex; align-items: center; gap: 10px; padding: 7px 0; border-top: 1px solid var(--hairline); font-size: 13px; }
.it:first-child { border-top: none; }
.it-d { flex: 1; }
.it-date { font-size: 11.5px; }
.it-a { font-weight: 700; }
.inv-act { display: flex; justify-content: flex-end; }
.paid { font-size: 12.5px; }

.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 4px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.pay-info { font-size: 13px; margin: 0; }
.hint { font-size: 12px; line-height: 1.4; margin: 0; }
</style>
