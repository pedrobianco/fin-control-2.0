// Chamadas diretas do navegador à Google Sheets API v4 (Authorization: Bearer).
// Sem proxy, sem servidor — ver docs/SDD_INTEGRACOES_GOOGLE.md §3.3.

const API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets'

async function sheetsFetch(token, path) {
  const res = await fetch(`${API_BASE}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (res.status === 401 || res.status === 403) {
    throw new Error('Sem permissão para ler essa planilha. Confirme que você tem acesso a ela com esta conta Google.')
  }
  if (res.status === 404) throw new Error('Planilha não encontrada. Confira o link.')
  if (!res.ok) throw new Error('Não foi possível ler a planilha agora. Tente novamente.')
  return res.json()
}

// Aceita o link completo ou só o ID da planilha.
export function parseSpreadsheetId(input) {
  const s = (input || '').trim()
  const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/)
  if (m) return m[1]
  if (/^[a-zA-Z0-9-_]{20,}$/.test(s)) return s
  return null
}

export async function listSheetTabs(token, spreadsheetId) {
  const data = await sheetsFetch(token, `/${spreadsheetId}?fields=properties.title,sheets.properties`)
  return {
    title: data.properties?.title || 'Planilha',
    tabs: (data.sheets || []).map((s) => ({ id: s.properties.sheetId, title: s.properties.title })),
  }
}

// Retorna array de arrays (linhas x colunas); primeira linha é o cabeçalho.
export async function getSheetRows(token, spreadsheetId, tabTitle) {
  const range = encodeURIComponent(tabTitle)
  const data = await sheetsFetch(token, `/${spreadsheetId}/values/${range}`)
  return data.values || []
}
