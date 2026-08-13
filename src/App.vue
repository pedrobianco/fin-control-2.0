<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useThemeStore } from './stores/theme'
import Sidebar from './components/layout/Sidebar.vue'
import AppBar from './components/layout/AppBar.vue'
import TopBar from './components/layout/TopBar.vue'
import BottomNav from './components/layout/BottomNav.vue'
import FcToast from './components/ui/FcToast.vue'

useThemeStore().init()
const route = useRoute()
const chrome = computed(() => route.meta.chrome !== false)
const year = new Date().getFullYear()
</script>

<template>
  <div class="app" :class="{ 'no-chrome': !chrome }">
    <template v-if="chrome">
      <Sidebar />
      <div class="maincol">
        <AppBar />
        <TopBar />
        <main class="content">
          <div class="page"><RouterView /></div>
          <footer class="app-footer">© {{ year }} Pedro Bianco · FinControl</footer>
        </main>
      </div>
      <BottomNav />
    </template>
    <RouterView v-else />
    <FcToast />
  </div>
</template>

<style scoped>
.app { min-height: 100dvh; background: var(--app-bg); color: var(--text); }
.maincol { display: flex; flex-direction: column; min-width: 0; }
.content { flex: 1; display: flex; flex-direction: column; padding: var(--space-4); padding-bottom: calc(var(--space-12) + 56px); }
.page { flex: 1; }
.app-footer { text-align: center; color: var(--text-3); font-size: 12px; padding: 24px 0 8px; margin-top: 24px; border-top: 1px solid var(--hairline); }

@media (min-width: 900px) {
  .app:not(.no-chrome) { display: grid; grid-template-columns: 238px 1fr; }
  .maincol { min-height: 100dvh; }
  .content { padding: 24px 26px 40px; max-width: 1200px; }
}
</style>
