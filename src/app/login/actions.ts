'use server'
import { redirect } from 'next/navigation'
import { supabaseUsuario } from '@/lib/supabase-server'

export async function entrar(fd: FormData) {
  const sb = await supabaseUsuario()
  const { error } = await sb.auth.signInWithPassword({
    email: String(fd.get('email') ?? ''),
    password: String(fd.get('senha') ?? ''),
  })
  // Mensagem genérica: não revelar se o e-mail existe.
  if (error) redirect('/login?erro=' + encodeURIComponent('Credenciais inválidas'))
  redirect('/agenda')
}

export async function sair() {
  await (await supabaseUsuario()).auth.signOut()
  redirect('/login')
}
