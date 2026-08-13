<script setup>
import { useToastStore } from '../../stores/toast'
const toast = useToastStore()
</script>

<template>
  <Teleport to="body">
    <div class="toasts">
      <TransitionGroup name="toast">
        <div v-for="t in toast.items" :key="t.id" class="toast" :class="t.type">
          {{ t.message }}
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toasts {
  position: fixed; top: calc(12px + env(safe-area-inset-top)); left: 0; right: 0;
  z-index: 200; display: flex; flex-direction: column; align-items: center; gap: 8px;
  pointer-events: none; padding: 0 12px;
}
@media (min-width: 900px) { .toasts { top: 16px; left: auto; right: 20px; align-items: flex-end; } }
.toast {
  pointer-events: auto; max-width: min(92vw, 460px); padding: 12px 16px; border-radius: var(--r-md);
  font-size: 13.5px; font-weight: 600; color: #fff; box-shadow: var(--shadow-lg);
  background: var(--text);
}
.toast.success { background: var(--income); }
.toast.error { background: var(--expense); }
.toast-enter-active, .toast-leave-active { transition: transform .22s var(--tick), opacity .22s var(--tick); }
.toast-enter-from, .toast-leave-to { transform: translateY(-12px); opacity: 0; }
</style>
