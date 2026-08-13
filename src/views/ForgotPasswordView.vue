<script setup>
import { ref } from 'vue'
import { useSessionStore } from '../stores/session'
import { supabaseReady } from '../lib/supabase'
import AuthShell from '../components/layout/AuthShell.vue'
import FcButton from '../components/ui/FcButton.vue'
import FcField from '../components/ui/FcField.vue'

const session = useSessionStore()
const email = ref('')
const error = ref('')
const done = ref(false)
const busy = ref(false)

async function submit() {
  error.value = ''
  busy.value = true
  try {
    await session.sendReset(email.value)
    done.value = true
  } catch (e) {
    error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <AuthShell title="Recuperar senha" subtitle="Enviamos um link para redefinir sua senha.">
    <p v-if="!supabaseReady" class="notice">Configure o Supabase no <code>.env</code> para ativar a recuperação.</p>
    <p v-if="done" class="done">Se existe uma conta com esse e-mail, o link de redefinição foi enviado.</p>
    <form v-else @submit.prevent="submit">
      <FcField label="E-mail"><input v-model="email" type="email" autocomplete="email" required /></FcField>
      <p v-if="error" class="error">{{ error }}</p>
      <FcButton type="submit" block :disabled="busy">{{ busy ? 'Enviando…' : 'Enviar link' }}</FcButton>
    </form>
    <template #alt><RouterLink to="/login">Voltar para o login</RouterLink></template>
  </AuthShell>
</template>

<style scoped>
.error { color: var(--expense); font-size: 13px; margin: 14px 0 0; }
.done { background: var(--income-soft); color: var(--income); font-size: 13.5px; line-height: 1.5; padding: 14px 16px; border-radius: var(--r-md); }
.notice { background: var(--warning-soft); color: var(--warning); font-size: 12.5px; padding: 10px 12px; border-radius: var(--r-sm); margin: 0 0 16px; }
.notice code { font-family: ui-monospace, monospace; }
form :deep(.btn) { margin-top: 18px; }
</style>
