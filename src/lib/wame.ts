import { TZ } from './slots'
import { fmtData, normalizarTelefone } from './format'

const hora = (d: Date) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, timeStyle: 'short' }).format(d)

/** Texto do lembrete enviado À MÃO pelo WhatsApp da psicóloga (sem botões; o paciente responde em texto). */
export function textoLembrete(p: {
  paciente: string; profissional: string; inicio: Date
}): string {
  const primeiro = p.paciente.trim().split(/\s+/)[0] || p.paciente
  return `Olá, ${primeiro}! Aqui é ${p.profissional}. ` +
    `Sua sessão está marcada para ${fmtData(p.inicio)} às ${hora(p.inicio)}. ` +
    `Você confirma presença? Responda SIM para confirmar ou NÃO para cancelar.`
}

/** Link click-to-chat. Retorna null se o telefone não parecer BR (evita link quebrado). */
export function linkWhatsApp(telefone: string, texto: string): string | null {
  const n = normalizarTelefone(telefone)
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(texto)}` : null
}
