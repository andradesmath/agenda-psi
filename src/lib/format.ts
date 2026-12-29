import { TZ } from './slots'

const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, ...o })

export const fmtDataHora = (d: Date | string) =>
  f({ dateStyle: 'short', timeStyle: 'short' }).format(new Date(d))
export const fmtData = (d: Date | string) => f({ dateStyle: 'short' }).format(new Date(d))
export const fmtDiaSemana = (d: Date | string) => f({ weekday: 'short' }).format(new Date(d))

/** 'YYYY-MM-DD' no fuso do consultório (en-CA formata assim). */
export const dataISO = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)

export function somaDias(data: string, n: number): string {
  const d = new Date(`${data}T12:00:00-03:00`)
  d.setUTCDate(d.getUTCDate() + n)
  return dataISO(d)
}

/** Só dígitos, com DDI 55. Retorna null se não parecer telefone BR (10 ou 11 dígitos + DDI opcional). */
export function normalizarTelefone(raw: string): string | null {
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) return d
  if (d.length === 10 || d.length === 11) return '55' + d
  return null
}

export const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

export const fmtHora = (d: Date | string) => f({ hour: '2-digit', minute: '2-digit' }).format(new Date(d))

/** Rótulo do dia para agrupar a agenda: "Hoje", "Amanhã" ou "qua., 30/12". `hoje` = 'YYYY-MM-DD' do consultório. */
export function rotuloDia(iso: string, hoje: string): string {
  const dia = dataISO(new Date(iso))
  if (dia === hoje) return 'Hoje'
  if (dia === somaDias(hoje, 1)) return 'Amanhã'
  return f({ weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(iso))
}

/** 5575999130592 -> (75) 99913-0592. Se não parecer telefone BR, devolve o original. */
export function fmtTelefone(raw: string | null | undefined): string {
  if (!raw) return ''
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) d = d.slice(2)
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return raw
}
