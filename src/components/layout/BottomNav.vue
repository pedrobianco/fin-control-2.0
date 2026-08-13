<script setup>
import { RouterLink } from 'vue-router'
import FcIcon from '../ui/FcIcon.vue'

const items = [
  { to: '/', icon: 'home', label: 'Início', exact: true },
  { to: '/carteiras', icon: 'wallet', label: 'Contas' },
  { to: '/lancamentos', icon: 'plus', label: 'Lançar', fab: true },
  { to: '/cartoes', icon: 'card', label: 'Cartões' },
  { to: '/relatorios', icon: 'chart', label: 'Relatórios' },
]
</script>

<template>
  <nav class="bottomnav glass">
    <div class="inner">
      <RouterLink v-for="it in items" :key="it.to" :to="it.to" custom
                  v-slot="{ href, navigate, isActive, isExactActive }">
        <a :href="href" class="nav-item" :class="{ fab: it.fab, active: it.exact ? isExactActive : isActive }"
           @click="navigate">
          <span class="ic"><FcIcon :name="it.icon" :size="it.fab ? 22 : 20" /></span>
          <span class="lb">{{ it.label }}</span>
        </a>
      </RouterLink>
    </div>
  </nav>
</template>

<style scoped>
.bottomnav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 50; }
@media (min-width: 900px) { .bottomnav { display: none; } }
.inner {
  max-width: 1100px; margin: 0 auto; display: flex; align-items: center; justify-content: space-around;
  padding: 8px 8px calc(8px + env(safe-area-inset-bottom));
}
.nav-item {
  display: flex; flex-direction: column; align-items: center; gap: 3px; color: var(--text-3);
  font-size: 11px; font-weight: 600; padding: 4px 8px; border-radius: 12px; min-width: 56px;
}
.nav-item.active { color: var(--brand); }
.nav-item.fab { color: var(--brand); }
.nav-item.fab .ic {
  width: 48px; height: 48px; margin-top: -20px; border-radius: 16px; color: var(--brand-ink);
  display: grid; place-items: center; box-shadow: var(--shadow-md);
  background: linear-gradient(150deg, var(--brand), var(--brand-2));
}
</style>
