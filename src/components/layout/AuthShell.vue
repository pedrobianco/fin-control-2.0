<script setup>
import BrandMark from '../ui/BrandMark.vue'
defineProps({ title: String, subtitle: String })
</script>

<template>
  <div class="auth">
    <div class="box">
      <BrandMark :size="56" class="logo" />
      <h1>{{ title }}</h1>
      <p v-if="subtitle" class="muted sub">{{ subtitle }}</p>
      <slot />
      <div class="alt"><slot name="alt" /></div>
    </div>
  </div>
</template>

<style scoped>
.auth { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 24px; background: var(--app-bg); }
.box { width: 100%; max-width: 380px; }
.logo { margin-bottom: 18px; }
h1 { margin: 0; font-size: 27px; font-weight: 800; letter-spacing: -.03em; }
.sub { margin: 8px 0 24px; font-size: 14px; line-height: 1.5; }
.alt { text-align: center; margin-top: 18px; font-size: 13px; color: var(--text-2); }
.alt :deep(a) { color: var(--brand); font-weight: 650; }
</style>
