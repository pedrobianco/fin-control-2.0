import { supabase } from '../supabase'

const TABLE = 'cards'

export async function listCards() {
  const { data, error } = await supabase
    .from(TABLE).select('*').order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function createCard(userId, payload) {
  const { data, error } = await supabase
    .from(TABLE).insert({ ...payload, user_id: userId }).select().single()
  if (error) throw error
  return data
}

export async function updateCard(id, patch) {
  const { data, error } = await supabase
    .from(TABLE).update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}

export function archiveCard(id) {
  return updateCard(id, { archived: true })
}

export async function deleteCard(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id)
  if (error) throw error
}
