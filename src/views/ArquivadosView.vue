<script setup>
import { computed, onMounted } from 'vue'
import { useAccountsStore } from '../stores/accounts'
import { useCardsStore } from '../stores/cards'
import { useCategoriesStore } from '../stores/categories'
import { useGoalsStore } from '../stores/goals'
import { useToastStore } from '../stores/toast'
import { supabaseReady } from '../lib/supabase'
import FcButton from '../components/ui/FcButton.vue'
import FcEmpty from '../components/ui/FcEmpty.vue'

const accounts = useAccountsStore()
const cards = useCardsStore()
const cats = useCategoriesStore()
const goals = useGoalsStore()
const toast = useToastStore()

onMounted(() => {
  if (!supabaseReady) return
  accounts.load().catch(() => {})
  cards.load().catch(() => {})
  cats.load().catch(() => {})
  goals.load().catch(() => {})
})

const arcAccounts = computed(() => accounts.accounts.filter((a) => a.archived))
const arcCards = computed(() => cards.cards.filter((c) => c.archived))
const arcCats = computed(() => cats.categories.filter((c) => c.archived))
const arcGoals = computed(() => goals.goals.filter((g) => g.archived))
const total = computed(() => arcAccounts.value.length + arcCards.value.length + arcCats.value.length + arcGoals.value.length)

async function restore(kind, item) {
  try {
    if (kind === 'account') await accounts.editAccount(item.id, { archived: false })
    else if (kind === 'card') await cards.editCard(item.id, { archived: false })
    else if (kind === 'category') await cats.editCategory(item.id, { archived: false })
    else if (kind === 'goal') await goals.editGoal(item.id, { archived: false })
    toast.show('Restaurado.')
  } catch (e) { toast.show(e.message, 'error') }
}

async function remove(kind, item) {
  const name = item.name || 'este item'
  const extra = kind === 'account' ? ' As transferências ligadas a ela também serão apagadas.' : ''
  if (!confirm(`Excluir "${name}" permanentemente?${extra} Esta ação não pode ser desfeita.`)) return
  try {
    if (kind === 'account') await accounts.removeAccount(item.id)
    else if (kind === 'card') await cards.removeCard(item.id)
    else if (kind === 'category') await cats.removeCategory(item.id)
    else if (kind === 'goal') await goals.removeGoal(item.id)
    toast.show('Excluído permanentemente.')
  } catch (e) { toast.show(e.message, 'error') }
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para ver arquivados.</p>
    <div><p class="eyebrow">Arquivados</p><p class="sub muted">Itens que você arquivou. Restaure para voltarem às listas, ou exclua de vez.</p></div>

    <FcEmpty v-if="total === 0" title="Nada arquivado" hint="Contas, cartões, categorias e metas arquivadas aparecem aqui." />

    <template v-else>
      <section v-if="arcAccounts.length">
        <h3>Contas ({{ arcAccounts.length }})</h3>
        <div v-for="a in arcAccounts" :key="a.id" class="row">
          <span class="t">{{ a.name }}<small class="muted"> · {{ a.bank || 'conta' }}</small></span>
          <div class="acts">
            <FcButton variant="line" @click="restore('account', a)">Restaurar</FcButton>
            <button class="del" @click="remove('account', a)">Excluir</button>
          </div>
        </div>
      </section>
      <section v-if="arcCards.length">
        <h3>Cartões ({{ arcCards.length }})</h3>
        <div v-for="c in arcCards" :key="c.id" class="row">
          <span class="t">{{ c.name }}<small class="muted"> · {{ c.brand }}</small></span>
          <div class="acts">
            <FcButton variant="line" @click="restore('card', c)">Restaurar</FcButton>
            <button class="del" @click="remove('card', c)">Excluir</button>
          </div>
        </div>
      </section>
      <section v-if="arcCats.length">
        <h3>Categorias ({{ arcCats.length }})</h3>
        <div v-for="c in arcCats" :key="c.id" class="row">
          <span class="t"><i class="dot" :style="{ background: c.color || 'var(--brand)' }" />{{ c.name }}<small class="muted"> · {{ c.kind === 'income' ? 'receita' : 'despesa' }}</small></span>
          <div class="acts">
            <FcButton variant="line" @click="restore('category', c)">Restaurar</FcButton>
            <button class="del" @click="remove('category', c)">Excluir</button>
          </div>
        </div>
      </section>
      <section v-if="arcGoals.length">
        <h3>Metas ({{ arcGoals.length }})</h3>
        <div v-for="g in arcGoals" :key="g.id" class="row">
          <span class="t">{{ g.name }}</span>
          <div class="acts">
            <FcButton variant="line" @click="restore('goal', g)">Restaurar</FcButton>
            <button class="del" @click="remove('goal', g)">Excluir</button>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-3); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
.sub { font-size: 12.5px; margin: 4px 0 0; }
section { display: flex; flex-direction: column; gap: 6px; }
h3 { margin: 12px 0 4px; font-size: 13px; font-weight: 700; color: var(--text-2); }
.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; background: var(--surface); border: 1px solid var(--hairline); border-radius: var(--r-md); padding: 10px 14px; }
.t { font-size: 14px; font-weight: 650; display: flex; align-items: center; gap: 8px; min-width: 0; }
.t small { font-weight: 500; }
.dot { width: 10px; height: 10px; border-radius: 3px; display: inline-block; flex: none; }
.acts { display: flex; align-items: center; gap: 8px; flex: none; }
.del { background: none; border: 1px solid color-mix(in srgb, var(--expense) 40%, var(--hairline)); color: var(--expense); border-radius: var(--r-md); height: 44px; padding: 0 14px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.del:hover { border-color: var(--expense); background: var(--expense-soft); }
</style>
