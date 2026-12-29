import test from 'node:test'
import assert from 'node:assert/strict'
import { enviarPedido, confirmarAoAgendar } from '../src/lib/confirmacao'

// Banco de mentira, só o suficiente p/ as cadeias usadas: update().eq().is().select(), insert(), select().eq().single()/maybeSingle().
function fakeBanco(seed: { ag: Record<string, any>; cfg?: Record<string, any>; pac?: Record<string, any> }) {
  const ag = seed.ag, notificacoes: any[] = []
  const sb: any = {
    from(tabela: string) {
      const ctx: any = { filtros: [] as Array<[string, any]>, patch: null as any, ops: '' }
      const api: any = {
        update(p: any) { ctx.patch = p; ctx.ops = 'update'; return api },
        insert(r: any) { if (tabela === 'notificacao') notificacoes.push(r); return Promise.resolve({ error: null }) },
        select() { ctx.ops ||= 'select'; return api },
        eq(c: string, v: any) { ctx.filtros.push([c, v]); return api },
        is(c: string, v: null) { ctx.filtros.push([c, null]); return api },
        single() { return Promise.resolve({ data: tabela === 'agendamento' ? { ...ag, paciente: seed.pac } : null }) },
        maybeSingle() { return Promise.resolve({ data: tabela === 'config' ? (seed.cfg ?? null) : null }) },
        then(res: any) {
          if (tabela === 'agendamento' && ctx.ops === 'update') {
            const casa = ctx.filtros.every(([c, v]: [string, any]) => (v === null ? ag[c] == null : ag[c] === v))
            if (casa) Object.assign(ag, ctx.patch)
            return Promise.resolve({ data: casa ? [{ id: ag.id }] : [] }).then(res)
          }
          return Promise.resolve({ data: [] }).then(res)
        },
      }
      return api
    },
  }
  return { sb, ag, notificacoes }
}

const pedido = (id: string) => ({
  tipo: 'lembrete' as const, agendamentoId: id, owner: 'o1', inicio: new Date(Date.now() + 20 * 3600_000), paciente: 'Ana', telefone: '5577998493432',
})

function comMeta(fn: (chamadas: string[]) => Promise<void>, resposta: () => Response) {
  return async () => {
    const f = globalThis.fetch, dry = process.env.WA_DRY_RUN
    const chamadas: string[] = []
    delete process.env.WA_DRY_RUN
    globalThis.fetch = (async (u: any) => { chamadas.push(String(u)); return resposta() }) as any
    try { await fn(chamadas) } finally { globalThis.fetch = f; if (dry !== undefined) process.env.WA_DRY_RUN = dry }
  }
}
const ok = () => new Response(JSON.stringify({ messages: [{ id: 'wamid.OK1' }] }), { status: 200 })
const erro = () => new Response(JSON.stringify({ error: { message: 'token expirado' } }), { status: 401 })

test('enviarPedido: reserva a marca, envia 1x e grava wamid; segunda tentativa não reenvia', comMeta(async (chamadas) => {
  const { sb, ag, notificacoes } = fakeBanco({ ag: { id: 'a1', lembrete_enviado_em: null } })
  const r1 = await enviarPedido(sb, pedido('a1'))
  assert.equal(r1.ok, true)
  assert.ok(ag.lembrete_enviado_em)
  assert.equal(notificacoes[0].wa_message_id, 'wamid.OK1')
  const r2 = await enviarPedido(sb, pedido('a1'))
  assert.equal(r2.ok, false)
  assert.equal(chamadas.length, 1) // a Meta só foi chamada uma vez
}, ok))

test('enviarPedido: forcar reenvia mesmo com marca já preenchida', comMeta(async (chamadas) => {
  const { sb } = fakeBanco({ ag: { id: 'a1', lembrete_enviado_em: '2026-12-29T00:00:00Z' } })
  const r = await enviarPedido(sb, pedido('a1'), { forcar: true })
  assert.equal(r.ok, true)
  assert.equal(chamadas.length, 1)
}, ok))

test('enviarPedido: erro da API devolve a reserva e grava o erro', comMeta(async () => {
  const { sb, ag, notificacoes } = fakeBanco({ ag: { id: 'a1', lembrete_enviado_em: null } })
  const r = await enviarPedido(sb, pedido('a1'))
  assert.equal(r.ok, false)
  assert.equal(ag.lembrete_enviado_em, null)       // cron pode tentar de novo
  assert.match(notificacoes[0].erro, /401/)
}, erro))

test('confirmarAoAgendar: respeita config desligada e falta de consentimento', comMeta(async (chamadas) => {
  const pac = { nome: 'Ana', telefone: '5577998493432', consentimento_whatsapp: true }
  const futuro = new Date(Date.now() + 48 * 3600_000).toISOString()
  const desl = fakeBanco({ ag: { id: 'a1', owner: 'o1', status: 'pendente', inicio: futuro }, pac, cfg: { confirmar_ao_agendar: false } })
  assert.equal(await confirmarAoAgendar(desl.sb, 'a1'), 'desligado')
  const sem = fakeBanco({ ag: { id: 'a1', owner: 'o1', status: 'pendente', inicio: futuro }, pac: { ...pac, consentimento_whatsapp: false } })
  assert.equal(await confirmarAoAgendar(sem.sb, 'a1'), 'sem_consentimento')
  const cedo = fakeBanco({ ag: { id: 'a1', owner: 'o1', status: 'pendente', inicio: new Date(Date.now() + 10 * 60_000).toISOString() }, pac })
  assert.equal(await confirmarAoAgendar(cedo.sb, 'a1'), 'muito_cedo')
  assert.equal(chamadas.length, 0)
  const liga = fakeBanco({ ag: { id: 'a1', owner: 'o1', status: 'pendente', inicio: futuro, confirmacao_enviada_em: null }, pac })
  assert.equal(await confirmarAoAgendar(liga.sb, 'a1'), 'enviado')
  assert.ok(liga.ag.confirmacao_enviada_em)
  assert.equal(chamadas.length, 1)
}, ok))
