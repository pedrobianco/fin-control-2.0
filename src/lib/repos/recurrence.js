import { supabase } from '../supabase'

const TABLE = 'recurrence_rules'

export async function listRules() {
  const { data, error } = await supabase
    .from(TABLE).select('*').order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function createRule(userId, payload) {
  const { data, error } = await supabase
    .from(TABLE).insert({ ...payload, user_id: userId }).select().single()
  if (error) throw error
  return data
}

export async function updateRule(id, patch) {
  const { data, error } = await supabase
    .from(TABLE).update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function deleteRule(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id)
  if (error) throw error
}
