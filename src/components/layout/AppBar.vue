<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useThemeStore } from '../../stores/theme'
import { usePeriodStore } from '../../stores/period'
import FcIcon from '../ui/FcIcon.vue'

const route = useRoute()
const router = useRouter()
const theme = useThemeStore()
const period = usePeriodStore()
const title = computed(() => route.meta.title || 'FinControl')

const q = ref('')
function search() {
  if (q.value.trim()) router.push({ name: 'buscar', query: { q: q.value.trim() } })
}
</script>

<template>
  <header class="appbar glass">
    <h2>{{ title }}</h2>
    <div class="appbar-r">
      <div class="search">
        <FcIcon name="search" :size="17" />
        <input v-model="q" placeholder="Buscar lançamentos, cartões…" @keydown.enter="search" />
      </div>
      <div class="month">
        <button aria-label="Mês anterior" @click="period.prev()"><FcIcon name="chevronL" :size="16" /></button>
        <span>{{ period.label }}</span>
        <button aria-label="Próximo mês" @click="period.next()"><FcIcon name="chevronR" :size="16" /></button>
      </div>
      <button class="icon-btn" @click="theme.toggleDark()"
              :aria-label="theme.isDark ? 'Tema claro' : 'Tema escuro'">
        <FcIcon :name="theme.isDark ? 'sun' : 'moon'" />
      </button>
    </div>
  </header>
</template>

<style scoped>
.appbar { display: none; }
@media (min-width: 900px) {
  .appbar {
    display: flex; align-items: center; justify-content: space-between; gap: 16px;
    height: 66px; flex: none; padding: 0 26px;
    border: none; border-bottom: 1px solid var(--hairline);
    position: sticky; top: 0; z-index: 40;
  }
}
.appbar h2 { margin: 0; font-size: 20px; font-weight: 770; letter-spacing: -.02em; }
.appbar-r { display: flex; align-items: center; gap: 10px; }
.search {
  width: 280px; max-width: 32vw; height: 40px; border-radius: 11px; background: var(--surface-2);
  border: 1px solid var(--hairline); display: flex; align-items: center; gap: 9px; padding: 0 13px;
  color: var(--text-3);
}
.search input { border: none; background: none; outline: none; color: var(--text); font: inherit; font-size: 13.5px; width: 100%; }
.month {
  display: inline-flex; align-items: center; gap: 4px; padding: 6px 6px 6px 12px; border-radius: 11px;
  background: var(--surface); border: 1px solid var(--hairline); font-size: 13px; font-weight: 650;
}
.month button {
  width: 26px; height: 26px; border-radius: 8px; border: none; background: transparent;
  color: var(--text-2); cursor: pointer; display: grid; place-items: center;
}
.month button:hover { background: var(--surface-2); color: var(--text); }
.icon-btn {
  width: 40px; height: 40px; border-radius: 11px; border: 1px solid var(--hairline);
  background: var(--surface); color: var(--text); display: grid; place-items: center; cursor: pointer; flex: none;
}
.icon-btn:hover { color: var(--brand); }
@media (max-width: 980px) { .search { display: none; } }
</style>
