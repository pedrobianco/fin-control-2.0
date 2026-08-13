import { supabase } from '../supabase'

const TABLE = 'budgets'

export async function listBudgets() {
  const { data, error } = await supabase.from(TABLE).select('*')
  if (error) throw error
  return data
}

export async function upsertBudget(userId, payload) {
  const { data, error } = await supabase
    .from(TABLE)
    .upsert({ ...payload, user_id: userId }, { onConflict: 'user_id,category_id,month_ref' })
    .select().single()
  if (error) throw error
  return data
}
