import { supabase } from '../supabase'

const TABLE = 'transfers'

export async function listTransfers() {
  const { data, error } = await supabase
    .from(TABLE).select('*').order('date', { ascending: false })
  if (error) throw error
  return data
}

export async function createTransfer(userId, payload) {
  const { data, error } = await supabase
    .from(TABLE).insert({ ...payload, user_id: userId }).select().single()
  if (error) throw error
  return data
}
