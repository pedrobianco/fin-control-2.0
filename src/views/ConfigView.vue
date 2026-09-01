<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useThemeStore } from '../stores/theme'
import { useSessionStore } from '../stores/session'
import { usePeriodStore } from '../stores/period'
import { useTransactionsStore } from '../stores/transactions'
import { useAccountsStore } from '../stores/accounts'
import { useCardsStore } from '../stores/cards'
import { useToastStore } from '../stores/toast'
import { parseMoney } from '../lib/domain/money'
import { clearMonth } from '../lib/clearMonth'
import { supabaseReady } from '../lib/supabase'
import FcCard from '../components/ui/FcCard.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcSheet from '../components/ui/FcSheet.vue'

const theme = useThemeStore()
const session = useSessionStore()
const period = usePeriodStore()
const tx = useTransactionsStore()
const accounts = useAccountsStore()
const cards = useCardsStore()
const toast = useToastStore()
const router = useRouter()

onMounted(() => {
  if (!supabaseReady) return
  tx.load().catch(() => {})
  accounts.load().catch(() => {})
  cards.load().catch(() => {})
})

async function logout() {
  await session.signOut()
  router.push('/login')
}

const profileSheet = ref(false)
const busy = ref(false)
const pform = reactive({ name: '', income: '' })
function openProfile() {
  pform.name = session.profile?.name || ''
  pform.income = session.profile?.monthly_income != null ? String(session.profile.monthly_income).replace('.', ',') : ''
  profileSheet.value = true
}
async function saveProfile() {
  busy.value = true
  try {
    await session.updateProfile({
      name: pform.name.trim() || null,
      monthly_income: pform.income.trim() ? parseMoney(pform.income) : null,
    })
    toast.show('Perfil atualizado.')
    profileSheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}

/* Zona de perigo: limpar lançamentos do mês (com travas) */
const dangerSheet = ref(false)
const confirmText = ref('')
const monthTxCount = computed(() => tx.active.filter((t) => t.competence_month === period.month).length)
const monthTransferCount = computed(() => accounts.transfers.filter((t) => (t.date || '').slice(0, 7) === period.month).length)
const clearTotal = computed(() => monthTxCount.value + monthTransferCount.value)
const confirmOk = computed(() => confirmText.value.trim().toLowerCase() === period.label.toLowerCase())

function openDanger() { confirmText.value = ''; dangerSheet.value = true }
async function doClear() {
  if (!confirmOk.value) return toast.show('Digite o mês exatamente para confirmar.', 'error')
  if (clearTotal.value === 0) return
  busy.value = true
  try {
    await clearMonth(period.month)
    await Promise.all([tx.load(true), accounts.load(true), cards.load(true)])
    toast.show(`Lançamentos de ${period.label} apagados.`)
    dangerSheet.value = false
  } catch (e) { toast.show(e.message, 'error') } finally { busy.value = false }
}
</script>

<template>
  <div class="stack">
    <p class="eyebrow">Configurações</p>

    <template v-if="session.isAuthed">
      <h2>Conta</h2>
      <FcCard>
        <div class="opt">
          <div class="who">
            <img v-if="session.profile?.avatar_url" :src="session.profile.avatar_url" class="av av-img" alt="" referrerpolicy="no-referrer" />
            <span v-else class="av">{{ (session.displayName || 'V').charAt(0).toUpperCase() }}</span>
            <div>
              <div class="t">{{ session.displayName }}</div>
              <div class="s muted">{{ session.user?.email }}</div>
            </div>
          </div>
          <div class="acts">
            <FcButton variant="line" @click="openProfile">Editar</FcButton>
            <FcButton variant="line" @click="logout">Sair</FcButton>
          </div>
        </div>
      </FcCard>
    </template>

    <h2>Gerenciar</h2>
    <FcCard>
      <RouterLink to="/categorias" class="opt link">
        <div>
          <div class="t">Categorias</div>
          <div class="s muted">Categorias e subcategorias de despesa e receita</div>
        </div>
        <span class="chev">›</span>
      </RouterLink>
      <div class="hr" />
      <RouterLink to="/recorrencias" class="opt link">
        <div>
          <div class="t">Recorrências</div>
          <div class="s muted">Regras que geram lançamentos todo mês (aluguel, assinaturas, salário)</div>
        </div>
        <span class="chev">›</span>
      </RouterLink>
      <div class="hr" />
      <RouterLink to="/metas" class="opt link">
        <div>
          <div class="t">Metas de poupança</div>
          <div class="s muted">Objetivos de economia com acompanhamento de progresso</div>
        </div>
        <span class="chev">›</span>
      </RouterLink>
      <div class="hr" />
      <RouterLink to="/arquivados" class="opt link">
        <div>
          <div class="t">Arquivados</div>
          <div class="s muted">Ver e restaurar contas, cartões, categorias e metas arquivadas</div>
        </div>
        <span class="chev">›</span>
      </RouterLink>
      <div class="hr" />
      <RouterLink to="/relatorios" class="opt link">
        <div>
          <div class="t">Dados e backup</div>
          <div class="s muted">Exportar CSV, exportar/restaurar backup e importar CSV</div>
        </div>
        <span class="chev">›</span>
      </RouterLink>
    </FcCard>

    <h2>Aparência</h2>
    <FcCard>
      <div class="opt">
        <div>
          <div class="t">Tema</div>
          <div class="s muted">Claro, escuro ou seguir o sistema</div>
        </div>
        <div class="seg">
          <button :class="{ on: theme.mode === 'light' }" @click="theme.setMode('light')">Claro</button>
          <button :class="{ on: theme.mode === 'dark' }" @click="theme.setMode('dark')">Escuro</button>
          <button :class="{ on: theme.mode === 'system' }" @click="theme.setMode('system')">Sistema</button>
        </div>
      </div>

      <div class="hr" />

      <div class="opt">
        <div>
          <div class="t">Efeitos de vidro</div>
          <div class="s muted">Deixa o topo, os menus e as janelas translúcidos com desfoque. Desligue
            para superfícies sólidas — mais contraste e melhor desempenho em aparelhos fracos.</div>
        </div>
        <button class="switch" :class="{ on: theme.glass }" role="switch" :aria-checked="theme.glass"
                @click="theme.setGlass(!theme.glass)">
          <span class="knob" />
        </button>
      </div>
    </FcCard>

    <template v-if="session.isAuthed">
      <h2 class="danger-title">Zona de perigo</h2>
      <FcCard class="danger">
        <div class="opt">
          <div>
            <div class="t">Limpar lançamentos do mês</div>
            <div class="s muted">Apaga despesas, receitas, compras de cartão, contas a pagar, transferências
              e pagamentos de fatura do mês selecionado. Contas, cartões, categorias, metas e recorrências
              <b>não</b> são afetados.</div>
            <div class="month-pick">
              <button type="button" @click="period.prev()" aria-label="Mês anterior">‹</button>
              <span>{{ period.label }}</span>
              <button type="button" @click="period.next()" aria-label="Próximo mês">›</button>
            </div>
          </div>
          <button type="button" class="danger-btn" @click="openDanger">Limpar mês</button>
        </div>
      </FcCard>
    </template>
  </div>

  <FcSheet :open="profileSheet" title="Editar perfil" @close="profileSheet = false">
    <form class="form" @submit.prevent="saveProfile">
      <FcField label="Nome"><input v-model="pform.name" type="text" placeholder="Seu nome" /></FcField>
      <FcField label="E-mail"><input :value="session.user?.email" type="email" disabled /></FcField>
      <FcField label="Renda mensal (opcional)"><input v-model="pform.income" inputmode="decimal" placeholder="0,00" /></FcField>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar' }}</FcButton>
    </form>
  </FcSheet>

  <FcSheet :open="dangerSheet" title="Limpar lançamentos do mês" @close="dangerSheet = false">
    <div class="form">
      <p class="danger-warn">
        Você vai apagar <b>{{ clearTotal }}</b> item(ns) de <b>{{ period.label }}</b>
        ({{ monthTxCount }} lançamento(s) e {{ monthTransferCount }} transferência(s)).
        <b>Esta ação não pode ser desfeita.</b>
      </p>
      <FcField :label="`Digite “${period.label}” para confirmar`">
        <input v-model="confirmText" type="text" :placeholder="period.label" autocomplete="off" spellcheck="false" />
      </FcField>
      <button type="button" class="danger-btn block" :disabled="busy || !confirmOk || clearTotal === 0" @click="doClear">
        {{ busy ? 'Apagando…' : clearTotal === 0 ? 'Nada para apagar neste mês' : `Apagar ${clearTotal} item(ns)` }}
      </button>
      <button type="button" class="cancel" @click="dangerSheet = false">Cancelar</button>
    </div>
  </FcSheet>
</template>

<style scoped>
.stack { display: flex; flex-direction: column; gap: var(--space-4); }
h2 { margin: 6px 0 0; font-size: 18px; font-weight: 780; letter-spacing: -.02em; }
.opt { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.who { display: flex; align-items: center; gap: 12px; }
.av {
  width: 42px; height: 42px; border-radius: 12px; color: #fff; display: grid; place-items: center;
  font-weight: 700; flex: none; background: linear-gradient(150deg, var(--brand), var(--brand-2));
}
.av-img { object-fit: cover; }
.opt.link { color: var(--text); }
.opt .chev { font-size: 22px; color: var(--text-3); line-height: 1; }
.opt .t { font-size: 14px; font-weight: 650; }
.opt .s { font-size: 12px; margin-top: 2px; line-height: 1.4; max-width: 46ch; }
.switch { width: 48px; height: 28px; border-radius: 999px; border: none; background: var(--surface-3);
  cursor: pointer; position: relative; transition: background .2s var(--tick); flex: none; }
.switch.on { background: var(--brand); }
.knob { position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 999px;
  background: #fff; transition: transform .2s var(--tick); box-shadow: var(--shadow-sm); }
.switch.on .knob { transform: translateX(20px); }
.hr { height: 1px; background: var(--hairline); margin: 16px 0; }
.seg { display: flex; gap: 4px; background: var(--surface-2); padding: 4px; border-radius: 12px; }
.seg button {
  border: none; background: transparent; color: var(--text-2); font: inherit; font-size: 13px;
  font-weight: 650; padding: 7px 12px; border-radius: 9px; cursor: pointer;
}
.seg button.on { background: var(--surface); color: var(--text); box-shadow: var(--shadow-sm); }
.acts { display: flex; gap: 8px; }
.form { display: flex; flex-direction: column; gap: 12px; }
.form :deep(.btn) { margin-top: 4px; }
.danger-title { color: var(--expense); }
.danger { border-color: color-mix(in srgb, var(--expense) 35%, var(--hairline)); }
.month-pick { display: inline-flex; align-items: center; gap: 4px; margin-top: 12px; background: var(--surface-2); border-radius: 10px; padding: 3px 6px; }
.month-pick button { border: none; background: none; color: var(--text-2); font: inherit; font-size: 18px; line-height: 1; cursor: pointer; padding: 4px 10px; border-radius: 8px; }
.month-pick button:hover { background: var(--surface-3); color: var(--text); }
.month-pick span { font-size: 13px; font-weight: 650; min-width: 118px; text-align: center; }
.danger-btn { display: inline-flex; align-items: center; justify-content: center; height: 44px; padding: 0 18px; border-radius: var(--r-md); border: 1px solid color-mix(in srgb, var(--expense) 45%, var(--hairline)); background: transparent; color: var(--expense); font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; flex: none; }
.danger-btn:hover:not(:disabled) { border-color: var(--expense); background: var(--expense-soft); }
.danger-btn:disabled { opacity: .5; cursor: not-allowed; }
.danger-btn.block { width: 100%; }
.danger-warn { font-size: 13.5px; line-height: 1.55; background: var(--expense-soft); color: var(--expense); padding: 12px 14px; border-radius: var(--r-md); margin: 0; }
.cancel { background: none; border: none; color: var(--text-2); font: inherit; font-size: 13px; cursor: pointer; padding: 6px; }
</style>
