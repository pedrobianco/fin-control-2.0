import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const THEME_KEY = 'fc-theme' // 'light' | 'dark' | 'system'
const GLASS_KEY = 'fc-glass' // 'on' | 'off'

export const useThemeStore = defineStore('theme', () => {
  const mode = ref(localStorage.getItem(THEME_KEY) || 'system')
  const glass = ref((localStorage.getItem(GLASS_KEY) || 'on') === 'on')
  const mql = window.matchMedia('(prefers-color-scheme: dark)')

  const isDark = computed(
    () => mode.value === 'dark' || (mode.value === 'system' && mql.matches)
  )

  function apply() {
    const root = document.documentElement
    if (mode.value === 'system') root.removeAttribute('data-theme')
    else root.setAttribute('data-theme', mode.value)
    root.setAttribute('data-glass', glass.value ? 'on' : 'off')
  }

  function setMode(v) {
    mode.value = v
    localStorage.setItem(THEME_KEY, v)
    apply()
  }
  function toggleDark() {
    setMode(isDark.value ? 'light' : 'dark')
  }
  function setGlass(v) {
    glass.value = v
    localStorage.setItem(GLASS_KEY, v ? 'on' : 'off')
    apply()
  }

  let inited = false
  function init() {
    if (inited) return
    inited = true
    apply()
    mql.addEventListener('change', apply)
  }

  return { mode, glass, isDark, setMode, toggleDark, setGlass, init }
})
