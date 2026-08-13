<script setup>
defineProps({ open: Boolean, title: String })
const emit = defineEmits(['close'])
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="scrim" @click.self="emit('close')">
      <div class="sheet glass" role="dialog" aria-modal="true">
        <div class="handle" />
        <h3 v-if="title">{{ title }}</h3>
        <slot />
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.scrim {
  position: fixed; inset: 0; z-index: 100; display: flex;
  align-items: flex-end; justify-content: center;
  background: rgba(6, 7, 11, .55);
  -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px);
}
.sheet {
  width: 100%; max-width: 560px; border-radius: var(--r-xl) var(--r-xl) 0 0;
  padding: var(--space-5); box-shadow: var(--shadow-lg); animation: up .22s var(--tick);
}
@media (min-width: 640px) {
  .scrim { align-items: center; }
  .sheet { border-radius: var(--r-xl); }
}
.handle { width: 40px; height: 4px; border-radius: 999px; background: var(--hairline); margin: 0 auto 12px; }
.sheet h3 { margin: 0 0 12px; font-size: 18px; font-weight: 750; letter-spacing: -.01em; }
@keyframes up { from { transform: translateY(16px); opacity: 0; } to { transform: none; opacity: 1; } }
</style>
