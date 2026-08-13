<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useGoalsStore } from '../stores/goals'
import { useToastStore } from '../stores/toast'
import { formatBRL, parseMoney } from '../lib/domain/money'
import { shortDate, todayISO } from '../lib/domain/cards'
import { supabaseReady } from '../lib/supabase'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcSheet from '../components/ui/FcSheet.vue'
import FcEmpty from '../components/ui/FcEmpty.vue'

const store = useGoalsStore()
const toast = useToastStore()

onMounted(() => { if (supabaseReady) store.load().catch((e) => toast.show(e.message, 'error')) })

const rows = computed(() => store.active.map((g) => ({ ...g, saved: store.savedOf(g.id), pct: store.progressOf(g.id) })))

const busy = ref(false)
const goalSheet = ref(false)
const editingId = ref(null)
const gform = reactive({ name: '', target_amount: '', target_date: '' })
function openNew() { editingId.value = null; Object.assign(gform, { name: '', target_amount: '', target_date: '' }); goalSheet.value = true }
function openEdit(g) { editingId.value = g.id; Object.assign(gform, { name: g.name, target_amount: String(g.target_amount).replace('.', ','), target_date: g.target_date || '' }); goalSheet.value = true }
async function saveGoal() {
  if (!gform.name.trim()) return toast.show('Dê um nome à meta.', 'error')
  const target = parseMoney(gform.target_amount)
  if (target <= 0) return toast.show('Informe o valor-alvo.', 'error')
  busy.value = true
  const payload = { name: gform.name.trim(), target_amount: target, target_date: gform.target_date || null }
  try {
    if (editingId.value) { await store.editGoal(editingId.value, payload); toast.show('Meta atualizada.') }
    else { await store.addGoal(payload); toast.show('Meta criada.') }
    goalSheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
async function archive(g) { try { await store.archiveGoal(g.id); toast.show('Meta arquivada.') } catch (e) { toast.show(e.message, 'error') } }

const contribSheet = ref(false)
const contribGoal = ref(null)
const cform = reactive({ amount: '', date: todayISO() })
function openContrib(g) { contribGoal.value = g; Object.assign(cform, { amount: '', date: todayISO() }); contribSheet.value = true }
async function saveContrib() {
  const amount = parseMoney(cform.amount)
  if (amount <= 0) return toast.show('Informe o valor do aporte.', 'error')
  busy.value = true
  try {
    await store.addContribution({ goal_id: contribGoal.value.id, amount, date: cform.date, transfer_id: null })
    toast.show('Aporte registrado.')
    contribSheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
</script>

<template>
  <div class="stack">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase (.env) para usar metas.</p>
    <div class="head">
      <div><p class="eyebrow">Metas de poupança</p><p class="sub muted">Objetivos de economia com acompanhamento de progresso.</p></div>
      <FcButton @click="openNew">Nova meta</FcButton>
    </div>

    <FcEmpty v-if="store.loaded && store.active.length === 0" title="Nenhuma meta ainda"
             hint="Crie objetivos (reserva de emergência, viagem) e registre aportes para acompanhar o progresso.">
      <FcButton @click="openNew">Criar meta</FcButton>
    </FcEmpty>

    <div v-else class="grid">
      <div v-for="g in rows" :key="g.id" class="goal">
        <div class="g-h"><b>{{ g.name }}</b><span class="pct">{{ Math.round(g.pct * 100) }}%</span></div>
        <div class="pbar"><i :style="{ width: g.pct * 100 + '%' }" /></div>
        <div class="g-m muted">{{ formatBRL(g.saved) }} de {{ formatBRL(g.target_amount) }}<span v-if="g.target_date"> · até {{ shortDate(g.target_date) }}</span></div>
        <div class="g-acts">
          <FcButton variant="line" @click="openContrib(g)">Aporte</FcButton>
          <button class="mini" @click="openEdit(g)">Editar</button>
          <button class="mini" @click="archive(g)">Arquivar</button>
        </div>
      </div>
    </div>
  </div>

  <FcSheet :open="goalSheet" :title="editingId ? 'Editar meta' : 'Nova meta'" @close="goalSheet = false">
    <form class="form" @submit.prevent="saveGoal">
      <FcField label="Nome"><input v-model="gform.name" type="text" placeholder="Ex.: Reserva de emergência" required /></FcField>
      <FcField label="Valor-alvo"><input v-model="gform.target_amount" inputmode="decimal" placeholder="0,00" /></FcField>
      <FcField label="Data-alvo (opcional)"><input v-model="gform.target_date" type="date" /></FcField>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar' }}</FcButton>
    </form>
  </FcSheet>

  <FcSheet :open="contribSheet" title="Registrar aporte" @close="contribSheet = false">
    <form class="form" @submit.prevent="saveContrib">
      <p class="muted mini">{{ contribGoal?.name }}</p>
      <FcField label="Valor"><input v-model="cform.amount" inputmode="decimal" placeholder="0,00" /></FcField>
      <FcField label="Data"><input v-model="cform.date" type="date" /></FcField>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Registrar' }}</FcButton>
    </form>
  </FcSheet>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0; }
.head { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.sub { font-size: 12.5px; margin: 4px 0 0; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
.goal { background: var(--surface); border: 1px solid var(--hairline); border-radius: var(--r-lg); box-shadow: var(--shadow-sm); padding: 16px; }
.g-h { display: flex; justify-content: space-between; align-items: baseline; }
.g-h b { font-size: 15px; font-weight: 720; }
.pct { font-size: 13px; font-weight: 750; color: var(--brand); }
.pbar { height: 8px; border-radius: 999px; background: var(--surface-2); overflow: hidden; margin: 10px 0 8px; }
.pbar > i { display: block; height: 100%; border-radius: 999px; background: var(--brand); }
.g-m { font-size: 12.5px; }
.g-acts { display: flex; gap: 8px; margin-top: 12px; align-items: center; }
.mini { font: inherit; font-size: 12px; font-weight: 650; padding: 6px 11px; border-radius: 8px; border: 1px solid var(--hairline); background: var(--surface); color: var(--text-2); cursor: pointer; }
.mini:hover { color: var(--brand); border-color: var(--brand); }
.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 4px; }
.mini, .g-m { }
.muted.mini { font-size: 13px; margin: 0; }
</style>
