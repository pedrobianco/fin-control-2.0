// Parser dedicado ao formato "cartões lado a lado" da planilha do Pedro:
// uma aba por mês, blocos de 3 colunas (Valor | Parcelas | —) um por cartão,
// sem data nem descrição por linha (cada célula preenchida = uma compra).
// Ver docs/SDD_INTEGRACOES_GOOGLE.md.

const MONTHS = {
  janeiro: 1, fevereiro: 2, março: 3, marco: 3, abril: 4, maio: 5, junho: 6,
  julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12,
}

// "Agosto - 2026" | "Dezembro -  2026" → "2026-08" | "2026-12"
export function parseMonthTabName(tabName) {
  const m = (tabName || '').trim().toLowerCase().match(/^([a-zà-ú]+)\s*-\s*(\d{4})$/)
  if (!m) return null
  const month = MONTHS[m[1]]
  if (!month) return null
  return `${m[2]}-${String(month).padStart(2, '0')}`
}

// "R$ 4,200.00" (formato americano: vírgula = milhar, ponto = decimal) → 4200
export function parseUSMoney(input) {
  const raw = String(input || '').trim()
  if (!raw) return 0
  const negParens = /^\(.*\)$/.test(raw)
  const s = raw.replace(/[^\d.-]/g, '')
  let n = parseFloat(s)
  if (!Number.isFinite(n)) return 0
  if (negParens) n = -Math.abs(n)
  return n
}

// A partir da linha de nomes e da linha de sub-cabeçalho ("Valor"/"Parcelas"),
// detecta os blocos de cartão pela presença de "Valor" — ignora naturalmente
// outros blocos (ex.: "Saldo Salario") que não seguem esse padrão.
export function detectCardBlocks(nameRow, subHeaderRow) {
  const blocks = []
  ;(subHeaderRow || []).forEach((cell, col) => {
    if ((cell || '').trim().toLowerCase() !== 'valor') return
    const cardName = (nameRow?.[col] || '').trim()
    if (!cardName) return
    blocks.push({ cardName, valueCol: col, installmentCol: col + 1 })
  })
  return blocks
}

// Cada coluna tem uma linha "Total:" marcando o fim da lista de compras —
// depois dela a planilha reaproveita as mesmas colunas para outras coisas
// (anotações, outra mini-tabela). Achamos esse limite por coluna e paramos ali.
function findTotalRowIndex(allRows, col, fromIndex) {
  for (let i = fromIndex; i < allRows.length; i++) {
    if (/^total:?$/i.test((allRows[i]?.[col] || '').trim())) return i
  }
  return allRows.length
}

// Extrai as compras (uma por célula preenchida) até a linha "Total:" de cada
// coluna, com índice de ocorrência estável por cartão — usado no hash anti-duplicação.
export function extractPurchases(allRows, blocks, startRow = 3) {
  const purchases = []
  for (const block of blocks) {
    const endRow = findTotalRowIndex(allRows, block.valueCol, startRow)
    let occurrence = 0
    for (let i = startRow; i < endRow; i++) {
      const row = allRows[i]
      const raw = (row?.[block.valueCol] || '').trim()
      if (!raw) continue
      const amount = parseUSMoney(raw)
      if (!amount) continue
      const parcRaw = (row?.[block.installmentCol] || '').trim()
      const m = parcRaw.match(/^(\d+)\s*\/\s*(\d+)$/)
      purchases.push({
        cardName: block.cardName,
        amount,
        occurrence: occurrence++,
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
