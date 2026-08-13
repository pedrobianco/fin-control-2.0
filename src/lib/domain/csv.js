// CSV simples (delimitador ';') e utilitário de download.

export function toCSV(rows, columns) {
  const esc = (v) => {
    const s = String(v ?? '')
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const header = columns.map((c) => esc(c.label)).join(';')
  const body = rows.map((r) => columns.map((c) => esc(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(';'))
  return [header, ...body].join('\r\n')
}

// Parser tolerante: detecta ';' ou ',', respeita aspas. Retorna { header, rows }.
export function parseCSV(text) {
  const clean = text.replace(/^﻿/, '')
  const firstLine = clean.split(/\r?\n/)[0] || ''
  const delim = (firstLine.match(/;/g)?.length || 0) >= (firstLine.match(/,/g)?.length || 0) ? ';' : ','
  const records = []
  let field = '', record = [], inQuotes = false
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (inQuotes) {
      if (ch === '"') { if (clean[i + 1] === '"') { field += '"'; i++ } else inQuotes = false }
      else field += ch
    } else if (ch === '"') inQuotes = true
    else if (ch === delim) { record.push(field); field = '' }
    else if (ch === '\n') { record.push(field); records.push(record); field = ''; record = [] }
    else if (ch === '\r') { /* ignore */ }
    else field += ch
  }
  if (field.length || record.length) { record.push(field); records.push(record) }
  const nonEmpty = records.filter((r) => r.some((c) => c.trim() !== ''))
  const header = (nonEmpty.shift() || []).map((h) => h.trim())
  const rows = nonEmpty.map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])))
  return { header, rows }
}

export function downloadFile(filename, content, type = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
