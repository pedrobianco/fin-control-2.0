<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useSessionStore } from '../stores/session'
import { supabaseReady } from '../lib/supabase'
import AuthShell from '../components/layout/AuthShell.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'
import FcPasswordStrength from '../components/ui/FcPasswordStrength.vue'

const router = useRouter()
const session = useSessionStore()
const password = ref('')
const confirm = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  error.value = ''
  if (password.value !== confirm.value) {
    error.value = 'As senhas não coincidem.'
    return
  }
  busy.value = true
  try {
    await session.updatePassword(password.value)
    router.push('/')
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell title="Redefinir senha" subtitle="Escolha uma nova senha para sua conta.">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase no <code>.env</code> para redefinir a senha.</p>
    <form @submit.prevent="submit">
      <FcField label="Nova senha"><input v-model="password" type="password" autocomplete="new-password" minlength="6" required /></FcField>
      <FcPasswordStrength :password="password" />
      <div class="gap" />
      <FcField label="Confirmar senha"><input v-model="confirm" type="password" autocomplete="new-password" minlength="6" required /></FcField>
      <p v-if="error" class="error">{{ error }}</p>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Salvando…' : 'Salvar nova senha' }}</FcButton>
    </form>
    <template #alt><RouterLink to="/login">Voltar para o login</RouterLink></template>
  </AuthShell>
</template>

<style scoped>
.gap { height: 12px; }
.error { color: var(--expense); font-size: 13px; margin: 14px 0 0; }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0 0 16px; }
.notice code { font-family: ui-monospace, monospace; }
form :deep(.btn) { margin-top: 18px; }
</style>
