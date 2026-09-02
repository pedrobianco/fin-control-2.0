// Parser dedicado ao formato real da planilha do Pedro: uma aba por mês, com
// VÁRIAS "camadas" empilhadas reaproveitando as mesmas colunas — cada camada
// tem blocos de cartão (Valor | Parcelas) e um bloco "Total Cartões:" seguido
// de despesas soltas (Descrição | Valor), cada um terminando em "Total:".
// Por isso o parser varre a aba inteira procurando esses marcadores, em vez de
// assumir uma linha/coluna fixa. Ver docs/SDD_INTEGRACOES_GOOGLE.md.

const MONTHS = {
  janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
}

// remove acentos e normaliza espaços/caixa — "Cartôes"/"Cartões"/"CARTÕES" → "cartoes"
export function normalizeText(s) {
  return String(s || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().trim().replace(/\s+/g, ' ')
}

// "Agosto - 2026" | "Dezembro -  2026" → "2026-08" | "2026-12"
export function parseMonthTabName(tabName) {
  const m = normalizeText(tabName).match(/^([a-z]+)\s*-\s*(\d{4})$/)
  if (!m) return null
  const month = MONTHS[m[1]]
  if (!month) return null
  return `${m[2]}-${String(month).padStart(2, '0')}`
}

// Aceita formato americano ("R$ 4,200.00") e brasileiro ("R$ 4.200,00" ou "118,00")
// — decide o separador decimal pelo símbolo (, ou .) que aparece por último.
export function parseFlexibleAmount(input) {
  const raw = String(input || '').trim()
  if (!raw) return 0
  const negParens = /^\(.*\)$/.test(raw)
  let s = raw.replace(/[^\d.,-]/g, '')
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.')
  else if (lastDot > lastComma) s = s.replace(/,/g, '')
  let n = parseFloat(s)
  if (!Number.isFinite(n)) return 0
  if (negParens) n = -Math.abs(n)
  return n
}

function isTotalCell(v) {
  return /^total:?$/.test(normalizeText(v))
}

// Acha, numa coluna, a primeira linha (a partir de fromRow) que só tem "Total:".
function findTotalRowIndex(allRows, col, fromRow) {
  for (let i = fromRow; i < allRows.length; i++) {
    if (isTotalCell(allRows[i]?.[col])) return i
  }
  return allRows.length
}

// ---------------------------------------------------------------------------
// Blocos de cartão: qualquer célula "Valor" com "Parcelas" ao lado e um nome
// de cartão na linha imediatamente acima — pode haver vários por aba (camadas).
// ---------------------------------------------------------------------------
export function detectCardBlocks(allRows) {
  const blocks = []
  for (let r = 1; r < allRows.length; r++) {
    for (let c = 0; c < (allRows[r]?.length || 0); c++) {
      if (normalizeText(allRows[r][c]) !== 'valor') continue
      if (normalizeText(allRows[r][c + 1]) !== 'parcelas') continue
      const cardName = (allRows[r - 1]?.[c] || '').trim()
      if (!cardName) continue
      blocks.push({ cardName, valueCol: c, installmentCol: c + 1, startRow: r + 1 })
    }
  }
  return blocks
}

export function extractPurchases(allRows, blocks) {
  const purchases = []
  for (const block of blocks) {
    const endRow = findTotalRowIndex(allRows, block.valueCol, block.startRow)
    let occurrence = 0
    for (let i = block.startRow; i < endRow; i++) {
      const raw = (allRows[i]?.[block.valueCol] || '').trim()
      if (!raw) continue
      const amount = parseFlexibleAmount(raw)
      if (!amount) continue
      const parcRaw = (allRows[i]?.[block.installmentCol] || '').trim()
      const m = parcRaw.match(/^(\d+)\s*\/\s*(\d+)$/)
      purchases.push({
        cardName: block.cardName, amount, occurrence: occurrence++,
        installmentCurrent: m ? Number(m[1]) : null,
        installmentTotal: m ? Number(m[2]) : null,
      })
    }
  }
  return purchases
}

export function describePurchase(p) {
  return p.installmentCurrent && p.installmentTotal
    ? `Compra (${p.installmentCurrent}/${p.installmentTotal})`
    : 'Compra'
}

// ---------------------------------------------------------------------------
// Despesas soltas (não vinculadas a cartão): cada célula "Total Cartões:" abre
// uma lista Descrição|Valor logo abaixo, até a próxima "Total:" na mesma coluna.
// ---------------------------------------------------------------------------
export function detectExpenseBlocks(allRows) {
  const blocks = []
  for (let r = 0; r < allRows.length; r++) {
    for (let c = 0; c < (allRows[r]?.length || 0); c++) {
      if (!/^total cartoes:?$/.test(normalizeText(allRows[r][c]))) continue
      blocks.push({ descCol: c, valueCol: c + 1, startRow: r + 1 })
    }
  }
  return blocks
}

export function extractExpenseItems(allRows, blocks) {
  const items = []
  for (const block of blocks) {
    const endRow = findTotalRowIndex(allRows, block.descCol, block.startRow)
    let occurrence = 0
    for (let i = block.startRow; i < endRow; i++) {
      const description = (allRows[i]?.[block.descCol] || '').trim()
      const raw = (allRows[i]?.[block.valueCol] || '').trim()
      if (!description || !raw) continue
      const amount = parseFlexibleAmount(raw)
      if (!amount) continue
      const m = description.match(/(\d+)\s*\/\s*(\d+)\s*$/)
      items.push({
        description, amount, occurrence: occurrence++,
        installmentCurrent: m ? Number(m[1]) : null,
        installmentTotal: m ? Number(m[2]) : null,
      })
    }
  }
  return items
}
