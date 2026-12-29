// Geração de horários livres. Funções puras (sem I/O) => testáveis.
//
// Fuso: America/Bahia = UTC-3 fixo (o Brasil não tem horário de verão desde 2019).
// Por isso montamos instantes com offset "-03:00" literal. Se o DST voltar, trocar
// por uma lib de timezone (ex.: Temporal / date-fns-tz).

export const TZ = 'America/Bahia'
const OFFSET = '-03:00'

export interface Janela { dia_semana: number; hora_inicio: string; hora_fim: string }
export interface Intervalo { inicio: Date; fim: Date }

/** 'YYYY-MM-DD' + 'HH:MM' (BRT) => instante absoluto. */
export function paraDate(data: string, hhmm: string): Date {
  return new Date(`${data}T${hhmm.slice(0, 5)}:00${OFFSET}`)
}

/** Dia da semana (0 = domingo) de uma data civil. Meio-dia evita virar o dia por offset. */
export function diaSemana(data: string): number {
  return new Date(`${data}T12:00:00${OFFSET}`).getUTCDay()
}

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const pad = (n: number) => String(n).padStart(2, '0')
const sobrepoe = (a: Intervalo, b: Intervalo) => a.inicio < b.fim && b.inicio < a.fim

/**
 * Slots livres ("HH:MM") de um dia. Passo = duração da sessão.
 * Complexidade: O(J * S * O) com J janelas, S slots/janela, O ocupados (tudo pequeno).
 */
export function gerarSlots(p: {
  data: string
  janelas: Janela[]
  duracaoMin: number
  ocupados: Intervalo[]
  agora: Date
  antecedenciaMin?: number
}): string[] {
  const minimo = new Date(p.agora.getTime() + (p.antecedenciaMin ?? 0) * 60_000)
  const dow = diaSemana(p.data)
  const saida = new Set<string>() // Set: janelas sobrepostas não duplicam slots

  for (const j of p.janelas.filter((x) => x.dia_semana === dow)) {
    const fimJ = toMin(j.hora_fim)
    for (let m = toMin(j.hora_inicio); m + p.duracaoMin <= fimJ; m += p.duracaoMin) {
      const hhmm = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
      const ini = paraDate(p.data, hhmm)
      const slot = { inicio: ini, fim: new Date(ini.getTime() + p.duracaoMin * 60_000) }
      if (ini >= minimo && !p.ocupados.some((o) => sobrepoe(slot, o))) saida.add(hhmm)
    }
  }
  return [...saida].sort()
}
