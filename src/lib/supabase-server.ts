import { createServerClient, type CookieOptions } from '@supabase/ssr'

type CookieParaGravar = { name: string; value: string; options: CookieOptions }
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

/** Cliente do usuário logado (anon key + cookie de sessão). Respeita RLS. */
export async function supabaseUsuario() {
  const store = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (lista: CookieParaGravar[]) => {
          // Em Server Components set() lança; o middleware já renova a sessão, então ignorar é seguro.
          try { lista.forEach(({ name, value, options }) => store.set(name, value, options)) } catch {}
        },
      },
    },
  )
}

/** Garante sessão. getUser() valida o JWT no Supabase (getSession() só lê o cookie, não confiar). */
export async function exigirUsuario() {
  const sb = await supabaseUsuario()
  const { data: { user } } = await sb.auth.getUser()
  if (!user) redirect('/login')
  return { sb, user }
}
