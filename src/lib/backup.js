import { supabase } from './supabase'

const MAGIC = 'FINCONTROL_BACKUP'
// Ordem respeita dependências de FK (importante no restore por upsert).
const TABLES = [
  'profiles', 'accounts', 'cards', 'categories', 'recurrence_rules',
  'card_invoices', 'transactions', 'transfers', 'budgets', 'goals', 'goal_contributions',
]

export async function buildBackup() {
  const out = { _magic: MAGIC, _version: '2.0', _exportedAt: new Date().toISOString(), data: {} }
  for (const t of TABLES) {
    const { data, error } = await supabase.from(t).select('*')
    if (error) throw error
    out.data[t] = data
  }
  return out
}

export function backupSummary(backup) {
  const d = backup?.data || {}
  return TABLES.filter((t) => d[t]?.length).map((t) => ({ table: t, count: d[t].length }))
}

// Restore por upsert (id preservado) — reidempotente para a MESMA conta (RLS exige user_id do usuário logado).
export async function restoreBackup(backup) {
  if (backup?._magic !== MAGIC) throw new Error('Arquivo não é um backup válido do FinControl.')
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Faça login antes de restaurar.')
  let total = 0
  for (const t of TABLES) {
    const rows = (backup.data?.[t] || []).map((r) => ({ ...r, user_id: user.id }))
    if (!rows.length) continue
    const { error } = await supabase.from(t).upsert(rows, { onConflict: 'id' })
    if (error) throw new Error(`Falha ao restaurar ${t}: ${error.message}`)
    total += rows.length
  }
  return total
}
