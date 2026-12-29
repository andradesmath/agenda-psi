import test from 'node:test'
import assert from 'node:assert/strict'
import { decidirPedido, descreverErro, mapearStatusMeta, proximoStatus, rotuloEntrega } from '../src/lib/lembretes'
import { segredoValido } from '../src/lib/segredo'
import { assinaturaValida } from '../src/lib/whatsapp'
import { montarEventoStatus } from '../src/lib/wa-sim'

const agora = new Date('2026-12-29T12:00:00-03:00')
const emH = (h: number) => new Date(agora.getTime() + h * 3600_000)
const base = { agora, status: 'pendente', lembrete2Horas: 3 }

test('lembrete principal: pendente dentro de 24h, nada enviado', () => {
  assert.equal(decidirPedido({ ...base, inicio: emH(20) }), 'lembrete')
})
test('fora da janela, perto demais, ou já respondida: não envia', () => {
  assert.equal(decidirPedido({ ...base, inicio: emH(30) }), null)
  assert.equal(decidirPedido({ ...base, inicio: emH(0.3) }), null)
  assert.equal(decidirPedido({ ...base, inicio: emH(-1) }), null)
  assert.equal(decidirPedido({ ...base, status: 'confirmado', inicio: emH(20) }), null)
  assert.equal(decidirPedido({ ...base, status: 'cancelado', inicio: emH(2) }), null)
})
test('pedido feito ao agendar adia o lembrete de 24h por 12h', () => {
  assert.equal(decidirPedido({ ...base, inicio: emH(20), confirmacaoEm: emH(-1) }), null)
  assert.equal(decidirPedido({ ...base, inicio: emH(20), confirmacaoEm: emH(-13) }), 'lembrete')
})
test('2º lembrete: só depois do 1º, dentro de N horas, com intervalo mínimo', () => {
  assert.equal(decidirPedido({ ...base, inicio: emH(2.5), lembreteEm: emH(-10) }), 'lembrete2')
  assert.equal(decidirPedido({ ...base, inicio: emH(5), lembreteEm: emH(-10) }), null)               // ainda longe
  assert.equal(decidirPedido({ ...base, inicio: emH(2), lembreteEm: emH(-1) }), null)                // intervalo < 2h
  assert.equal(decidirPedido({ ...base, inicio: emH(2.5), lembreteEm: emH(-10), lembrete2Em: emH(-1) }), null) // já enviado
  assert.equal(decidirPedido({ ...base, inicio: emH(2.5), lembreteEm: emH(-10), lembrete2Horas: 0 }), null)    // desligado
})
test('marcada em cima da hora: 1 pedido só, não dois seguidos', () => {
  // sessão em 2h, nada enviado: sai o principal; o 2º só após 2h de intervalo (aí faltam <30min => null)
  assert.equal(decidirPedido({ ...base, inicio: emH(2) }), 'lembrete')
  assert.equal(decidirPedido({ ...base, inicio: emH(1.9), lembreteEm: emH(-0.1) }), null)
})

test('status da Meta: mapeamento e progressão (fora de ordem, repetidos)', () => {
  assert.equal(mapearStatusMeta('delivered'), 'entregue')
  assert.equal(mapearStatusMeta('xyz'), null)
  assert.equal(proximoStatus(null, 'enviado'), 'enviado')
  assert.equal(proximoStatus('lido', 'entregue'), 'lido')       // evento atrasado não regride
  assert.equal(proximoStatus('entregue', 'lido'), 'lido')
  assert.equal(proximoStatus('enviado', 'falhou'), 'falhou')
  assert.equal(proximoStatus('entregue', 'falhou'), 'entregue') // já entregue: falha tardia ignorada
  assert.equal(proximoStatus('falhou', 'enviado'), 'falhou')    // falha é final
})
test('erro da Meta vira texto curto; etiqueta de entrega', () => {
  assert.equal(descreverErro([{ code: 130497, title: 'x', error_data: { details: 'Restricted' } }]), '130497: Restricted')
  assert.equal(descreverErro(undefined), null)
  assert.deepEqual(rotuloEntrega({ tipo: 'lembrete', status: 'entregue' }), { texto: 'Lembrete entregue', classe: 'wa-ok' })
  assert.equal(rotuloEntrega({ tipo: 'confirmacao', status: 'falhou', erro: 'x' }).classe, 'wa-falhou')
  assert.equal(rotuloEntrega({ tipo: 'lembrete2', erro: 'API 400' }).classe, 'wa-falhou') // falha na API, sem status
  assert.equal(rotuloEntrega({ tipo: 'lembrete', status: null }).texto, 'Lembrete enviado')
})

test('cron: segredo ausente nunca autoriza (antes aceitava "Bearer undefined")', () => {
  assert.equal(segredoValido('Bearer undefined', undefined), false)
  assert.equal(segredoValido('Bearer ', ''), false)
  assert.equal(segredoValido(null, 'abc'), false)
  assert.equal(segredoValido('Bearer abc', 'abc'), true)
  assert.equal(segredoValido('Bearer abd', 'abc'), false)
})
test('webhook: sem WA_APP_SECRET a assinatura é inválida (não lança)', () => {
  const antes = process.env.WA_APP_SECRET
  delete process.env.WA_APP_SECRET
  try { assert.equal(assinaturaValida('{}', 'sha256=00'), false) }
  finally { if (antes !== undefined) process.env.WA_APP_SECRET = antes }
})
test('evento de status simulado tem o formato da Meta', () => {
  const j = JSON.parse(montarEventoStatus({ wamid: 'wamid.X', status: 'failed' }))
  const st = j.entry[0].changes[0].value.statuses[0]
  assert.equal(st.id, 'wamid.X'); assert.equal(st.status, 'failed'); assert.equal(st.errors[0].code, 130497)
})
