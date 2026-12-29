import test from 'node:test'
import assert from 'node:assert/strict'
import { gerarSlots, paraDate, diaSemana } from '../src/lib/slots'
import { normalizarTelefone } from '../src/lib/format'

// 2026-12-21 é segunda-feira.
const SEG = '2026-12-21'
const janelas = [{ dia_semana: 1, hora_inicio: '08:00:00', hora_fim: '11:00:00' }]
const longeNoPassado = new Date('2026-01-01T00:00:00-03:00')

test('dia da semana', () => assert.equal(diaSemana(SEG), 1))

test('gera slots do passo = duração, sem estourar a janela', () => {
  const s = gerarSlots({ data: SEG, janelas, duracaoMin: 60, ocupados: [], agora: longeNoPassado })
  assert.deepEqual(s, ['08:00', '09:00', '10:00'])
})

test('janela que não comporta a última sessão a descarta', () => {
  const s = gerarSlots({ data: SEG, janelas, duracaoMin: 50, ocupados: [], agora: longeNoPassado })
  assert.deepEqual(s, ['08:00', '08:50', '09:40']) // 10:30-11:20 estouraria 11:00
})

test('remove slot ocupado; sessão colada NÃO conflita', () => {
  const ocupados = [{ inicio: paraDate(SEG, '09:00'), fim: paraDate(SEG, '10:00') }]
  const s = gerarSlots({ data: SEG, janelas, duracaoMin: 60, ocupados, agora: longeNoPassado })
  assert.deepEqual(s, ['08:00', '10:00'])
})

test('antecedência mínima remove slots próximos', () => {
  const agora = new Date('2026-12-21T07:30:00-03:00')
  const s = gerarSlots({ data: SEG, janelas, duracaoMin: 60, ocupados: [], agora, antecedenciaMin: 120 })
  assert.deepEqual(s, ['10:00']) // mínimo 09:30 => 08:00 e 09:00 caem
})

test('dia sem janela => vazio', () => {
  const s = gerarSlots({ data: '2026-12-22', janelas, duracaoMin: 60, ocupados: [], agora: longeNoPassado })
  assert.deepEqual(s, [])
})

test('janelas sobrepostas não duplicam', () => {
  const j = [...janelas, { dia_semana: 1, hora_inicio: '09:00', hora_fim: '10:00' }]
  const s = gerarSlots({ data: SEG, janelas: j, duracaoMin: 60, ocupados: [], agora: longeNoPassado })
  assert.deepEqual(s, ['08:00', '09:00', '10:00'])
})

test('telefone: normaliza e rejeita lixo', () => {
  assert.equal(normalizarTelefone('(75) 99999-8888'), '5575999998888')
  assert.equal(normalizarTelefone('+55 75 99999-8888'), '5575999998888')
  assert.equal(normalizarTelefone('123'), null)
})
