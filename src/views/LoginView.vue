<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { supabaseReady } from '../lib/supabase'
import AuthShell from '../components/layout/AuthShell.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'

const router = useRouter()
const session = useSessionStore()
const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)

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
</style>
