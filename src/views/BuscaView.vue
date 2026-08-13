<script setup>
import { computed, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useTransactionsStore } from '../stores/transactions'
import { useAccountsStore } from '../stores/accounts'
import { useCardsStore } from '../stores/cards'
import { useCategoriesStore } from '../stores/categories'
import { formatBRL } from '../lib/domain/money'
import { shortDate } from '../lib/domain/cards'
import { supabaseReady } from '../lib/supabase'

const route = useRoute()
const router = useRouter()
const tx = useTransactionsStore()
const accounts = useAccountsStore()
const cards = useCardsStore()
const cats = useCategoriesStore()

function loadAll() {
  if (!supabaseReady) return
  tx.load().catch(() => {}); accounts.load().catch(() => {}); cards.load().catch(() => {}); cats.load().catch(() => {})
}
onMounted(loadAll)
watch(() => route.query.q, loadAll)

const q = computed(() => String(route.query.q || '').toLowerCase())
const has = (s) => (s || '').toLowerCase().includes(q.value)

const txResults = computed(() => q.value ? tx.active.filter((t) => has(t.description)).slice(0, 40) : [])
const accResults = computed(() => q.value ? accounts.activeAccounts.filter((a) => has(a.name) || has(a.bank)) : [])
const cardResults = computed(() => q.value ? cards.activeCards().filter((c) => has(c.name) || has(c.bank)) : [])
const catResults = computed(() => q.value ? cats.active.filter((c) => has(c.name)) : [])
const totalCount = computed(() => txResults.value.length + accResults.value.length + cardResults.value.length + catResults.value.length)
</script>

<template>
  <div class="stack">
    <p class="eyebrow">Busca</p>
    <h2>Resultados para "{{ route.query.q }}"</h2>
    <p v-if="q && totalCount === 0" class="muted">Nada encontrado.</p>

    <section v-if="txResults.length">
      <h3>Lançamentos ({{ txResults.length }})</h3>
      <div v-for="t in txResults" :key="t.id" class="row">
        <div><div class="t">{{ t.description }}</div><div class="s muted">{{ t.type === 'income' ? 'Receita' : 'Despesa' }} · {{ shortDate(t.event_date) }}</div></div>
        <b class="num" :style="{ color: t.type === 'income' ? 'var(--income)' : 'var(--text)' }">{{ formatBRL(t.amount) }}</b>
      </div>
    </section>

    <section v-if="accResults.length">
      <h3>Contas ({{ accResults.length }})</h3>
      <button v-for="a in accResults" :key="a.id" class="row link" @click="router.push('/carteiras')">
        <div><div class="t">{{ a.name }}</div><div class="s muted">{{ a.bank || 'conta' }}</div></div>
        <b class="num">{{ formatBRL(accounts.balanceOf(a.id)) }}</b>
      </button>
    </section>

    <section v-if="cardResults.length">
      <h3>Cartões ({{ cardResults.length }})</h3>
      <button v-for="c in cardResults" :key="c.id" class="row link" @click="router.push(`/cartoes/${c.id}`)">
        <div><div class="t">{{ c.name }}</div><div class="s muted">{{ c.brand }}</div></div>
        <b class="num">{{ formatBRL(cards.availableLimit(c.id)) }}</b>
      </button>
    </section>

    <section v-if="catResults.length">
      <h3>Categorias ({{ catResults.length }})</h3>
      <button v-for="c in catResults" :key="c.id" class="row link" @click="router.push('/categorias')">
        <div class="t"><i class="dot" :style="{ background: c.color || 'var(--brand)' }" />{{ c.name }}</div>
        <span class="s muted">{{ c.kind === 'income' ? 'receita' : 'despesa' }}</span>
      </button>
    </section>
  </div>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-3); }
h2 { margin: 0 0 8px; font-size: 20px; font-weight: 800; letter-spacing: -.02em; }
h3 { margin: 12px 0 6px; font-size: 13px; font-weight: 700; color: var(--text-2); }
section { display: flex; flex-direction: column; gap: 6px; }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; background: var(--surface); border: 1px solid var(--hairline); border-radius: var(--r-md); padding: 11px 14px; width: 100%; text-align: left; }
button.row { cursor: pointer; color: var(--text); }
button.row:hover { border-color: var(--brand); }
.t { font-size: 14px; font-weight: 650; display: flex; align-items: center; gap: 8px; }
.s { font-size: 12px; margin-top: 2px; }
.dot { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
</style>
