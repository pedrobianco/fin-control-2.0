<script setup>
import { useThemeStore } from '../../stores/theme'
import FcIcon from '../ui/FcIcon.vue'
import BrandMark from '../ui/BrandMark.vue'

const theme = useThemeStore()
</script>

<template>
  <header class="topbar glass">
    <div class="brandmark">
      <BrandMark :size="28" />
      <strong>FinControl</strong>
    </div>
    <div class="actions">
      <RouterLink to="/config" class="icon-btn" aria-label="Configurações">
        <FcIcon name="settings" />
      </RouterLink>
      <button class="icon-btn" @click="theme.toggleDark()"
              :aria-label="theme.isDark ? 'Tema claro' : 'Tema escuro'">
        <FcIcon :name="theme.isDark ? 'sun' : 'moon'" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  display: flex; align-items: center; justify-content: space-between;
  position: sticky; top: 0; z-index: 50; padding: 12px 16px;
}
@media (min-width: 900px) { .topbar { display: none; } }
.brandmark { display: flex; align-items: center; gap: 10px; }
.brandmark strong { font-size: 16px; font-weight: 750; letter-spacing: -.01em; }
.actions { display: flex; gap: 8px; }
.icon-btn {
  display: grid; place-items: center; width: 40px; height: 40px; border-radius: 999px;
  border: 1px solid var(--hairline); background: var(--surface); color: var(--text); cursor: pointer;
}
</style>
