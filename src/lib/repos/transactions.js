import { supabase } from '../supabase'

const TABLE = 'transactions'

export async function createTransaction(userId, payload) {
  const { data, error } = await supabase
    .from(TABLE).insert({ ...payload, user_id: userId }).select().single()
  if (error) throw error
  return data
}

// Compras no cartão (transações com card_id preenchido).
export async function listCardPurchases() {
  const { data, error } = await supabase
    .from(TABLE).select('*').not('card_id', 'is', null).eq('archived', false)
    .order('event_date', { ascending: false })
  if (error) throw error
  return data
}

export async function listTransactions() {
  const { data, error } = await supabase
    .from(TABLE).select('*').eq('archived', false).order('event_date', { ascending: false })
  if (error) throw error
  return data
}

export async function createTransactions(userId, rows) {
  const { data, error } = await supabase
    .from(TABLE).insert(rows.map((r) => ({ ...r, user_id: userId }))).select()
  if (error) throw error
  return data
}

// Import em lote com anti-duplicação: linhas cujo (user_id, import_hash) já existe são
// puladas via ON CONFLICT DO NOTHING (índice único parcial — ver migration 0005).
export async function importTransactions(userId, rows) {
  if (!rows.length) return []
  const { data, error } = await supabase
    .from(TABLE)
    .upsert(rows.map((r) => ({ ...r, user_id: userId })), { onConflict: 'user_id,import_hash', ignoreDuplicates: true })
    .select()
  if (error) throw error
  return data
}

export async function updateTransaction(id, patch) {
  const { data, error } = await supabase
    .from(TABLE).update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}
