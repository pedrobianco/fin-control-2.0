import { supabase } from './supabase'
import { addMonths } from './domain/cards'

// Apaga os lançamentos de uma competência 'YYYY-MM': transações (despesas, receitas,
// compras de cartão, contas a pagar) + transferências do mês + pagamentos de fatura da competência.
// NÃO toca em contas, cartões, categorias, metas nem regras de recorrência.
export async function clearMonth(month) {
  const nextFirst = `${addMonths(month, 1)}-01`
  const run = async (query) => { const { error } = await query; if (error) throw error }

  await run(supabase.from('transactions').delete().eq('competence_month', month))
  await run(supabase.from('transfers').delete().gte('date', `${month}-01`).lt('date', nextFirst))
  await run(supabase.from('card_invoices').delete().eq('competence_month', month))
}
