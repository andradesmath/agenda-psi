import type { SupabaseClient } from '@supabase/supabase-js'
import { enviarLembrete, modoSimulacao } from './whatsapp'
import { MIN_ANTES_H, type TipoPedido } from './lembretes'

// Em qual coluna de `agendamento` cada tipo de pedido deixa a marca "já enviei".
const COLUNA: Record<TipoPedido, string> = {
  confirmacao: 'confirmacao_enviada_em',
  lembrete: 'lembrete_enviado_em',
  lembrete2: 'lembrete2_enviado_em',
}

export type ResultadoPedido =
  | { ok: true; wamid: string; simulado: boolean }
  | { ok: false; erro: string }

/**
 * Envia o template (com botões Confirmar/Cancelar) e registra em `notificacao`.
 * Sem `forcar`: reserva a marca com UPDATE condicional (só pega quem achar a coluna vazia),
 * então duas execuções simultâneas não mandam a mesma mensagem duas vezes.
 * Com `forcar` (botão manual): reenvia mesmo que já tenha enviado antes.
 * Falha na API da Meta devolve a reserva e grava o erro; falha de ENTREGA chega depois, pelo webhook de status.
 */
export async function enviarPedido(
  sb: SupabaseClient,
  p: { tipo: TipoPedido; agendamentoId: string; owner: string; inicio: Date; paciente: string; telefone: string },
  opts: { forcar?: boolean } = {},
): Promise<ResultadoPedido> {
  const args = {
    telefone: p.telefone, paciente: p.paciente,
    profissional: process.env.PROFISSIONAL_NOME ?? 'seu(sua) psicólogo(a)',
    inicio: p.inicio, agendamentoId: p.agendamentoId,
  }
  // Simulação: só loga. Não marca nada como enviado, pois o paciente não recebeu.
  if (modoSimulacao()) return { ok: true, wamid: await enviarLembrete(args), simulado: true }

  const col = COLUNA[p.tipo]
  let q = sb.from('agendamento').update({ [col]: new Date().toISOString() }).eq('id', p.agendamentoId)
  if (!opts.forcar) q = q.is(col, null)
  const { data: pegou } = await q.select('id')
  if (!pegou?.length) return { ok: false, erro: 'esse pedido já foi enviado' }

  try {
    const wamid = await enviarLembrete(args)
    await sb.from('notificacao').insert({
      owner: p.owner, agendamento_id: p.agendamentoId, tipo: p.tipo, wa_message_id: wamid,
    })
    return { ok: true, wamid, simulado: false }
  } catch (e: any) {
    const erro = String(e?.message ?? e).slice(0, 500)
    await sb.from('agendamento').update({ [col]: null }).eq('id', p.agendamentoId)
    await sb.from('notificacao').insert({
      owner: p.owner, agendamento_id: p.agendamentoId, tipo: p.tipo, erro,
    })
    return { ok: false, erro }
  }
}

export type ResultadoAoAgendar =
  | 'enviado' | 'simulado' | 'desligado' | 'sem_consentimento' | 'muito_cedo' | 'nao_pendente'
  | { falhou: string }

/** Chamada logo após criar a sessão. Nunca lança: agendar não pode falhar por causa do WhatsApp. */
export async function confirmarAoAgendar(sb: SupabaseClient, agendamentoId: string): Promise<ResultadoAoAgendar> {
  try {
    const { data: ag } = await sb.from('agendamento')
      .select('id, owner, inicio, status, paciente:paciente_id(nome, telefone, consentimento_whatsapp)')
      .eq('id', agendamentoId).single()
    const pac = ag?.paciente as any
    if (!ag || ag.status !== 'pendente') return 'nao_pendente'
    if (!pac?.consentimento_whatsapp) return 'sem_consentimento'

    const { data: cfg } = await sb.from('config').select('confirmar_ao_agendar').eq('owner', ag.owner).maybeSingle()
    if (cfg?.confirmar_ao_agendar === false) return 'desligado'

    const inicio = new Date(ag.inicio)
    if ((inicio.getTime() - Date.now()) / 3600_000 < MIN_ANTES_H) return 'muito_cedo'

    const r = await enviarPedido(sb, {
      tipo: 'confirmacao', agendamentoId: ag.id, owner: ag.owner, inicio, paciente: pac.nome, telefone: pac.telefone,
    })
    if (!r.ok) return { falhou: r.erro }
    return r.simulado ? 'simulado' : 'enviado'
  } catch (e: any) {
    return { falhou: String(e?.message ?? e).slice(0, 200) }
  }
}

/** Frase curta para a faixa de aviso da tela. */
export function descreverResultado(r: ResultadoAoAgendar): string {
  if (typeof r === 'object') return ` Pedido de confirmação não enviado (${r.falhou.slice(0, 100)}).`
  switch (r) {
    case 'enviado': return ' Pedido de confirmação enviado por WhatsApp.'
    case 'simulado': return ' Confirmação simulada (WA_DRY_RUN): nada foi enviado.'
    case 'sem_consentimento': return ' Sem consentimento de WhatsApp: nenhuma mensagem enviada.'
    default: return ''
  }
}
