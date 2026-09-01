<script setup>
import { ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import FcIcon from '../ui/FcIcon.vue'
import BrandMark from '../ui/BrandMark.vue'
import { useSessionStore } from '../../stores/session'

const router = useRouter()
const session = useSessionStore()
const menuOpen = ref(false)

const nav = [
  { to: '/', icon: 'home', label: 'Início', exact: true },
  { to: '/contas-a-pagar', icon: 'receipt', label: 'Contas a pagar' },
  { to: '/cartoes', icon: 'card', label: 'Cartões' },
  { to: '/carteiras', icon: 'wallet', label: 'Contas e carteiras' },
  { to: '/receitas', icon: 'trend', label: 'Receitas' },
  { to: '/relatorios', icon: 'chart', label: 'Relatórios' },
]

function go(to) { menuOpen.value = false; router.push(to) }
async function logout() { menuOpen.value = false; await session.signOut(); router.push('/login') }
</script>

<template>
  <aside class="sidebar">
    <div class="side-logo">
      <BrandMark :size="32" />
      <b>FinControl</b>
    </div>

    <button class="new-btn" @click="router.push('/lancamentos')">
      <FcIcon name="plus" :size="18" /><span>Novo lançamento</span>
    </button>

    <nav class="side-nav">
      <RouterLink v-for="i in nav" :key="i.to" :to="i.to" custom
                  v-slot="{ href, navigate, isActive, isExactActive }">
        <a :href="href" class="nav-i" :class="{ on: i.exact ? isExactActive : isActive }" @click="navigate">
          <FcIcon :name="i.icon" :size="19" /><span>{{ i.label }}</span>
        </a>
      </RouterLink>
    </nav>

    <div class="side-foot">
      <template v-if="session.isAuthed">
        <transition name="menu">
          <div v-if="menuOpen" class="user-menu">
            <button @click="go('/config')"><FcIcon name="settings" :size="17" /><span>Ajustes</span></button>
            <button @click="logout"><FcIcon name="logout" :size="17" /><span>Sair</span></button>
          </div>
        </transition>
        <div v-if="menuOpen" class="menu-backdrop" @click="menuOpen = false" />
        <button class="side-user" :class="{ open: menuOpen }" @click="menuOpen = !menuOpen">
          <img v-if="session.profile?.avatar_url" :src="session.profile.avatar_url" class="av av-img" alt="" referrerpolicy="no-referrer" />
          <span v-else class="av">{{ (session.displayName || 'V').charAt(0).toUpperCase() }}</span>
          <span class="txt"><b>{{ session.displayName }}</b><span>{{ session.user?.email }}</span></span>
          <FcIcon name="chevronUp" :size="16" class="chev" />
        </button>
      </template>
      <RouterLink v-else to="/login" class="side-user">
        <span class="av">?</span>
        <span class="txt"><b>Visitante</b><span>Entrar</span></span>
      </RouterLink>
    </div>
  </aside>
</template>

<style scoped>
.sidebar { display: none; }
@media (min-width: 900px) {
  .sidebar {
    display: flex; flex-direction: column; position: sticky; top: 0; height: 100dvh;
    background: var(--surface); border-right: 1px solid var(--hairline); padding: 18px 14px; min-width: 0;
  }
}
.side-logo { display: flex; align-items: center; gap: 10px; padding: 4px 8px 18px; }
.side-logo b { font-size: 16px; font-weight: 780; letter-spacing: -.02em; }
.new-btn {
  display: flex; align-items: center; justify-content: center; gap: 8px; height: 42px;
  border-radius: 12px; border: none; cursor: pointer; background: var(--brand); color: #fff;
  font: inherit; font-size: 13.5px; font-weight: 700; margin-bottom: 16px;
  box-shadow: 0 8px 20px color-mix(in srgb, var(--brand) 34%, transparent);
}
.new-btn:hover { filter: brightness(1.05); }
.side-nav { display: flex; flex-direction: column; gap: 3px; overflow-y: auto; flex: 1; scrollbar-width: none; }
.side-nav::-webkit-scrollbar { display: none; }
.nav-i {
  display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 11px;
  cursor: pointer; color: var(--text-2); font-size: 13.5px; font-weight: 600;
}
.nav-i:hover { background: var(--surface-2); color: var(--text); }
.nav-i.on { background: var(--brand-soft); color: var(--brand); }

.side-foot { position: relative; margin-top: 8px; }
.side-user {
  display: flex; align-items: center; gap: 11px; padding: 10px; border-radius: 12px; cursor: pointer;
  width: 100%; background: none; border: 1px solid transparent; text-align: left; font: inherit; color: var(--text);
}
.side-user:hover, .side-user.open { background: var(--surface-2); }
.av {
  width: 36px; height: 36px; border-radius: 11px; color: #fff; display: grid; place-items: center;
  font-weight: 700; flex: none; background: linear-gradient(150deg, var(--brand), var(--brand-2));
}
.av-img { object-fit: cover; }
.side-user .txt { flex: 1; min-width: 0; }
.side-user .txt b { font-size: 13px; font-weight: 650; display: block; line-height: 1.2; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.side-user .txt span { font-size: 11.5px; color: var(--text-2); display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.side-user .chev { color: var(--text-3); flex: none; transition: transform .2s var(--tick); }
.side-user.open .chev { transform: rotate(180deg); }

.menu-backdrop { position: fixed; inset: 0; z-index: 60; }
.user-menu {
  position: absolute; left: 0; right: 0; bottom: calc(100% + 6px); z-index: 61;
  background: var(--surface); border: 1px solid var(--hairline); border-radius: 12px;
  box-shadow: var(--shadow-lg); padding: 6px; display: flex; flex-direction: column;
}
.user-menu button {
  display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; border-radius: 9px;
  border: none; background: none; cursor: pointer; font: inherit; font-size: 13.5px; font-weight: 600; color: var(--text); text-align: left;
}
.user-menu button:hover { background: var(--surface-2); color: var(--brand); }
.menu-enter-active, .menu-leave-active { transition: transform .16s var(--tick), opacity .16s var(--tick); }
.menu-enter-from, .menu-leave-to { transform: translateY(6px); opacity: 0; }
</style>
