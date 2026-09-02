import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { reloadOnChunkError, clearChunkReloadGuard } from './lib/chunkRecovery'
import './assets/tokens.css'
import './assets/base.css'

// Após um deploy novo, um chunk antigo (hash mudou) pode falhar ao carregar —
// recarrega a página uma vez, automaticamente, em vez de mostrar erro.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  reloadOnChunkError()
})

createApp(App).use(createPinia()).use(router).mount('#app')
clearChunkReloadGuard()
