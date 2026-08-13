import { supabase } from '../supabase'

const TABLE = 'categories'

export async function listCategories() {
  const { data, error } = await supabase
    .from(TABLE).select('*').order('name', { ascending: true })
  if (error) throw error
  return data
}

export async function createCategory(userId, payload) {
  const { data, error } = await supabase
    .from(TABLE).insert({ ...payload, user_id: userId }).select().single()
  if (error) throw error
  return data
}

export async function updateCategory(id, patch) {
  const { data, error } = await supabase
    .from(TABLE).update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}

export function archiveCategory(id) {
  return updateCategory(id, { archived: true })
}

export async function deleteCategory(id) {
  const { error } = await supabase.from(TABLE).delete().eq('id', id)
  if (error) throw error
}
