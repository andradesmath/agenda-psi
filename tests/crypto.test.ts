import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

import { cifrar, decifrar } from '../src/lib/evolucao-crypto'

// A chave é lida em runtime (dentro de key()), então definir aqui, após o import, basta.
process.env.EVOLUCAO_KEY = randomBytes(32).toString('base64')

test('ida e volta com acentos', () => {
  const t = 'Paciente relata ansiedade; sessão produtiva. ação/emoção ✓'
  assert.equal(decifrar(cifrar(t)), t)
})

test('IV novo: mesmo texto gera cifras diferentes', () => {
  assert.notEqual(cifrar('x'), cifrar('x'))
})

test('adulteração é detectada (tag GCM)', () => {
  const [iv, tag, ct] = cifrar('segredo').split('.')
  const ruim = Buffer.from(ct, 'base64'); ruim[0] ^= 1
  assert.throws(() => decifrar([iv, tag, ruim.toString('base64')].join('.')))
})
