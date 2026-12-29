import { admin } from '@/lib/supabase-admin'
import { enviarPedido } from '@/lib/confirmacao'
import { decidirPedido, JANELA_LEMBRETE_H } from '@/lib/lembretes'
import { segredoValido } from '@/lib/segredo'
import { modoSimulacao } from '@/lib/whatsapp'

export const runtime = 'nodejs'

const dt = (v: string | null) => (v ? new Date(v) : null)

// Chamado a cada hora (Supabase pg_cron; ver README). Para sessões PENDENTES nas próximas 24h:
//  - 'lembrete'  : lembrete principal (se ainda não saiu e o pedido ao agendar não foi recente);
//  - 'lembrete2' : segundo aviso N horas antes (config.lembrete2_horas; 0 desliga) para quem não respondeu.
// A regra está em lib/lembretes.ts (pura e testada).
export async function GET(req: Request) {
  if (!segredoValido(req.headers.get('authorization'), process.env.CRON_SECRET)) {
    return new Response('unauthorized', { status: 401 })
  }
  const agora = new Date()
  const ate = new Date(agora.getTime() + JANELA_LEMBRETE_H * 3600_000)

  const [{ data: lista, error }, { data: cfgs }] = await Promise.all([
    admin.from('agendamento')
      .select(`id, owner, inicio, status, confirmacao_enviada_em, lembrete_enviado_em, lembrete2_enviado_em,
               paciente:paciente_id!inner(nome, telefone, consentimento_whatsapp)`)
      .eq('status', 'pendente')
      .gt('inicio', agora.toISOString())
      .lte('inicio', ate.toISOString())
      .eq('paciente.consentimento_whatsapp', true),
    admin.from('config').select('owner, lembrete2_horas'),
  ])
  if (error) return Response.json({ error: error.message }, { status: 500 })
  const horas2 = new Map((cfgs ?? []).map((c: any) => [c.owner, c.lembrete2_horas as number]))

  const contagem = { lembrete: 0, lembrete2: 0, falhas: 0 }
  for (const ag of lista ?? []) {
    const tipo = decidirPedido({
      agora, inicio: new Date(ag.inicio), status: ag.status,
      confirmacaoEm: dt(ag.confirmacao_enviada_em), lembreteEm: dt(ag.lembrete_enviado_em),
      lembrete2Em: dt(ag.lembrete2_enviado_em), lembrete2Horas: horas2.get(ag.owner) ?? 3,
    })
    if (!tipo) continue
    const pac = ag.paciente as any
    const r = await enviarPedido(admin, {
      tipo, agendamentoId: ag.id, owner: ag.owner, inicio: new Date(ag.inicio),
      paciente: pac.nome, telefone: pac.telefone,
    })
    if (r.ok) contagem[tipo]++
    else if (r.erro !== 'esse pedido já foi enviado') contagem.falhas++
  }
  return Response.json({ simulacao: modoSimulacao(), candidatos: lista?.length ?? 0, ...contagem })
}
