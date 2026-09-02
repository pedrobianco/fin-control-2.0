// Regras de cartão: competência da fatura e datas de fechamento/vencimento.
// Tudo baseado em strings 'YYYY-MM-DD' para evitar bugs de fuso.

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function daysInMonth(year, month) { // month 1-12
  return new Date(year, month, 0).getDate()
}

// Competência da fatura para uma compra: até o dia de fechamento cai na fatura do mês;
// após o fechamento, cai na fatura do mês seguinte.
export function invoiceCompetence(dateStr, closingDay) {
  const [y, m, day] = dateStr.split('-').map(Number)
  let year = y, month = m
  if (day > closingDay) {
    month += 1
    if (month > 12) { month = 1; year += 1 }
  }
  return `${year}-${String(month).padStart(2, '0')}`
}

export function currentCompetence(closingDay) {
  return invoiceCompetence(todayISO(), closingDay)
}

// Datas de fechamento e vencimento de uma competência 'YYYY-MM'.
// Vencimento cai no mês seguinte se due_day <= closing_day (ex.: fecha 28, vence 15 → mês+1).
export function invoiceDates(competence, closingDay, dueDay) {
  const [y, m] = competence.split('-').map(Number)
  const cd = Math.min(closingDay, daysInMonth(y, m))
  const closingDate = `${y}-${String(m).padStart(2, '0')}-${String(cd).padStart(2, '0')}`

  let dy = y, dm = m
  if (dueDay <= closingDay) {
    dm += 1
    if (dm > 12) { dm = 1; dy += 1 }
  }
  const dd = Math.min(dueDay, daysInMonth(dy, dm))
  const dueDate = `${dy}-${String(dm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
  return { closingDate, dueDate }
}

export function monthLabel(competence) {
  const [y, m] = competence.split('-').map(Number)
  return `${MONTHS[m - 1]} ${y}`
}

// dd/mm de uma data ISO
export function shortDate(dateStr) {
  if (!dateStr) return ''
  const [, m, d] = dateStr.split('-')
  return `${d}/${m}`
}

// competência 'YYYY-MM' de uma data
export function monthOf(dateStr) {
  return (dateStr || '').slice(0, 7)
}

// Interpreta datas em formatos comuns ('YYYY-MM-DD', 'DD/MM/YYYY', 'DD-MM-YYYY').
// Retorna 'YYYY-MM-DD' ou null se não reconhecer.
export function parseFlexibleDate(input) {
  const s = (input || '').trim()
  if (!s) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const m = s.match(/^(\d{1,2})[/\-](\d{1,2})[/\-](\d{4})$/)
  if (m) {
    const [, d, mo, y] = m
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`
  }
  return null
}

// soma n meses a uma competência 'YYYY-MM'
export function addMonths(competence, n) {
  const [y, m] = competence.split('-').map(Number)
  const idx = y * 12 + (m - 1) + n
  const year = Math.floor(idx / 12)
  const month = (idx % 12) + 1
  return `${year}-${String(month).padStart(2, '0')}`
}

// soma n meses a uma data 'YYYY-MM-DD', preservando o dia (com clamp no fim do mês)
export function addMonthsToDate(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const idx = y * 12 + (m - 1) + n
  const year = Math.floor(idx / 12)
  const month = (idx % 12) + 1
  const day = Math.min(d, daysInMonth(year, month))
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
