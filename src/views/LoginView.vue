<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { supabaseReady } from '../lib/supabase'
import AuthShell from '../components/layout/AuthShell.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import GoogleIcon from '../components/ui/GoogleIcon.vue'

const router = useRouter()
const session = useSessionStore()
const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)
const googleBusy = ref(false)

async function submit() {
  error.value = ''
  busy.value = true
  try {
    await session.signIn(email.value, password.value)
    router.push('/')
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}

async function loginGoogle() {
  error.value = ''
  googleBusy.value = true
  try {
    await session.signInWithGoogle() // redireciona a página; só volta aqui se der erro
  } catch (e) {
    error.value = e.message
    googleBusy.value = false
  }
}
</script>

<template>
  <AuthShell title="Entrar" subtitle="Bem-vindo de volta ao FinControl.">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase no <code>.env</code> para ativar o login.</p>
    <form @submit.prevent="submit">
      <FcField label="E-mail"><input v-model="email" type="email" autocomplete="email" required /></FcField>
      <div class="gap" />
      <FcField label="Senha"><input v-model="password" type="password" autocomplete="current-password" required /></FcField>
      <RouterLink to="/esqueci-senha" class="forgot">Esqueci a senha</RouterLink>
      <p v-if="error" class="error">{{ error }}</p>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Entrando…' : 'Entrar' }}</FcButton>
    </form>

    <div class="divider"><span>ou</span></div>
    <button type="button" class="google-btn" :disabled="googleBusy" @click="loginGoogle">
      <GoogleIcon :size="18" />
      <span>{{ googleBusy ? 'Redirecionando…' : 'Continuar com Google' }}</span>
    </button>

    <template #alt>Não tem conta? <RouterLink to="/cadastro">Criar conta</RouterLink></template>
  </AuthShell>
</template>

<style scoped>
.gap { height: 12px; }
.forgot { display: block; text-align: right; margin-top: 10px; font-size: 13px; color: var(--brand); font-weight: 650; }
.error { color: var(--expense); font-size: 13px; margin: 14px 0 0; }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0 0 16px; }
.notice code { font-family: ui-monospace, monospace; }
form :deep(.btn) { margin-top: 18px; }
.divider { display: flex; align-items: center; gap: 12px; margin: 22px 0; color: var(--text-3); font-size: 12px; }
.divider::before, .divider::after { content: ''; flex: 1; height: 1px; background: var(--hairline); }
.google-btn {
  width: 100%; height: 48px; display: inline-flex; align-items: center; justify-content: center; gap: 10px;
  border-radius: var(--r-md); border: 1px solid var(--hairline); background: var(--surface); color: var(--text);
  font: inherit; font-size: 14px; font-weight: 650; cursor: pointer;
}
.google-btn:hover:not(:disabled) { border-color: var(--text-3); }
.google-btn:disabled { opacity: .6; cursor: not-allowed; }
</style>
