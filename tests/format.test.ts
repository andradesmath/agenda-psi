import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fmtTelefone, rotuloDia, fmtHora } from '../src/lib/format'

test('fmtTelefone formata celular, fixo e com DDI', () => {
  assert.equal(fmtTelefone('5575999130592'), '(75) 99913-0592')
  assert.equal(fmtTelefone('75999130592'), '(75) 99913-0592')
  assert.equal(fmtTelefone('7532221111'), '(75) 3222-1111')
  assert.equal(fmtTelefone('123'), '123')
  assert.equal(fmtTelefone(null), '')
})

test('rotuloDia: Hoje, Amanhã e dia da semana', () => {
  const hoje = '2026-12-29'
  assert.equal(rotuloDia('2026-12-29T15:00:00-03:00', hoje), 'Hoje')
  assert.equal(rotuloDia('2026-12-30T08:00:00-03:00', hoje), 'Amanhã')
  assert.match(rotuloDia('2026-12-31T08:00:00-03:00', hoje), /31\/12/)
})

test('fmtHora usa o fuso do consultório', () => {
  assert.equal(fmtHora('2026-12-29T11:00:00Z'), '08:00')
})
