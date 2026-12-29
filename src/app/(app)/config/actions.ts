'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { exigirUsuario } from '@/lib/supabase-server'

export async function salvarConfig(fd: FormData) {
  const { sb, user } = await exigirUsuario()
  const duracao = Number(fd.get('duracao_min'))
  const l2 = Number(fd.get('lembrete2_horas'))
  const confirmar = fd.get('confirmar_ao_agendar') === 'on'
  if (!(duracao >= 10 && duracao <= 240) || !Number.isInteger(l2) || l2 < 0 || l2 > 24) redirect('/config?erro=' + encodeURIComponent('Valores inválidos'))
  const { error } = await sb.from('config').upsert({ owner: user.id, duracao_min: duracao,
    confirmar_ao_agendar: confirmar, lembrete2_horas: l2 })
  if (error) redirect('/config?erro=' + encodeURIComponent(error.message))
  revalidatePath('/config')
  redirect('/config')
}
