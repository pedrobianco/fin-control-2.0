import { supabase } from '../supabase'

export async function listGoals() {
  const { data, error } = await supabase.from('goals').select('*').order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function createGoal(userId, payload) {
  const { data, error } = await supabase.from('goals').insert({ ...payload, user_id: userId }).select().single()
  if (error) throw error
  return data
}

export async function updateGoal(id, patch) {
  const { data, error } = await supabase.from('goals').update(patch).eq('id', id).select().single()
  if (error) throw error
  return data
}

export async function listContributions() {
  const { data, error } = await supabase.from('goal_contributions').select('*')
  if (error) throw error
  return data
}

export async function createContribution(userId, payload) {
  const { data, error } = await supabase.from('goal_contributions').insert({ ...payload, user_id: userId }).select().single()
  if (error) throw error
  return data
}

export async function deleteGoal(id) {
  const { error } = await supabase.from('goals').delete().eq('id', id)
  if (error) throw error
}
