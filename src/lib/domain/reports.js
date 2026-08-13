// Agregações para dashboard e relatórios (por competência).

export function sumExpensesByCategory(transactions, competence) {
  const map = {}
  for (const t of transactions) {
    if (t.type !== 'expense' || t.competence_month !== competence) continue
    const key = t.category_id || '__none__'
    map[key] = (map[key] || 0) + Number(t.amount)
  }
  return map
}

export function totalsFor(transactions, competence) {
  let income = 0, expense = 0
  for (const t of transactions) {
    if (t.competence_month !== competence) continue
    if (t.type === 'income') income += Number(t.amount)
    else if (t.type === 'expense') expense += Number(t.amount)
  }
  return { income, expense }
}

export function monthlyTotals(transactions, competences) {
  return competences.map((comp) => ({ comp, ...totalsFor(transactions, comp) }))
}

// Segmentos da rosca (stroke-dasharray + rotação) a partir de uma lista de valores.
export function donutSegments(values, radius = 52) {
  const C = 2 * Math.PI * radius
  const total = values.reduce((s, v) => s + v, 0) || 1
  let offset = 0
  return values.map((v) => {
    const len = (v / total) * C
    const seg = { dash: +len.toFixed(2), gap: +(C - len).toFixed(2), rotate: +((offset / total) * 360 - 90).toFixed(2) }
    offset += v
    return seg
  })
}
