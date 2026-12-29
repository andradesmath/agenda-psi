'use server'
import { redirect } from 'next/navigation'
import { supabaseUsuario } from '@/lib/supabase-server'

export async function entrar(fd: FormData) {
  const sb = await supabaseUsuario()
  const { error } = await sb.auth.signInWithPassword({
    email: String(fd.get('email') ?? ''),
    password: String(fd.get('senha') ?? ''),
  })
  if (error) {
    // Só credenciais erradas (400 invalid_credentials) viram a mensagem genérica, que não revela se o e-mail existe.
    // Qualquer outra falha (chave de API errada, URL errada, provedor desativado, rede) é de configuração:
    // registra no log do servidor e mostra o código, para não mascarar o problema como "senha errada".
    const credenciais = error.code === 'invalid_credentials' || error.status === 400
    if (credenciais) redirect('/login?erro=' + encodeURIComponent('Credenciais inválidas'))
    console.error('[login] falha de autenticação', { code: error.code, status: error.status, message: error.message })
    redirect('/login?erro=' + encodeURIComponent(`Falha de configuração (${error.code ?? error.status ?? 'desconhecida'}). Avise o suporte.`))
  }
  redirect('/agenda')
}

export async function sair() {
  await (await supabaseUsuario()).auth.signOut()
  redirect('/login')
}
