import { timingSafeEqual } from 'node:crypto'

/** Authorization: Bearer <segredo>. Segredo vazio/ausente NUNCA autoriza (antes aceitaria "Bearer undefined"). */
export function segredoValido(header: string | null, segredo: string | undefined): boolean {
  if (!segredo) return false
  const esperado = `Bearer ${segredo}`
  if (!header || header.length !== esperado.length) return false
  return timingSafeEqual(Buffer.from(header), Buffer.from(esperado))
}
