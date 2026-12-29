import test from 'node:test'
import assert from 'node:assert/strict'
import { linkWhatsApp, textoLembrete } from '../src/lib/wame'
import { enviarLembrete, assinaturaValida } from '../src/lib/whatsapp'
import { assinar, montarEventoBotao } from '../src/lib/wa-sim'

const inicio = new Date('2026-12-24T23:59:00-03:00')

test('texto do lembrete: primeiro nome, data e hora no fuso do consultório', () => {
  const t = textoLembrete({ paciente: 'Ana Souza Lima', profissional: 'Gilma Chaves', inicio })
  assert.match(t, /Olá, Ana!/)
  assert.match(t, /24\/12\/2026 às 23:59/)
  assert.doesNotMatch(t, /remarcar/)
})

test('link wa.me: normaliza telefone BR e codifica o texto', () => {
  assert.equal(linkWhatsApp('(77) 99849-3432', 'oi & tchau'), 'https://wa.me/5577998493432?text=oi%20%26%20tchau')
  assert.equal(linkWhatsApp('5577998493432', 'x'), 'https://wa.me/5577998493432?text=x')
  assert.equal(linkWhatsApp('123', 'x'), null)
})

test('WA_DRY_RUN=1: não chama a Meta e devolve id simulado', async () => {
  const antes = { fetch: globalThis.fetch, log: console.log, env: process.env.WA_DRY_RUN }
  let chamouFetch = false
  globalThis.fetch = (async () => { chamouFetch = true; throw new Error('não deveria chamar') }) as any
  console.log = () => {}
  process.env.WA_DRY_RUN = '1'
  try {
    const id = await enviarLembrete({
      telefone: '5577998493432', paciente: 'Ana', profissional: 'Gilma', inicio, agendamentoId: '11111111-1111-1111-1111-111111111111',
    })
    assert.match(id, /^dry_/)
    assert.equal(chamouFetch, false)
  } finally {
    globalThis.fetch = antes.fetch; console.log = antes.log
    if (antes.env === undefined) delete process.env.WA_DRY_RUN; else process.env.WA_DRY_RUN = antes.env
  }
})

test('evento simulado: assinatura aceita pelo validador do webhook; adulterado é recusado', () => {
  process.env.WA_APP_SECRET = 'segredo-de-teste'
  const raw = montarEventoBotao({ acao: 'x', agendamentoId: '22222222-2222-2222-2222-222222222222', from: '5577998493432' })
  assert.equal(assinaturaValida(raw, assinar(raw, 'segredo-de-teste')), true)
  assert.equal(assinaturaValida(raw + ' ', assinar(raw, 'segredo-de-teste')), false)
  const m = JSON.parse(raw).entry[0].changes[0].value.messages[0]
  assert.equal(m.type, 'button')
  assert.equal(m.button.payload, 'x:22222222-2222-2222-2222-222222222222')
})
