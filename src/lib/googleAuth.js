// Google Identity Services: pede um access token via popup, só com o escopo
// necessário para LER planilhas (spreadsheets.readonly). O token fica em
// memória (nunca em localStorage) e é usado direto do navegador na Sheets API —
// sem proxy, sem servidor. Ver docs/SDD_INTEGRACOES_GOOGLE.md §3.2.

const GIS_SRC = 'https://accounts.google.com/gsi/client'
const SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly'
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

export const googleSheetsReady = Boolean(CLIENT_ID)

let gisLoadPromise = null
function loadGis() {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (gisLoadPromise) return gisLoadPromise
  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS_SRC
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Não foi possível carregar o Google Identity Services.'))
    document.head.appendChild(script)
  })
  return gisLoadPromise
}

let cachedToken = null // { access_token, expires_at } — só em memória

export async function requestSheetsToken() {
  if (!CLIENT_ID) {
    throw new Error('Google Client ID não configurado — defina VITE_GOOGLE_CLIENT_ID no .env.')
  }
  if (cachedToken && cachedToken.expires_at > Date.now() + 30_000) {
    return cachedToken.access_token
  }
  await loadGis()
  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (resp) => {
        if (resp.error) { reject(new Error(mapGisError(resp.error))); return }
        cachedToken = { access_token: resp.access_token, expires_at: Date.now() + (resp.expires_in || 3600) * 1000 }
        resolve(resp.access_token)
      },
      error_callback: (err) => reject(new Error(mapGisError(err?.type))),
    })
    tokenClient.requestAccessToken()
  })
}

export function clearSheetsToken() {
  cachedToken = null
}

function mapGisError(type) {
  if (type === 'popup_closed' || type === 'popup_closed_by_user') return 'Janela do Google fechada antes de concluir.'
  if (type === 'popup_failed_to_open') return 'O navegador bloqueou o popup do Google. Permita popups para este site e tente novamente.'
  if (type === 'access_denied') return 'Acesso negado — é preciso autorizar a leitura da planilha para importar.'
  return 'Não foi possível conectar com o Google agora. Tente novamente.'
}
