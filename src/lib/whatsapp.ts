import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto'

const API = `https://graph.facebook.com/${process.env.WA_API_VERSION ?? 'v21.0'}`

// WA_DRY_RUN=1: nada sai para a Meta. A mensagem que seria enviada é escrita no terminal
// e devolvemos um id falso ("dry_..."). Serve p/ desenvolver sem número/template aprovados.
export const modoSimulacao = () => process.env.WA_DRY_RUN === '1'

async function chamar(body: object): Promise<string> {
  if (modoSimulacao()) {
    const completo = { messaging_product: 'whatsapp', ...body }
    // Em produção o log vai p/ a Vercel: sem dado pessoal (nome/telefone completos).
    if (process.env.NODE_ENV === 'production') {
      const b = body as { to?: string; type?: string }
      console.log(`[WA_DRY_RUN] não enviado: tipo=${b.type} para=***${String(b.to).slice(-4)}`)
    } else {
      console.log('[WA_DRY_RUN] não enviado:\n' + JSON.stringify(completo, null, 2))
    }
    return `dry_${randomUUID()}`
  }
  const r = await fetch(`${API}/${process.env.WA_PHONE_NUMBER_ID}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.WA_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...body }),
  })
  const j = await r.json()
  if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${JSON.stringify(j)}`)
  return j.messages?.[0]?.id as string // wamid
}

// Template com 2 botões de resposta rápida. O id do agendamento viaja no payload do botão,
// então o webhook sabe QUAL agendamento foi respondido sem depender de texto livre.
// Template "confirmacao_agenda" (categoria UTILITY, pt_BR), corpo a submeter na Meta:
//   Olá, {{1}}! Seu agendamento com Gilma Chaves, Psicoterapeuta EMDR e Brainspotting e
//   Especialista em Saúde Mental, CRP 03/13116, precisa de confirmação:
//   Data: {{2}}
//   Hora: {{3}}
//   Por gentileza, confirme esse horário.
// (o nome/título da profissional é texto fixo do template; `profissional` não vai como parâmetro)
// Botões: [Confirmar] [Cancelar]  (tipo Quick reply)
export function enviarLembrete(p: {
  telefone: string; paciente: string; profissional: string
  inicio: Date; agendamentoId: string
}) {
  const tz = 'America/Bahia'
  const data = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, dateStyle: 'short' }).format(p.inicio)
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: tz, timeStyle: 'short' }).format(p.inicio)
  const txt = (text: string) => ({ type: 'text', text })
  return chamar({
    to: p.telefone,
    type: 'template',
    template: {
      name: process.env.WA_TEMPLATE_NAME ?? 'confirmacao_agenda',
      language: { code: 'pt_BR' },
      components: [
        { type: 'body', parameters: [txt(p.paciente), txt(data), txt(hora)] },
        { type: 'button', sub_type: 'quick_reply', index: '0',
          parameters: [{ type: 'payload', payload: `c:${p.agendamentoId}` }] },
        { type: 'button', sub_type: 'quick_reply', index: '1',
          parameters: [{ type: 'payload', payload: `x:${p.agendamentoId}` }] },
      ],
    },
  })
}

// Texto livre: só é aceito dentro da janela de 24h aberta pela resposta do paciente.
export function enviarTexto(to: string, texto: string) {
  return chamar({ to, type: 'text', text: { body: texto, preview_url: true } })
}

// Assinatura do webhook: HMAC-SHA256 do corpo BRUTO com o App Secret.
// Sem isso, qualquer um que descubra a URL poderia cancelar agendamentos.
export function assinaturaValida(raw: string, header: string | null): boolean {
  const segredo = process.env.WA_APP_SECRET
  if (!segredo) return false // sem App Secret configurado, nenhuma assinatura é válida (antes: erro 500)
  if (!header?.startsWith('sha256=')) return false
  const esperado = createHmac('sha256', segredo).update(raw).digest('hex')
  const recebido = header.slice(7)
  if (esperado.length !== recebido.length) return false // timingSafeEqual exige mesmo tamanho
  return timingSafeEqual(Buffer.from(esperado), Buffer.from(recebido))
}
