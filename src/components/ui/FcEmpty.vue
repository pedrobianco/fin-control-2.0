<script setup>
defineProps({ title: String, hint: String })
</script>

<template>
  <div class="empty">
    <div class="ic"><slot name="icon" /></div>
    <p class="t">{{ title }}</p>
    <p v-if="hint" class="h muted">{{ hint }}</p>
    <div class="act"><slot /></div>
  </div>
</template>

<style scoped>
.empty { text-align: center; padding: 40px 20px; border: 1px dashed var(--hairline); border-radius: var(--r-lg); }
.ic { color: var(--text-3); margin-bottom: 8px; display: grid; place-items: center; }
.t { margin: 0; font-size: 15px; font-weight: 700; }
.h { margin: 6px 0 0; font-size: 13px; line-height: 1.5; max-width: 42ch; margin-inline: auto; }
.act { margin-top: 16px; display: flex; justify-content: center; gap: 10px; flex-wrap: wrap; }
.act:empty { display: none; }
</style>
