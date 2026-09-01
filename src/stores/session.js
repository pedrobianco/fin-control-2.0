import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { supabase, supabaseReady } from '../lib/supabase'
import * as profilesRepo from '../lib/repos/profiles'

export const useSessionStore = defineStore('session', () => {
  const user = ref(null)
  const profile = ref(null)
  const ready = ref(false) // carga inicial da sessão concluída

  const isAuthed = computed(() => !!user.value)
  const displayName = computed(() => profile.value?.name || user.value?.email || 'Você')

  async function loadProfile() {
    if (!supabase || !user.value) { profile.value = null; return }
    const { data } = await supabase
      .from('profiles').select('*').eq('user_id', user.value.id).maybeSingle()
    profile.value = data || null
  }

  async function init() {
    if (ready.value) return
    if (!supabaseReady) { ready.value = true; return }
    const { data } = await supabase.auth.getSession()
    user.value = data.session?.user ?? null
    await loadProfile()
    supabase.auth.onAuthStateChange((_event, session) => {
      user.value = session?.user ?? null
      loadProfile()
    })
    ready.value = true
  }

  async function updateProfile(patch) {
    if (!supabase || !user.value) return null
    const updated = await profilesRepo.updateProfile(user.value.id, patch)
    profile.value = updated
    return updated
  }

  async function signIn(email, password) {
    ensureBackend()
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(mapError(error))
  }

  // Serve tanto para login quanto cadastro: se o e-mail já existir, entra na mesma conta.
  async function signInWithGoogle() {
    ensureBackend()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) throw new Error(mapError(error))
  }

  async function signUp(email, password, name) {
    ensureBackend()
    const { data, error } = await supabase.auth.signUp({
      email, password, options: { data: { name } },
    })
    if (error) throw new Error(mapError(error))
    return { needsConfirmation: !data.session }
  }

  async function signOut() {
    if (supabase) await supabase.auth.signOut()
    user.value = null
    profile.value = null
  }

  async function sendReset(email) {
    ensureBackend()
    const redirectTo = `${window.location.origin}/redefinir-senha`
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
    if (error) throw new Error(mapError(error))
  }

  async function updatePassword(password) {
    ensureBackend()
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(mapError(error))
  }

  function ensureBackend() {
    if (!supabaseReady) {
      throw new Error('Supabase não configurado — defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env.')
    }
  }

  return {
    user, profile, ready, isAuthed, displayName,
    init, loadProfile, updateProfile, signIn, signInWithGoogle, signUp, signOut, sendReset, updatePassword,
  }
})

function mapError(error) {
  const m = error?.message || 'Erro inesperado. Tente novamente.'
  if (/invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/already registered|already been registered/i.test(m)) return 'Este e-mail já está cadastrado.'
  if (/should be at least|password.*6/i.test(m)) return 'A senha deve ter ao menos 6 caracteres.'
  if (/email not confirmed/i.test(m)) return 'Confirme seu e-mail antes de entrar.'
  if (/unable to validate email|invalid email/i.test(m)) return 'E-mail inválido.'
  if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Aguarde um instante.'
  return m
}
