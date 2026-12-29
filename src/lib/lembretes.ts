// Regras PURAS (sem banco, sem rede) de quando pedir confirmação e de como ler o status de entrega.
// Ficam aqui para serem testadas sem Supabase nem Meta.

export type TipoPedido = 'confirmacao' | 'lembrete' | 'lembrete2'

export const JANELA_LEMBRETE_H = 24   // lembrete principal: sessão começa em até 24h
export const MIN_ANTES_H = 0.5        // não pede confirmação com menos de 30 min para a sessão
export const INTERVALO_MIN_H = 2      // intervalo mínimo entre dois pedidos ao mesmo paciente
export const FOLGA_APOS_CONFIRMACAO_H = 12 // pedido feito ao agendar adia o lembrete de 24h por 12h

const H = 3600_000

/**
 * Decide, para uma sessão, qual pedido AUTOMÁTICO (cron) deve sair agora, ou null.
 * Só sessões 'pendente' (ainda sem resposta) recebem; quem já confirmou/cancelou não é incomodado.
 */
export function decidirPedido(p: {
  agora: Date; inicio: Date; status: string
  confirmacaoEm?: Date | null; lembreteEm?: Date | null; lembrete2Em?: Date | null
  lembrete2Horas: number
}): 'lembrete' | 'lembrete2' | null {
  if (p.status !== 'pendente') return null
  const horas = (p.inicio.getTime() - p.agora.getTime()) / H
  if (horas < MIN_ANTES_H || horas > JANELA_LEMBRETE_H) return null

  const desde = (d?: Date | null) => (d ? (p.agora.getTime() - d.getTime()) / H : Infinity)
  const ultimo = Math.min(desde(p.confirmacaoEm), desde(p.lembreteEm), desde(p.lembrete2Em)) // horas desde o último pedido

  if (!p.lembreteEm && desde(p.confirmacaoEm) >= FOLGA_APOS_CONFIRMACAO_H) return 'lembrete'
  if (p.lembrete2Horas > 0 && horas <= p.lembrete2Horas && !p.lembrete2Em
      && ultimo !== Infinity && ultimo >= INTERVALO_MIN_H) return 'lembrete2'
  return null
}

// ---- Status de entrega (webhook "statuses" da Meta) ----
export type StatusEntrega = 'enviado' | 'entregue' | 'lido' | 'falhou'

export function mapearStatusMeta(s: unknown): StatusEntrega | null {
  switch (s) {
    case 'sent': return 'enviado'
    case 'delivered': return 'entregue'
    case 'read': return 'lido'
    case 'failed': return 'falhou'
    default: return null
  }
}

const ORDEM: Record<string, number> = { enviado: 1, entregue: 2, lido: 3 }

/** Eventos chegam fora de ordem e repetidos: o status só avança; 'falhou' vale se nada foi entregue. */
export function proximoStatus(atual: string | null | undefined, novo: StatusEntrega): StatusEntrega {
  if (atual === 'falhou') return 'falhou'
  if (novo === 'falhou') return atual === 'entregue' || atual === 'lido' ? atual : 'falhou'
  if (!atual || !ORDEM[atual]) return novo
  return ORDEM[novo] > ORDEM[atual] ? novo : (atual as StatusEntrega)
}

/** "130497: Business account is restricted..." a partir do array `errors` do evento. */
export function descreverErro(errors: any): string | null {
  const e = Array.isArray(errors) ? errors[0] : null
  if (!e) return null
  const txt = e.error_data?.details ?? e.message ?? e.title ?? ''
  return `${e.code ?? '?'}: ${txt}`.slice(0, 300)
}

const ROTULO_TIPO: Record<string, string> = {
  confirmacao: 'Confirmação', lembrete: 'Lembrete', lembrete2: '2º lembrete',
}

/** Texto e classe CSS da etiqueta de entrega na Agenda. */
export function rotuloEntrega(n: { tipo: string; status?: string | null; erro?: string | null }) {
  const tipo = ROTULO_TIPO[n.tipo] ?? n.tipo
  if (n.status === 'falhou' || (!n.status && n.erro)) return { texto: `${tipo} falhou`, classe: 'wa-falhou' }
  if (n.status === 'lido') return { texto: `${tipo} lido`, classe: 'wa-ok' }
  if (n.status === 'entregue') return { texto: `${tipo} entregue`, classe: 'wa-ok' }
  return { texto: `${tipo} enviado`, classe: 'wa-pend' }
}
