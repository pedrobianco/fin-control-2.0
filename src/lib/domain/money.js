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

// "1.234,56" | "1234,56" | "1234.56" → 1234.56
export function parseMoney(input) {
  if (typeof input === 'number') return input
  if (!input) return 0
  const s = String(input).replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.')
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : 0
}
