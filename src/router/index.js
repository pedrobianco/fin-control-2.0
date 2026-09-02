import { createRouter, createWebHistory } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { supabaseReady } from '../lib/supabase'
import { reloadOnChunkError, isChunkLoadError } from '../lib/chunkRecovery'

const routes = [
  // públicas (sem shell)
  { path: '/login', name: 'login', component: () => import('../views/LoginView.vue'), meta: { chrome: false, public: true } },
  { path: '/cadastro', name: 'register', component: () => import('../views/RegisterView.vue'), meta: { chrome: false, public: true } },
  { path: '/esqueci-senha', name: 'forgot', component: () => import('../views/ForgotPasswordView.vue'), meta: { chrome: false, public: true } },
  { path: '/redefinir-senha', name: 'reset', component: () => import('../views/ResetPasswordView.vue'), meta: { chrome: false, public: true } },
  // privadas (com shell)
  { path: '/', name: 'dashboard', component: () => import('../views/DashboardView.vue'), meta: { title: 'Início' } },
  { path: '/contas-a-pagar', name: 'contas-a-pagar', component: () => import('../views/ContasPagarView.vue'), meta: { title: 'Contas a pagar' } },
  { path: '/cartoes', name: 'cartoes', component: () => import('../views/CartoesView.vue'), meta: { title: 'Cartões' } },
  { path: '/cartoes/:id', name: 'cartao-detalhe', component: () => import('../views/CartaoDetalheView.vue'), meta: { title: 'Cartão' } },
  { path: '/carteiras', name: 'carteiras', component: () => import('../views/ContasView.vue'), meta: { title: 'Contas e carteiras' } },
  { path: '/categorias', name: 'categorias', component: () => import('../views/CategoriasView.vue'), meta: { title: 'Categorias' } },
  { path: '/recorrencias', name: 'recorrencias', component: () => import('../views/RecorrenciasView.vue'), meta: { title: 'Recorrências' } },
  { path: '/metas', name: 'metas', component: () => import('../views/MetasView.vue'), meta: { title: 'Metas' } },
  { path: '/arquivados', name: 'arquivados', component: () => import('../views/ArquivadosView.vue'), meta: { title: 'Arquivados' } },
  { path: '/buscar', name: 'buscar', component: () => import('../views/BuscaView.vue'), meta: { title: 'Busca' } },
  { path: '/receitas', name: 'receitas', component: () => import('../views/ReceitasView.vue'), meta: { title: 'Receitas' } },
  { path: '/relatorios', name: 'relatorios', component: () => import('../views/RelatoriosView.vue'), meta: { title: 'Relatórios' } },
  { path: '/importar-planilha', name: 'importar-planilha', component: () => import('../views/ImportarPlanilhaView.vue'), meta: { title: 'Importar planilha' } },
  { path: '/lancamentos', name: 'lancamentos', component: () => import('../views/LancamentosView.vue'), meta: { title: 'Novo lançamento' } },
  { path: '/config', name: 'config', component: () => import('../views/ConfigView.vue'), meta: { title: 'Ajustes' } },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})

let initPromise = null
router.beforeEach(async (to) => {
  const session = useSessionStore()
  if (!session.ready) {
    initPromise = initPromise || session.init()
    await initPromise
  }
  // Sem backend configurado: não bloqueia (modo dev — app navegável).
  if (!supabaseReady) return true

  if (!session.isAuthed && !to.meta.public) return { name: 'login' }
  // Já autenticado não fica em telas de auth (exceto redefinir senha via link).
  if (session.isAuthed && to.meta.public && to.name !== 'reset') return { name: 'dashboard' }
  return true
})

router.onError((error) => {
  if (isChunkLoadError(error?.message)) reloadOnChunkError()
})

export default router
