import { supabase } from '../supabase'

const TABLE = 'card_invoices'

export async function listInvoices() {
  const { data, error } = await supabase.from(TABLE).select('*')
  if (error) throw error
  return data
}

// Registra o pagamento de uma fatura (upsert por user_id + card_id + competence_month).
export async function payInvoice(userId, payload) {
  const { data, error } = await supabase
    .from(TABLE)
    .upsert({ ...payload, user_id: userId, status: 'paid' }, { onConflict: 'user_id,card_id,competence_month' })
    .select().single()
  if (error) throw error
  return data
}
