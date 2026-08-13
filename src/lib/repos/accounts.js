import { supabase } from '../supabase'

const TABLE = 'accounts'

export async function listAccounts() {
  const { data, error } = await supabase
    .from(TABLE).select('*').order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function createAccount(userId, payload) {
  const { data, error } = await supabase
    .from(TABLE).insert({ ...payload, user_id: userId }).select().single()
  if (error) throw error
  return data
}

export async function updateAccount(id, patch) {
  const { data, error } = await supabase
    .from(TABLE).update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}

export function archiveAccount(id) {
  return updateAccount(id, { archived: true })
}

export async function deleteAccount(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id)
  if (error) throw error
}
