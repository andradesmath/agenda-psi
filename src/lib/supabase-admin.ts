import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Service role ignora RLS: usar SÓ em rotas de servidor (webhook, cron). Nunca no browser.
// Criado sob demanda: sem SUPABASE_SERVICE_ROLE_KEY o build não quebra; só a rota que usa o cliente falha.
let cliente: SupabaseClient | undefined

function criar(): SupabaseClient {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !chave) throw new Error('SUPABASE_SERVICE_ROLE_KEY não configurada (necessária só para webhook e cron)')
  return (cliente ??= createClient(url, chave, { auth: { persistSession: false } }))
}

export const admin = new Proxy({} as SupabaseClient, {
  get(_alvo, prop) {
    const c = criar()
    const v = Reflect.get(c, prop)
    return typeof v === 'function' ? v.bind(c) : v
  },
})
