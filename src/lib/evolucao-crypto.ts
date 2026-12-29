import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'

// AES-256-GCM: confidencialidade + integridade (a tag detecta adulteração).
// EVOLUCAO_KEY = 32 bytes em base64. Gerar: openssl rand -base64 32
// Por que no app e não no banco: nem um dump do Postgres expõe o prontuário.
// Custo: não dá para buscar por texto no SQL. Perder a chave = perder os dados.
function key(): Buffer {
  const k = Buffer.from(process.env.EVOLUCAO_KEY ?? '', 'base64')
  if (k.length !== 32) throw new Error('EVOLUCAO_KEY deve ter 32 bytes (base64)')
  return k
}

export function cifrar(texto: string): string {
  const iv = randomBytes(12) // IV novo a cada gravação; nunca reutilizar com a mesma chave
  const c = createCipheriv('aes-256-gcm', key(), iv)
  const ct = Buffer.concat([c.update(texto, 'utf8'), c.final()])
  return [iv, c.getAuthTag(), ct].map((b) => b.toString('base64')).join('.')
}

export function decifrar(payload: string): string {
  const [iv, tag, ct] = payload.split('.').map((s) => Buffer.from(s, 'base64'))
  const d = createDecipheriv('aes-256-gcm', key(), iv)
  d.setAuthTag(tag)
  return Buffer.concat([d.update(ct), d.final()]).toString('utf8')
}
