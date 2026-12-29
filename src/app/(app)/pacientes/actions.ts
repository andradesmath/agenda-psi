'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { exigirUsuario } from '@/lib/supabase-server'
import { normalizarTelefone } from '@/lib/format'
import { cifrar } from '@/lib/evolucao-crypto'

export async function criarPaciente(fd: FormData) {
  const { sb } = await exigirUsuario()
  const nome = String(fd.get('nome') ?? '').trim()
  const tel = normalizarTelefone(String(fd.get('telefone') ?? ''))
  if (!nome || !tel) redirect('/pacientes?erro=' + encodeURIComponent('Nome ou telefone inválido'))

  const consente = fd.get('consentimento') === 'on'
  const { error } = await sb.from('paciente').insert({
    nome, telefone: tel, email: String(fd.get('email') ?? '').trim() || null,
    consentimento_whatsapp: consente, consentimento_em: consente ? new Date().toISOString() : null,
  })
  if (error) redirect('/pacientes?erro=' + encodeURIComponent(error.code === '23505' ? 'Telefone já cadastrado' : error.message))
  revalidatePath('/pacientes')
  redirect('/pacientes')
}

export async function salvarEvolucao(fd: FormData) {
  const { sb, user } = await exigirUsuario()
  const pacienteId = String(fd.get('paciente_id') ?? '')
  const texto = String(fd.get('conteudo') ?? '').trim()
  const back = `/pacientes/${pacienteId}`
  if (!texto) redirect(back + '?erro=' + encodeURIComponent('Evolução vazia'))

  const { data: evo, error } = await sb.from('evolucao').insert({
    paciente_id: pacienteId,
    agendamento_id: String(fd.get('agendamento_id') ?? '') || null,
    conteudo_cifrado: cifrar(texto), // o texto claro nunca chega ao banco
  }).select('id').single()
  if (error) redirect(back + '?erro=' + encodeURIComponent(error.message))

  await sb.from('audit_log').insert({ owner: user.id, acao: 'criar', entidade: 'evolucao', entidade_id: evo.id })
  revalidatePath(back)
  redirect(back)
}
