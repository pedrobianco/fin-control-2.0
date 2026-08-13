<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useCardsStore } from '../stores/cards'
import { useCategoriesStore } from '../stores/categories'
import { useToastStore } from '../stores/toast'
import { formatBRL, parseMoney } from '../lib/domain/money'
import { todayISO } from '../lib/domain/cards'
import { supabaseReady } from '../lib/supabase'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcSheet from '../components/ui/FcSheet.vue'
import FcEmpty from '../components/ui/FcEmpty.vue'

const router = useRouter()
const store = useCardsStore()
const cats = useCategoriesStore()
const toast = useToastStore()

const COLORS = ['#6E56F0', '#111827', '#0E9F6E', '#E11D48', '#D97706', '#2D9CF0']
const BRANDS = ['Visa', 'Mastercard', 'Elo', 'Amex', 'Outra']

onMounted(() => {
  if (!supabaseReady) return
  store.load().catch((e) => toast.show(e.message, 'error'))
  cats.load().catch(() => {})
})

const totalLimit = computed(() => store.activeCards().reduce((s, c) => s + Number(c.limit_amount), 0))
const usedTotal = computed(() => store.activeCards().reduce((s, c) => s + store.usedLimit(c.id), 0))
const availTotal = computed(() => store.activeCards().reduce((s, c) => s + store.availableLimit(c.id), 0))

/* form: cartão */
const cardSheet = ref(false)
const editingId = ref(null)
const busy = ref(false)
const form = reactive({ name: '', brand: 'Visa', bank: '', limit_amount: '', closing_day: 1, due_day: 10, color: COLORS[0], last4: '' })

function openNewCard() {
  editingId.value = null
  Object.assign(form, { name: '', brand: 'Visa', bank: '', limit_amount: '', closing_day: 1, due_day: 10, color: COLORS[0], last4: '' })
  cardSheet.value = true
}
function openEditCard(c) {
  editingId.value = c.id
  Object.assign(form, {
    name: c.name, brand: c.brand || 'Visa', bank: c.bank || '',
    limit_amount: String(c.limit_amount).replace('.', ','),
    closing_day: c.closing_day, due_day: c.due_day, color: c.color || COLORS[0], last4: c.last4 || '',
  })
  cardSheet.value = true
}
async function saveCard() {
  if (!form.name.trim()) { toast.show('Dê um nome ao cartão.', 'error'); return }
  const cd = Number(form.closing_day), dd = Number(form.due_day)
  if (cd < 1 || cd > 31 || dd < 1 || dd > 31) { toast.show('Dias de fechamento/vencimento entre 1 e 31.', 'error'); return }
  busy.value = true
  const payload = {
    name: form.name.trim(), brand: form.brand, bank: form.bank.trim() || null,
    limit_amount: parseMoney(form.limit_amount), closing_day: cd, due_day: dd,
    color: form.color, last4: form.last4.trim() || null,
  }
  try {
    if (editingId.value) { await store.editCard(editingId.value, payload); toast.show('Cartão atualizado.') }
    else { await store.addCard(payload); toast.show('Cartão criado.') }
    cardSheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
async function archive(c) {
  try { await store.archiveCard(c.id); toast.show('Cartão arquivado.') }
  catch (e) { toast.show(e.message, 'error') }
}

/* form: compra */
const buySheet = ref(false)
const buy = reactive({ cardId: '', description: '', amount: '', categoryId: '', date: todayISO() })
function openBuy(cardId) {
  Object.assign(buy, { cardId: cardId || store.activeCards()[0]?.id || '', description: '', amount: '', categoryId: '', date: todayISO() })
  buySheet.value = true
}
async function saveBuy() {
  if (!buy.cardId) { toast.show('Escolha o cartão.', 'error'); return }
  if (!buy.description.trim()) { toast.show('Descreva a compra.', 'error'); return }
  const amount = parseMoney(buy.amount)
  if (amount <= 0) { toast.show('Informe um valor maior que zero.', 'error'); return }
  busy.value = true
  try {
    await store.addPurchase({ cardId: buy.cardId, description: buy.description.trim(), amount, categoryId: buy.categoryId || null, date: buy.date })
    toast.show('Compra lançada na fatura.')
    buySheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}

const expenseCats = computed(() => cats.active.filter((c) => c.kind === 'expense'))
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para criar cartões.</p>

    <div class="head">
      <div class="strip">
        <div><span class="k">Limite total</span><span class="v num">{{ formatBRL(totalLimit) }}</span></div>
        <div><span class="k">Faturas em aberto</span><span class="v num" style="color:var(--warning)">{{ formatBRL(usedTotal) }}</span></div>
        <div><span class="k">Disponível</span><span class="v num" style="color:var(--income)">{{ formatBRL(availTotal) }}</span></div>
      </div>
      <div class="actions">
        <FcButton @click="openNewCard">Novo cartão</FcButton>
        <FcButton variant="line" :disabled="store.activeCards().length === 0" @click="openBuy('')">Nova compra</FcButton>
      </div>
    </div>

    <FcEmpty v-if="store.loaded && store.activeCards().length === 0"
             title="Nenhum cartão ainda"
             hint="Cadastre seus cartões de crédito para acompanhar faturas, competência e limite disponível.">
      <FcButton @click="openNewCard">Adicionar cartão</FcButton>
    </FcEmpty>

    <div v-else class="cards">
      <div v-for="c in store.activeCards()" :key="c.id" class="cc" :style="{ background: c.color || 'var(--brand)' }"
           @click="router.push(`/cartoes/${c.id}`)">
        <div class="cc-top">
          <div>
            <div class="bank">{{ c.name }}</div>
            <div class="meta">Fecha {{ c.closing_day }} · vence {{ c.due_day }}</div>
          </div>
          <div class="brand">{{ c.brand }}</div>
        </div>
        <div class="no">•••• {{ c.last4 || '••••' }}</div>
        <div class="cc-bottom">
          <div><div class="cl">Fatura atual</div><div class="cv num">{{ formatBRL(store.currentInvoice(c.id)?.total || 0) }}</div></div>
          <div class="right"><div class="cl">Disponível</div><div class="cv num">{{ formatBRL(store.availableLimit(c.id)) }}</div></div>
        </div>
        <div class="cc-actions" @click.stop>
          <button class="mini" @click="openBuy(c.id)">+ Compra</button>
          <button class="mini" @click="openEditCard(c)">Editar</button>
          <button class="mini" @click="archive(c)">Arquivar</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Sheet: cartão -->
  <FcSheet :open="cardSheet" :title="editingId ? 'Editar cartão' : 'Novo cartão'" @close="cardSheet = false">
    <form @submit.prevent="saveCard" class="form">
      <FcField label="Nome"><input v-model="form.name" type="text" placeholder="Ex.: Nubank" required /></FcField>
      <div class="grid2">
        <FcField label="Bandeira">
          <select v-model="form.brand"><option v-for="b in BRANDS" :key="b" :value="b">{{ b }}</option></select>
        </FcField>
        <FcField label="Banco"><input v-model="form.bank" type="text" placeholder="Opcional" /></FcField>
      </div>
      <FcField label="Limite"><input v-model="form.limit_amount" inputmode="decimal" placeholder="0,00" /></FcField>
      <div class="grid2">
        <FcField label="Dia de fechamento"><input v-model="form.closing_day" type="number" min="1" max="31" /></FcField>
        <FcField label="Dia de vencimento"><input v-model="form.due_day" type="number" min="1" max="31" /></FcField>
      </div>
      <FcField label="Últimos 4 dígitos"><input v-model="form.last4" inputmode="numeric" maxlength="4" placeholder="Opcional" /></FcField>
      <div class="field-lbl">Cor</div>
      <div class="swatches">
        <button v-for="c in COLORS" :key="c" type="button" class="sw" :class="{ on: form.color === c }" :style="{ background: c }" @click="form.color = c" />
      </div>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar' }}</FcButton>
    </form>
  </FcSheet>

  <!-- Sheet: compra -->
  <FcSheet :open="buySheet" title="Nova compra no cartão" @close="buySheet = false">
    <form @submit.prevent="saveBuy" class="form">
      <FcField label="Cartão">
        <select v-model="buy.cardId"><option v-for="c in store.activeCards()" :key="c.id" :value="c.id">{{ c.name }}</option></select>
      </FcField>
      <FcField label="Descrição"><input v-model="buy.description" type="text" placeholder="Ex.: Supermercado" required /></FcField>
      <div class="grid2">
        <FcField label="Valor"><input v-model="buy.amount" inputmode="decimal" placeholder="0,00" /></FcField>
        <FcField label="Data"><input v-model="buy.date" type="date" /></FcField>
      </div>
      <FcField label="Categoria (opcional)">
        <select v-model="buy.categoryId">
          <option value="">Sem categoria</option>
          <option v-for="c in expenseCats" :key="c.id" :value="c.id">{{ c.name }}</option>
        </select>
      </FcField>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Lançar compra' }}</FcButton>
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
.actions { display: flex; gap: 10px; flex-wrap: wrap; }

.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
.cc { border-radius: 18px; padding: 18px; color: #fff; cursor: pointer; box-shadow: var(--shadow-md); position: relative; overflow: hidden; }
.cc-top { display: flex; justify-content: space-between; align-items: flex-start; }
.cc .bank { font-size: 15px; font-weight: 750; }
.cc .meta { font-size: 11px; opacity: .85; margin-top: 2px; }
.cc .brand { font-size: 12px; font-weight: 800; letter-spacing: .1em; opacity: .9; }
.cc .no { font-size: 13px; letter-spacing: .16em; margin-top: 16px; opacity: .85; font-variant-numeric: tabular-nums; }
.cc-bottom { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 14px; }
.cc .right { text-align: right; }
.cc .cl { font-size: 10.5px; opacity: .8; font-weight: 600; }
.cc .cv { font-size: 16px; font-weight: 750; margin-top: 2px; }
.cc-actions { display: flex; gap: 7px; margin-top: 14px; }
.cc-actions .mini { font: inherit; font-size: 11.5px; font-weight: 650; padding: 5px 10px; border-radius: 8px; cursor: pointer;
  background: rgba(255, 255, 255, .18); color: #fff; border: 1px solid rgba(255, 255, 255, .28); }
.cc-actions .mini:hover { background: rgba(255, 255, 255, .3); }

.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 6px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.field-lbl { font-size: 12px; font-weight: 650; color: var(--text-2); margin-bottom: -4px; }
.swatches { display: flex; gap: 8px; flex-wrap: wrap; }
.sw { width: 28px; height: 28px; border-radius: 8px; border: 2px solid transparent; cursor: pointer; }
.sw.on { border-color: var(--text); }
</style>
