// Formatação e parsing de dinheiro (BRL). Convenção brasileira: vírgula = decimal.

export function formatBRL(value) {
  const n = Number(value) || 0
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function formatSigned(value) {
  const n = Number(value) || 0
  const s = formatBRL(Math.abs(n))
  return n < 0 ? `− ${s}` : `+ ${s}`
}

// "1.234,56" | "1234,56" | "1234.56" | "(50,00)" (negativo) → 1234.56
export function parseMoney(input) {
  if (typeof input === 'number') return input
  if (!input) return 0
  const raw = String(input).trim()
  const negParens = /^\(.*\)$/.test(raw)
  const s = raw.replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')
  let n = parseFloat(s)
  if (!Number.isFinite(n)) return 0
  if (negParens) n = -Math.abs(n)
  return n
}
