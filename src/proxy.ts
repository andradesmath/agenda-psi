import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient, type CookieOptions } from '@supabase/ssr'

type CookieParaGravar = { name: string; value: string; options: CookieOptions }

// Rotas sem sessão: login, agendamento público e as rotas de máquina
// (webhook valida HMAC; cron valida Bearer).
const PUBLICAS = ['/login', '/privacidade', '/exclusao-de-dados', '/api/whatsapp', '/api/cron']

export async function proxy(req: NextRequest) {
  if (PUBLICAS.some((p) => req.nextUrl.pathname.startsWith(p))) return NextResponse.next()

  let res = NextResponse.next({ request: req })
  const sb = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (lista: CookieParaGravar[]) => {
          lista.forEach(({ name, value }) => req.cookies.set(name, value))
          res = NextResponse.next({ request: req })
          lista.forEach(({ name, value, options }) => res.cookies.set(name, value, options))
        },
      },
    },
  )
  const { data: { user } } = await sb.auth.getUser() // também renova o token expirado
  if (!user) return NextResponse.redirect(new URL('/login', req.url))
  return res
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)'] }
