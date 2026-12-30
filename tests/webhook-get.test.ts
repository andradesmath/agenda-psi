import test from 'node:test'
import assert from 'node:assert/strict'
import { GET } from '../src/app/api/whatsapp/webhook/route'

const url = (t: string) => `https://x.test/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(t)}&hub.challenge=777`

test('handshake: aceita token igual, ignora espaço/CRLF colado; recusa diferente ou ausente', async () => {
  const antes = process.env.WA_VERIFY_TOKEN
  const log = console.warn; console.warn = () => {}
  try {
    process.env.WA_VERIFY_TOKEN = 'abc123\r\n'
    const ok = await GET(new Request(url('abc123')))
    assert.equal(ok.status, 200); assert.equal(await ok.text(), '777')
    assert.equal((await GET(new Request(url('errado')))).status, 403)
    delete process.env.WA_VERIFY_TOKEN
    assert.equal((await GET(new Request(url('')))).status, 403)
  } finally {
    console.warn = log
    if (antes === undefined) delete process.env.WA_VERIFY_TOKEN; else process.env.WA_VERIFY_TOKEN = antes
  }
})
