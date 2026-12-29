import { createHmac, randomUUID } from 'node:crypto'

/** Corpo igual ao que a Meta envia quando o paciente toca num botão de template (type "button"). */
export function montarEventoBotao(p: {
  acao: 'c' | 'x'; agendamentoId: string; from: string; wamid?: string
}): string {
  return JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{
      id: 'SIMULADO',
      changes: [{
        field: 'messages',
        value: {
          messaging_product: 'whatsapp',
          messages: [{
            id: p.wamid ?? `wamid.SIM.${randomUUID()}`,
            from: p.from,
            type: 'button',
            button: { payload: `${p.acao}:${p.agendamentoId}`, text: p.acao === 'c' ? 'Confirmar' : 'Cancelar' },
          }],
        },
      }],
    }],
  })
}

/** Cabeçalho x-hub-signature-256: HMAC-SHA256 do corpo BRUTO com o App Secret. */
export const assinar = (raw: string, secret: string) =>
  'sha256=' + createHmac('sha256', secret).update(raw).digest('hex')

/** Evento de status de entrega, igual ao da Meta (sent | delivered | read | failed). */
export function montarEventoStatus(p: {
  wamid: string; status: 'sent' | 'delivered' | 'read' | 'failed'; codigo?: number; detalhe?: string
}): string {
  const st: Record<string, unknown> = {
    id: p.wamid, status: p.status, timestamp: String(Math.floor(Date.now() / 1000)), recipient_id: '5500000000000',
  }
  if (p.status === 'failed') {
    st.errors = [{ code: p.codigo ?? 130497, title: 'Simulado', message: p.detalhe ?? 'Business account is restricted from messaging users in this country.',
      error_data: { details: p.detalhe ?? 'Business account is restricted from messaging users in this country.' } }]
  }
  return JSON.stringify({
    object: 'whatsapp_business_account',
    entry: [{ id: 'SIMULADO', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', statuses: [st] } }] }],
  })
}
