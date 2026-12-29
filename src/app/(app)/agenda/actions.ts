'use server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { exigirUsuario } from '@/lib/supabase-server'
import { confirmarAoAgendar, descreverResultado, enviarPedido } from '@/lib/confirmacao'

const volta = (k: 'erro' | 'ok', msg: string): never =>
  redirect(`/agenda?${k}=${encodeURIComponent(msg)}`)

export async function criarAgendamento(fd: FormData) {
  const { sb } = await exigirUsuario()
  const pacienteId = String(fd.get('paciente_id') ?? '')
  const local = String(fd.get('inicio') ?? '') // 'YYYY-MM-DDTHH:mm' vindo do datetime-local (hora do consultório)
  const inicio = new Date(`${local}:00-03:00`)
  if (!pacienteId || isNaN(inicio.getTime())) return volta('erro', 'Dados inválidos')

  const { data: cfg } = await sb.from('config').select('duracao_min').maybeSingle()
  const dur = cfg?.duracao_min ?? 50
  const fim = new Date(inicio.getTime() + dur * 60_000)

  const { data: novo, error } = await sb.from('agendamento').insert({
    paciente_id: pacienteId, inicio: inicio.toISOString(), fim: fim.toISOString(), origem: 'manual',
  }).select('id').single()
  // 23P01 = exclusion_violation: o banco barrou o conflito de horário.
  if (error) return volta('erro', error.code === '23P01' ? 'Conflito: já existe sessão nesse horário' : error.message)
  // Pedido de confirmação por WhatsApp ao agendar (config.confirmar_ao_agendar). Nunca derruba o agendamento.
  const aviso = novo ? descreverResultado(await confirmarAoAgendar(sb, novo.id)) : ''
  revalidatePath('/agenda')
  return volta('ok', 'Agendado.' + aviso)
}

const PERMITIDOS = ['pendente', 'confirmado', 'cancelado', 'realizado', 'faltou']

export async function mudarStatus(fd: FormData) {
  const { sb } = await exigirUsuario()
  const id = String(fd.get('id') ?? '')
  const status = String(fd.get('status') ?? '')
  if (!PERMITIDOS.includes(status)) return volta('erro', 'Status inválido')
  const { error } = await sb.from('agendamento')
    .update({ status, respondido_em: new Date().toISOString() }).eq('id', id)
  // Reativar uma sessão cancelada pode conflitar com outra marcada no mesmo horário.
  if (error) return volta('erro', error.code === '23P01' ? 'Conflito de horário ao reativar' : error.message)
  revalidatePath('/agenda')
  return volta('ok', 'Status atualizado')
}

export async function lembreteAgora(fd: FormData) {
  const { sb } = await exigirUsuario()
  const id = String(fd.get('id') ?? '')
  // select pelo cliente do usuário => RLS garante que a sessão é dele.
  const { data: ag } = await sb.from('agendamento')
    .select('id, owner, inicio, status, paciente:paciente_id(nome, telefone, consentimento_whatsapp)')
    .eq('id', id).single()
  const pac = ag?.paciente as any
  if (!ag || ag.status !== 'pendente') return volta('erro', 'Só sessões pendentes recebem lembrete')
  if (!pac?.consentimento_whatsapp) return volta('erro', 'Paciente sem consentimento de WhatsApp')

  // forcar: o botão manual reenvia mesmo que o automático já tenha saído.
  const r = await enviarPedido(sb, {
    tipo: 'lembrete', agendamentoId: ag.id, owner: ag.owner, inicio: new Date(ag.inicio),
    paciente: pac.nome, telefone: pac.telefone,
  }, { forcar: true })
  if (!r.ok) return volta('erro', 'Falha no envio: ' + r.erro.slice(0, 120))
  revalidatePath('/agenda')
  return volta('ok', r.simulado
    ? 'Simulado (WA_DRY_RUN): a mensagem apareceu no terminal do npm run dev'
    : 'Lembrete enviado. O status de entrega aparece aqui em instantes.')
}
