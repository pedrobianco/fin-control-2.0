<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { supabaseReady } from '../lib/supabase'
import AuthShell from '../components/layout/AuthShell.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcPasswordStrength from '../components/ui/FcPasswordStrength.vue'
import GoogleIcon from '../components/ui/GoogleIcon.vue'

const router = useRouter()
const session = useSessionStore()
const name = ref('')
const email = ref('')
const password = ref('')
const error = ref('')
const done = ref('')
const busy = ref(false)
const googleBusy = ref(false)

async function submit() {
  error.value = ''
  busy.value = true
  try {
    const { needsConfirmation } = await session.signUp(email.value, password.value, name.value)
    if (needsConfirmation) {
      done.value = 'Conta criada! Enviamos um e-mail de confirmação — confirme para entrar.'
    } else {
      router.push('/')
    }
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}

async function registerGoogle() {
  error.value = ''
  googleBusy.value = true
  try {
    await session.signInWithGoogle() // se o e-mail já existir, entra na mesma conta
  } catch (e) {
    error.value = e.message
    googleBusy.value = false
  }
}
</script>

<template>
  <AuthShell title="Criar conta" subtitle="Comece a organizar suas finanças.">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase no <code>.env</code> para ativar o cadastro.</p>
    <p v-if="done" class="done">{{ done }}</p>
    <form v-else @submit.prevent="submit">
      <FcField label="Nome"><input v-model="name" type="text" autocomplete="name" required /></FcField>
      <div class="gap" />
      <FcField label="E-mail"><input v-model="email" type="email" autocomplete="email" required /></FcField>
      <div class="gap" />
      <FcField label="Senha"><input v-model="password" type="password" autocomplete="new-password" minlength="6" required /></FcField>
      <FcPasswordStrength :password="password" />
      <p v-if="error" class="error">{{ error }}</p>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Criando…' : 'Criar conta' }}</FcButton>
    </form>

    <template v-if="!done">
      <div class="divider"><span>ou</span></div>
      <button type="button" class="google-btn" :disabled="googleBusy" @click="registerGoogle">
        <GoogleIcon :size="18" />
        <span>{{ googleBusy ? 'Redirecionando…' : 'Continuar com Google' }}</span>
      </button>
    </template>

    <template #alt>Já tem conta? <RouterLink to="/login">Entrar</RouterLink></template>
  </AuthShell>
</template>

<style scoped>
.gap { height: 12px; }
.error { color: var(--expense); font-size: 13px; margin: 14px 0 0; }
.done { background: var(--income-soft); color: var(--income); font-size: 13.5px; line-height: 1.5; padding: 14px 16px; border-radius: var(--r-md); }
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
