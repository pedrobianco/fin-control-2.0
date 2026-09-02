// Depois de um deploy novo, os arquivos JS antigos (nome com hash) deixam de existir
// e o Vercel devolve index.html no lugar — o navegador recebe HTML onde esperava JS
// ("Failed to fetch dynamically imported module"). Recarrega a página uma vez para
// pegar a versão atual; usa sessionStorage para nunca entrar em loop de reload.

const KEY = 'fc-chunk-reload'

function safeStorage() {
  try { return window.sessionStorage } catch { return null }
}

export function reloadOnChunkError() {
  const storage = safeStorage()
  if (storage?.getItem(KEY)) return // já tentou nesta sessão — não repete
  storage?.setItem(KEY, '1')
  window.location.reload()
}

export function clearChunkReloadGuard() {
  safeStorage()?.removeItem(KEY)
}

export function isChunkLoadError(message) {
  return /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(message || '')
}
